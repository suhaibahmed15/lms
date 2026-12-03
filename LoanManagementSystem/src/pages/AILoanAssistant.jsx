import { useCallback, useEffect, useRef, useState } from "react";
import {
    Bot,
    Send,
    Sparkles,
    Database,
    ShieldCheck,
    AlertTriangle,
    Plus,
    Trash2,
    Pencil,
    Check,
    X,
    MessageSquare,
    User,
    Loader2,
    CornerDownRight
} from "lucide-react";
import MainLayout from "../components/layout/MainLayout";
import {
    getConversations,
    createConversation,
    getConversationMessages,
    renameConversation,
    deleteConversation,
    askLoanAssistant
} from "../services/aiService";
import { getCurrentUser } from "../utils/auth";

const EMPLOYEE_STARTERS = [
    "How many active loans are currently available?",
    "How many loan applications are pending review?",
    "What is the total outstanding loan amount?",
    "Which loans have overdue installments?",
    "How many loans were disbursed this month?",
    "Which applications are assigned to me?"
];

export default function AILoanAssistant() {
    const user = getCurrentUser();

    const [conversations, setConversations] = useState([]);
    const [activeConversationId, setActiveConversationId] = useState(null);
    const [activeTitle, setActiveTitle] = useState("New Conversation");
    const [messages, setMessages] = useState([]);
    const [question, setQuestion] = useState("");

    const [loadingConversations, setLoadingConversations] = useState(false);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [dataScope, setDataScope] = useState("");

    const [editingId, setEditingId] = useState(null);
    const [editingTitle, setEditingTitle] = useState("");

    const bottomRef = useRef(null);
    const inputRef = useRef(null);

    const loadConversations = useCallback(async (selectId = null) => {
        try {
            setLoadingConversations(true);
            const res = await getConversations();
            const list = Array.isArray(res?.data) ? res.data : [];
            setConversations(list);

            if (selectId) {
                const match = list.find((c) => c.id === selectId);
                if (match) {
                    setActiveConversationId(match.id);
                    setActiveTitle(match.title);
                }
            } else if (list.length > 0 && activeConversationId == null) {
                setActiveConversationId(list[0].id);
                setActiveTitle(list[0].title);
            }
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load saved conversations.");
        } finally {
            setLoadingConversations(false);
        }
    }, [activeConversationId]);

    useEffect(() => {
        loadConversations();
    }, [loadConversations]);

    const loadMessages = useCallback(async (convId) => {
        if (!convId) {
            setMessages([]);
            return;
        }
        try {
            setLoadingMessages(true);
            const res = await getConversationMessages(convId);
            const list = Array.isArray(res?.data) ? res.data : [];
            setMessages(
                list.map((m) => ({
                    id: m.id,
                    role: m.role,
                    message: m.message,
                    modelName: m.modelName,
                    createdAt: m.createdAt
                }))
            );
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load conversation messages.");
        } finally {
            setLoadingMessages(false);
        }
    }, []);

    useEffect(() => {
        if (activeConversationId) {
            loadMessages(activeConversationId);
        } else {
            setMessages([]);
        }
    }, [activeConversationId, loadMessages]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, sending]);

    const handleNewChat = async () => {
        try {
            setError("");
            const res = await createConversation("New Conversation");
            const created = res?.data || res;
            setConversations((prev) => [created, ...prev]);
            setActiveConversationId(created.id);
            setActiveTitle(created.title);
            setMessages([]);
            setTimeout(() => inputRef.current?.focus(), 100);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to create a new conversation.");
        }
    };

    const handleSelectConversation = (conv) => {
        setError("");
        setActiveConversationId(conv.id);
        setActiveTitle(conv.title);
    };

    const handleStartRename = (e, conv) => {
        e.stopPropagation();
        setEditingId(conv.id);
        setEditingTitle(conv.title);
    };

    const handleSaveRename = async (e, convId) => {
        e.stopPropagation();
        if (!editingTitle.trim()) return;
        try {
            const res = await renameConversation(convId, editingTitle.trim());
            const updated = res?.data || res;
            setConversations((prev) =>
                prev.map((c) => (c.id === convId ? { ...c, title: updated.title } : c))
            );
            if (activeConversationId === convId) {
                setActiveTitle(updated.title);
            }
            setEditingId(null);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to rename conversation.");
        }
    };

    const handleDeleteConversation = async (e, convId) => {
        e.stopPropagation();
        try {
            await deleteConversation(convId);
            const remaining = conversations.filter((c) => c.id !== convId);
            setConversations(remaining);
            if (activeConversationId === convId) {
                if (remaining.length > 0) {
                    setActiveConversationId(remaining[0].id);
                    setActiveTitle(remaining[0].title);
                } else {
                    setActiveConversationId(null);
                    setActiveTitle("New Conversation");
                    setMessages([]);
                }
            }
        } catch (err) {
            setError(err.response?.data?.message || "Failed to delete conversation.");
        }
    };

    const handleSend = async (customText = null) => {
        const text = (typeof customText === "string" ? customText : question).trim();
        if (!text || sending) return;

        setError("");
        setQuestion("");
        setSending(true);

        const tempUserId = `temp_user_${Date.now()}`;
        setMessages((prev) => [
            ...prev,
            {
                id: tempUserId,
                role: "User",
                message: text,
                createdAt: new Date().toISOString()
            }
        ]);

        try {
            const res = await askLoanAssistant({
                conversationId: activeConversationId,
                question: text
            });

            const payload = res?.data || res;

            if (payload.dataScope) setDataScope(payload.dataScope);

            setMessages((prev) => [
                ...prev.filter((m) => m.id !== tempUserId),
                {
                    id: payload.userMessage.id,
                    role: "User",
                    message: payload.userMessage.message,
                    createdAt: payload.userMessage.createdAt
                },
                {
                    id: payload.assistantMessage.id,
                    role: "Assistant",
                    message: payload.assistantMessage.message,
                    modelName: payload.assistantMessage.modelName,
                    createdAt: payload.assistantMessage.createdAt,
                    keyMetricsCited: payload.keyMetricsCited || [],
                    suggestedFollowUps: payload.suggestedFollowUps || []
                }
            ]);

            setActiveConversationId(payload.conversationId);
            setActiveTitle(payload.conversationTitle);

            // Sync sidebar conversation list & ordering
            const convRes = await getConversations();
            if (Array.isArray(convRes?.data)) {
                setConversations(convRes.data);
            }
        } catch (err) {
            setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
            setQuestion(text);
            setError(
                err.response?.data?.detail ||
                err.response?.data?.message ||
                "Unable to get response from Groq AI Loan Assistant."
            );
        } finally {
            setSending(false);
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <MainLayout user={user}>
            <div className="space-y-4">
                {/* Page Header */}
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2.5">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/25">
                                <Bot size={20} />
                            </span>
                            <span>AI Loan Assistant</span>
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500">
                            Authorized employee natural-language chat grounded in role-scoped SQL Server LMS data with saved conversation history.
                        </p>
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 self-start sm:self-auto">
                        <ShieldCheck size={14} /> {dataScope || "Role-Scoped LMS Access"}
                    </span>
                </div>

                {/* Chat Workspace Container */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[680px]">
                    {/* Left Sidebar: Saved Conversations */}
                    <div className="lg:col-span-4 xl:col-span-3 flex flex-col rounded-3xl border border-pink-100 bg-white shadow-sm overflow-hidden">
                        <div className="p-3.5 border-b border-pink-100 bg-pink-50/30 flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-zinc-600 flex items-center gap-1.5">
                                <MessageSquare size={14} className="text-pink-600" />
                                Chat History
                            </span>
                            <button
                                type="button"
                                onClick={handleNewChat}
                                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95 transition"
                            >
                                <Plus size={14} /> New Chat
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                            {loadingConversations ? (
                                <div className="py-8 text-center text-xs text-zinc-400">
                                    Loading conversations...
                                </div>
                            ) : conversations.length === 0 ? (
                                <div className="py-8 px-3 text-center text-xs text-zinc-400">
                                    No saved conversations yet. Start asking questions below or click New Chat.
                                </div>
                            ) : (
                                conversations.map((conv) => {
                                    const isActive = conv.id === activeConversationId;
                                    const isEditing = editingId === conv.id;

                                    return (
                                        <div
                                            key={conv.id}
                                            onClick={() => !isEditing && handleSelectConversation(conv)}
                                            className={`group flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 cursor-pointer transition text-xs ${isActive
                                                    ? "bg-pink-50 border border-pink-200 text-pink-900 font-semibold"
                                                    : "hover:bg-zinc-50 border border-transparent text-zinc-700"
                                                }`}
                                        >
                                            {isEditing ? (
                                                <div className="flex items-center gap-1 flex-1" onClick={(e) => e.stopPropagation()}>
                                                    <input
                                                        type="text"
                                                        value={editingTitle}
                                                        onChange={(e) => setEditingTitle(e.target.value)}
                                                        className="w-full rounded-lg border border-pink-300 bg-white px-2 py-1 text-xs focus:outline-none"
                                                        autoFocus
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleSaveRename(e, conv.id)}
                                                        className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                                                    >
                                                        <Check size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); setEditingId(null); }}
                                                        className="p-1 text-zinc-400 hover:bg-zinc-100 rounded"
                                                    >
                                                        <X size={13} />
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate">{conv.title}</p>
                                                        <p className="text-[10px] text-zinc-400 font-normal mt-0.5">
                                                            {conv.messageCount} msgs • {new Date(conv.updatedAt || conv.createdAt).toLocaleDateString()}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => handleStartRename(e, conv)}
                                                            title="Rename"
                                                            className="p-1 text-zinc-400 hover:text-pink-600 rounded"
                                                        >
                                                            <Pencil size={12} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => handleDeleteConversation(e, conv.id)}
                                                            title="Delete"
                                                            className="p-1 text-zinc-400 hover:text-red-600 rounded"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* Right Pane: Active Conversation */}
                    <div className="lg:col-span-8 xl:col-span-9 flex flex-col rounded-3xl border border-pink-100 bg-white shadow-xl shadow-pink-500/5 overflow-hidden">
                        {/* Conversation Title Bar */}
                        <div className="px-5 py-3.5 border-b border-pink-100 bg-pink-50/20 flex items-center justify-between">
                            <div className="flex items-center gap-2 min-w-0">
                                <Bot size={16} className="text-pink-600 shrink-0" />
                                <h2 className="text-sm font-bold text-zinc-900 truncate">{activeTitle}</h2>
                            </div>
                            <span className="text-[11px] text-zinc-400 shrink-0">
                                Recent 12 messages sent as AI context
                            </span>
                        </div>

                        {/* Messages Scroll Area */}
                        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gradient-to-b from-white via-pink-50/10 to-white">
                            {loadingMessages ? (
                                <div className="flex items-center justify-center h-full text-xs text-zinc-400 gap-2">
                                    <Loader2 size={16} className="animate-spin text-pink-500" />
                                    Loading conversation history...
                                </div>
                            ) : messages.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-center max-w-xl mx-auto px-4">
                                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-pink-100 text-pink-600 mb-3">
                                        <Database size={26} />
                                    </div>
                                    <h3 className="text-base font-bold text-zinc-900">
                                        Ask Questions About Live LMS Operations
                                    </h3>
                                    <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed">
                                        Conversations are permanently saved to SQL Server for your account. Try one of these example employee queries:
                                    </p>
                                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                                        {EMPLOYEE_STARTERS.map((q, i) => (
                                            <button
                                                key={i}
                                                type="button"
                                                disabled={sending}
                                                onClick={() => handleSend(q)}
                                                className="rounded-full border border-pink-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-pink-400 hover:bg-pink-50 hover:text-pink-700 transition"
                                            >
                                                {q}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                messages.map((m) => {
                                    const isUser = (m.role || "").toLowerCase() === "user";
                                    return (
                                        <div
                                            key={m.id}
                                            className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
                                        >
                                            <div
                                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${isUser
                                                        ? "bg-gradient-to-br from-pink-500 to-rose-500 text-white"
                                                        : "border border-pink-200 bg-pink-50 text-pink-600"
                                                    }`}
                                            >
                                                {isUser ? <User size={15} /> : <Bot size={15} />}
                                            </div>

                                            <div
                                                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm shadow-sm ${isUser
                                                        ? "bg-gradient-to-r from-pink-600 to-rose-500 text-white font-medium rounded-tr-none"
                                                        : "border border-pink-100 bg-white text-zinc-800 rounded-tl-none space-y-2.5"
                                                    }`}
                                            >
                                                <div className="whitespace-pre-line leading-relaxed">{m.message}</div>

                                                {!isUser && m.keyMetricsCited?.length > 0 && (
                                                    <div className="pt-2 border-t border-pink-100 flex flex-wrap gap-1.5">
                                                        {m.keyMetricsCited.map((metric, idx) => (
                                                            <span
                                                                key={idx}
                                                                className="inline-flex items-center gap-1 rounded-lg border border-pink-200 bg-pink-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-pink-800"
                                                            >
                                                                <Database size={10} /> {metric}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}

                                                {!isUser && m.suggestedFollowUps?.length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                                        {m.suggestedFollowUps.map((f, idx) => (
                                                            <button
                                                                key={idx}
                                                                type="button"
                                                                disabled={sending}
                                                                onClick={() => handleSend(f)}
                                                                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-left text-[11px] text-zinc-600 hover:border-pink-300 hover:bg-pink-50 hover:text-pink-700 transition cursor-pointer"
                                                            >
                                                                <CornerDownRight size={11} className="shrink-0 text-pink-500" />
                                                                <span>{f}</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}

                                                <div className={`text-[10px] ${isUser ? "text-pink-100 text-right" : "text-zinc-400"}`}>
                                                    {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                    {!isUser && m.modelName ? ` • ${m.modelName}` : ""}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}

                            {sending && (
                                <div className="flex items-start gap-3">
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-pink-200 bg-pink-50 text-pink-600">
                                        <Bot size={15} />
                                    </div>
                                    <div className="rounded-2xl rounded-tl-none border border-pink-100 bg-white px-4 py-3 text-xs text-zinc-600 shadow-sm flex items-center gap-2">
                                        <Sparkles size={14} className="text-pink-500 animate-spin" />
                                        <span>Querying LMS database &amp; waiting for Groq AI...</span>
                                    </div>
                                </div>
                            )}

                            <div ref={bottomRef} />
                        </div>

                        {error && (
                            <div className="mx-5 mb-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 flex items-center gap-2">
                                <AlertTriangle size={14} className="shrink-0 text-red-600" />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Input Bar */}
                        <div className="border-t border-pink-100 bg-white p-3.5 flex items-center gap-3">
                            <input
                                ref={inputRef}
                                type="text"
                                value={question}
                                onChange={(e) => setQuestion(e.target.value)}
                                onKeyDown={handleKeyDown}
                                disabled={sending}
                                placeholder="Ask a question about LMS loans, applications, overdue payments, or your assigned workload..."
                                className="flex-1 rounded-2xl border border-pink-200 bg-pink-50/20 px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-pink-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-pink-500"
                            />
                            <button
                                type="button"
                                onClick={() => handleSend()}
                                disabled={!question.trim() || sending}
                                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-pink-500/25 transition-all duration-200 hover:brightness-105 disabled:opacity-50 cursor-pointer"
                            >
                                <Send size={14} />
                                <span>Send</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
