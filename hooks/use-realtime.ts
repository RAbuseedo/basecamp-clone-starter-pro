'use client';

import { useEffect, useState, useRef } from 'react';
import { getSupabaseClient } from '@/lib/supabase';
import { RealtimeChannel } from '@supabase/supabase-js';

interface UseRealtimeOptions {
  table: string;
  filter?: string;
  onInsert?: (payload: any) => void;
  onUpdate?: (payload: any) => void;
  onDelete?: (payload: any) => void;
  enabled?: boolean;
}

export function useRealtime({
  table,
  filter,
  onInsert,
  onUpdate,
  onDelete,
  enabled = true,
}: UseRealtimeOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const supabase = getSupabaseClient();

    // Create a unique channel name
    const channelName = `realtime:${table}:${Date.now()}`;

    // Set up the channel
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter,
        },
        (payload) => {
          console.log('Realtime event received:', payload);

          switch (payload.eventType) {
            case 'INSERT':
              onInsert?.(payload);
              break;
            case 'UPDATE':
              onUpdate?.(payload);
              break;
            case 'DELETE':
              onDelete?.(payload);
              break;
          }
        }
      )
      .subscribe((status) => {
        console.log(`Realtime subscription status for ${table}:`, status);
        setIsConnected(status === 'SUBSCRIBED');
      });

    channelRef.current = channel;

    // Cleanup on unmount
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [table, filter, onInsert, onUpdate, onDelete, enabled]);

  return { isConnected };
}

// Hook for project-specific realtime updates
export function useProjectRealtime(projectId: string, options: {
  onNewTodo?: (payload: any) => void;
  onTodoUpdate?: (payload: any) => void;
  onNewMessage?: (payload: any) => void;
  onMessageUpdate?: (payload: any) => void;
  enabled?: boolean;
}) {
  const { onNewTodo, onTodoUpdate, onNewMessage, onMessageUpdate, enabled = true } = options;

  // Listen for todo changes
  const todoRealtime = useRealtime({
    table: 'todos',
    filter: `todo_list_id=eq.${projectId}`, // This would need to be adjusted for actual project filtering
    onInsert: onNewTodo,
    onUpdate: onTodoUpdate,
    enabled,
  });

  // Listen for message changes
  const messageRealtime = useRealtime({
    table: 'messages',
    filter: `project_id=eq.${projectId}`,
    onInsert: onNewMessage,
    onUpdate: onMessageUpdate,
    enabled,
  });

  return {
    todosConnected: todoRealtime.isConnected,
    messagesConnected: messageRealtime.isConnected,
  };
}

// Hook for todo list-specific updates
export function useTodoListRealtime(todoListId: string, options: {
  onNewTodo?: (payload: any) => void;
  onTodoUpdate?: (payload: any) => void;
  enabled?: boolean;
}) {
  const { onNewTodo, onTodoUpdate, enabled = true } = options;

  return useRealtime({
    table: 'todos',
    filter: `todo_list_id=eq.${todoListId}`,
    onInsert: onNewTodo,
    onUpdate: onTodoUpdate,
    enabled,
  });
}

// Hook for message thread updates
export function useMessageThreadRealtime(projectId: string, threadId?: string, options: {
  onNewMessage?: (payload: any) => void;
  onMessageUpdate?: (payload: any) => void;
  enabled?: boolean;
}) {
  const { onNewMessage, onMessageUpdate, enabled = true } = options;

  const filter = threadId
    ? `project_id=eq.${projectId}&thread_id=eq.${threadId}`
    : `project_id=eq.${projectId}&parent_message_id=is.null`;

  return useRealtime({
    table: 'messages',
    filter,
    onInsert: onNewMessage,
    onUpdate: onMessageUpdate,
    enabled,
  });
}