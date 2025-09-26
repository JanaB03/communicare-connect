import { Router, Response } from 'express';
import Joi from 'joi';
import { prisma } from '../config/database';
import { authenticateToken, AuthRequest, requireRole } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();

// Validation schemas
const createLocationSchema = Joi.object({
  latitude: Joi.number().min(-90).max(90).required(),
  longitude: Joi.number().min(-180).max(180).required(),
  type: Joi.string().valid('CHECK_IN', 'EMERGENCY', 'APPOINTMENT', 'OTHER').default('CHECK_IN'),
  description: Joi.string().max(500).optional()
});

const updateLocationSchema = Joi.object({
  latitude: Joi.number().min(-90).max(90).optional(),
  longitude: Joi.number().min(-180).max(180).optional(),
  type: Joi.string().valid('CHECK_IN', 'EMERGENCY', 'APPOINTMENT', 'OTHER').optional(),
  description: Joi.string().max(500).optional()
});

const createCheckInSchema = Joi.object({
  locationId: Joi.string().required(),
  notes: Joi.string().max(1000).optional()
});

// Get user's locations
router.get('/locations', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const locations = await prisma.location.findMany({
      where: {
        userId: req.user!.id
      },
      include: {
        checkIns: {
          orderBy: {
            createdAt: 'desc'
          },
          take: 5
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json({ locations });
  } catch (error) {
    console.error('Get locations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get currently active/shared locations
router.get('/locations/active', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!;
    
    if (user.role === 'CASE_MANAGER') {
      // Staff: Get all active locations from all clients
      const activeLocations = await prisma.location.findMany({
        where: {
          isActive: true,
          user: {
            role: 'CLIENT'
          }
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
        },
        orderBy: {
          updatedAt: 'desc'
        }
      });
      
      res.json({ locations: activeLocations });
    } else {
      // Client: Get their own active locations
      const activeLocations = await prisma.location.findMany({
        where: {
          userId: user.id,
          isActive: true
        },
        orderBy: {
          updatedAt: 'desc'
        }
      });
      
      res.json({ locations: activeLocations });
    }
  } catch (error) {
    console.error('Get active locations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all locations (for case managers)
router.get('/locations/all', authenticateToken, requireRole(['CASE_MANAGER']), async (req: AuthRequest, res: Response) => {
  try {
    const locations = await prisma.location.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true
          }
        },
        checkIns: {
          orderBy: {
            createdAt: 'desc'
          },
          take: 5
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json({ locations });
  } catch (error) {
    console.error('Get all locations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create location
router.post('/locations', authenticateToken, validateRequest(createLocationSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { latitude, longitude, type, description } = req.body;
    const userId = req.user!.id;

    const location = await prisma.location.create({
      data: {
        userId,
        latitude,
        longitude,
        type,
        description
      }
    });

    res.status(201).json({ location });
  } catch (error) {
    console.error('Create location error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Share current location (real-time)
router.post('/locations/share', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { latitude, longitude, isEmergency = false } = req.body;
    const userId = req.user!.id;

    // Check if user already has an active location
    const existingLocation = await prisma.location.findFirst({
      where: {
        userId,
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
          userId,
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

    res.status(201).json({ location });
  } catch (error) {
    console.error('Share location error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update location
router.put('/locations/:locationId', authenticateToken, validateRequest(updateLocationSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { locationId } = req.params;
    const userId = req.user!.id;
    const updateData = req.body;

    // Check if location belongs to user
    const location = await prisma.location.findFirst({
      where: {
        id: locationId,
        userId
      }
    });

    if (!location) {
      return res.status(404).json({ error: 'Location not found' });
    }

    const updatedLocation = await prisma.location.update({
      where: { id: locationId },
      data: updateData
    });

    res.json({ location: updatedLocation });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete location
router.delete('/locations/:locationId', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { locationId } = req.params;
    const userId = req.user!.id;

    // Check if location belongs to user
    const location = await prisma.location.findFirst({
      where: {
        id: locationId,
        userId
      }
    });

    if (!location) {
      return res.status(404).json({ error: 'Location not found' });
    }

    await prisma.location.delete({
      where: { id: locationId }
    });

    res.json({ message: 'Location deleted successfully' });
  } catch (error) {
    console.error('Delete location error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get mobile clinics
router.get('/mobile-clinics', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    // Mock mobile clinic data for downtown San Diego
    const mobileClinics = [
      {
        id: 'clinic-1',
        name: 'Downtown Health Mobile Unit',
        latitude: 32.7157,
        longitude: -117.1611,
        address: 'Broadway & 5th Ave, San Diego, CA',
        services: ['General Health', 'Vaccinations', 'Blood Pressure Check'],
        hours: '9:00 AM - 5:00 PM',
        phone: '(619) 555-0123',
        status: 'active',
        nextVisit: '2024-01-15T10:00:00Z'
      },
      {
        id: 'clinic-2',
        name: 'Community Care Van',
        latitude: 32.7209,
        longitude: -117.1681,
        address: 'Horton Plaza, San Diego, CA',
        services: ['Mental Health', 'Substance Abuse Counseling', 'Referrals'],
        hours: '8:00 AM - 4:00 PM',
        phone: '(619) 555-0456',
        status: 'active',
        nextVisit: '2024-01-16T09:00:00Z'
      },
      {
        id: 'clinic-3',
        name: 'Homeless Outreach Unit',
        latitude: 32.7105,
        longitude: -117.1565,
        address: 'East Village, San Diego, CA',
        services: ['Emergency Care', 'Medication Distribution', 'Shelter Referrals'],
        hours: '24/7',
        phone: '(619) 555-0789',
        status: 'active',
        nextVisit: '2024-01-14T14:00:00Z'
      }
    ];

    res.json({ mobileClinics });
  } catch (error) {
    console.error('Get mobile clinics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get check-ins for a location
router.get('/locations/:locationId/check-ins', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { locationId } = req.params;
    const userId = req.user!.id;

    // Check if location belongs to user or user is case manager
    const location = await prisma.location.findFirst({
      where: {
        id: locationId,
        OR: [
          { userId },
          { user: { role: 'CASE_MANAGER' } }
        ]
      }
    });

    if (!location) {
      return res.status(404).json({ error: 'Location not found' });
    }

    const checkIns = await prisma.checkIn.findMany({
      where: { locationId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json({ checkIns });
  } catch (error) {
    console.error('Get check-ins error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create check-in
router.post('/check-ins', authenticateToken, validateRequest(createCheckInSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { locationId, notes } = req.body;
    const userId = req.user!.id;

    // Check if location exists
    const location = await prisma.location.findUnique({
      where: { id: locationId }
    });

    if (!location) {
      return res.status(404).json({ error: 'Location not found' });
    }

    const checkIn = await prisma.checkIn.create({
      data: {
        userId,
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

    res.status(201).json({ checkIn });
  } catch (error) {
    console.error('Create check-in error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

