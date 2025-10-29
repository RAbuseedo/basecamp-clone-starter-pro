'use server';

import { createSupabaseServerClient } from '@/lib/supabase';
import { requireAuthWithOrg } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// Zod schemas for validation
const CreateMessageSchema = z.object({
  content: z.string().min(1, 'Message content is required').max(10000),
  projectId: z.string().uuid('Invalid project ID'),
  threadId: z.string().uuid('Invalid thread ID').optional(),
  parentMessageId: z.string().uuid('Invalid parent message ID').optional(),
});

const UpdateMessageSchema = z.object({
  content: z.string().min(1, 'Message content is required').max(10000),
});

// Get messages for a project
export async function getMessages(projectId: string, threadId?: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Build query
    let query = supabase
      .from('messages')
      .select(`
        *,
        files(
          id,
          name,
          url,
          size,
          mime_type,
          created_at
        )
      `)
      .eq('project_id', projectId)
      .is('parent_message_id', null)
      .order('created_at', { ascending: false });

    if (threadId) {
      query = query.eq('thread_id', threadId);
    }

    const { data: messages, error } = await query;

    if (error) {
      console.error('Error fetching messages:', error);
      throw new Error('Failed to fetch messages');
    }

    // Get replies for each message
    const messagesWithReplies = await Promise.all(
      (messages || []).map(async (message) => {
        const { data: replies, error: repliesError } = await supabase
          .from('messages')
          .select(`
            *,
            files(
              id,
              name,
              url,
              size,
              mime_type,
              created_at
            )
          `)
          .eq('parent_message_id', message.id)
          .order('created_at', { ascending: true });

        if (repliesError) {
          console.error('Error fetching replies:', repliesError);
          return { ...message, replies: [] };
        }

        return { ...message, replies: replies || [] };
      })
    );

    return messagesWithReplies;
  } catch (error) {
    console.error('Error in getMessages:', error);
    throw error;
  }
}

// Create a new message
export async function createMessage(data: z.infer<typeof CreateMessageSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = CreateMessageSchema.parse(data);

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', validatedData.projectId)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // If this is a reply, validate the parent message
    if (validatedData.parentMessageId) {
      const { data: parentMessage, error: parentError } = await supabase
        .from('messages')
        .select('project_id, thread_id')
        .eq('id', validatedData.parentMessageId)
        .single();

      if (parentError || !parentMessage || parentMessage.project_id !== validatedData.projectId) {
        throw new Error('Invalid parent message');
      }

      // Use the same thread_id as parent
      validatedData.threadId = parentMessage.thread_id || parentMessage.id;
    }

    // Create message
    const { data: message, error } = await supabase
      .from('messages')
      .insert({
        content: validatedData.content,
        project_id: validatedData.projectId,
        user_id: userId,
        thread_id: validatedData.threadId,
        parent_message_id: validatedData.parentMessageId,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating message:', error);
      throw new Error('Failed to create message');
    }

    revalidatePath(`/app/projects/${validatedData.projectId}/messages`);
    return message;
  } catch (error) {
    console.error('Error in createMessage:', error);
    throw error;
  }
}

// Update a message
export async function updateMessage(messageId: string, data: z.infer<typeof UpdateMessageSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = UpdateMessageSchema.parse(data);

    // Get the message to check ownership
    const { data: message, error: messageError } = await supabase
      .from('messages')
      .select('project_id, user_id')
      .eq('id', messageId)
      .single();

    if (messageError || !message) {
      throw new Error('Message not found');
    }

    // Check if user is the author of the message
    if (message.user_id !== userId) {
      throw new Error('Access denied. You can only edit your own messages.');
    }

    // Update message
    const { data: updatedMessage, error } = await supabase
      .from('messages')
      .update({
        content: validatedData.content,
        updated_at: new Date().toISOString(),
        is_edited: true,
      })
      .eq('id', messageId)
      .select()
      .single();

    if (error) {
      console.error('Error updating message:', error);
      throw new Error('Failed to update message');
    }

    revalidatePath(`/app/projects/${message.project_id}/messages`);
    return updatedMessage;
  } catch (error) {
    console.error('Error in updateMessage:', error);
    throw error;
  }
}

// Delete a message
export async function deleteMessage(messageId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Get the message to check ownership and project access
    const { data: message, error: messageError } = await supabase
      .from('messages')
      .select('project_id, user_id')
      .eq('id', messageId)
      .single();

    if (messageError || !message) {
      throw new Error('Message not found');
    }

    // Check if user is admin/owner of the project or author of the message
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', message.project_id)
      .eq('user_id', userId)
      .in('role', ['owner', 'admin'])
      .single();

    const isAuthor = message.user_id === userId;

    if (memberError || (!member && !isAuthor)) {
      throw new Error('Access denied. Only project admins and message authors can delete messages.');
    }

    // Delete message (this will cascade delete replies and files)
    const { error } = await supabase
      .from('messages')
      .delete()
      .eq('id', messageId);

    if (error) {
      console.error('Error deleting message:', error);
      throw new Error('Failed to delete message');
    }

    revalidatePath(`/app/projects/${message.project_id}/messages`);
    return { success: true };
  } catch (error) {
    console.error('Error in deleteMessage:', error);
    throw error;
  }
}

// Get message threads for a project
export async function getMessageThreads(projectId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Get thread starters (messages without parent)
    const { data: threads, error } = await supabase
      .from('messages')
      .select(`
        id,
        content,
        user_id,
        created_at,
        thread_id
      `)
      .eq('project_id', projectId)
      .is('parent_message_id', null)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching message threads:', error);
      throw new Error('Failed to fetch message threads');
    }

    // Count replies for each thread
    const threadsWithCounts = await Promise.all(
      (threads || []).map(async (thread) => {
        const { count, error: countError } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .eq('parent_message_id', thread.id);

        return {
          ...thread,
          replyCount: countError ? 0 : count || 0,
        };
      })
    );

    return threadsWithCounts;
  } catch (error) {
    console.error('Error in getMessageThreads:', error);
    throw error;
  }
}