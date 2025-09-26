import React, { useRef, useEffect, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import { Coordinates, Pin, PinType } from '@/types/mapTypes';
import { useMap } from '@/contexts/MapContext';
import { Location, MobileClinic } from '@/services/locationService';

import 'mapbox-gl/dist/mapbox-gl.css';

// Placeholder for Mapbox token - in production, use environment variables
const MAPBOX_TOKEN = 'pk.eyJ1IjoiYXlqejEyIiwiYSI6ImNtOXJvMzZjZDA1MGYycnBxOThycXdyb3AifQ.bEikadUdxNNIT8C8Oa7Ibg';

// Add CSS animations for location markers
const locationMarkerStyles = `
  @keyframes pulse {
    0% {
      box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7);
    }
    70% {
      box-shadow: 0 0 0 10px rgba(34, 197, 94, 0);
    }
    100% {
      box-shadow: 0 0 0 0 rgba(34, 197, 94, 0);
    }
  }
  
  @keyframes emergency-pulse {
    0% {
      box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7);
      transform: scale(1);
    }
    50% {
      box-shadow: 0 0 0 8px rgba(239, 68, 68, 0.3);
      transform: scale(1.1);
    }
    100% {
      box-shadow: 0 0 0 0 rgba(239, 68, 68, 0);
      transform: scale(1);
    }
  }
`;

// Inject styles
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement('style');
  styleSheet.textContent = locationMarkerStyles;
  document.head.appendChild(styleSheet);
}

interface MapContainerProps {
  onPinCreate?: (coordinates: Coordinates) => void;
  onLocationSelect?: (location: Location) => void;
  initialCenter?: Coordinates;
  zoom?: number;
  locations?: Location[];
  mobileClinics?: MobileClinic[];
  isStaffView?: boolean;
  onlineClients?: Set<string>;
}

const pinColors = {
  [PinType.CURRENT]: '#FF7846', // Orange
  [PinType.CUSTOM]: '#B482FF', // Purple
  [PinType.FUTURE]: '#66C7FF', // Sky Blue
  [PinType.MOBILE_CLINIC]: '#FFA500'
};

const getLocationTypeColor = (type: string) => {
  switch (type) {
    case 'EMERGENCY': return '#ef4444'; // Red
    case 'CHECK_IN': return '#10b981'; // Green
    case 'APPOINTMENT': return '#3b82f6'; // Blue
    default: return '#6b7280'; // Gray
  }
};

const MapContainer: React.FC<MapContainerProps> = ({
  onPinCreate,
  onLocationSelect,
  initialCenter = { latitude: 37.0902, longitude: -95.7129 }, // Default to US center
  zoom = 4,
  locations = [],
  mobileClinics = [],
  isStaffView = false,
  onlineClients = new Set()
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markers = useRef<{ [key: string]: mapboxgl.Marker }>({});
  const [mapLoaded, setMapLoaded] = useState(false);
  
  const { pins, selectPin, selectedPin } = useMap();

  useEffect(() => {
    // Initialize Mapbox
    if (!mapContainer.current || map.current) return;
    
    mapboxgl.accessToken = MAPBOX_TOKEN;
    
    const newMap = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/streets-v11',
      center: [initialCenter.longitude, initialCenter.latitude],
      zoom: zoom,
    });
    
    // Add navigation controls
    newMap.addControl(new mapboxgl.NavigationControl(), 'top-right');
    
    newMap.on('load', () => {
      setMapLoaded(true);
    });
    
    // Add click handler for adding new pins
    if (onPinCreate) {
      newMap.on('click', (e) => {
        onPinCreate({
          latitude: e.lngLat.lat,
          longitude: e.lngLat.lng,
        });
      });
    }
    
    map.current = newMap;
    
    return () => {
      newMap.remove();
      map.current = null;
    };
  }, [initialCenter, zoom, onPinCreate]);

  // Update markers when pins change
  useEffect(() => {
    if (!map.current || !mapLoaded) return;
    
    // Remove markers that no longer exist in pins
    Object.keys(markers.current).forEach(id => {
      if (!pins.find(pin => pin.id === id)) {
        markers.current[id].remove();
        delete markers.current[id];
      }
    });
    
    // Add or update markers for each pin
    pins.forEach(pin => {
      const { id, coordinates, type } = pin;
      
      // Create HTML element for marker
      const el = document.createElement('div');
      el.className = 'map-marker';
      el.style.width = '24px';
      el.style.height = '24px';
      el.style.borderRadius = '50%';
      el.style.backgroundColor = pinColors[type];
      el.style.border = '2px solid white';
      el.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
      el.style.cursor = 'pointer';
      el.style.transition = 'transform 0.2s';
      
      // Add pulse effect for current location
      if (type === PinType.CURRENT) {
        el.style.position = 'relative';
        
        const pulse = document.createElement('div');
        pulse.style.position = 'absolute';
        pulse.style.top = '-4px';
        pulse.style.left = '-4px';
        pulse.style.right = '-4px';
        pulse.style.bottom = '-4px';
        pulse.style.borderRadius = '50%';
        pulse.style.backgroundColor = `${pinColors[type]}40`;
        pulse.style.animation = 'pulse 2s infinite';
        
        el.appendChild(pulse);
        
        const keyframes = `@keyframes pulse {
          0% { transform: scale(1); opacity: 1; }
          100% { transform: scale(2); opacity: 0; }
        }`;
        
        const style = document.createElement('style');
        style.innerHTML = keyframes;
        document.head.appendChild(style);
      }
      
      // Highlight selected pin
      if (selectedPin && selectedPin.id === id) {
        el.style.transform = 'scale(1.2)';
        el.style.zIndex = '10';
      }
      
      // Create or update marker
      if (markers.current[id]) {
        markers.current[id].setLngLat([coordinates.longitude, coordinates.latitude]);
      } else {
        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([coordinates.longitude, coordinates.latitude])
          .addTo(map.current);
          
        // Add click handler to select pin
        marker.getElement().addEventListener('click', () => {
          selectPin(id);
        });
        
        markers.current[id] = marker;
      }
    });
  }, [pins, mapLoaded, selectedPin, selectPin]);

  // Render locations
  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    console.log('MapContainer: Rendering locations:', locations);
    console.log('MapContainer: Rendering mobile clinics:', mobileClinics);

    // Clear existing location markers
    Object.keys(markers.current).forEach(key => {
      if (key.startsWith('location-') || key.startsWith('clinic-')) {
        markers.current[key].remove();
        delete markers.current[key];
      }
    });

    // Render client locations
    locations.forEach((location) => {
      console.log('Rendering location:', location);
      const markerId = `location-${location.id}`;
      
      const el = document.createElement('div');
      el.className = 'location-marker';
      el.style.width = '20px';
      el.style.height = '20px';
      el.style.borderRadius = '50%';
      el.style.backgroundColor = getLocationTypeColor(location.type);
      el.style.border = '2px solid white';
      el.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
      el.style.cursor = 'pointer';
      el.style.transition = 'transform 0.2s';
      
      // Add online status indicator
      const isOnline = onlineClients.has(location.userId);
      if (isOnline) {
        el.style.boxShadow = '0 0 0 3px rgba(34, 197, 94, 0.3), 0 2px 4px rgba(0,0,0,0.3)';
        el.style.animation = 'pulse 2s infinite';
      }
      
      // Add emergency animation
      if (location.type === 'EMERGENCY') {
        el.style.animation = 'emergency-pulse 1s infinite';
      }
      
      // Add click handler
      el.addEventListener('click', () => {
        if (onLocationSelect) {
          onLocationSelect(location);
        }
      });
      
      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([location.longitude, location.latitude])
        .addTo(map.current);
      
      markers.current[markerId] = marker;
    });

    // Render mobile clinics
    mobileClinics.forEach((clinic) => {
      const markerId = `clinic-${clinic.id}`;
      
      const el = document.createElement('div');
      el.className = 'clinic-marker';
      el.style.width = '24px';
      el.style.height = '24px';
      el.style.borderRadius = '50%';
      el.style.backgroundColor = '#FFA500';
      el.style.border = '2px solid white';
      el.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
      el.style.cursor = 'pointer';
      el.style.transition = 'transform 0.2s';
      
      // Add clinic icon
      el.innerHTML = '🏥';
      el.style.fontSize = '12px';
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      
      // Add click handler
      el.addEventListener('click', () => {
        // Show clinic info popup
        new mapboxgl.Popup({ offset: 25 })
          .setLngLat([clinic.longitude, clinic.latitude])
          .setHTML(`
            <div class="p-2">
              <h3 class="font-semibold text-sm">${clinic.name}</h3>
              <p class="text-xs text-gray-600">${clinic.address}</p>
              <p class="text-xs text-gray-500">${clinic.hours}</p>
              <p class="text-xs text-gray-500">${clinic.phone}</p>
              <div class="mt-1">
                ${clinic.services.map(service => `<span class="inline-block bg-blue-100 text-blue-800 text-xs px-1 py-0.5 rounded mr-1 mb-1">${service}</span>`).join('')}
              </div>
            </div>
          `)
          .addTo(map.current);
      });
      
      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([clinic.longitude, clinic.latitude])
        .addTo(map.current);
      
      markers.current[markerId] = marker;
    });
  }, [locations, mobileClinics, mapLoaded, onLocationSelect]);
  
  // Fly to selected pin
  useEffect(() => {
    if (!map.current || !selectedPin) return;
    
    map.current.flyTo({
      center: [selectedPin.coordinates.longitude, selectedPin.coordinates.latitude],
      zoom: 14,
      duration: 1000
    });
  }, [selectedPin]);

  return <div ref={mapContainer} className="h-full w-full rounded-md overflow-hidden" />;
};

export default MapContainer;