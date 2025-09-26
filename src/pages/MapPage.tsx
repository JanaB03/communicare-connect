import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import MapContainer from '@/components/MapContainer';
import Sidebar from '@/components/Sidebar';
import PinInfo from '@/components/PinInfo';
import PinFormDialog from '@/components/PinFormDialog';
import MobileClinicTracker from '@/components/MobileClinicTracker';
import useGeolocation from '@/hooks/useGeolocation';
import { useLocationSocket } from '@/hooks/useLocationSocket';
import { Coordinates, Pin } from '@/types/mapTypes';
import { useMap } from '@/contexts/MapContext';
import { useUser } from '@/contexts/UserContext';
import { useSocket } from '@/contexts/SocketContext';
import { locationService, Location, MobileClinic } from '@/services/locationService';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { ChevronLeft, ChevronRight, Navigation, Plus, Ambulance, X, MapPin, AlertTriangle, Wifi, WifiOff, Clock } from 'lucide-react';

const MapPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const { selectedPin } = useMap();
  const [formOpen, setFormOpen] = useState(false);
  const [editingPin, setEditingPin] = useState<Pin | null>(null);
  const [clickedCoordinates, setClickedCoordinates] = useState<Coordinates | null>(null);
  const [showClinicTracker, setShowClinicTracker] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  
  // Location and mobile clinic state
  const [locations, setLocations] = useState<Location[]>([]);
  const [mobileClinics, setMobileClinics] = useState<MobileClinic[]>([]);
  const [isLoadingLocations, setIsLoadingLocations] = useState(false);
  const [activeLocations, setActiveLocations] = useState<Location[]>([]);
  const [onlineClients, setOnlineClients] = useState<Set<string>>(new Set());

  // Location socket functionality
  const { 
    shareLocation, 
    startLocationSharing, 
    stopLocationSharing, 
    shareEmergencyLocation,
    requestLocationPermission,
    isSharingLocation,
    isConnected 
  } = useLocationSocket();
  
  // Socket connection for real-time updates
  const { locationSocket } = useSocket();
  
  // Function to refresh locations
  const refreshLocations = useCallback(async () => {
    if (!user) return;
    
    try {
      console.log('Refreshing locations for user:', user.role);
      if (user.role === 'CASE_MANAGER') {
        // Staff: Load active locations for real-time tracking
        const activeLocationsResponse = await locationService.getActiveLocations();
        console.log('Staff loaded active locations:', activeLocationsResponse.locations);
        setActiveLocations(activeLocationsResponse.locations);
        
        // Also load all locations for historical view
        const locationsResponse = await locationService.getAllLocations();
        console.log('Staff loaded all locations:', locationsResponse.locations);
        setLocations(locationsResponse.locations);
      } else {
        const locationsResponse = await locationService.getLocations();
        console.log('Client loaded locations:', locationsResponse.locations);
        setLocations(locationsResponse.locations);
      }
    } catch (error) {
      console.error('Failed to refresh locations:', error);
    }
  }, [user]);
  
  const { coordinates: currentLocation, getCurrentLocation, loading: locationLoading } = useGeolocation();

  // Check if the screen is mobile size
  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < 768);
      // Auto-collapse sidebar on mobile
      if (window.innerWidth < 768) {
        setIsSidebarCollapsed(true);
      }
    };
    
    checkIsMobile();
    window.addEventListener('resize', checkIsMobile);
    
    return () => {
      window.removeEventListener('resize', checkIsMobile);
    };
  }, []);

  // Load locations and mobile clinics
  useEffect(() => {
    const loadData = async () => {
      if (!user) return;

      try {
        setIsLoadingLocations(true);

        // Load locations based on user role
        if (user.role === 'CASE_MANAGER') {
          // Staff: Load all client locations
          console.log('Loading all locations for staff');
          const locationsResponse = await locationService.getAllLocations();
          console.log('Staff loaded locations:', locationsResponse.locations);
          setLocations(locationsResponse.locations);
          
          // Load active locations for real-time tracking
          const activeLocationsResponse = await locationService.getActiveLocations();
          console.log('Staff loaded active locations:', activeLocationsResponse.locations);
          // Deduplicate active locations by ID
          const uniqueActiveLocations = activeLocationsResponse.locations.filter((location, index, self) => 
            index === self.findIndex(l => l.id === location.id)
          );
          setActiveLocations(uniqueActiveLocations);
        } else {
          // Client: Load only their own locations
          console.log('Loading user locations for client');
          const locationsResponse = await locationService.getLocations();
          console.log('Client loaded locations:', locationsResponse.locations);
          setLocations(locationsResponse.locations);
        }

        // Load mobile clinics
        const clinicsResponse = await locationService.getMobileClinics();
        setMobileClinics(clinicsResponse.mobileClinics);

      } catch (error) {
        console.error('Failed to load location data:', error);
      } finally {
        setIsLoadingLocations(false);
      }
    };

    loadData();
  }, [user]);

  // Real-time location updates for staff
  useEffect(() => {
    if (!locationSocket || !user || user.role !== 'CASE_MANAGER') return;

    const handleLocationUpdate = (location: any) => {
      console.log('Received location update:', location);
      setActiveLocations(prev => {
        const existing = prev.find(l => l.id === location.id);
        if (existing) {
          return prev.map(l => l.id === location.id ? location : l);
        } else {
          const newLocations = [location, ...prev];
          // Deduplicate to prevent duplicate keys
          return newLocations.filter((loc, index, self) => 
            index === self.findIndex(l => l.id === loc.id)
          );
        }
      });
    };

    const handleClientOnline = (data: any) => {
      console.log('Client came online:', data);
      setOnlineClients(prev => new Set([...prev, data.userId]));
    };

    const handleClientOffline = (data: any) => {
      console.log('Client went offline:', data);
      setOnlineClients(prev => {
        const newSet = new Set(prev);
        newSet.delete(data.userId);
        return newSet;
      });
    };

    locationSocket.on('location-update', handleLocationUpdate);
    locationSocket.on('client-online', handleClientOnline);
    locationSocket.on('client-offline', handleClientOffline);

    return () => {
      locationSocket.off('location-update', handleLocationUpdate);
      locationSocket.off('client-online', handleClientOnline);
      locationSocket.off('client-offline', handleClientOffline);
    };
  }, [locationSocket, user]);
  
  const handleAddPin = useCallback(() => {
    setEditingPin(null);
    setClickedCoordinates(currentLocation || null);
    setFormOpen(true);
  }, [currentLocation]);
  
  const handleFindMyLocation = useCallback(() => {
    getCurrentLocation();
    
    if (currentLocation) {
      // Move map to current location
      setClickedCoordinates({ ...currentLocation });
    }
  }, [getCurrentLocation, currentLocation]);
  
  const handleMapClick = useCallback((coordinates: Coordinates) => {
    setClickedCoordinates(coordinates);
    setEditingPin(null);
    setFormOpen(true);
  }, []);
  
  const handleEditPin = useCallback((pin: Pin) => {
    setEditingPin(pin);
    setClickedCoordinates(null);
    setFormOpen(true);
  }, []);

  const toggleClinicTracker = useCallback(() => {
    setShowClinicTracker(!showClinicTracker);
  }, [showClinicTracker]);

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  }, [isSidebarCollapsed]);

  // Helper functions for location display
  const getLocationTypeColor = (type: string) => {
    switch (type) {
      case 'EMERGENCY': return 'bg-red-500';
      case 'CHECK_IN': return 'bg-green-500';
      case 'APPOINTMENT': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };

  const getLocationTypeLabel = (type: string) => {
    switch (type) {
      case 'EMERGENCY': return 'Emergency';
      case 'CHECK_IN': return 'Check-in';
      case 'APPOINTMENT': return 'Appointment';
      default: return 'Other';
    }
  };

  // Staff interface - map with client location list
  if (user?.role === 'CASE_MANAGER') {
    return (
      <div className="flex h-screen">
        {/* Map */}
        <div className="flex-1 relative">
          <MapContainer 
            onLocationSelect={(location) => {
              // Staff can click on locations to see details
              console.log('Staff selected location:', location);
            }}
            initialCenter={currentLocation || { latitude: 32.7157, longitude: -117.1611 }} // San Diego
            zoom={currentLocation ? 14 : 10}
            locations={activeLocations}
            mobileClinics={mobileClinics}
            isStaffView={true}
            onlineClients={onlineClients}
          />
          
          {/* Map controls */}
          <div className="absolute top-4 right-4 z-10">
            <div className="bg-white rounded-lg shadow-md p-3 space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span>Check-ins</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span>Emergencies</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span>Appointments</span>
              </div>
            </div>
          </div>
        </div>
        
        {/* Client Locations Sidebar */}
        <div className="w-80 bg-white border-l flex flex-col">
          <div className="p-4 border-b bg-gray-50">
            <h2 className="text-lg font-semibold text-navy">Client Locations</h2>
            <p className="text-sm text-gray-600">Monitor client check-ins and locations</p>
          </div>
          
          <ScrollArea className="flex-1">
            {isLoadingLocations ? (
              <div className="p-4 text-center text-gray-500">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange mx-auto mb-2"></div>
                Loading locations...
              </div>
            ) : activeLocations.length === 0 ? (
              <div className="p-4 text-center text-gray-500">
                <div className="text-4xl mb-2">📍</div>
                <p>No active client locations</p>
                <p className="text-xs text-gray-400 mt-1">Client locations will appear here when they share their location</p>
              </div>
            ) : (
              <div className="space-y-2 p-2">
                {activeLocations.map((location) => (
                  <Card 
                    key={location.id}
                    className="cursor-pointer transition-colors hover:bg-gray-50"
                  >
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <div 
                              className={`text-white px-2 py-1 rounded-full text-xs font-medium ${getLocationTypeColor(location.type)}`}
                            >
                              {getLocationTypeLabel(location.type)}
                            </div>
                            <div className={`w-2 h-2 rounded-full ${
                              onlineClients.has(location.userId) ? 'bg-green-500' : 'bg-gray-400'
                            }`}></div>
                            <span className="text-xs text-gray-500">
                              {onlineClients.has(location.userId) ? 'Online' : 'Offline'}
                            </span>
                          </div>
                          <p className="font-medium text-sm">{location.user?.name}</p>
                          <p className="text-xs text-gray-500">{location.user?.email}</p>
                          {location.description && (
                            <p className="text-xs text-gray-600 mt-1">{location.description}</p>
                          )}
                          <div className="flex items-center gap-1 mt-1 text-xs text-gray-400">
                            <Clock className="h-3 w-3" />
                            <span>{new Date(location.createdAt).toLocaleString()}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-gray-500">
                            {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                          </div>
                          {location.checkIns && location.checkIns.length > 0 && (
                            <div className="text-xs mt-1 px-2 py-1 border border-gray-200 rounded-full text-gray-600">
                              {location.checkIns.length} check-ins
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>
          
          {/* Stats */}
          <div className="border-t p-4 bg-gray-50">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-lg font-bold text-blue-600">{activeLocations.length}</div>
                <div className="text-xs text-gray-500">Active Locations</div>
              </div>
              <div>
                <div className="text-lg font-bold text-green-600">
                  {activeLocations.filter(l => l.type === 'CHECK_IN').length}
                </div>
                <div className="text-xs text-gray-500">Check-ins</div>
              </div>
              <div>
                <div className="text-lg font-bold text-red-600">
                  {activeLocations.filter(l => l.type === 'EMERGENCY').length}
                </div>
                <div className="text-xs text-gray-500">Emergencies</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Client interface - original design with pin creation
  return (
    <div className="flex flex-col h-screen">
      <div className="flex-1 relative overflow-hidden pb-16">
        <MapContainer 
          onPinCreate={handleMapClick}
          initialCenter={currentLocation || undefined}
          zoom={currentLocation ? 14 : 4}
          locations={locations}
          mobileClinics={mobileClinics}
        />
        
        {/* Mobile-friendly sidebar with toggle button */}
        <div className={`absolute top-4 left-4 z-10 transition-all duration-300 ${isSidebarCollapsed ? 'w-auto' : 'w-full max-w-[90vw] md:max-w-[320px]'}`}>
          {isSidebarCollapsed ? (
            <Button
              variant="secondary"
              size="icon"
              className="bg-white shadow-md h-10 w-10 rounded-md flex items-center justify-center"
              onClick={toggleSidebar}
              aria-label="Open sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Sidebar 
              onAddPin={handleAddPin}
              onFindMyLocation={handleFindMyLocation}
              className="shadow-md"
            />
          )}
        </div>
        
        {/* Mobile action buttons - fixed at bottom for easy thumb access */}
        {isMobile && isSidebarCollapsed && (
          <div className="fixed bottom-20 left-0 right-0 flex justify-center gap-3 z-20 px-4">
            <div className="flex flex-col items-center">
              <Button 
                size="lg"
                className="bg-navy text-white rounded-full h-12 w-12 shadow-lg flex items-center justify-center mb-1"
                onClick={handleFindMyLocation}
                disabled={locationLoading}
              >
                <Navigation className="h-5 w-5" />
              </Button>
              <span className="text-xs text-white bg-navy/70 px-2 py-0.5 rounded-full">My Location</span>
            </div>
            
            <div className="flex flex-col items-center">
              <Button 
                size="lg"
                className="bg-orange text-white rounded-full h-12 w-12 shadow-lg flex items-center justify-center mb-1"
                onClick={handleAddPin}
              >
                <Plus className="h-5 w-5" />
              </Button>
              <span className="text-xs text-white bg-orange/70 px-2 py-0.5 rounded-full">Add Pin</span>
            </div>
            
            <div className="flex flex-col items-center">
              <Button 
                size="lg"
                className={`rounded-full h-12 w-12 shadow-lg flex items-center justify-center mb-1 ${
                  isSharingLocation 
                    ? 'bg-green-500 hover:bg-green-600' 
                    : 'bg-gray-500 hover:bg-gray-600'
                } text-white`}
                onClick={isSharingLocation ? stopLocationSharing : startLocationSharing}
              >
                {isSharingLocation ? <Wifi className="h-5 w-5" /> : <WifiOff className="h-5 w-5" />}
              </Button>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                isSharingLocation ? 'text-white bg-green-500/70' : 'text-white bg-gray-500/70'
              }`}>
                {isSharingLocation ? 'Sharing' : 'Share'}
              </span>
            </div>
            
            <div className="flex flex-col items-center">
              <Button 
                size="lg"
                className="bg-red-500 hover:bg-red-600 text-white rounded-full h-12 w-12 shadow-lg flex items-center justify-center mb-1"
                onClick={shareEmergencyLocation}
              >
                <AlertTriangle className="h-5 w-5" />
              </Button>
              <span className="text-xs text-white bg-red-500/70 px-2 py-0.5 rounded-full">Emergency</span>
            </div>
            
            <div className="flex flex-col items-center">
              <Button 
                size="lg"
                className="bg-purple text-white rounded-full h-12 w-12 shadow-lg flex items-center justify-center mb-1"
                onClick={toggleClinicTracker}
              >
                <Ambulance className="h-5 w-5" />
              </Button>
              <span className="text-xs text-white bg-purple/70 px-2 py-0.5 rounded-full">Mobile Clinic</span>
            </div>
          </div>
        )}
        
        {/* Selected Pin Info - adjusts for mobile */}
        {selectedPin && (
          <PinInfo 
            onEdit={handleEditPin}
            className={`absolute z-10 max-w-[90vw] md:max-w-[320px] ${
              isMobile 
                ? 'bottom-20 left-1/2 transform -translate-x-1/2 w-[90%]' 
                : 'bottom-20 right-4 w-80'
            }`}
          />
        )}
        
        {/* Mobile Clinic Tracker Card - repositioned for mobile */}
        <div className={`${
          isMobile ? 'absolute top-16 right-4 left-4 max-w-none' : 'absolute top-4 right-4 w-80'
        } z-10 transition-all duration-300`}>
          {!isSidebarCollapsed && !showClinicTracker && !isMobile && (
            <button 
              onClick={toggleClinicTracker}
              className="bg-white border p-3 rounded-md shadow-md hover:bg-gray-50 transition-colors text-left w-full"
            >
              <div className="flex items-center gap-2">
                <div className="bg-orange text-white p-1 rounded-full">
                  <Ambulance className="h-4 w-4" />
                </div>
                <span>Track Mobile Clinic</span>
              </div>
            </button>
          )}
          
          {showClinicTracker && (
            <div className="relative">
              <button 
                className="absolute top-2 right-2 h-6 w-6 bg-white rounded-full text-gray-500 flex items-center justify-center z-20 shadow-sm"
                onClick={toggleClinicTracker}
              >
                <X className="h-4 w-4" />
              </button>
              <MobileClinicTracker mobileClinics={mobileClinics} />
            </div>
          )}
        </div>
        
        <PinFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          editPin={editingPin}
          coordinates={clickedCoordinates}
          onLocationCreated={refreshLocations}
        />
      </div>
    </div>
  );
};

export default MapPage;