import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import ChatbotWidget from "../components/ChatbotWidget";

function OutputPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const summary = state?.summary || "No summary available.";
  const detailed = state?.detailedSummary || "";
  const docText = state?.docText || "";

  return (
    <div className="min-h-screen p-10 bg-gray-100">
      <div className="max-w-2xl mx-auto bg-white p-6 rounded shadow transition transform hover:shadow-xl hover:-translate-y-1">
        <h2 className="text-2xl font-bold mb-4">Summary</h2>

        <div className="mb-6">
          <h3 className="font-semibold">Concise Summary</h3>
          <p className="text-gray-700 whitespace-pre-wrap">{summary}</p>
        </div>

        {detailed && (
          <div className="mb-6">
            <h3 className="font-semibold">Detailed Explanation</h3>
            <p className="text-gray-700 whitespace-pre-wrap">{detailed}</p>
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={() => navigate("/upload")}
            className="bg-gray-200 px-4 py-2 rounded hover:bg-gray-300 transition transform hover:scale-105"
          >
            Upload Another
          </button>
        </div>
      </div>
      <ChatbotWidget documentText={docText} language={state?.language} />
    </div>
  );
}

export default OutputPage;
