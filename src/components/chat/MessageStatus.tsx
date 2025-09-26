import React from 'react';
import { Clock, CheckCircle, XCircle } from 'lucide-react';

interface MessageStatusProps {
  status: 'pending' | 'sending' | 'sent' | 'failed';
  isOwnMessage: boolean;
}

const MessageStatus: React.FC<MessageStatusProps> = ({ status, isOwnMessage }) => {
  if (!isOwnMessage) return null;

  const getStatusIcon = () => {
    switch (status) {
      case 'pending':
        return <Clock className="w-3 h-3 text-gray-400" />;
      case 'sending':
        return <Clock className="w-3 h-3 text-blue-500 animate-spin" />;
      case 'sent':
        return <CheckCircle className="w-3 h-3 text-green-500" />;
      case 'failed':
        return <XCircle className="w-3 h-3 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'pending':
        return 'Pending';
      case 'sending':
        return 'Sending...';
      case 'sent':
        return 'Sent';
      case 'failed':
        return 'Failed';
      default:
        return '';
    }
  };

  return (
    <div className="flex items-center gap-1 mt-1">
      {getStatusIcon()}
      <span className="text-xs text-gray-500">{getStatusText()}</span>
    </div>
  );
};

export default MessageStatus;




