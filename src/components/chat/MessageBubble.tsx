import React from 'react';
import { Message } from '@/services/chatService';
import { QueuedMessage } from '@/services/messageQueueService';
import { useUser } from '@/contexts/UserContext';
import { formatDistanceToNow } from 'date-fns';
import { MoreVertical, Trash2 } from 'lucide-react';
import MessageStatus from './MessageStatus';

interface MessageBubbleProps {
  message: Message | QueuedMessage;
  onDelete?: (messageId: string) => void;
  showAvatar?: boolean;
  queuedMessage?: QueuedMessage;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ 
  message, 
  onDelete, 
  showAvatar = true,
  queuedMessage
}) => {
  const { user } = useUser();
  const isOwnMessage = message.senderId === user?.id;
  const [showMenu, setShowMenu] = React.useState(false);
  
  // Check if this is a queued message
  const isQueuedMessage = 'status' in message;
  const messageStatus = isQueuedMessage ? message.status : 'sent';

  const handleDelete = () => {
    if (onDelete && isOwnMessage) {
      onDelete(message.id);
      setShowMenu(false);
    }
  };

  const formatTime = (dateString: string) => {
    return formatDistanceToNow(new Date(dateString), { addSuffix: true });
  };

  if (message.isDeleted) {
    return (
      <div className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'} mb-2`}>
        <div className="bg-gray-100 text-gray-500 text-sm px-4 py-2 rounded-lg max-w-xs">
          <em>This message was deleted</em>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'} mb-2 group`}>
      <div className={`flex ${isOwnMessage ? 'flex-row-reverse' : 'flex-row'} items-end max-w-xs lg:max-w-md`}>
        {/* Avatar */}
        {showAvatar && !isOwnMessage && (
          <div className="w-8 h-8 bg-orange rounded-full flex items-center justify-center text-white text-sm font-medium mr-2 mb-1">
            {message.sender.name.charAt(0).toUpperCase()}
          </div>
        )}
        
        {/* Message bubble */}
        <div className="relative">
          <div
            className={`px-4 py-2 rounded-lg ${
              isOwnMessage
                ? 'bg-orange text-white'
                : 'bg-gray-100 text-gray-900'
            }`}
          >
            {/* Sender name for group chats */}
            {!isOwnMessage && showAvatar && (
              <div className="text-xs font-medium text-gray-600 mb-1">
                {message.sender.name}
              </div>
            )}
            
            {/* Message text */}
            <div className="text-sm whitespace-pre-wrap break-words">
              {message.text}
            </div>
            
            {/* Timestamp */}
            <div className={`text-xs mt-1 ${
              isOwnMessage ? 'text-orange-100' : 'text-gray-500'
            }`}>
              {formatTime(message.createdAt)}
            </div>
            
            {/* Message Status */}
            <MessageStatus status={messageStatus} isOwnMessage={isOwnMessage} />
          </div>
          
          {/* Message menu */}
          {isOwnMessage && onDelete && (
            <div className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="relative">
                <button
                  onClick={() => setShowMenu(!showMenu)}
                  className="p-1 hover:bg-gray-200 rounded-full"
                >
                  <MoreVertical className="w-4 h-4 text-gray-500" />
                </button>
                
                {showMenu && (
                  <div className="absolute right-0 top-8 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
                    <button
                      onClick={handleDelete}
                      className="flex items-center px-3 py-2 text-sm text-red-600 hover:bg-red-50 w-full"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        
        {/* Avatar for own messages */}
        {showAvatar && isOwnMessage && (
          <div className="w-8 h-8 bg-navy rounded-full flex items-center justify-center text-white text-sm font-medium ml-2 mb-1">
            {user?.name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageBubble;
