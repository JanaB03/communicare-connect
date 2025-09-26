import React from "react";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";

const StaffMapPage: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect to the main MapPage which now handles staff interface
    navigate('/map');
  }, [navigate]);

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange mx-auto mb-4"></div>
        <p className="text-gray-600">Redirecting to map...</p>
      </div>
    </div>
  );
};

export default StaffMapPage;