import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

function UploadPage() {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [apiBaseInput, setApiBaseInput] = useState(process.env.REACT_APP_API_BASE || "http://localhost:5000");
  const API_BASE = apiBaseInput.trim();
  const [healthStatus, setHealthStatus] = useState(null);
  const [selectedName, setSelectedName] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [language, setLanguage] = useState("English");

  async function testHealth() {
    setHealthStatus({ status: "checking" });
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${API_BASE.replace(/\/+$/,'')}/api/health`, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        setHealthStatus({ status: "error", detail: txt || `HTTP ${res.status}` });
      } else {
        setHealthStatus({ status: "ok" });
      }
    } catch (err) {
      setHealthStatus({ status: "error", detail: `${err.name}: ${err.message}` });
    }
  }

  async function handleSubmit() {
    setError("");
    const f = selectedFile || fileRef.current?.files?.[0];
    if (!f) {
      setError("Please select a .txt, .pdf or .docx file.");
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const healthRes = await fetch(`${API_BASE.replace(/\/+$/,'')}/api/health`, { signal: controller.signal });
      clearTimeout(timeout);
      if (!healthRes.ok) {
        const text = await healthRes.text().catch(() => "");
        throw new Error(text || `Health check failed (${healthRes.status})`);
      }
    } catch (err) {
      console.error("Health check failed", err);
      setError(
        `Cannot reach backend at ${API_BASE}. Ensure the backend is running and reachable. Error: ${err.message || err}`
      );
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", f);
      fd.append("language", language);
      const res = await fetch(`${API_BASE}/api/upload_summary`, { method: "POST", body: fd });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || `Status ${res.status}`);
      }
      const data = await res.json();
      const docText = data.text || "";
      const summary = data.summary || "";

      const askRes = await fetch(`${API_BASE}/api/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: `Please provide a clear, structured and detailed explanation of the uploaded document. Include key points, important clauses, and practical implications. Keep it in ${language}.`,
          document: docText,
          language,
        }),
      });
      let detailed = "";
      if (askRes.ok) {
        const askData = await askRes.json();
        detailed = askData.answer || "";
      } else {
        const txt = await askRes.text();
        detailed = `Detailed explanation request failed: ${txt}`;
      }

      navigate("/output", {
        state: {
          summary,
          detailedSummary: detailed,
          docText,
          apiBase: API_BASE,
          language,
        },
      });
    } catch (err) {
      console.error("Upload error", err);
      const msg = err.message || String(err);
      if (msg.includes("Failed to fetch") || msg === "TypeError: Failed to fetch") {
        setError(
          `Upload/processing error: Failed to fetch. Check that the backend is running at ${API_BASE}, CORS is enabled, and the URL is correct.`
        );
      } else {
        setError("Upload/processing error: " + msg);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-5 bg-white p-8 rounded-xl shadow">
          <h1 className="text-2xl font-semibold">Review & Summarize Documents</h1>
          <p className="mt-3 text-gray-600">Upload legal or technical documents and get a concise summary plus a detailed explanation that highlights key points and implications.</p>

          <div className="mt-6">
            <h3 className="text-sm font-medium text-gray-700">Why use this tool</h3>
            <ul className="mt-3 space-y-2 text-sm text-gray-600">
              <li>• Fast summaries tailored to your chosen language.</li>
              <li>• Context-aware Q&A via the chatbot (available on output page).</li>
              <li>• Supports .pdf, .docx and .txt files (max 16MB).</li>
            </ul>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-medium text-gray-700">Backend</h3>
            <div className="mt-2 flex items-center gap-3">
              <input value={apiBaseInput} onChange={(e) => setApiBaseInput(e.target.value)} className="flex-1 px-3 py-2 border rounded" />
              <button onClick={testHealth} className="px-3 py-2 bg-gray-100 rounded hover:bg-gray-200">Check</button>
            </div>
            <div className="mt-2 text-sm">
              {healthStatus ? (
                <span className={`inline-flex items-center gap-2 ${healthStatus.status === 'ok' ? 'text-green-700' : 'text-red-700'}`}>
                  <span className={`h-2 w-2 rounded-full ${healthStatus.status === 'ok' ? 'bg-green-500' : healthStatus.status === 'checking' ? 'bg-yellow-400' : 'bg-red-500'}`} />
                  {healthStatus.status === 'checking' ? 'Checking...' : healthStatus.status === 'ok' ? 'Backend reachable' : `Error: ${healthStatus.detail}`}
                </span>
              ) : (
                <span className="text-sm text-gray-500">Enter backend URL and click Check</span>
              )}
            </div>
          </div>

          {error && <div className="mt-6 text-sm text-red-600">{error}</div>}
        </div>

        <div className="md:col-span-7">
          <div className="bg-white p-8 rounded-xl shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-medium">Upload Document</h2>
                <p className="text-sm text-gray-500">Drag & drop or click to browse. We will summarize and analyze the document.</p>
              </div>
              <div className="text-sm text-gray-400">Accepted: PDF, DOCX, TXT</div>
            </div>

            <div className="mt-6">
              <input
                id="file-input"
                ref={fileRef}
                type="file"
                accept=".txt,.pdf,.docx"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  setSelectedName(f?.name || "");
                  setSelectedFile(f || null);
                }}
              />

              <div
                onClick={() => fileRef.current && fileRef.current.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer?.files?.[0];
                  if (f) {
                    setSelectedFile(f);
                    setSelectedName(f.name || "");
                  }
                }}
                className="mt-4 border-2 border-dashed border-gray-200 rounded-lg p-6 flex items-center gap-4 hover:border-gray-300 cursor-pointer"
              >
                <div className="flex-shrink-0 h-12 w-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-500">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V7M16 3l-4 4-4-4" />
                  </svg>
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium text-gray-700">{selectedName || 'Drop file here or click to upload'}</div>
                  <div className="text-xs text-gray-400 mt-1">Maximum file size 16MB.</div>
                </div>
                {selectedName ? (
                  <div className="text-right">
                    <div className="text-sm text-gray-600">{selectedName}</div>
                    <div className="text-xs text-gray-400">{selectedFile ? `${(selectedFile.size/1024/1024).toFixed(2)} MB` : ''}</div>
                    <button onClick={(e) => { e.stopPropagation(); if (fileRef.current) fileRef.current.value = ''; setSelectedName(''); setSelectedFile(null); }} className="mt-2 text-sm text-red-500 hover:text-red-600">Remove</button>
                  </div>
                ) : null}
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div className="md:col-span-2">
                  <label className="block text-sm text-gray-600 mb-2">Language</label>
                  <select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full px-3 py-2 border rounded">
                    <option>English</option>
                    <option>Spanish</option>
                    <option>French</option>
                    <option>German</option>
                    <option>Hindi</option>
                    <option>Chinese</option>
                  </select>
                </div>

                <div className="flex gap-2 md:justify-end">
                  <button onClick={() => { setSelectedFile(null); setSelectedName(''); if (fileRef.current) fileRef.current.value=''; }} className="px-4 py-2 border rounded text-sm">Reset</button>
                  <button onClick={handleSubmit} disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-60">
                    {loading ? (<span className="inline-flex items-center gap-2"><svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"></path></svg>Processing...</span>) : 'Analyze'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UploadPage;
