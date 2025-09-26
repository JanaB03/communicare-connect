import { useEffect, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { notificationService, PermissionState } from '@/services/notificationService';
import { useSocket } from '@/contexts/SocketContext';
import { useUser } from '@/contexts/UserContext';

export const useNotifications = () => {
  const [permissionState, setPermissionState] = useState<PermissionState>({
    permission: 'default',
    isSupported: false,
    isBlocked: false,
    canRequest: false
  });
  const [requestError, setRequestError] = useState<string | null>(null);
  const location = useLocation();
  const { chatSocket, locationSocket, isConnected } = useSocket();
  const { user } = useUser();

  // Check if we're on the chat page
  const isOnChatPage = location.pathname === '/chat';

  // Initialize notification state
  useEffect(() => {
    const initializeNotifications = () => {
      const state = notificationService.getPermissionState();
      setPermissionState(state);
    };

    initializeNotifications();
  }, []);

  // Handle new message notifications
  const handleNewMessage = useCallback(async (message: {
    id: string;
    conversationId: string;
    senderId: string;
    text: string;
    sender: {
      id: string;
      name: string;
    };
  }) => {
    // Don't show notification if:
    // 1. User sent the message themselves
    // 2. We're currently on the chat page
    // 3. Notifications aren't supported or permitted
    if (
      message.senderId === user?.id ||
      isOnChatPage ||
      !permissionState.isSupported ||
      !permissionState.permission
    ) {
      return;
    }

    await notificationService.showMessageNotification({
      senderName: message.sender.name,
      text: message.text,
      conversationId: message.conversationId,
    });
  }, [user?.id, isOnChatPage, permissionState.isSupported, permissionState.permission]);

  // Handle emergency notifications
  const handleEmergencyAlert = useCallback(async (data: {
    userName: string;
    description?: string;
  }) => {
    if (!permissionState.isSupported || permissionState.permission !== 'granted') return;

    await notificationService.showEmergencyNotification({
      userName: data.userName,
      description: data.description,
    });
  }, [permissionState.isSupported, permissionState.permission]);

  // Handle check-in notifications
  const handleCheckIn = useCallback(async (data: {
    userName: string;
    location: string;
  }) => {
    // Only show check-in notifications for case managers
    if (user?.role !== 'case_manager' || !permissionState.isSupported || permissionState.permission !== 'granted') {
      return;
    }

    await notificationService.showCheckInNotification({
      userName: data.userName,
      location: data.location,
    });
  }, [user?.role, permissionState.isSupported, permissionState.permission]);

  // Set up socket listeners for notifications
  useEffect(() => {
    if (!chatSocket || !locationSocket || !isConnected || !user) return;

    try {
      // Chat notifications
      chatSocket.on('new_message', handleNewMessage);

      // Location notifications
      locationSocket.on('emergency_alert', handleEmergencyAlert);
      locationSocket.on('new_check_in', handleCheckIn);

      return () => {
        chatSocket.off('new_message', handleNewMessage);
        locationSocket.off('emergency_alert', handleEmergencyAlert);
        locationSocket.off('new_check_in', handleCheckIn);
      };
    } catch (error) {
      console.warn('Failed to set up socket listeners:', error);
    }
  }, [chatSocket, locationSocket, isConnected, user, handleNewMessage, handleEmergencyAlert, handleCheckIn]);

  // Manual notification request
  const requestPermission = useCallback(async () => {
    if (!permissionState.isSupported) {
      setRequestError('Notifications are not supported in this browser');
      return false;
    }
    
    const result = await notificationService.requestPermission();
    
    if (result.granted) {
      setRequestError(null);
      // Refresh permission state
      const newState = notificationService.getPermissionState();
      setPermissionState(newState);
    } else {
      setRequestError(result.reason || 'Permission request failed');
    }
    
    return result.granted;
  }, [permissionState.isSupported]);

  // Refresh permission state (useful when user changes browser settings)
  const refreshPermissionState = useCallback(() => {
    notificationService.refreshPermissionState();
    const newState = notificationService.getPermissionState();
    setPermissionState(newState);
    setRequestError(null);
  }, []);

  return {
    permissionState,
    requestError,
    requestPermission,
    refreshPermissionState,
    // Backward compatibility
    permissionGranted: permissionState.permission === 'granted',
    isSupported: permissionState.isSupported,
  };
};
