import apiClient from '@/lib/api';

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  sender: {
    id: string;
    name: string;
    role: string;
  };
}

export interface Conversation {
  id: string;
  createdAt: string;
  updatedAt: string;
  participants: Array<{
    userId: string;
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
    };
  }>;
  messages: Message[];
  lastMessage?: Message;
  unreadCount?: number;
}

export interface CreateConversationData {
  participantIds: string[];
}

export interface SendMessageData {
  conversationId: string;
  text: string;
}

export interface MessageResponse {
  message: Message;
}

export interface ConversationsResponse {
  conversations: Conversation[];
}

export interface MessagesResponse {
  messages: Message[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export interface UsersResponse {
  users: User[];
}

class ChatService {
  // Get all users (for creating conversations)
  async getUsers(): Promise<UsersResponse> {
    const response = await apiClient.get('/chat/users');
    return response.data;
  }

  // Get all conversations for the current user
  async getConversations(): Promise<ConversationsResponse> {
    const response = await apiClient.get('/chat/conversations');
    return response.data;
  }

  // Create a new conversation
  async createConversation(data: CreateConversationData): Promise<{ conversation: Conversation }> {
    const response = await apiClient.post('/chat/conversations', data);
    return response.data;
  }

  // Get messages for a specific conversation
  async getMessages(conversationId: string, page: number = 1, limit: number = 50): Promise<MessagesResponse> {
    const response = await apiClient.get(`/chat/conversations/${conversationId}/messages`, {
      params: { page, limit }
    });
    return response.data;
  }

  // Send a new message
  async sendMessage(data: SendMessageData): Promise<MessageResponse> {
    const response = await apiClient.post('/chat/messages', data);
    return response.data;
  }

  // Delete a message
  async deleteMessage(messageId: string): Promise<{ message: string }> {
    const response = await apiClient.delete(`/chat/messages/${messageId}`);
    return response.data;
  }

  // Mark messages as read
  async markMessagesAsRead(conversationId: string, messageIds: string[]): Promise<void> {
    await apiClient.post(`/chat/conversations/${conversationId}/mark-read`, {
      messageIds
    });
  }

  // Get conversation by ID
  async getConversation(conversationId: string): Promise<{ conversation: Conversation }> {
    const response = await apiClient.get(`/chat/conversations/${conversationId}`);
    return response.data;
  }

  // Add participant to conversation
  async addParticipant(conversationId: string, userId: string): Promise<void> {
    await apiClient.post(`/chat/conversations/${conversationId}/participants`, {
      userId
    });
  }

  // Remove participant from conversation
  async removeParticipant(conversationId: string, userId: string): Promise<void> {
    await apiClient.delete(`/chat/conversations/${conversationId}/participants/${userId}`);
  }
}

export const chatService = new ChatService();
export default chatService;

