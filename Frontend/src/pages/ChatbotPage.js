import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

function ChatbotPage() {
	const location = useLocation();
	const navigate = useNavigate();
	const state = location.state || {};
	const [docText] = useState(state.docText || "");
	const [summary] = useState(state.summary || "");
	const [detailedSummary] = useState(state.detailedSummary || "");
	const [language] = useState(state.language || "English");
	const [question, setQuestion] = useState("");
	const [chatHistory, setChatHistory] = useState([]);
	const [loading, setLoading] = useState(false);
	const [errorMsg, setErrorMsg] = useState("");
	const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:5000";

	// If no document was provided via navigation state, prompt user to upload first
	if (!docText) {
		return (
			<div className="min-h-screen flex flex-col items-center justify-center p-10 bg-gray-100">
				<h2 className="text-2xl font-bold mb-6">Chatbot</h2>
				<div className="bg-white p-6 rounded shadow max-w-md text-center">
					<p className="mb-4">No document found. Please upload a document first.</p>
					<button onClick={() => navigate("/upload")} className="bg-blue-600 text-white px-6 py-2 rounded">Go to Upload</button>
				</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen flex flex-col items-center justify-start p-10 bg-gray-100">
			<div className="w-full max-w-2xl">
				<h2 className="text-2xl font-bold mb-4">Document Chatbot</h2>

				<div className="mb-4 p-4 bg-white rounded shadow">
					<h3 className="font-semibold mb-2">Concise Summary</h3>
					<div className="text-gray-700 whitespace-pre-wrap">{summary}</div>
				</div>

				{detailedSummary && (
					<div className="mb-4 p-4 bg-white rounded shadow">
						<h3 className="font-semibold mb-2">Detailed Explanation</h3>
						<div className="text-gray-700 whitespace-pre-wrap">{detailedSummary}</div>
					</div>
				)}

				<div className="mb-4 flex gap-3">
					<input
						type="text"
						value={question}
						onChange={(e) => setQuestion(e.target.value)}
						placeholder="Ask a question about the uploaded document..."
						className="flex-1 px-4 py-2 rounded border"
						disabled={loading}
						onKeyDown={(e) => {
							if (e.key === "Enter" && !e.shiftKey) {
								e.preventDefault();
								handleAsk();
							}
						}}
					/>
					<button
						onClick={handleAsk}
						className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition transform hover:scale-105 disabled:opacity-50 shadow-md hover:shadow-lg focus:outline-none"
						disabled={loading || !question.trim()}
					>
						{loading ? "Thinking..." : "Ask"}
					</button>
				</div>

				<div className="space-y-3">
					{chatHistory.map((m) => (
						<div
							key={m.id}
							className={`p-3 rounded transition transform ${m.role === "user" ? "hover:scale-105 bg-blue-50 text-right" : "hover:shadow-lg hover:-translate-y-1 bg-white"}`}
						>
							<div className="text-xs text-gray-500 mb-1">{m.role === "user" ? "You" : "Bot"}</div>
							<div className="text-gray-800 whitespace-pre-wrap">{m.text}</div>
						</div>
					))}

					{loading && (
						<div className="p-3 rounded bg-white transition transform animate-pulse">
							<div className="text-xs text-gray-500 mb-1">Bot</div>
							<div className="text-gray-800">
								<span className="inline-block w-3 h-3 bg-gray-400 rounded-full mr-1 animate-bounce" />
								<span className="inline-block w-3 h-3 bg-gray-400 rounded-full mr-1 animate-bounce delay-150" />
								<span className="inline-block w-3 h-3 bg-gray-400 rounded-full animate-bounce delay-300" />
							</div>
						</div>
					)}
				</div>
			</div>
		</div>
	);

	async function handleAsk() {
		const q = question.trim();
		if (!q || loading || !docText) return;
		setLoading(true);
		setErrorMsg("");
		const userMsg = { id: Date.now() + "_u", role: "user", text: q };
		setChatHistory((s) => [...s, userMsg]);
		setQuestion("");
		try {
			const res = await fetch(`${API_BASE}/api/ask`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ question: q, document: docText, language }),
			});
			if (!res.ok) {
				const txt = await res.text();
				throw new Error(txt || `Status ${res.status}`);
			}
			const data = await res.json();
			const botMsg = { id: Date.now() + "_b", role: "bot", text: data.answer || "No answer returned." };
			setChatHistory((s) => [...s, botMsg]);
		} catch (err) {
			console.error("Ask error:", err);
			const errMsg = { id: Date.now() + "_e", role: "bot", text: "Error: " + (err.message || err) };
			setChatHistory((s) => [...s, errMsg]);
		} finally {
			setLoading(false);
		}
	}
}

export default ChatbotPage;
