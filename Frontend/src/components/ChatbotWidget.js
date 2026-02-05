import React, { useState, useRef, useEffect } from "react";

export default function ChatbotWidget({ documentText = "", language = "English" }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const messagesRef = useRef(null);

  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendMessage() {
    const q = input.trim();
    if (!q) return;
    const userMsg = { sender: "user", text: q };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setLoading(true);
    try {
      const resp = await fetch("http://127.0.0.1:5000/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, document: documentText || "", language }),
      });
      const data = await resp.json();
      if (resp.ok && data.answer) {
        setMessages((m) => [...m, { sender: "bot", text: data.answer }]);
      } else if (data.error) {
        setMessages((m) => [...m, { sender: "bot", text: "Error: " + data.error }]);
      } else {
        setMessages((m) => [...m, { sender: "bot", text: "No answer received." }]);
      }
    } catch (e) {
      setMessages((m) => [...m, { sender: "bot", text: "Network error: " + e.message }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setOpen((s) => !s)}
          title={open ? "Close chatbot" : "Open chatbot"}
          className="w-14 h-14 rounded-full bg-green-600 hover:bg-green-700 text-white shadow-lg flex items-center justify-center transition-transform transform hover:scale-110"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2H7l-4 4V6a2 2 0 012-2h2" />
          </svg>
        </button>
      </div>

      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-80 md:w-96 bg-white border rounded-lg shadow-xl flex flex-col overflow-hidden max-h-[70vh]">
          <div className="flex items-center justify-between bg-green-600 text-white px-4 py-2">
            <div className="font-semibold">Chatbot</div>
            <div className="flex items-center gap-2">
              <button
                className="text-sm opacity-90 hover:opacity-100"
                onClick={() => {
                  setMessages([]);
                }}
                title="Clear chat"
              >
                Clear
              </button>
              <button onClick={() => setOpen(false)} className="text-lg font-bold px-2" title="Close">
                ×
              </button>
            </div>
          </div>

          <div ref={messagesRef} className="p-3 flex-1 min-h-0 overflow-y-auto space-y-3 bg-gradient-to-b from-white to-gray-50">
            {messages.length === 0 && (
              <div className="text-sm text-gray-500">Ask questions about the document here.</div>
            )}
            {messages.map((m, idx) => (
              <div key={idx} className={m.sender === "user" ? "text-right" : "text-left"}>
                <div className={`inline-block px-3 py-2 rounded-lg ${m.sender === "user" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>
                  <div className="whitespace-pre-wrap text-sm">{m.text}</div>
                </div>
              </div>
            ))}
            {loading && <div className="text-sm text-gray-500">Thinking…</div>}
          </div>

          <div className="p-3 border-t bg-white">
            <div className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendMessage();
                }}
                placeholder="Type your question..."
                className="flex-1 px-3 py-2 border rounded focus:outline-none focus:ring"
              />
              <button
                onClick={sendMessage}
                disabled={loading}
                className="px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-60"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
