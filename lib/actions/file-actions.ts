'use server';

import { createSupabaseServerClient } from '@/lib/supabase';
import { requireAuthWithOrg } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// Zod schemas for validation
const UploadFileSchema = z.object({
  name: z.string().min(1, 'File name is required').max(255),
  size: z.number().min(0, 'File size must be positive'),
  mimeType: z.string().min(1, 'MIME type is required'),
  projectId: z.string().uuid('Invalid project ID'),
  messageId: z.string().uuid('Invalid message ID').optional(),
  todoId: z.string().uuid('Invalid todo ID').optional(),
  storagePath: z.string().min(1, 'Storage path is required'),
  url: z.string().url('Invalid file URL'),
});

const UpdateFileSchema = z.object({
  name: z.string().min(1, 'File name is required').max(255),
});

// Get files for a project
export async function getProjectFiles(projectId: string) {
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

    // Get files
    const { data: files, error } = await supabase
      .from('files')
      .select(`
        *,
        message:messages(
          id,
          content,
          created_at
        ),
        todo:todos(
          id,
          title,
          created_at
        )
      `)
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching files:', error);
      throw new Error('Failed to fetch files');
    }

    return files;
  } catch (error) {
    console.error('Error in getProjectFiles:', error);
    throw error;
  }
}

// Upload a file
export async function uploadFile(data: z.infer<typeof UploadFileSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = UploadFileSchema.parse(data);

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

    // Validate that message or todo belongs to the project if provided
    if (validatedData.messageId) {
      const { data: message, error: messageError } = await supabase
        .from('messages')
        .select('project_id')
        .eq('id', validatedData.messageId)
        .single();

      if (messageError || !message || message.project_id !== validatedData.projectId) {
        throw new Error('Invalid message ID');
      }
    }

    if (validatedData.todoId) {
      const { data: todo, error: todoError } = await supabase
        .from('todos')
        .select(`
          todo_list_id!inner(
            project_id
          )
        `)
        .eq('id', validatedData.todoId)
        .single();

      if (todoError || !todo || todo.todo_list_id.project_id !== validatedData.projectId) {
        throw new Error('Invalid todo ID');
      }
    }

    // Create file record
    const { data: file, error } = await supabase
      .from('files')
      .insert({
        name: validatedData.name,
        url: validatedData.url,
        size: validatedData.size,
        mime_type: validatedData.mimeType,
        project_id: validatedData.projectId,
        message_id: validatedData.messageId,
        todo_id: validatedData.todoId,
        uploaded_by: userId,
        storage_path: validatedData.storagePath,
      })
      .select()
      .single();

    if (error) {
      console.error('Error uploading file:', error);
      throw new Error('Failed to upload file');
    }

    revalidatePath(`/app/projects/${validatedData.projectId}/files`);
    return file;
  } catch (error) {
    console.error('Error in uploadFile:', error);
    throw error;
  }
}

// Update file metadata
export async function updateFile(fileId: string, data: z.infer<typeof UpdateFileSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = UpdateFileSchema.parse(data);

    // Get the file to check ownership and project access
    const { data: file, error: fileError } = await supabase
      .from('files')
      .select('project_id, uploaded_by')
      .eq('id', fileId)
      .single();

    if (fileError || !file) {
      throw new Error('File not found');
    }

    // Check if user is admin/owner of the project or uploader of the file
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', file.project_id)
      .eq('user_id', userId)
      .in('role', ['owner', 'admin'])
      .single();

    const isUploader = file.uploaded_by === userId;

    if (memberError || (!member && !isUploader)) {
      throw new Error('Access denied. Only project admins and file uploaders can update files.');
    }

    // Update file
    const { data: updatedFile, error } = await supabase
      .from('files')
      .update({
        name: validatedData.name,
      })
      .eq('id', fileId)
      .select()
      .single();

    if (error) {
      console.error('Error updating file:', error);
      throw new Error('Failed to update file');
    }

    revalidatePath(`/app/projects/${file.project_id}/files`);
    return updatedFile;
  } catch (error) {
    console.error('Error in updateFile:', error);
    throw error;
  }
}

// Delete a file
export async function deleteFile(fileId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Get the file to check ownership and project access
    const { data: file, error: fileError } = await supabase
      .from('files')
      .select('project_id, uploaded_by, storage_path')
      .eq('id', fileId)
      .single();

    if (fileError || !file) {
      throw new Error('File not found');
    }

    // Check if user is admin/owner of the project or uploader of the file
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', file.project_id)
      .eq('user_id', userId)
      .in('role', ['owner', 'admin'])
      .single();

    const isUploader = file.uploaded_by === userId;

    if (memberError || (!member && !isUploader)) {
      throw new Error('Access denied. Only project admins and file uploaders can delete files.');
    }

    // Delete file from storage
    const { error: storageError } = await supabase.storage
      .from('project-files')
      .remove([file.storage_path]);

    if (storageError) {
      console.error('Error deleting file from storage:', storageError);
      // Continue with database deletion even if storage deletion fails
    }

    // Delete file record
    const { error } = await supabase
      .from('files')
      .delete()
      .eq('id', fileId);

    if (error) {
      console.error('Error deleting file record:', error);
      throw new Error('Failed to delete file record');
    }

    revalidatePath(`/app/projects/${file.project_id}/files`);
    return { success: true };
  } catch (error) {
    console.error('Error in deleteFile:', error);
    throw error;
  }
}

// Generate upload URL for a file
export async function generateUploadUrl(
  projectId: string,
  fileName: string,
  mimeType: string,
  fileSize: number
) {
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

    // Generate unique file path
    const fileExtension = fileName.split('.').pop();
    const baseName = fileName.replace(`.${fileExtension}`, '');
    const timestamp = Date.now();
    const uniqueFileName = `${baseName}-${timestamp}.${fileExtension}`;
    const storagePath = `${projectId}/${userId}/${uniqueFileName}`;

    // Generate signed URL for upload
    const { data, error } = await supabase.storage
      .from('project-files')
      .createSignedUploadPath(storagePath, 3600); // 1 hour expiry

    if (error) {
      console.error('Error generating upload URL:', error);
      throw new Error('Failed to generate upload URL');
    }

    // Construct the full URL
    const uploadUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/upload/sign/${data.signedId}`;

    return {
      uploadUrl,
      storagePath,
      publicUrl: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/project-files/${storagePath}`,
    };
  } catch (error) {
    console.error('Error in generateUploadUrl:', error);
    throw error;
  }
}

// Get files for a specific message
export async function getMessageFiles(messageId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Get the message to check project access
    const { data: message, error: messageError } = await supabase
      .from('messages')
      .select('project_id')
      .eq('id', messageId)
      .single();

    if (messageError || !message) {
      throw new Error('Message not found');
    }

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', message.project_id)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Get files
    const { data: files, error } = await supabase
      .from('files')
      .select('*')
      .eq('message_id', messageId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching message files:', error);
      throw new Error('Failed to fetch message files');
    }

    return files;
  } catch (error) {
    console.error('Error in getMessageFiles:', error);
    throw error;
  }
}

// Get files for a specific todo
export async function getTodoFiles(todoId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Get the todo to check project access
    const { data: todo, error: todoError } = await supabase
      .from('todos')
      .select(`
        todo_list_id!inner(
          project_id
        )
      `)
      .eq('id', todoId)
      .single();

    if (todoError || !todo) {
      throw new Error('Todo not found');
    }

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', todo.todo_list_id.project_id)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Get files
    const { data: files, error } = await supabase
      .from('files')
      .select('*')
      .eq('todo_id', todoId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching todo files:', error);
      throw new Error('Failed to fetch todo files');
    }

    return files;
  } catch (error) {
    console.error('Error in getTodoFiles:', error);
    throw error;
  }
}