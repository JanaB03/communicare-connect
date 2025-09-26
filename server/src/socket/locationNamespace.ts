import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../config/database';

export interface AuthenticatedSocket extends Socket {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

export const setupLocationNamespace = (io: SocketIOServer) => {
  const locationNamespace = io.of('/locations');

  locationNamespace.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error'));
      }

      const decoded = jwt.verify(token, config.jwtSecret) as any;
      
      // Verify user exists
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, email: true, role: true }
      });

      if (!user) {
        return next(new Error('User not found'));
      }

      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  locationNamespace.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`User ${socket.user?.email} connected to locations namespace`);

    // Join user-specific room for location updates
    socket.join(`user_${socket.user!.id}`);

    // Case managers can join a general room to receive all location updates
    if (socket.user!.role === 'CASE_MANAGER') {
      socket.join('case_managers');
    }

    // Handle real-time location sharing
    socket.on('share-location', async (data: {
      latitude: number;
      longitude: number;
      isEmergency?: boolean;
    }) => {
      try {
        const { latitude, longitude, isEmergency = false } = data;

        // Check if user already has an active location
        const existingLocation = await prisma.location.findFirst({
          where: {
            userId: socket.user!.id,
            isActive: true
          }
        });

        let location;
        if (existingLocation) {
          // Update existing active location
          location = await prisma.location.update({
            where: { id: existingLocation.id },
            data: {
              latitude,
              longitude,
              type: isEmergency ? 'EMERGENCY' : 'CHECK_IN',
              isActive: true,
              updatedAt: new Date()
            },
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
          });
        } else {
          // Create new active location
          location = await prisma.location.create({
            data: {
              userId: socket.user!.id,
              latitude,
              longitude,
              type: isEmergency ? 'EMERGENCY' : 'CHECK_IN',
              isActive: true,
              description: isEmergency ? 'Emergency location shared' : 'Current location shared'
            },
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
          });
        }

        // Broadcast to case managers
        locationNamespace.to('case_managers').emit('location-update', {
          ...location,
          timestamp: new Date().toISOString()
        });

        // Send confirmation to user
        socket.emit('location-shared', location);
      } catch (error) {
        console.error('Share location error:', error);
        socket.emit('error', 'Failed to share location');
      }
    });

    // Handle location updates
    socket.on('location_update', async (data: {
      latitude: number;
      longitude: number;
      type: 'CHECK_IN' | 'EMERGENCY' | 'APPOINTMENT' | 'OTHER';
      description?: string;
    }) => {
      try {
        const { latitude, longitude, type, description } = data;

        // Create location record
        const location = await prisma.location.create({
          data: {
            userId: socket.user!.id,
            latitude,
            longitude,
            type,
            description
          },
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
        });

        // Broadcast to case managers
        locationNamespace.to('case_managers').emit('new_location', location);

        // Send confirmation to user
        socket.emit('location_updated', location);
      } catch (error) {
        socket.emit('error', 'Failed to update location');
      }
    });

    // Handle emergency alerts
    socket.on('emergency_alert', async (data: {
      latitude: number;
      longitude: number;
      description?: string;
    }) => {
      try {
        const { latitude, longitude, description } = data;

        // Create emergency location
        const location = await prisma.location.create({
          data: {
            userId: socket.user!.id,
            latitude,
            longitude,
            type: 'EMERGENCY',
            description: description || 'Emergency alert'
          },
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
        });

        // Broadcast emergency to all case managers immediately
        locationNamespace.to('case_managers').emit('emergency_alert', {
          ...location,
          priority: 'HIGH',
          timestamp: new Date().toISOString()
        });

        // Send confirmation to user
        socket.emit('emergency_sent', location);
      } catch (error) {
        socket.emit('error', 'Failed to send emergency alert');
      }
    });

    // Handle check-in updates
    socket.on('check_in', async (data: {
      locationId: string;
      notes?: string;
    }) => {
      try {
        const { locationId, notes } = data;

        // Verify location exists and belongs to user
        const location = await prisma.location.findFirst({
          where: {
            id: locationId,
            userId: socket.user!.id
          }
        });

        if (!location) {
          socket.emit('error', 'Location not found');
          return;
        }

        // Create check-in
        const checkIn = await prisma.checkIn.create({
          data: {
            userId: socket.user!.id,
            locationId,
            notes
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            location: true
          }
        });

        // Broadcast to case managers
        locationNamespace.to('case_managers').emit('new_check_in', checkIn);

        // Send confirmation to user
        socket.emit('check_in_confirmed', checkIn);
      } catch (error) {
        socket.emit('error', 'Failed to create check-in');
      }
    });

    // Handle location sharing requests
    socket.on('request_location_share', (targetUserId: string) => {
      // Forward request to target user
      locationNamespace.to(`user_${targetUserId}`).emit('location_share_request', {
        fromUserId: socket.user!.id,
        fromUserName: socket.user!.email,
        timestamp: new Date().toISOString()
      });
    });

    // Handle location share response
    socket.on('location_share_response', (data: {
      targetUserId: string;
      accepted: boolean;
      location?: {
        latitude: number;
        longitude: number;
        timestamp: string;
      };
    }) => {
      const { targetUserId, accepted, location } = data;

      locationNamespace.to(`user_${targetUserId}`).emit('location_share_response', {
        fromUserId: socket.user!.id,
        accepted,
        location,
        timestamp: new Date().toISOString()
      });
    });

    // Track client online status
    socket.on('client-online', () => {
      console.log(`Client ${socket.user?.email} is now online`);
      locationNamespace.to('case_managers').emit('client-online', {
        userId: socket.user!.id,
        userName: socket.user!.email,
        timestamp: new Date().toISOString()
      });
    });

    socket.on('disconnect', () => {
      console.log(`User ${socket.user?.email} disconnected from locations namespace`);
      
      // Notify case managers that client went offline
      if (socket.user!.role === 'CLIENT') {
        locationNamespace.to('case_managers').emit('client-offline', {
          userId: socket.user!.id,
          userName: socket.user!.email,
          timestamp: new Date().toISOString()
        });
      }
    });
  });
};

