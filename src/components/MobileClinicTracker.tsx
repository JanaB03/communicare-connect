import React, { useState, useEffect } from 'react';
import { useMap } from '@/contexts/MapContext';
import { PinType } from '@/types/mapTypes';
import { MobileClinic } from '@/services/locationService';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Ambulance, MapPin, Clock, Navigation, Phone } from 'lucide-react';

interface MobileClinicTrackerProps {
  mobileClinics?: MobileClinic[];
  isStaffView?: boolean;
}

const MobileClinicTracker: React.FC<MobileClinicTrackerProps> = ({ 
  mobileClinics = [], 
  isStaffView = false 
}) => {
  const { addPin, pins, selectPin } = useMap();
  const [selectedClinic, setSelectedClinic] = useState<MobileClinic | null>(null);
  const [userLocation, setUserLocation] = useState(null);

  // Get the user's current position
  const getCurrentPosition = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userCoords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          };
          setUserLocation(userCoords);
          
          // Add user's location pin if not already present
          const userLocationPin = pins.find(p => p.type === PinType.CURRENT);
          if (!userLocationPin) {
            addPin({
              name: isStaffView ? "Client Location" : "My Location",
              type: PinType.CURRENT,
              coordinates: userCoords,
              userId: "1"
            });
          }
        },
        (error) => {
          console.error('Error getting location:', error);
        }
      );
    }
  };

  // Add mobile clinic pins when clinics are loaded
  useEffect(() => {
    if (mobileClinics.length > 0) {
      mobileClinics.forEach((clinic) => {
        // Check if clinic pin already exists
        const existingPin = pins.find(p => p.name === clinic.name);
        if (!existingPin) {
          addPin({
            name: clinic.name,
            type: PinType.MOBILE_CLINIC,
            coordinates: {
              latitude: clinic.latitude,
              longitude: clinic.longitude
            },
            userId: clinic.id
          });
        }
      });
    }
  }, [mobileClinics, addPin, pins]);

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 3959; // Earth's radius in miles
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const getClosestClinic = () => {
    if (!userLocation || mobileClinics.length === 0) return null;
    
    let closest = mobileClinics[0];
    let minDistance = calculateDistance(
      userLocation.latitude, 
      userLocation.longitude, 
      closest.latitude, 
      closest.longitude
    );
    
    mobileClinics.forEach(clinic => {
      const distance = calculateDistance(
        userLocation.latitude, 
        userLocation.longitude, 
        clinic.latitude, 
        clinic.longitude
      );
      if (distance < minDistance) {
        minDistance = distance;
        closest = clinic;
      }
    });
    
    return { clinic: closest, distance: minDistance };
  };

  const closestClinicData = getClosestClinic();

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <Ambulance className="h-5 w-5 text-orange" />
          <h3 className="font-semibold">Mobile Clinics</h3>
        </div>
        
        {mobileClinics.length === 0 ? (
          <div className="text-center text-gray-500 py-4">
            <Ambulance className="h-8 w-8 mx-auto mb-2 text-gray-400" />
            <p>No mobile clinics available</p>
          </div>
        ) : (
          <div className="space-y-3">
            {mobileClinics.map((clinic) => (
              <div 
                key={clinic.id}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedClinic?.id === clinic.id 
                    ? 'bg-orange/10 border-orange' 
                    : 'bg-gray-50 hover:bg-gray-100'
                }`}
                onClick={() => setSelectedClinic(clinic)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium text-sm">{clinic.name}</h4>
                    <p className="text-xs text-gray-600 mt-1">{clinic.address}</p>
                    <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
                      <Clock className="h-3 w-3" />
                      <span>{clinic.hours}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Phone className="h-3 w-3" />
                      <span>{clinic.phone}</span>
                    </div>
                    <div className="mt-2">
                      {clinic.services.slice(0, 2).map((service, index) => (
                        <span 
                          key={index}
                          className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded mr-1 mb-1"
                        >
                          {service}
                        </span>
                      ))}
                      {clinic.services.length > 2 && (
                        <span className="text-xs text-gray-500">
                          +{clinic.services.length - 2} more
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`w-3 h-3 rounded-full ${
                      clinic.status === 'active' ? 'bg-green-500' : 'bg-gray-400'
                    }`}></div>
                    <p className="text-xs text-gray-500 mt-1">
                      {clinic.status === 'active' ? 'Active' : 'Inactive'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
            
            {closestClinicData && (
              <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
                <div className="flex items-center gap-2 mb-2">
                  <Navigation className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium text-green-800">Closest Clinic</span>
                </div>
                <p className="text-sm text-green-700">{closestClinicData.clinic.name}</p>
                <p className="text-xs text-green-600">
                  {closestClinicData.distance.toFixed(1)} miles away
                </p>
              </div>
            )}
            
            <Button 
              onClick={getCurrentPosition}
              className="w-full bg-orange hover:bg-orange/90 text-white"
              size="sm"
            >
              <MapPin className="h-4 w-4 mr-2" />
              Find My Location
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default MobileClinicTracker;