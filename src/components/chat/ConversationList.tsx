import React from 'react';
import { Conversation } from '@/services/chatService';
import { useUser } from '@/contexts/UserContext';
import { formatDistanceToNow } from 'date-fns';
import OnlineStatus from './OnlineStatus';

interface ConversationListProps {
  conversations: Conversation[];
  selectedConversationId?: string;
  onSelectConversation: (conversationId: string) => void;
  onlineUsers: Set<string>;
}

const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  selectedConversationId,
  onSelectConversation,
  onlineUsers
}) => {
  const { user } = useUser();

  const getOtherParticipant = (conversation: Conversation) => {
    return conversation.participants.find(p => p.userId !== user?.id)?.user;
  };

  const getLastMessagePreview = (conversation: Conversation) => {
    if (!conversation.lastMessage) return 'No messages yet';
    
    const message = conversation.lastMessage;
    if (message.isDeleted) return 'This message was deleted';
    
    const senderName = message.senderId === user?.id ? 'You' : message.sender.name;
    return `${senderName}: ${message.text}`;
  };

  const formatTime = (dateString: string) => {
    return formatDistanceToNow(new Date(dateString), { addSuffix: true });
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">Conversations</h2>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        {conversations.length === 0 ? (
          <div className="p-4 text-center text-gray-500">
            No conversations yet
          </div>
        ) : (
          conversations.map((conversation) => {
            const otherParticipant = getOtherParticipant(conversation);
            const isSelected = conversation.id === selectedConversationId;
            const isOnline = otherParticipant ? onlineUsers.has(otherParticipant.id) : false;
            
            return (
              <div
                key={conversation.id}
                onClick={() => onSelectConversation(conversation.id)}
                className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors ${
                  isSelected ? 'bg-orange-50 border-orange-200' : ''
                }`}
              >
                <div className="flex items-start space-x-3">
                  {/* Avatar */}
                  <div className="relative">
                    <div className="w-10 h-10 bg-orange rounded-full flex items-center justify-center text-white font-medium">
                      {otherParticipant?.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="absolute -bottom-1 -right-1">
                      <OnlineStatus isOnline={isOnline} size="sm" />
                    </div>
                  </div>
                  
                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-medium text-gray-900 truncate">
                        {otherParticipant?.name || 'Unknown User'}
                      </h3>
                      {conversation.lastMessage && (
                        <span className="text-xs text-gray-500">
                          {formatTime(conversation.lastMessage.createdAt)}
                        </span>
                      )}
                    </div>
                    
                    <p className="text-sm text-gray-600 truncate mt-1">
                      {getLastMessagePreview(conversation)}
                    </p>
                    
                    {/* Unread count */}
                    {conversation.unreadCount && conversation.unreadCount > 0 && (
                      <div className="flex justify-end mt-1">
                        <span className="bg-orange text-white text-xs px-2 py-1 rounded-full">
                          {conversation.unreadCount}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ConversationList;




