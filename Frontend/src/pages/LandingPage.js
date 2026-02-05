import React from "react";
import { useNavigate } from "react-router-dom";

function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center p-10 bg-gradient-to-r from-indigo-500 to-purple-600 text-white">
      <h1 className="text-4xl font-bold mb-4 transform transition-transform duration-700 hover:scale-105 hover:-translate-y-1">
        Multilingual AI-Powered Legal Document
      </h1>

      <h2 className="text-xl mb-4 opacity-90">
        Simplification & Analysis System
      </h2>

      <p className="mb-8 max-w-xl opacity-90">
        Understand complex legal documents easily using AI.
      </p>

      <button
        onClick={() => navigate("/upload")}
        className="bg-white text-indigo-600 px-8 py-3 rounded font-semibold hover:bg-gray-100 transition transform hover:scale-105 shadow-md hover:shadow-2xl focus:outline-none focus:ring-2 focus:ring-white"
      >
        Get Started
      </button>
    </div>
  );
}

export default LandingPage;
