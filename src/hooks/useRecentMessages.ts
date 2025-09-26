import { useState, useEffect } from 'react';
import { chatService, Conversation } from '@/services/chatService';
import { useUser } from '@/contexts/UserContext';

export const useRecentMessages = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(false); // Start as false to not block UI
  const { user } = useUser();

  useEffect(() => {
    const fetchConversations = async () => {
      if (!user) return;
      
      try {
        setIsLoading(true);
        // Add timeout to prevent blocking
        const response = await Promise.race([
          chatService.getConversations(),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Timeout')), 3000)
          )
        ]);
        setConversations(response.conversations);
      } catch (error) {
        console.warn('Failed to fetch conversations:', error);
        // Don't block the UI, just show empty state
      } finally {
        setIsLoading(false);
      }
    };

    fetchConversations();
  }, [user]);

  // Get conversations with unread messages
  const getUnreadConversations = () => {
    return conversations.filter(conv => {
      const unreadCount = conv.messages?.filter(msg => 
        msg.senderId !== user?.id && !msg.isDeleted
      ).length || 0;
      return unreadCount > 0;
    });
  };

  // Get total unread count
  const getTotalUnreadCount = () => {
    return getUnreadConversations().reduce((total, conv) => {
      const unreadCount = conv.messages?.filter(msg => 
        msg.senderId !== user?.id && !msg.isDeleted
      ).length || 0;
      return total + unreadCount;
    }, 0);
  };

  // Get recent conversations (last 3)
  const getRecentConversations = () => {
    return conversations
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 3);
  };

  return {
    conversations,
    isLoading,
    unreadConversations: getUnreadConversations(),
    totalUnreadCount: getTotalUnreadCount(),
    recentConversations: getRecentConversations(),
    refetch: () => {
      const fetchConversations = async () => {
        if (!user) return;
        
        try {
          const response = await chatService.getConversations();
          setConversations(response.conversations);
        } catch (error) {
          console.error('Failed to fetch conversations:', error);
        }
      };
      fetchConversations();
    }
  };
};
