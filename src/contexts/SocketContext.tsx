import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useUser } from './UserContext';
import { getAccessToken } from '@/lib/api';

interface SocketContextType {
  socket: Socket | null;
  chatSocket: Socket | null;
  locationSocket: Socket | null;
  isConnected: boolean;
  connectionError: string | null;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [chatSocket, setChatSocket] = useState<Socket | null>(null);
  const [locationSocket, setLocationSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const { user } = useUser();

  useEffect(() => {
    if (!user) {
      // Disconnect sockets if user logs out
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
        setConnectionError(null);
      }
      if (chatSocket) {
        chatSocket.disconnect();
        setChatSocket(null);
      }
      if (locationSocket) {
        locationSocket.disconnect();
        setLocationSocket(null);
      }
      return;
    }

    // Initialize socket connections
    const initializeSockets = async () => {
      try {
        const accessToken = getAccessToken();
        
        if (!accessToken) {
          console.warn('No access token available for socket connection');
          return;
        }

        const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';
        
        // Main socket connection
        const mainSocket = io(socketUrl, {
          auth: {
            token: accessToken
          },
          transports: ['websocket', 'polling'],
          timeout: 10000,
          forceNew: true,
          autoConnect: false
        });

        // Chat namespace socket
        const chatSocketInstance = io(`${socketUrl}/chat`, {
          auth: {
            token: accessToken
          },
          transports: ['websocket', 'polling'],
          timeout: 10000,
          forceNew: true,
          autoConnect: false
        });

        // Location namespace socket
        const locationSocketInstance = io(`${socketUrl}/locations`, {
          auth: {
            token: accessToken
          },
          transports: ['websocket', 'polling'],
          timeout: 10000,
          forceNew: true,
          autoConnect: false
        });

        // Connection event handlers for main socket
        mainSocket.on('connect', () => {
          console.log('Main socket connected:', mainSocket.id);
          setIsConnected(true);
          setConnectionError(null);
        });

        mainSocket.on('disconnect', (reason) => {
          console.log('Main socket disconnected:', reason);
          setIsConnected(false);
        });

        mainSocket.on('connect_error', (error) => {
          console.warn('Main socket connection error:', error.message);
          setConnectionError(error.message);
          setIsConnected(false);
        });

        // Connection event handlers for chat socket
        chatSocketInstance.on('connect', () => {
          console.log('Chat socket connected:', chatSocketInstance.id);
        });

        chatSocketInstance.on('connect_error', (error) => {
          console.warn('Chat socket connection error:', error.message);
        });

        // Connection event handlers for location socket
        locationSocketInstance.on('connect', () => {
          console.log('Location socket connected:', locationSocketInstance.id);
        });

        locationSocketInstance.on('connect_error', (error) => {
          console.warn('Location socket connection error:', error.message);
        });

        setSocket(mainSocket);
        setChatSocket(chatSocketInstance);
        setLocationSocket(locationSocketInstance);
        
        // Try to connect
        mainSocket.connect();
        chatSocketInstance.connect();
        locationSocketInstance.connect();
        
      } catch (error) {
        console.warn('Socket initialization failed:', error);
        setConnectionError('Socket initialization failed');
      }
    };

    initializeSockets();

    // Cleanup on unmount or user change
    return () => {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
        setConnectionError(null);
      }
      if (chatSocket) {
        chatSocket.disconnect();
        setChatSocket(null);
      }
      if (locationSocket) {
        locationSocket.disconnect();
        setLocationSocket(null);
      }
    };
  }, [user]);

  const value: SocketContextType = {
    socket,
    chatSocket,
    locationSocket,
    isConnected,
    connectionError
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = (): SocketContextType => {
  const context = useContext(SocketContext);
  
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  
  return context;
};