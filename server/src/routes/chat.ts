import { Router, Response } from 'express';
import Joi from 'joi';
import { prisma } from '../config/database';
import { authenticateToken, AuthRequest, requireRole } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { geminiService } from '../services/geminiService';

const router = Router();

// Validation schemas
const createConversationSchema = Joi.object({
  participantIds: Joi.array().items(Joi.string()).min(1).required()
});

const sendMessageSchema = Joi.object({
  conversationId: Joi.string().required(),
  text: Joi.string().min(1).max(1000).required()
});

// Get all users (for creating conversations)
router.get('/users', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      where: {
        id: {
          not: req.user!.id // Exclude current user
        }
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true
      },
      orderBy: {
        name: 'asc'
      }
    });

    res.json({ users });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's conversations
router.get('/conversations', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const conversations = await prisma.conversation.findMany({
      where: {
        participants: {
          some: {
            userId: req.user!.id
          }
        }
      },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true
              }
            }
          }
        },
        messages: {
          take: 1,
          orderBy: {
            createdAt: 'desc'
          },
          include: {
            sender: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        updatedAt: 'desc'
      }
    });

    res.json({ conversations });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new conversation
router.post('/conversations', authenticateToken, validateRequest(createConversationSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { participantIds } = req.body;
    const userId = req.user!.id;

    // Add current user to participants
    const allParticipants = [...participantIds, userId];

    // Check if all participants exist
    const users = await prisma.user.findMany({
      where: {
        id: {
          in: allParticipants
        }
      }
    });

    if (users.length !== allParticipants.length) {
      return res.status(400).json({ error: 'One or more participants not found' });
    }

    // Create conversation
    const conversation = await prisma.conversation.create({
      data: {
        participants: {
          create: allParticipants.map(id => ({
            userId: id
          }))
        }
      },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true
              }
            }
          }
        }
      }
    });

    res.status(201).json({ conversation });
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get messages for a conversation
router.get('/conversations/:conversationId/messages', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user!.id;

    // Check if user is participant
    const participant = await prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId
        }
      }
    });

    if (!participant) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const messages = await prisma.message.findMany({
      where: {
        conversationId,
        isDeleted: false
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            role: true
          }
        }
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    res.json({ messages });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Send message
router.post('/messages', authenticateToken, validateRequest(sendMessageSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId, text } = req.body;
    const userId = req.user!.id;

    // Check if user is participant
    const participant = await prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId
        }
      }
    });

    if (!participant) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const message = await prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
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

    res.status(201).json({ message });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete message
router.delete('/messages/:messageId', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { messageId } = req.params;
    const userId = req.user!.id;

    const message = await prisma.message.findUnique({
      where: { id: messageId }
    });

    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }

    if (message.senderId !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await prisma.message.update({
      where: { id: messageId },
      data: { isDeleted: true }
    });

    res.json({ message: 'Message deleted successfully' });
  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// AI Chatbot endpoint
const aiChatSchema = Joi.object({
  message: Joi.string().min(1).max(1000).required(),
  conversationId: Joi.string().optional()
});

router.post('/ai-chat', authenticateToken, validateRequest(aiChatSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { message, conversationId } = req.body;
    const userId = req.user!.id;

    // Check if Gemini service is available
    if (!geminiService.isAvailable()) {
      return res.status(503).json({ 
        error: 'AI chatbot is currently unavailable. Please check the configuration.' 
      });
    }

    // Get recent conversation history if conversationId is provided
    let conversationHistory: Array<{role: string, content: string}> = [];
    
    if (conversationId) {
      // Verify user has access to this conversation
      const participant = await prisma.conversationParticipant.findUnique({
        where: {
          conversationId_userId: {
            conversationId,
            userId
          }
        }
      });

      if (participant) {
        // Get recent messages from this conversation for context
        const recentMessages = await prisma.message.findMany({
          where: {
            conversationId,
            isDeleted: false
          },
          include: {
            sender: {
              select: {
                id: true,
                name: true,
                role: true
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          },
          take: 10
        });

        // Convert to conversation history format
        conversationHistory = recentMessages
          .reverse()
          .map(msg => ({
            role: msg.sender.id === userId ? 'user' : 'assistant',
            content: msg.text
          }));
      }
    }

    // Generate AI response
    const aiResponse = await geminiService.generateResponse(message, conversationHistory);

    res.json({ 
      message: aiResponse,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('AI chat error:', error);
    res.status(500).json({ error: 'Failed to generate AI response' });
  }
});

export default router;

