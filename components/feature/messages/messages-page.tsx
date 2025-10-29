'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, MessageSquare, Reply, MoreHorizontal, Paperclip } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { getMessages, createMessage, updateMessage, deleteMessage } from '@/lib/actions';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { useMessageThreadRealtime } from '@/hooks/use-realtime';
import { useNotifications } from '@/hooks/use-notifications';

interface File {
  id: string;
  name: string;
  url: string;
  size?: number;
  mime_type?: string;
  created_at: string;
}

interface Message {
  id: string;
  content: string;
  project_id: string;
  user_id: string;
  thread_id?: string;
  parent_message_id?: string;
  created_at: string;
  updated_at: string;
  is_edited: boolean;
  files?: File[];
  replies?: Message[];
}

export function MessagesPage({ projectId }: { projectId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [newMessage, setNewMessage] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [editingMessage, setEditingMessage] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Real-time updates
  const { notifyNewMessage } = useNotifications();

  // Set up real-time message subscription
  useMessageThreadRealtime(projectId, undefined, {
    onNewMessage: (payload) => {
      console.log('New message in real-time:', payload);
      loadMessages(); // Refresh messages
      notifyNewMessage(payload.new.content, 'A team member');
    },
    onMessageUpdate: (payload) => {
      console.log('Message updated in real-time:', payload);
      loadMessages(); // Refresh messages
    },
  });

  useEffect(() => {
    loadMessages();
  }, [projectId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadMessages = async () => {
    try {
      const result = await getMessages(projectId);
      setMessages(result || []);
    } catch (error) {
      console.error('Failed to load messages:', error);
      toast.error('Failed to load messages');
    } finally {
      setLoading(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    try {
      await createMessage({
        content: newMessage.trim(),
        projectId,
      });
      setNewMessage('');
      toast.success('Message sent!');
      loadMessages();
    } catch (error) {
      console.error('Failed to send message:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to send message');
    }
  };

  const handleReply = async (messageId: string) => {
    if (!replyContent.trim()) return;

    try {
      await createMessage({
        content: replyContent.trim(),
        projectId,
        parentMessageId: messageId,
      });
      setReplyContent('');
      setReplyingTo(null);
      toast.success('Reply sent!');
      loadMessages();
    } catch (error) {
      console.error('Failed to send reply:', error);
      toast.error('Failed to send reply');
    }
  };

  const handleEditMessage = async (messageId: string) => {
    if (!editContent.trim()) return;

    try {
      await updateMessage(messageId, {
        content: editContent.trim(),
      });
      setEditingMessage(null);
      setEditContent('');
      toast.success('Message updated!');
      loadMessages();
    } catch (error) {
      console.error('Failed to update message:', error);
      toast.error('Failed to update message');
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      await deleteMessage(messageId);
      toast.success('Message deleted!');
      loadMessages();
    } catch (error) {
      console.error('Failed to delete message:', error);
      toast.error('Failed to delete message');
    }
  };

  const startEdit = (message: Message) => {
    setEditingMessage(message.id);
    setEditContent(message.content);
  };

  const cancelEdit = () => {
    setEditingMessage(null);
    setEditContent('');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading messages...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-12rem)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Messages</h1>
          <p className="text-gray-600 mt-2">
            Chat with your team in real-time.
          </p>
        </div>
        <Badge variant="outline">
          {messages.length} messages
        </Badge>
      </div>

      {/* Messages Container */}
      <Card className="flex-1 flex flex-col">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <MessageSquare className="h-5 w-5" />
            <span>Team Chat</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col p-0">
          <ScrollArea className="flex-1 p-6">
            <div className="space-y-4">
              {messages.length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No messages yet</h3>
                  <p className="text-gray-600">Start the conversation with your team.</p>
                </div>
              ) : (
                messages.map((message) => (
                  <MessageItem
                    key={message.id}
                    message={message}
                    onReply={(id) => setReplyingTo(id)}
                    onEdit={startEdit}
                    onDelete={handleDeleteMessage}
                    isEditing={editingMessage === message.id}
                    editContent={editContent}
                    onEditChange={setEditContent}
                    onSaveEdit={() => handleEditMessage(message.id)}
                    onCancelEdit={cancelEdit}
                  />
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Message Input */}
          <div className="border-t p-4">
            <div className="flex items-end space-x-2">
              <Button variant="outline" size="icon">
                <Paperclip className="h-4 w-4" />
              </Button>
              <div className="flex-1">
                <Textarea
                  placeholder="Type your message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  rows={1}
                  className="resize-none"
                />
              </div>
              <Button onClick={handleSendMessage} disabled={!newMessage.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface MessageItemProps {
  message: Message;
  onReply: (messageId: string) => void;
  onEdit: (message: Message) => void;
  onDelete: (messageId: string) => void;
  isEditing: boolean;
  editContent: string;
  onEditChange: (content: string) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
}

function MessageItem({
  message,
  onReply,
  onEdit,
  onDelete,
  isEditing,
  editContent,
  onEditChange,
  onSaveEdit,
  onCancelEdit,
}: MessageItemProps) {
  const [showReplyInput, setShowReplyInput] = useState(false);
  const [replyContent, setReplyContent] = useState('');

  const handleReply = () => {
    if (replyContent.trim()) {
      // This would be handled by the parent component
      setShowReplyInput(false);
      setReplyContent('');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start space-x-3">
        <Avatar>
          <AvatarImage src={undefined} />
          <AvatarFallback>
            {message.user_id.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2">
            <span className="font-medium text-sm">User {message.user_id.slice(0, 8)}</span>
            <span className="text-xs text-gray-500">
              {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
            </span>
            {message.is_edited && (
              <Badge variant="outline" className="text-xs">edited</Badge>
            )}
          </div>

          {isEditing ? (
            <div className="mt-2 space-y-2">
              <Textarea
                value={editContent}
                onChange={(e) => onEditChange(e.target.value)}
                rows={3}
                className="resize-none"
              />
              <div className="flex space-x-2">
                <Button size="sm" onClick={onSaveEdit}>
                  Save
                </Button>
                <Button size="sm" variant="outline" onClick={onCancelEdit}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-1">
              <p className="text-sm text-gray-900 whitespace-pre-wrap">
                {message.content}
              </p>
              {message.files && message.files.length > 0 && (
                <div className="mt-2 space-y-1">
                  {message.files.map((file) => (
                    <div key={file.id} className="flex items-center space-x-2 text-xs text-blue-600 hover:underline">
                      <Paperclip className="h-3 w-3" />
                      <span>{file.name}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center space-x-2 mt-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onReply(message.id)}
                >
                  <Reply className="h-3 w-3 mr-1" />
                  Reply
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-6 w-6">
                      <MoreHorizontal className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(message)}>
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => onDelete(message.id)}
                      className="text-red-600"
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Replies */}
      {message.replies && message.replies.length > 0 && (
        <div className="ml-8 space-y-3 border-l-2 border-gray-100 pl-4">
          {message.replies.map((reply) => (
            <div key={reply.id} className="flex items-start space-x-3">
              <Avatar className="h-6 w-6">
                <AvatarImage src={undefined} />
                <AvatarFallback className="text-xs">
                  {reply.user_id.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="font-medium text-xs">User {reply.user_id.slice(0, 8)}</span>
                  <span className="text-xs text-gray-500">
                    {formatDistanceToNow(new Date(reply.created_at), { addSuffix: true })}
                  </span>
                </div>
                <p className="text-sm text-gray-900 mt-1 whitespace-pre-wrap">
                  {reply.content}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}