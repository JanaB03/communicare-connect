import { useEffect, useRef, useCallback } from 'react';
import { useSocket } from '@/contexts/SocketContext';
import { useUser } from '@/contexts/UserContext';

export interface LocationData {
  latitude: number;
  longitude: number;
  isEmergency?: boolean;
}

export interface LocationUpdate {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  type: 'CHECK_IN' | 'EMERGENCY' | 'APPOINTMENT' | 'OTHER';
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  timestamp?: string;
}

export interface ClientStatus {
  userId: string;
  userName: string;
  timestamp: string;
}

export const useLocationSocket = () => {
  const { locationSocket, isConnected } = useSocket();
  const { user } = useUser();
  const locationWatchId = useRef<number | null>(null);
  const isSharingLocation = useRef(false);

  // Share current location
  const shareLocation = useCallback(async (isEmergency = false) => {
    if (!locationSocket || !user || user.role !== 'CLIENT') return;

    try {
      const position = await getCurrentPosition();
      const locationData: LocationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        isEmergency
      };

      locationSocket.emit('share-location', locationData);
      console.log('Location shared:', locationData);
    } catch (error) {
      console.error('Failed to share location:', error);
    }
  }, [locationSocket, user]);

  // Start continuous location sharing
  const startLocationSharing = useCallback(() => {
    if (!locationSocket || !user || user.role !== 'CLIENT' || isSharingLocation.current) return;

    isSharingLocation.current = true;
    
    // Notify that client is online
    locationSocket.emit('client-online');

    // Start watching position
    locationWatchId.current = navigator.geolocation.watchPosition(
      (position) => {
        const locationData: LocationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          isEmergency: false
        };

        locationSocket.emit('share-location', locationData);
      },
      (error) => {
        console.error('Location watch error:', error);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000 // Update every 30 seconds
      }
    );

    console.log('Started location sharing');
  }, [locationSocket, user]);

  // Stop location sharing
  const stopLocationSharing = useCallback(() => {
    if (locationWatchId.current) {
      navigator.geolocation.clearWatch(locationWatchId.current);
      locationWatchId.current = null;
    }
    isSharingLocation.current = false;
    console.log('Stopped location sharing');
  }, []);

  // Get current position with promise
  const getCurrentPosition = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        resolve,
        reject,
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000
        }
      );
    });
  };

  // Request location permission
  const requestLocationPermission = useCallback(async (): Promise<boolean> => {
    if (!navigator.geolocation) {
      console.error('Geolocation is not supported');
      return false;
    }

    try {
      await getCurrentPosition();
      return true;
    } catch (error) {
      console.error('Location permission denied:', error);
      return false;
    }
  }, []);

  // Emergency location share
  const shareEmergencyLocation = useCallback(async () => {
    if (!locationSocket || !user) return;

    try {
      const position = await getCurrentPosition();
      const locationData: LocationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        isEmergency: true
      };

      locationSocket.emit('share-location', locationData);
      console.log('Emergency location shared:', locationData);
    } catch (error) {
      console.error('Failed to share emergency location:', error);
    }
  }, [locationSocket, user]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopLocationSharing();
    };
  }, [stopLocationSharing]);

  return {
    shareLocation,
    startLocationSharing,
    stopLocationSharing,
    shareEmergencyLocation,
    requestLocationPermission,
    isSharingLocation: isSharingLocation.current,
    isConnected
  };
};
