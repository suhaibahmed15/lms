import { useState, useEffect, useRef } from "react";
import {
    Bot,
    Send,
    Sparkles,
    X,
    RefreshCw,
    Zap
} from "lucide-react";
import { sendChatMessage, getChatHistory, clearChatHistory } from "../../services/chatbotService";

export const openAIChatbot = (prompt = null) => {
    window.dispatchEvent(new CustomEvent("open-lms-chatbot", { detail: { prompt } }));
};

const QUICK_SUGGESTIONS = [
    "What loan schemes are available?",
    "What is the penalty if I miss my payment?",
    "Who can be a guarantor for business loan?",
    "What are the eligibility & DTI rules?",
    "What documents are required to apply?"
];

export default function FloatingAIChatbot() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [sessionId, setSessionId] = useState("");
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    // Initialize or restore session
    useEffect(() => {
        let storedSession = localStorage.getItem("lms_chat_session_id");
        if (!storedSession) {
            storedSession = "sess_" + Math.random().toString(36).substring(2, 12);
            localStorage.setItem("lms_chat_session_id", storedSession);
        }
        setSessionId(storedSession);

        const loadHistory = async () => {
            try {
                const res = await getChatHistory(storedSession);
                const history = Array.isArray(res?.data?.messages)
                    ? res.data.messages
                    : Array.isArray(res?.messages)
                        ? res.messages
                        : [];

                if (history.length > 0) {
                    setMessages(history);
                } else {
                    setMessages([
                        {
                            id: "welcome_init",
                            role: "assistant",
                            message: "Hello! 👋 I am your AI Banking Assistant. Ask me anything about our available loan schemes, interest rates, installment estimates, or eligibility!",
                            timestamp: new Date().toISOString()
                        }
                    ]);
                }
            } catch {
                setMessages([
                    {
                        id: "welcome_fallback",
                        role: "assistant",
                        message: "Hello! 👋 I am your AI Banking Assistant. Ask me anything about our loan schemes, interest rates, or eligibility criteria!",
                        timestamp: new Date().toISOString()
                    }
                ]);
            }
        };

        loadHistory();
    }, []);

    // Global event listener to open chatbot from anywhere
    useEffect(() => {
        const handleOpenEvent = (e) => {
            setIsOpen(true);
            const prompt = e?.detail?.prompt;
            if (prompt && typeof prompt === "string") {
                setTimeout(() => {
                    handleSend(prompt);
                }, 150);
            }
        };

        window.addEventListener("open-lms-chatbot", handleOpenEvent);
        return () => window.removeEventListener("open-lms-chatbot", handleOpenEvent);
    }, [sessionId]);

    // Auto scroll to bottom
    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, isOpen, loading]);

    // Focus input on open
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => inputRef.current?.focus(), 150);
        }
    }, [isOpen]);

    const handleSend = async (messageText) => {
        const text = (typeof messageText === "string" ? messageText : input).trim();
        if (!text || loading) return;

        const userMsg = {
            id: "user_" + Date.now(),
            role: "user",
            message: text,
            timestamp: new Date().toISOString()
        };

        setMessages((prev) => [...prev, userMsg]);
        setInput("");
        setLoading(true);

        try {
            const res = await sendChatMessage({
                sessionId,
                message: text
            });

            if (res?.sessionId && res.sessionId !== sessionId) {
                setSessionId(res.sessionId);
                localStorage.setItem("lms_chat_session_id", res.sessionId);
            }

            const botMsg = {
                id: res?.id || "bot_" + Date.now(),
                role: "assistant",
                message: res?.message || "I could not generate an answer right now. Please try again.",
                timestamp: res?.timestamp || new Date().toISOString()
            };

            setMessages((prev) => [...prev, botMsg]);
        } catch {
            setMessages((prev) => [
                ...prev,
                {
                    id: "err_" + Date.now(),
                    role: "assistant",
                    message: "Sorry, I encountered an issue connecting to the banking assistant. Please check your network or try again.",
                    timestamp: new Date().toISOString()
                }
            ]);
        } finally {
            setLoading(false);
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleReset = async () => {
        try {
            await clearChatHistory(sessionId);
        } catch {
            // Ignore
        }
        const newSess = "sess_" + Math.random().toString(36).substring(2, 12);
        setSessionId(newSess);
        localStorage.setItem("lms_chat_session_id", newSess);
        setMessages([
            {
                id: "welcome_reset",
                role: "assistant",
                message: "Conversation refreshed! How can I assist you with your loans today?",
                timestamp: new Date().toISOString()
            }
        ]);
    };

    return (
        <div className="fixed bottom-5 right-5 z-50 font-sans">
            {/* Chat Bubble Drawer Window */}
            {isOpen && (
                <div className="mb-4 flex flex-col w-[390px] max-w-[calc(100vw-2rem)] h-[530px] max-h-[calc(100vh-6rem)] rounded-3xl border border-pink-200 bg-white shadow-2xl shadow-pink-500/25 overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200">
                    {/* Header */}
                    <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-pink-600 via-rose-500 to-pink-500 text-white shadow-md">
                        <div className="flex items-center gap-2.5">
                            <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-md">
                                <Bot size={18} />
                                <span className="absolute -bottom-0.5 -right-0.5 flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400"></span>
                                </span>
                            </div>
                            <div>
                                <h3 className="text-sm font-bold tracking-tight leading-tight flex items-center gap-1.5">
                                    <span>AI Loan Copilot</span>
                                    <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-200 uppercase tracking-wider">
                                        RAG AI
                                    </span>
                                </h3>
                                <p className="text-[10px] text-pink-100 font-medium">Online • Bank Knowledge Grounded</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={handleReset}
                                title="Clear Conversation"
                                className="rounded-lg p-1 text-pink-100 hover:bg-white/20 hover:text-white transition"
                            >
                                <RefreshCw size={14} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                title="Close / Minimize"
                                className="rounded-lg p-1 text-pink-100 hover:bg-white/20 hover:text-white transition"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </div>

                    {/* Messages Body */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-pink-50/30 via-white to-pink-50/20 text-xs">
                        {messages.map((m) => {
                            const isUser = m.role === "user";
                            return (
                                <div
                                    key={m.id}
                                    className={`flex items-start gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}
                                >
                                    {!isUser && (
                                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-pink-100 text-pink-600 font-bold">
                                            <Bot size={13} />
                                        </div>
                                    )}

                                    <div
                                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-sm leading-relaxed ${
                                            isUser
                                                ? "bg-gradient-to-r from-pink-600 to-rose-500 text-white font-medium rounded-tr-none"
                                                : "bg-white text-zinc-800 border border-pink-100 rounded-tl-none whitespace-pre-line"
                                        }`}
                                    >
                                        {m.message}
                                        {!isUser && m.id !== "welcome_init" && m.id !== "welcome_fallback" && m.id !== "welcome_reset" && (
                                            <div className="mt-2 pt-1.5 border-t border-pink-100/70 flex items-center gap-1 text-[9px] font-semibold text-pink-500/80">
                                                <Sparkles size={10} className="text-pink-500" />
                                                <span>Grounded via LMS RAG Bank Knowledge Base</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {loading && (
                            <div className="flex items-start gap-2">
                                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-pink-100 text-pink-600">
                                    <Bot size={13} />
                                </div>
                                <div className="rounded-2xl rounded-tl-none border border-pink-100 bg-white px-3.5 py-2 text-xs text-zinc-500 shadow-sm flex items-center gap-1.5">
                                    <span className="h-1.5 w-1.5 rounded-full bg-pink-500 animate-bounce"></span>
                                    <span className="h-1.5 w-1.5 rounded-full bg-pink-500 animate-bounce [animation-delay:0.2s]"></span>
                                    <span className="h-1.5 w-1.5 rounded-full bg-pink-500 animate-bounce [animation-delay:0.4s]"></span>
                                </div>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    {/* Quick Suggestion Chips */}
                    <div className="px-3 py-2 border-t border-pink-100 bg-pink-50/40 flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
                        <span className="shrink-0 text-[10px] font-bold text-pink-600 flex items-center gap-0.5">
                            <Zap size={11} /> Quick:
                        </span>
                        {QUICK_SUGGESTIONS.map((q, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => handleSend(q)}
                                disabled={loading}
                                className="shrink-0 rounded-full border border-pink-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:border-pink-400 hover:bg-pink-50 hover:text-pink-700 transition"
                            >
                                {q}
                            </button>
                        ))}
                    </div>

                    {/* Input Bar */}
                    <div className="p-3 border-t border-pink-100 bg-white flex items-center gap-2">
                        <input
                            ref={inputRef}
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Ask about loans, EMI, criteria..."
                            disabled={loading}
                            className="flex-1 rounded-xl border border-pink-200 bg-pink-50/30 px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:border-pink-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-pink-500"
                        />
                        <button
                            type="button"
                            onClick={() => handleSend()}
                            disabled={!input.trim() || loading}
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/20 hover:opacity-90 disabled:opacity-50 transition"
                        >
                            <Send size={14} />
                        </button>
                    </div>
                </div>
            )}

            {/* Launcher Floating Button */}
            {!isOpen && (
                <button
                    type="button"
                    onClick={() => setIsOpen(true)}
                    className="group relative flex items-center gap-2.5 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 p-3.5 text-white shadow-xl shadow-pink-500/35 hover:scale-105 active:scale-95 transition-all duration-200 focus:outline-none"
                    aria-label="Open AI Loan Copilot"
                >
                    <div className="relative flex h-6 w-6 items-center justify-center">
                        <Bot size={22} className="transition-transform group-hover:rotate-12" />
                        <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75"></span>
                            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400"></span>
                        </span>
                    </div>
                    <span className="pr-1 text-xs font-bold tracking-wide">
                        Ask AI Copilot
                    </span>
                    <Sparkles size={14} className="text-amber-300 animate-pulse" />
                </button>
            )}
        </div>
    );
}
