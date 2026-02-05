import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";

function ProcessingPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => navigate("/output"), 3000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-900 text-white">
      <div className="flex flex-col items-center gap-4 p-6 rounded-lg bg-gray-800/60 shadow-lg transform transition-all hover:scale-105">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-white border-gray-600 mb-2" />
        <h2 className="text-3xl font-bold mb-1">Processing...</h2>
        <p className="text-gray-300">
          Extracting | Summarizing | Simplifying | Translating
        </p>
      </div>
    </div>
  );
}

export default ProcessingPage;
