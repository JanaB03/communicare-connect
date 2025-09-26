import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useUser } from '@/contexts/UserContext';
import { useSocket } from '@/contexts/SocketContext';
import { chatService, Conversation, Message, User } from '@/services/chatService';
import { messageQueueService, QueuedMessage } from '@/services/messageQueueService';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { 
  Search, 
  Send, 
  Plus, 
  X, 
  Phone, 
  Users, 
  ChevronLeft, 
  MoreVertical,
  MessageCircle,
  Trash,
  UserMinus,
  AlertTriangle,
  Clock,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription 
} from '@/components/ui/dialog';
import MessageBubble from '@/components/chat/MessageBubble';
import TypingIndicator from '@/components/chat/TypingIndicator';
import OnlineStatus from '@/components/chat/OnlineStatus';
import ConversationList from '@/components/chat/ConversationList';
import AIChatBubble from '@/components/chat/AIChatBubble';

interface TypingUser {
  id: string;
  name: string;
}

const ChatPage: React.FC = () => {
  const { user } = useUser();
  const { chatSocket, isConnected } = useSocket();
  
  // State management
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileView, setMobileView] = useState<'contacts' | 'chat'>('contacts');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [queuedMessages, setQueuedMessages] = useState<QueuedMessage[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentPageRef = useRef(1);
  
  // Dialog states
  const [showAddContactDialog, setShowAddContactDialog] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newContactRole, setNewContactRole] = useState<'client' | 'case_manager'>('client');

  // Load conversations on mount
  useEffect(() => {
    const loadConversations = async () => {
      try {
        setIsLoading(true);
        const response = await chatService.getConversations();
        setConversations(response.conversations);
      } catch (error) {
        console.error('Failed to load conversations:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (user) {
      loadConversations();
    }
  }, [user]);

  // Load available users for new conversations
  const loadAvailableUsers = async () => {
    try {
      setIsLoadingUsers(true);
      const response = await chatService.getUsers();
      setAvailableUsers(response.users);
    } catch (error) {
      console.error('Failed to load users:', error);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  // Create new conversation
  const createConversation = async () => {
    if (selectedUsers.length === 0) return;
    
    try {
      const response = await chatService.createConversation({
        participantIds: selectedUsers
      });
      
      // Add new conversation to list
      setConversations(prev => [response.conversation, ...prev]);
      
      // Select the new conversation
      setSelectedConversation(response.conversation);
      
      // Close dialog and reset
      setShowAddContactDialog(false);
      setSelectedUsers([]);
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  // Open dialog and load users
  const openNewConversationDialog = () => {
    setShowAddContactDialog(true);
    loadAvailableUsers();
  };

  // Online/offline listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Load queued messages
  useEffect(() => {
    const loadQueuedMessages = () => {
      const queued = messageQueueService.getQueuedMessages();
      setQueuedMessages(queued);
    };

    loadQueuedMessages();
    
    // Check for queued messages periodically
    const interval = setInterval(loadQueuedMessages, 1000);
    
    return () => clearInterval(interval);
  }, []);

  // Socket event handlers
  useEffect(() => {
    if (!chatSocket || !isConnected) return;
    
    // Listen for new messages
    chatSocket.on('new_message', (message: Message) => {
      setMessages(prev => {
        // Avoid duplicates
        if (prev.find(m => m.id === message.id)) return prev;
        return [...prev, message];
      });
      
      // Update conversation last message
      setConversations(prev => 
        prev.map(conv => 
          conv.id === message.conversationId 
            ? { ...conv, lastMessage: message, updatedAt: message.createdAt }
            : conv
        )
      );
      
      // Scroll to bottom
      setTimeout(() => {
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    });

    // Listen for message deletion
    chatSocket.on('message_deleted', (data: { messageId: string; conversationId: string }) => {
      setMessages(prev => 
        prev.map(msg => 
          msg.id === data.messageId 
            ? { ...msg, isDeleted: true, text: 'This message was deleted' }
            : msg
        )
      );
    });

    // Listen for typing indicators
    chatSocket.on('user_typing', (data: { userId: string; userName: string; conversationId: string }) => {
      if (data.conversationId === selectedConversation?.id && data.userId !== user?.id) {
        setTypingUsers(prev => {
          const exists = prev.find(u => u.id === data.userId);
          if (exists) return prev;
          return [...prev, { id: data.userId, name: data.userName }];
        });
      }
    });

    chatSocket.on('user_stopped_typing', (data: { userId: string; conversationId: string }) => {
      if (data.conversationId === selectedConversation?.id) {
        setTypingUsers(prev => prev.filter(u => u.id !== data.userId));
      }
    });

    // Listen for user online status
    chatSocket.on('user_online', (data: { userId: string }) => {
      setOnlineUsers(prev => new Set([...prev, data.userId]));
    });

    chatSocket.on('user_offline', (data: { userId: string }) => {
      setOnlineUsers(prev => {
        const newSet = new Set(prev);
        newSet.delete(data.userId);
        return newSet;
      });
    });

    // Cleanup listeners
    return () => {
      chatSocket.off('new_message');
      chatSocket.off('message_deleted');
      chatSocket.off('user_typing');
      chatSocket.off('user_stopped_typing');
      chatSocket.off('user_online');
      chatSocket.off('user_offline');
    };
  }, [chatSocket, isConnected, selectedConversation, user]);

  // Load messages when conversation changes
  useEffect(() => {
    const loadMessages = async () => {
      if (!selectedConversation) {
        setMessages([]);
        return;
      }

      try {
        setIsLoading(true);
        currentPageRef.current = 1;
        const response = await chatService.getMessages(selectedConversation.id, 1, 50);
        setMessages(response.messages);
        setHasMoreMessages(response.messages.length === 50);
        
        // Join conversation room
        if (chatSocket) {
          chatSocket.emit('join_conversation', selectedConversation.id);
        }
        
        // Mark messages as read
        const unreadMessages = response.messages.filter(msg => 
          msg.senderId !== user?.id && !msg.isDeleted
        );
        if (unreadMessages.length > 0) {
          await chatService.markMessagesAsRead(
            selectedConversation.id, 
            unreadMessages.map(msg => msg.id)
          );
        }
      } catch (error) {
        console.error('Failed to load messages:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadMessages();
  }, [selectedConversation, chatSocket, user]);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Handle conversation selection
  const handleSelectConversation = useCallback((conversationId: string) => {
    const conversation = conversations.find(c => c.id === conversationId);
    if (conversation) {
      setSelectedConversation(conversation);
    setMobileView('chat');
    }
  }, [conversations]);

  // Handle sending messages
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('handleSendMessage called', { 
      newMessage: newMessage.trim(), 
      selectedConversation: selectedConversation?.id, 
      user: user?.id, 
      isSending,
      isOnline 
    });
    
    if (!newMessage.trim() || !selectedConversation || !user || isSending) {
      console.log('Early return due to validation');
      return;
    }

    const messageText = newMessage.trim();
    setNewMessage('');
    setIsSending(true);

    try {
      if (isOnline) {
        console.log('Sending message online...');
        // Try to send immediately if online
        const response = await chatService.sendMessage({
          conversationId: selectedConversation.id,
          text: messageText
        });
        console.log('Message sent successfully:', response);
      } else {
        console.log('Queueing message offline...');
        // Queue message if offline
        const tempId = await messageQueueService.queueMessage({
          conversationId: selectedConversation.id,
          senderId: user.id,
          text: messageText,
          isDeleted: false
        });
        
        // Add to local state immediately for UI feedback
        const tempMessage: Message = {
          id: tempId,
          conversationId: selectedConversation.id,
          senderId: user.id,
          text: messageText,
          isDeleted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          sender: {
            id: user.id,
            name: user.name,
            role: user.role
          }
        };
        
        setMessages(prev => [...prev, tempMessage]);
      }

      // Stop typing indicator
      if (chatSocket) {
        chatSocket.emit('typing_stop', selectedConversation.id);
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      // Restore message on error
      setNewMessage(messageText);
    } finally {
      setIsSending(false);
    }
  };

  // Handle typing indicator
  const handleTyping = useCallback(() => {
    if (!chatSocket || !selectedConversation) return;

    chatSocket.emit('typing_start', selectedConversation.id);

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set timeout to stop typing
    typingTimeoutRef.current = setTimeout(() => {
      chatSocket.emit('typing_stop', selectedConversation.id);
    }, 1000);
  }, [chatSocket, selectedConversation]);

  // Handle message deletion
  const handleDeleteMessage = async (messageId: string) => {
    try {
      await chatService.deleteMessage(messageId);
      // The socket will handle the real-time update via 'message_deleted' event
    } catch (error) {
      console.error('Failed to delete message:', error);
    }
  };

  // Load more messages (infinite scroll)
  const loadMoreMessages = useCallback(async () => {
    if (!selectedConversation || isLoadingMore || !hasMoreMessages) return;

    try {
      setIsLoadingMore(true);
      const nextPage = currentPageRef.current + 1;
      const response = await chatService.getMessages(selectedConversation.id, nextPage, 50);
      
      setMessages(prev => [...response.messages, ...prev]);
      setHasMoreMessages(response.messages.length === 50);
      currentPageRef.current = nextPage;
    } catch (error) {
      console.error('Failed to load more messages:', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [selectedConversation, isLoadingMore, hasMoreMessages]);

  // Handle scroll for infinite loading
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop } = e.currentTarget;
    if (scrollTop === 0 && hasMoreMessages && !isLoadingMore) {
      loadMoreMessages();
    }
  }, [hasMoreMessages, isLoadingMore, loadMoreMessages]);

  // Filter conversations based on search
  const filteredConversations = conversations.filter(conv => {
    if (!searchTerm) return true;
    
    const otherParticipant = conv.participants.find(p => p.userId !== user?.id)?.user;
    if (!otherParticipant) return false;
    
    return (
      otherParticipant.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (conv.lastMessage?.text && conv.lastMessage.text.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  });

  // Cleanup typing timeout on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  return (
    <div className="pt-16 h-screen flex flex-col">
      <div className="flex-1 flex flex-col md:flex-row pb-16 md:pb-0">
        {/* Conversations Sidebar */}
        <div className={`${mobileView === 'chat' ? 'hidden md:block' : 'block'} w-full md:w-80 md:border-r h-full`}>
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search conversations..." 
                className="pl-8 pr-8" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button 
                  className="absolute right-2 top-2.5" 
                  onClick={() => setSearchTerm('')}
                >
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              )}
            </div>
          </div>
          
          <div className="flex items-center justify-between p-3 border-b">
            <h2 className="font-semibold">Conversations</h2>
            <div className="flex items-center gap-2">
              {/* Connection status indicator */}
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} 
                   title={isConnected ? 'Connected' : 'Disconnected'} />
            <Button 
              size="sm" 
              className="rounded-full h-8 w-8 p-0" 
                onClick={openNewConversationDialog}
            >
              <Plus className="h-4 w-4" />
            </Button>
            </div>
          </div>
          
          <ConversationList
            conversations={filteredConversations}
            selectedConversationId={selectedConversation?.id}
            onSelectConversation={handleSelectConversation}
            onlineUsers={onlineUsers}
          />
          
          {/* AI Assistant in Sidebar */}
          <div className="p-3 border-t">
            <AIChatBubble conversationId={selectedConversation?.id} />
          </div>
        </div>
        
        {/* Chat Area */}
        <div className={`${mobileView === 'contacts' ? 'hidden md:flex' : 'flex'} flex-1 flex-col h-full`}>
          {/* Chat Header */}
          {selectedConversation ? (
            <div className="p-3 border-b flex items-center gap-3">
              <button 
                className="md:hidden" 
                onClick={() => setMobileView('contacts')}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              
              {(() => {
                const otherParticipant = selectedConversation.participants.find(p => p.userId !== user?.id)?.user;
                return (
                  <>
                    <div className="relative">
              <Avatar className="h-10 w-10">
                        <AvatarFallback className={`${otherParticipant?.role === 'case_manager' ? 'bg-purple' : 'bg-orange'} text-white`}>
                          {otherParticipant?.name.substring(0, 2)}
                </AvatarFallback>
              </Avatar>
                      <div className="absolute -bottom-1 -right-1">
                        <OnlineStatus 
                          isOnline={otherParticipant ? onlineUsers.has(otherParticipant.id) : false} 
                          size="sm" 
                        />
                      </div>
                    </div>
              
              <div className="flex-1">
                      <h3 className="font-medium">{otherParticipant?.name}</h3>
                <p className="text-xs text-muted-foreground">
                        {otherParticipant?.role === 'case_manager' ? 'Case Manager' : 'Client'}
                </p>
              </div>
              
              <div className="flex gap-2">
                <Button variant="ghost" size="icon" className="rounded-full">
                  <Phone className="h-5 w-5" />
                </Button>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : (
            <div className="p-3 border-b">
              <h2 className="font-semibold">Select a conversation</h2>
            </div>
          )}
          
          {/* Offline Indicator */}
          {!isOnline && (
            <div className="bg-yellow-100 border-b border-yellow-200 px-4 py-2 text-sm text-yellow-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                <span>You're offline. Messages will be sent when connection is restored.</span>
              </div>
            </div>
          )}
          
          {/* Messages */}
          <ScrollArea 
            className="flex-1 p-4 pb-20 md:pb-4"
            ref={messagesContainerRef}
            onScrollCapture={handleScroll}
          >
            {selectedConversation ? (
              <div className="space-y-4">
                {/* Loading indicator for more messages */}
                {isLoadingMore && (
                  <div className="text-center text-sm text-gray-500 py-2">
                    Loading more messages...
                  </div>
                )}
                
                {/* Messages */}
                {messages.map((message) => {
                  const queuedMessage = queuedMessages.find(qm => qm.id === message.id);
                  return (
                    <MessageBubble
                      key={message.id}
                      message={message}
                      onDelete={handleDeleteMessage}
                      showAvatar={true}
                      queuedMessage={queuedMessage}
                    />
                  );
                })}
                
                {/* Typing indicator */}
                {typingUsers.length > 0 && (
                  <TypingIndicator users={typingUsers} />
                )}
                
                <div ref={messagesEndRef} />
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground p-4">
                <Users className="h-12 w-12 mb-4" />
                <p className="text-center mb-6">Select a conversation or start a new one</p>
                
                {/* AI Chat Assistant */}
                <div className="w-full max-w-md">
                  <AIChatBubble />
                </div>
              </div>
            )}
          </ScrollArea>
          
          {/* Message Input */}
          {selectedConversation && (
            <div className="p-3 flex gap-2 border-t bg-white fixed bottom-16 left-0 right-0 z-10 md:relative md:bottom-auto md:left-auto md:right-auto">
              <form onSubmit={handleSendMessage} className="flex gap-2 w-full">
              <Input
                value={newMessage}
                onChange={(e) => {
                  console.log('Message input changed:', e.target.value);
                  setNewMessage(e.target.value);
                  handleTyping();
                }}
                onKeyDown={(e) => {
                  console.log('Key pressed:', e.key);
                  if (e.key === 'Enter') {
                    console.log('Enter pressed, submitting form');
                  }
                }}
                placeholder="Type your message..."
                className="flex-1"
                disabled={isSending}
              />
                <Button 
                  type="submit" 
                  size="icon" 
                  disabled={!newMessage.trim() || isSending}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>
      
      {/* New Conversation Dialog */}
      <Dialog open={showAddContactDialog} onOpenChange={setShowAddContactDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Start New Conversation</DialogTitle>
            <DialogDescription>
              Select users to start a conversation with
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {isLoadingUsers ? (
              <div className="text-center py-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-orange mx-auto"></div>
                <p className="text-sm text-gray-500 mt-2">Loading users...</p>
              </div>
            ) : availableUsers.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-gray-500">No other users available</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {availableUsers.map((user) => (
                  <div
                    key={user.id}
                    className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                      selectedUsers.includes(user.id)
                        ? 'bg-orange/10 border border-orange/20'
                        : 'hover:bg-gray-50'
                    }`}
                    onClick={() => {
                      if (selectedUsers.includes(user.id)) {
                        setSelectedUsers(prev => prev.filter(id => id !== user.id));
                      } else {
                        setSelectedUsers(prev => [...prev, user.id]);
                      }
                    }}
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>
                        {user.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{user.name}</p>
                      <p className="text-xs text-gray-500">{user.email}</p>
                      <p className="text-xs text-gray-400 capitalize">{user.role.toLowerCase().replace('_', ' ')}</p>
                    </div>
                    {selectedUsers.includes(user.id) && (
                      <div className="w-4 h-4 bg-orange rounded-full flex items-center justify-center">
                        <div className="w-2 h-2 bg-white rounded-full"></div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowAddContactDialog(false);
                setSelectedUsers([]);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={createConversation}
              disabled={selectedUsers.length === 0}
              className="bg-orange hover:bg-orange/90"
            >
              Start Conversation ({selectedUsers.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ChatPage;