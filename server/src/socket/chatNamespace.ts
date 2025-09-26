import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../config/database';

export interface AuthenticatedSocket extends Socket {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

export const setupChatNamespace = (io: SocketIOServer) => {
  const chatNamespace = io.of('/chat');

  chatNamespace.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error'));
      }

      const decoded = jwt.verify(token, config.jwtSecret) as any;
      
      // Verify user exists
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, email: true, role: true }
      });

      if (!user) {
        return next(new Error('User not found'));
      }

      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  chatNamespace.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`User ${socket.user?.email} connected to chat namespace`);

    // Join conversation rooms
    socket.on('join_conversation', async (conversationId: string) => {
      try {
        // Verify user is participant
        const participant = await prisma.conversationParticipant.findUnique({
          where: {
            conversationId_userId: {
              conversationId,
              userId: socket.user!.id
            }
          }
        });

        if (participant) {
          socket.join(`conversation_${conversationId}`);
          socket.emit('joined_conversation', conversationId);
        } else {
          socket.emit('error', 'Access denied');
        }
      } catch (error) {
        socket.emit('error', 'Failed to join conversation');
      }
    });

    // Leave conversation rooms
    socket.on('leave_conversation', (conversationId: string) => {
      socket.leave(`conversation_${conversationId}`);
      socket.emit('left_conversation', conversationId);
    });

    // Handle new messages
    socket.on('send_message', async (data: { conversationId: string; text: string }) => {
      try {
        const { conversationId, text } = data;

        // Verify user is participant
        const participant = await prisma.conversationParticipant.findUnique({
          where: {
            conversationId_userId: {
              conversationId,
              userId: socket.user!.id
            }
          }
        });

        if (!participant) {
          socket.emit('error', 'Access denied');
          return;
        }

        // Create message
        const message = await prisma.message.create({
          data: {
            conversationId,
            senderId: socket.user!.id,
            text
          },
          include: {
            sender: {
              select: {
                id: true,
                name: true,
                role: true
              }
            }
          }
        });

        // Update conversation timestamp
        await prisma.conversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() }
        });

        // Broadcast message to all participants in the conversation
        chatNamespace.to(`conversation_${conversationId}`).emit('new_message', message);
      } catch (error) {
        socket.emit('error', 'Failed to send message');
      }
    });

    // Handle typing indicators
    socket.on('typing_start', (conversationId: string) => {
      socket.to(`conversation_${conversationId}`).emit('user_typing', {
        userId: socket.user!.id,
        userName: socket.user!.email,
        conversationId
      });
    });

    socket.on('typing_stop', (conversationId: string) => {
      socket.to(`conversation_${conversationId}`).emit('user_stopped_typing', {
        userId: socket.user!.id,
        conversationId
      });
    });

    socket.on('disconnect', () => {
      console.log(`User ${socket.user?.email} disconnected from chat namespace`);
    });
  });
};


