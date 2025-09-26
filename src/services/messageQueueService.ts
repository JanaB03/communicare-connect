import { Message } from '@/services/chatService';
import { chatService } from '@/services/chatService';

export interface QueuedMessage extends Message {
  status: 'pending' | 'sending' | 'sent' | 'failed';
  retryCount: number;
  queuedAt: string;
}

class MessageQueueService {
  private queue: QueuedMessage[] = [];
  private isOnline: boolean = navigator.onLine;
  private retryInterval: NodeJS.Timeout | null = null;
  private maxRetries: number = 3;
  private retryDelay: number = 5000; // 5 seconds

  constructor() {
    this.loadQueueFromStorage();
    this.setupOnlineOfflineListeners();
    this.startRetryProcess();
  }

  private setupOnlineOfflineListeners() {
    window.addEventListener('online', () => {
      this.isOnline = true;
      this.processQueue();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
    });
  }

  private loadQueueFromStorage() {
    try {
      const stored = localStorage.getItem('communicare_message_queue');
      if (stored) {
        this.queue = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load message queue from storage:', error);
      this.queue = [];
    }
  }

  private saveQueueToStorage() {
    try {
      localStorage.setItem('communicare_message_queue', JSON.stringify(this.queue));
    } catch (error) {
      console.error('Failed to save message queue to storage:', error);
    }
  }

  private startRetryProcess() {
    this.retryInterval = setInterval(() => {
      if (this.isOnline && this.queue.length > 0) {
        this.processQueue();
      }
    }, this.retryDelay);
  }

  private async processQueue() {
    const pendingMessages = this.queue.filter(msg => 
      msg.status === 'pending' || msg.status === 'failed'
    );

    for (const message of pendingMessages) {
      if (message.retryCount >= this.maxRetries) {
        // Mark as permanently failed
        message.status = 'failed';
        continue;
      }

      try {
        message.status = 'sending';
        message.retryCount++;
        this.saveQueueToStorage();

        await chatService.sendMessage({
          conversationId: message.conversationId,
          text: message.text
        });

        // Remove from queue on success
        this.queue = this.queue.filter(msg => msg.id !== message.id);
        this.saveQueueToStorage();
      } catch (error) {
        console.error('Failed to send queued message:', error);
        message.status = 'failed';
        this.saveQueueToStorage();
      }
    }
  }

  async queueMessage(message: Omit<Message, 'id' | 'createdAt' | 'updatedAt' | 'sender'>): Promise<string> {
    const queuedMessage: QueuedMessage = {
      ...message,
      id: `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sender: {
        id: message.senderId,
        name: 'You', // Will be updated when message is sent
        role: 'client'
      },
      status: 'pending',
      retryCount: 0,
      queuedAt: new Date().toISOString()
    };

    this.queue.push(queuedMessage);
    this.saveQueueToStorage();

    // Try to send immediately if online
    if (this.isOnline) {
      this.processQueue();
    }

    return queuedMessage.id;
  }

  getQueuedMessages(): QueuedMessage[] {
    return [...this.queue];
  }

  getQueuedMessage(id: string): QueuedMessage | undefined {
    return this.queue.find(msg => msg.id === id);
  }

  removeQueuedMessage(id: string): void {
    this.queue = this.queue.filter(msg => msg.id !== id);
    this.saveQueueToStorage();
  }

  updateMessageStatus(id: string, status: QueuedMessage['status']): void {
    const message = this.queue.find(msg => msg.id === id);
    if (message) {
      message.status = status;
      this.saveQueueToStorage();
    }
  }

  clearQueue(): void {
    this.queue = [];
    this.saveQueueToStorage();
  }

  destroy() {
    if (this.retryInterval) {
      clearInterval(this.retryInterval);
    }
  }
}

export const messageQueueService = new MessageQueueService();
export default messageQueueService;




