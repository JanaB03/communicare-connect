import { GoogleGenerativeAI } from '@google/generative-ai';

class GeminiService {
  private genAI: GoogleGenerativeAI | null = null;
  private model: any = null;

  constructor() {
    this.initialize();
  }

  private initialize() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('GEMINI_API_KEY not found in environment variables. AI chatbot will be disabled.');
      return;
    }

    try {
      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      console.log('✅ Gemini AI initialized successfully');
    } catch (error) {
      console.error('❌ Error initializing Gemini AI:', error);
    }
  }

  async generateResponse(userMessage: string, conversationHistory?: Array<{role: string, content: string}>): Promise<string> {
    if (!this.model) {
      return "AI chatbot is currently unavailable. Please check the configuration.";
    }

    try {
      // Create a context-aware prompt for healthcare/social services
      const systemPrompt = `You are an AI assistant for Communicare, a healthcare and social services communication platform. 
      
Your role is to help users with:
- General healthcare questions and guidance
- Information about social services and resources
- Basic medical advice (but always recommend consulting healthcare professionals for serious concerns)
- Support and encouragement for users dealing with health or social challenges

Guidelines:
- Always be empathetic, professional, and helpful
- For serious medical concerns, advise users to consult healthcare professionals
- Provide accurate, evidence-based information when possible
- Be supportive and non-judgmental
- If you don't know something, say so rather than guessing
- Keep responses concise but informative
- Remember this is for a healthcare communication platform, so maintain appropriate tone

Respond to the user's message in a helpful and professional manner.`;

      // Build the conversation history for context
      let prompt = systemPrompt + '\n\n';
      
      if (conversationHistory && conversationHistory.length > 0) {
        prompt += 'Previous conversation context:\n';
        conversationHistory.slice(-10).forEach(msg => {
          prompt += `${msg.role}: ${msg.content}\n`;
        });
        prompt += '\n';
      }
      
      prompt += `User: ${userMessage}\n\nAssistant:`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      return text.trim();
    } catch (error) {
      console.error('Error generating Gemini response:', error);
      return "I'm sorry, I'm having trouble processing your request right now. Please try again later.";
    }
  }

  isAvailable(): boolean {
    if (!this.model) {
      this.initialize();
    }
    return !!this.model;
  }
}

export const geminiService = new GeminiService();
export default geminiService;
