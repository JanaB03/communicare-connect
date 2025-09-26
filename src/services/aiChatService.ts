import apiClient from '@/lib/api';

export interface AIChatRequest {
  message: string;
  conversationId?: string;
}

export interface AIChatResponse {
  message: string;
  timestamp: string;
}

class AIChatService {
  async sendMessage(data: AIChatRequest): Promise<AIChatResponse> {
    const response = await apiClient.post('/chat/ai-chat', data);
    return response.data;
  }
}

export const aiChatService = new AIChatService();
export default aiChatService;


