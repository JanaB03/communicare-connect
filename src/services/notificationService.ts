export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  requireInteraction?: boolean;
  silent?: boolean;
}

export interface PermissionState {
  permission: NotificationPermission;
  isSupported: boolean;
  isBlocked: boolean;
  canRequest: boolean;
}

class NotificationService {
  private permission: NotificationPermission = 'default';
  private isSupported: boolean = false;
  private lastRequestTime: number = 0;
  private readonly REQUEST_COOLDOWN = 30000; // 30 seconds

  constructor() {
    this.isSupported = 'Notification' in window;
    this.permission = this.isSupported ? Notification.permission : 'denied';
  }

  getPermissionState(): PermissionState {
    return {
      permission: this.permission,
      isSupported: this.isSupported,
      isBlocked: this.permission === 'denied',
      canRequest: this.canRequestPermission()
    };
  }

  private canRequestPermission(): boolean {
    if (!this.isSupported) return false;
    if (this.permission === 'granted') return false;
    
    // Implement cooldown to prevent spam requests
    const now = Date.now();
    return (now - this.lastRequestTime) > this.REQUEST_COOLDOWN;
  }

  async requestPermission(): Promise<{ granted: boolean; reason?: string }> {
    if (!this.isSupported) {
      return { granted: false, reason: 'Notifications are not supported in this browser' };
    }

    if (this.permission === 'granted') {
      return { granted: true };
    }

    if (!this.canRequestPermission()) {
      const remainingTime = Math.ceil((this.REQUEST_COOLDOWN - (Date.now() - this.lastRequestTime)) / 1000);
      return { 
        granted: false, 
        reason: `Please wait ${remainingTime} seconds before requesting again` 
      };
    }

    try {
      this.lastRequestTime = Date.now();
      this.permission = await Notification.requestPermission();
      
      if (this.permission === 'denied') {
        return { 
          granted: false, 
          reason: 'Permission denied. You can reset this in your browser settings by clicking the lock icon next to the URL.' 
        };
      }
      
      return { granted: this.permission === 'granted' };
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return { 
        granted: false, 
        reason: 'An error occurred while requesting permission' 
      };
    }
  }

  async showNotification(options: NotificationOptions): Promise<void> {
    if (!this.isSupported || this.permission !== 'granted') {
      // Fallback to console log
      console.log('Notification:', options.title, options.body);
      return;
    }

    try {
      const notification = new Notification(options.title, {
        body: options.body,
        icon: options.icon || '/favicon.ico',
        badge: options.badge || '/favicon.ico',
        tag: options.tag,
        requireInteraction: options.requireInteraction || false,
        silent: options.silent || false,
      });

      // Auto-close after 5 seconds
      setTimeout(() => {
        notification.close();
      }, 5000);

      // Handle click
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    } catch (error) {
      console.error('Error showing notification:', error);
    }
  }

  async showMessageNotification(message: {
    senderName: string;
    text: string;
    conversationId: string;
  }): Promise<void> {
    await this.showNotification({
      title: `New message from ${message.senderName}`,
      body: message.text.length > 100 ? message.text.substring(0, 100) + '...' : message.text,
      tag: `message-${message.conversationId}`,
      requireInteraction: false,
    });
  }

  async showEmergencyNotification(location: {
    userName: string;
    description?: string;
  }): Promise<void> {
    await this.showNotification({
      title: '🚨 Emergency Alert',
      body: `${location.userName} has sent an emergency alert${location.description ? `: ${location.description}` : ''}`,
      tag: 'emergency',
      requireInteraction: true,
    });
  }

  async showCheckInNotification(checkIn: {
    userName: string;
    location: string;
  }): Promise<void> {
    await this.showNotification({
      title: 'Check-in Update',
      body: `${checkIn.userName} checked in at ${checkIn.location}`,
      tag: 'checkin',
      requireInteraction: false,
    });
  }

  isPermissionGranted(): boolean {
    return this.permission === 'granted';
  }

  isSupportedInBrowser(): boolean {
    return this.isSupported;
  }

  refreshPermissionState(): void {
    if (this.isSupported) {
      this.permission = Notification.permission;
    }
  }
}

export const notificationService = new NotificationService();
export default notificationService;
