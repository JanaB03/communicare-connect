import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, UserContextType } from '@/types/userTypes';
import { authAPI, setTokens, clearTokens, getAccessToken, getRefreshToken } from '@/lib/api';

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if user is already logged in (from tokens)
    const initializeAuth = async () => {
      // Set loading to false immediately to show the app
      setIsLoading(false);
      
      try {
        const accessToken = getAccessToken();
        const refreshToken = getRefreshToken();
        
        if (accessToken && refreshToken) {
          // Try to get current user info in background (non-blocking)
          try {
            const response = await Promise.race([
              authAPI.getCurrentUser(),
              new Promise((_, reject) => 
                setTimeout(() => reject(new Error('Timeout')), 2000)
              )
            ]);
            setUser(response.user);
          } catch (error) {
            console.warn('Auth check failed, clearing tokens:', error);
            clearTokens();
          }
        }
      } catch (error) {
        console.warn('Auth initialization error:', error);
        clearTokens();
      }
    };

    initializeAuth();
  }, []);

  const signIn = async (email: string, password: string): Promise<void> => {
    setIsLoading(true);
    
    try {
      const response = await authAPI.login(email, password);
      
      // Store tokens
      setTokens(response.accessToken, response.refreshToken);
      
      // Set user
      setUser(response.user);
    } catch (error) {
      console.error('Sign in error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithAccessCode = async (accessCode: string): Promise<void> => {
    setIsLoading(true);
    
    try {
      // For demo purposes, validate access code and create a mock session
      if (accessCode === '123456') {
        const mockUser: User = {
          id: 'demo-client-1',
          name: 'Demo Client',
          email: 'client@demo.com',
          role: 'client',
        };
        
        // Set mock tokens for demo
        setTokens('demo-access-token', 'demo-refresh-token');
        setUser(mockUser);
      } else {
        throw new Error('Invalid access code');
      }
    } catch (error) {
      console.error('Access code sign in error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = async (): Promise<void> => {
    try {
      // Call logout API if we have tokens
      const accessToken = getAccessToken();
      if (accessToken) {
        await authAPI.logout();
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Clear tokens and user regardless of API call success
      clearTokens();
      setUser(null);
    }
  };

  return (
    <UserContext.Provider value={{ user, isLoading, signIn, signOut, signInWithAccessCode }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = (): UserContextType => {
  const context = useContext(UserContext);
  
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  
  return context;
};