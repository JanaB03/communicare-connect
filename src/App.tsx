import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { UserProvider, useUser } from '@/contexts/UserContext';
import { SocketProvider } from '@/contexts/SocketContext';
import { MapProvider } from '@/contexts/MapContext';
import { ToastProvider } from '@/components/ui/ToastProvider';
import ProtectedRoute from '@/components/ProtectedRoute';
import NavBar from '@/components/NavBar';
import HomePage from '@/pages/HomePage';
import MapPage from '@/pages/MapPage';
import LoginPage from '@/pages/LoginPage';
import ChatPage from '@/pages/ChatPage';
import ResourcesPage from '@/pages/ResourcesPage';
import SettingsPage from '@/pages/SettingsPage';
import StaffMapPage from '@/pages/StaffMapPage';
import { useNotifications } from '@/hooks/useNotifications';

// Placeholder component
const CheckInPage = () => <div className="flex-1 p-4">Check In Page</div>;

// Layout wrapper for protected routes
const ProtectedLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <>
      <NavBar />
      <div className="pt-16 pb-16 md:pb-0 min-h-screen">
        {children}
      </div>
    </>
  );
};

// Simple loading component
const LoadingScreen = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange mx-auto mb-4"></div>
      <p className="text-gray-600">Loading CommuniCare Connect...</p>
    </div>
  </div>
);

// Layout with all providers
const AppWithProviders = () => {
  const { user, isLoading } = useUser();
  
  // Initialize notifications (with error handling)
  try {
    useNotifications();
  } catch (error) {
    console.warn('Notifications initialization failed:', error);
  }
  
  // Set page title
  useEffect(() => {
    document.title = 'CommuniCare Connect';
  }, []);

  // Show loading screen while user context is initializing
  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <MapProvider>
      <ToastProvider>
        <div className="flex flex-col min-h-screen">
          <Routes>
            <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage />} />
            
            <Route 
              path="/" 
              element={
                <ProtectedRoute>
                  <ProtectedLayout>
                    <HomePage />
                  </ProtectedLayout>
                </ProtectedRoute>
              } 
            />
            
            <Route 
              path="/map" 
              element={
                <ProtectedRoute>
                  <ProtectedLayout>
                    <MapPage />
                  </ProtectedLayout>
                </ProtectedRoute>
              } 
            />
            
            <Route 
              path="/staff-map" 
              element={
                <ProtectedRoute requiredRole="case_manager">
                  <ProtectedLayout>
                    <StaffMapPage />
                  </ProtectedLayout>
                </ProtectedRoute>
              } 
            />
            
            <Route 
              path="/chat" 
              element={
                <ProtectedRoute>
                  <ProtectedLayout>
                    <ChatPage />
                  </ProtectedLayout>
                </ProtectedRoute>
              } 
            />
            
            <Route 
              path="/resources" 
              element={
                <ProtectedRoute>
                  <ProtectedLayout>
                    <ResourcesPage />
                  </ProtectedLayout>
                </ProtectedRoute>
              } 
            />
            
            <Route 
              path="/settings" 
              element={
                <ProtectedRoute>
                  <ProtectedLayout>
                    <SettingsPage />
                  </ProtectedLayout>
                </ProtectedRoute>
              } 
            />
            
            <Route 
              path="/check-in" 
              element={
                <ProtectedRoute>
                  <ProtectedLayout>
                    <CheckInPage />
                  </ProtectedLayout>
                </ProtectedRoute>
              } 
            />
            
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </ToastProvider>
    </MapProvider>
  );
};

function App() {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true
      }}
    >
      <UserProvider>
        <SocketProvider>
          <AppWithProviders />
        </SocketProvider>
      </UserProvider>
    </BrowserRouter>
  );
}

export default App;