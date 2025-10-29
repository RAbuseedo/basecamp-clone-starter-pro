'use client';

import { useState, useCallback } from 'react';
import { toast } from 'sonner';

interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message?: string;
  timestamp: Date;
  read: boolean;
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const addNotification = useCallback((notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => {
    const newNotification: Notification = {
      ...notification,
      id: `${Date.now()}-${Math.random()}`,
      timestamp: new Date(),
      read: false,
    };

    setNotifications(prev => [newNotification, ...prev]);
    setUnreadCount(prev => prev + 1);

    // Show toast notification
    toast(notification.title, {
      description: notification.message,
      action: notification.type === 'success' ? {
        label: 'View',
        onClick: () => console.log('View notification:', newNotification.id),
      } : undefined,
    });
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications(prev =>
      prev.map(notification =>
        notification.id === id ? { ...notification, read: true } : notification
      )
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications(prev =>
      prev.map(notification => ({ ...notification, read: true }))
    );
    setUnreadCount(0);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id));
    if (notifications.find(n => n.id === id && !n.read)) {
      setUnreadCount(prev => Math.max(0, prev - 1));
    }
  }, [notifications]);

  const clearAll = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  // Real-time notification helpers
  const notifyTodoAssigned = useCallback((todoTitle: string, assigneeName: string) => {
    addNotification({
      type: 'info',
      title: 'Task Assigned',
      message: `"${todoTitle}" was assigned to ${assigneeName}`,
    });
  }, [addNotification]);

  const notifyTodoCompleted = useCallback((todoTitle: string, completerName: string) => {
    addNotification({
      type: 'success',
      title: 'Task Completed',
      message: `${completerName} completed "${todoTitle}"`,
    });
  }, [addNotification]);

  const notifyNewMessage = useCallback((messageContent: string, senderName: string, projectName?: string) => {
    addNotification({
      type: 'info',
      title: 'New Message',
      message: `${senderName}${projectName ? ` in ${projectName}` : ''}: ${messageContent.slice(0, 100)}${messageContent.length > 100 ? '...' : ''}`,
    });
  }, [addNotification]);

  const notifyProjectUpdate = useCallback((projectName: string, updateType: string) => {
    addNotification({
      type: 'info',
      title: 'Project Updated',
      message: `${projectName}: ${updateType}`,
    });
  }, [addNotification]);

  const notifyFileUploaded = useCallback((fileName: string, uploaderName: string) => {
    addNotification({
      type: 'success',
      title: 'File Uploaded',
      message: `${uploaderName} uploaded "${fileName}"`,
    });
  }, [addNotification]);

  return {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAll,
    // Specific notification helpers
    notifyTodoAssigned,
    notifyTodoCompleted,
    notifyNewMessage,
    notifyProjectUpdate,
    notifyFileUploaded,
  };
}