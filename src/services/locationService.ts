import apiClient from '@/lib/api';

export interface Location {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  type: 'CHECK_IN' | 'EMERGENCY' | 'APPOINTMENT' | 'OTHER';
  description?: string;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  checkIns?: CheckIn[];
}

export interface CheckIn {
  id: string;
  userId: string;
  locationId: string;
  notes?: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  location?: Location;
}

export interface MobileClinic {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address: string;
  services: string[];
  hours: string;
  phone: string;
  status: 'active' | 'inactive';
  nextVisit: string;
}

export interface CreateLocationData {
  latitude: number;
  longitude: number;
  type: 'CHECK_IN' | 'EMERGENCY' | 'APPOINTMENT' | 'OTHER';
  description?: string;
}

export interface ShareLocationData {
  latitude: number;
  longitude: number;
  isEmergency?: boolean;
}

export interface UpdateLocationData {
  latitude?: number;
  longitude?: number;
  type?: 'CHECK_IN' | 'EMERGENCY' | 'APPOINTMENT' | 'OTHER';
  description?: string;
}

export interface CreateCheckInData {
  locationId: string;
  notes?: string;
}

class LocationService {
  // Get user's locations
  async getLocations(): Promise<{ locations: Location[] }> {
    const response = await apiClient.get('/locations/locations');
    return response.data;
  }

  // Get currently active/shared locations
  async getActiveLocations(): Promise<{ locations: Location[] }> {
    const response = await apiClient.get('/locations/locations/active');
    return response.data;
  }

  // Get all locations (for case managers)
  async getAllLocations(): Promise<{ locations: Location[] }> {
    const response = await apiClient.get('/locations/locations/all');
    return response.data;
  }

  // Create location
  async createLocation(data: CreateLocationData): Promise<{ location: Location }> {
    const response = await apiClient.post('/locations/locations', data);
    return response.data;
  }

  // Share current location (real-time)
  async shareLocation(data: ShareLocationData): Promise<{ location: Location }> {
    const response = await apiClient.post('/locations/locations/share', data);
    return response.data;
  }

  // Update location
  async updateLocation(locationId: string, data: UpdateLocationData): Promise<{ location: Location }> {
    const response = await apiClient.put(`/locations/locations/${locationId}`, data);
    return response.data;
  }

  // Delete location
  async deleteLocation(locationId: string): Promise<{ message: string }> {
    const response = await apiClient.delete(`/locations/locations/${locationId}`);
    return response.data;
  }

  // Get mobile clinics
  async getMobileClinics(): Promise<{ mobileClinics: MobileClinic[] }> {
    const response = await apiClient.get('/locations/mobile-clinics');
    return response.data;
  }

  // Get check-ins for a location
  async getCheckIns(locationId: string): Promise<{ checkIns: CheckIn[] }> {
    const response = await apiClient.get(`/locations/locations/${locationId}/check-ins`);
    return response.data;
  }

  // Create check-in
  async createCheckIn(data: CreateCheckInData): Promise<{ checkIn: CheckIn }> {
    const response = await apiClient.post('/locations/check-ins', data);
    return response.data;
  }
}

export const locationService = new LocationService();
export default locationService;
