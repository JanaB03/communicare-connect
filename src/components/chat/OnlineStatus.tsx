import React from 'react';
import { Circle } from 'lucide-react';

interface OnlineStatusProps {
  isOnline: boolean;
  lastSeen?: string;
  size?: 'sm' | 'md' | 'lg';
}

const OnlineStatus: React.FC<OnlineStatusProps> = ({ 
  isOnline, 
  lastSeen, 
  size = 'sm' 
}) => {
  const sizeClasses = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4'
  };

  const dotSizeClasses = {
    sm: 'w-1 h-1',
    md: 'w-1.5 h-1.5',
    lg: 'w-2 h-2'
  };

  return (
    <div className="relative inline-flex items-center">
      <Circle 
        className={`${sizeClasses[size]} ${
          isOnline ? 'text-green-500' : 'text-gray-400'
        }`} 
        fill="currentColor"
      />
      {isOnline && (
        <div className={`absolute top-0 right-0 ${dotSizeClasses[size]} bg-white rounded-full`}></div>
      )}
    </div>
  );
};

export default OnlineStatus;




