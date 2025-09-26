import React from "react";
import { MapPin, Users, Navigation } from "lucide-react";

const StaffMapPage: React.FC = () => {
  return (
    <div className="container mx-auto p-4">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy">Staff Location Monitor</h1>
        <p className="text-gray-600">Track client locations and check-ins</p>
      </div>
      
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-center h-96 bg-gray-100 rounded">
          <div className="text-center">
            <MapPin className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">Map view for tracking client locations</p>
            <p className="text-sm text-gray-500 mt-2">Real-time location tracking will be implemented here</p>
          </div>
        </div>
      </div>
      
      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="h-5 w-5 text-blue-500" />
            <h3 className="font-semibold">Active Clients</h3>
          </div>
          <p className="text-2xl font-bold">0</p>
        </div>
        
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center gap-2 mb-2">
            <MapPin className="h-5 w-5 text-green-500" />
            <h3 className="font-semibold">Recent Check-ins</h3>
          </div>
          <p className="text-2xl font-bold">0</p>
        </div>
        
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center gap-2 mb-2">
            <Navigation className="h-5 w-5 text-orange-500" />
            <h3 className="font-semibold">Live Locations</h3>
          </div>
          <p className="text-2xl font-bold">0</p>
        </div>
      </div>
    </div>
  );
};

export default StaffMapPage;
