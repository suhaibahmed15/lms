
import { useEffect, useRef, useState } from "react";
import {
    Bot,
    Plus,
    Send,
    MessageSquare,
    Trash2,
    Menu,
    X,
    Loader2,
    Sparkles,
    User,
    AlertCircle,
    Clock
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
    getAIConversations,
    getAIConversation,
    sendAIMessage,
    deleteAIConversation
} from "../services/aiChatService";
import { isDemoMode } from "../utils/auth";

const suggestions = [
    "What is the loan repayment policy?",
    "Show me my active loans.",
    "Explain the loan application process.",
    "What happens if I miss a repayment?"
];

function getErrorMessage(error) {
    return (
        error?.response?.data?.message ||
        error?.response?.data?.title ||
        error?.message ||
        "Something went wrong. Please try again."
    );
}

function formatDate(date) {
    if (!date) return "";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "";

    return parsedDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
    });
}

function MessageContent({ content }) {
    return (
        <div className="ai-markdown text-sm leading-7 text-gray-800 dark:text-gray-200">
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                    h1: ({ children }) => (
                        <h1 className="mb-3 mt-5 text-xl font-bold text-gray-900 dark:text-white">
                            {children}
                        </h1>
                    ),
                    h2: ({ children }) => (
                        <h2 className="mb-2 mt-4 text-lg font-bold text-gray-900 dark:text-white">
                            {children}
                        </h2>
                    ),
                    h3: ({ children }) => (
                        <h3 className="mb-2 mt-3 font-bold text-gray-900 dark:text-white">
                            {children}
                        </h3>
                    ),
                    p: ({ children }) => (
                        <p className="mb-3 last:mb-0">{children}</p>
                    ),
                    ul: ({ children }) => (
                        <ul className="mb-3 ml-5 list-disc space-y-1">
                            {children}
                        </ul>
                    ),
                    ol: ({ children }) => (
                        <ol className="mb-3 ml-5 list-decimal space-y-1">
                            {children}
                        </ol>
                    ),
                    li: ({ children }) => (
                        <li className="pl-1">{children}</li>
                    ),
                    strong: ({ children }) => (
                        <strong className="font-bold text-gray-900 dark:text-white">
                            {children}
                        </strong>
                    ),
                    blockquote: ({ children }) => (
                        <blockquote className="my-3 border-l-4 border-orange-500 bg-orange-50 p-3 dark:bg-orange-950/30">
                            {children}
                        </blockquote>
                    ),
                    table: ({ children }) => (
                        <div className="my-4 overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
                            <table className="w-full border-collapse text-left text-sm">
                                {children}
                            </table>
                        </div>
                    ),
                    th: ({ children }) => (
                        <th className="border-b border-gray-200 bg-gray-100 px-4 py-3 font-bold dark:border-gray-700 dark:bg-gray-800">
                            {children}
                        </th>
                    ),
                    td: ({ children }) => (
                        <td className="border-b border-gray-100 px-4 py-3 dark:border-gray-700">
                            {children}
                        </td>
                    ),
                    code: ({ children, className }) => {
                        const isBlock = Boolean(className);

                        return isBlock ? (
                            <code className="block overflow-x-auto text-sm text-gray-100">
                                {children}
                            </code>
                        ) : (
                            <code className="rounded bg-gray-200 px-1.5 py-0.5 text-xs text-orange-700 dark:bg-gray-700 dark:text-orange-300">
                                {children}
                            </code>
                        );
                    },
                    pre: ({ children }) => (
                        <pre className="my-3 overflow-x-auto rounded-lg bg-gray-900 p-4 text-sm">
                            {children}
                        </pre>
                    ),
                    a: ({ children, href }) => (
                        <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-orange-600 underline hover:text-orange-700"
                        >
                            {children}
                        </a>
                    )
                }}
            >
                {content || ""}
            </ReactMarkdown>
        </div>
    );
}

export default function AIChat() {
    const [conversations, setConversations] = useState([]);
    const [activeConversationId, setActiveConversationId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");

    const [loadingConversations, setLoadingConversations] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sending, setSending] = useState(false);

    const [error, setError] = useState("");
    const [sidebarOpen, setSidebarOpen] = useState(true);

    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    // Load conversation history
    const loadConversations = async () => {
        try {
            const data = await getAIConversations();
            setConversations(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Failed to load conversations:", err);
            setError(getErrorMessage(err));
        } finally {
            setLoadingConversations(false);
        }
    };

    useEffect(() => {
        loadConversations();
    }, []);

    // Automatically scroll to the latest message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth"
        });
    }, [messages, sending]);

    // Start a new conversation
    const handleNewChat = () => {
        setActiveConversationId(null);
        setMessages([]);
        setInput("");
        setError("");
        setSidebarOpen(false);
        inputRef.current?.focus();
    };

    // Open an existing conversation
    const handleOpenConversation = async (conversationId) => {
        if (sending) return;

        setLoadingMessages(true);
        setError("");
        setActiveConversationId(conversationId);
        setSidebarOpen(false);

        try {
            const data = await getAIConversation(conversationId);

            if (!data) {
                throw new Error("Conversation could not be found.");
            }

            const historyMessages = Array.isArray(data.messages)
                ? data.messages.map((message) => ({
                    id: message.id,
                    role: String(message.role || "").toLowerCase(),
                    content: message.content || "",
                    createdAt: message.createdAt
                }))
                : [];

            setMessages(historyMessages);
        } catch (err) {
            console.error("Failed to open conversation:", err);
            setMessages([]);
            setError(getErrorMessage(err));
        } finally {
            setLoadingMessages(false);
        }
    };

    // Delete a conversation
    const handleDeleteConversation = async (event, conversationId) => {
        event.stopPropagation();

        const confirmed = window.confirm(
            "Are you sure you want to delete this conversation?"
        );

        if (!confirmed) return;

        try {
            await deleteAIConversation(conversationId);

            setConversations((previous) =>
                previous.filter((item) => item.id !== conversationId)
            );

            if (activeConversationId === conversationId) {
                setActiveConversationId(null);
                setMessages([]);
                setError("");
            }
        } catch (err) {
            console.error("Failed to delete conversation:", err);
            setError(getErrorMessage(err));
        }
    };

    // Send a message to the AI
    const handleSendMessage = async (event) => {
        event?.preventDefault();

        const question = input.trim();

        if (!question || sending || loadingMessages) return;

        setError("");
        setInput("");

        const userMessage = {
            id: `user-${Date.now()}`,
            role: "user",
            content: question,
            createdAt: new Date().toISOString()
        };

        setMessages((previous) => [...previous, userMessage]);
        setSending(true);

        try {
            const result = await sendAIMessage(
                question,
                activeConversationId
            );

            if (!result) {
                throw new Error("The AI did not return a response.");
            }

            const conversationId = result.conversationId;

            const assistantMessage = {
                id: `assistant-${Date.now()}`,
                role: "assistant",
                content: result.answer || "I could not generate an answer.",
                createdAt: new Date().toISOString()
            };

            setMessages((previous) => [
                ...previous,
                assistantMessage
            ]);

            if (conversationId) {
                setActiveConversationId(conversationId);
            }

            // Refresh conversation sidebar
            try {
                const updatedConversations = await getAIConversations();

                setConversations(
                    Array.isArray(updatedConversations)
                        ? updatedConversations
                        : []
                );
            } catch (refreshError) {
                console.error(
                    "Could not refresh conversation list:",
                    refreshError
                );
            }
        } catch (err) {
            console.error("AI message failed:", err);
            setError(getErrorMessage(err));
        } finally {
            setSending(false);
            inputRef.current?.focus();
        }
    };

    const handleSuggestion = (question) => {
        setInput(question);
        inputRef.current?.focus();
    };

    return (
        <div className="flex h-[calc(100vh-80px)] min-h-[500px] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-950">

            {/* Sidebar */}
            <aside
                className={`
                    ${sidebarOpen ? "flex" : "hidden"}
                    absolute inset-y-0 left-0 z-30 h-full w-72
                    flex-col border-r border-gray-200 bg-gray-50
                    dark:border-gray-700 dark:bg-gray-900
                    md:relative md:flex md:translate-x-0
                    ${sidebarOpen ? "md:w-72" : "md:w-0 md:overflow-hidden"}
                `}
            >
                {/* Sidebar Header */}
                <div className="flex items-center justify-between border-b border-gray-200 p-4 dark:border-gray-700">
                    <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-500 text-white">
                            <Bot size={21} />
                        </div>

                        <div>
                            <h2 className="font-bold text-gray-900 dark:text-white">
                                LMS Assistant
                            </h2>
                            <p className="text-xs text-gray-500">
                                AI-powered assistance
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={() => setSidebarOpen(false)}
                        className="rounded-lg p-2 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-800 md:hidden"
                        aria-label="Close sidebar"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* New Chat */}
                <div className="p-4">
                    <button
                        onClick={handleNewChat}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-3 font-semibold text-white transition hover:bg-orange-600"
                    >
                        <Plus size={18} />
                        New Conversation
                    </button>
                </div>

                {/* Conversation History */}
                <div className="flex-1 overflow-y-auto px-3 pb-4">
                    <div className="mb-3 flex items-center gap-2 px-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                        <Clock size={14} />
                        Recent Conversations
                    </div>

                    {loadingConversations ? (
                        <div className="flex justify-center py-8">
                            <Loader2
                                className="animate-spin text-orange-500"
                                size={23}
                            />
                        </div>
                    ) : conversations.length === 0 ? (
                        <p className="px-3 py-6 text-center text-sm text-gray-500">
                            No conversations yet.
                        </p>
                    ) : (
                        <div className="space-y-1">
                            {conversations.map((conversation) => (
                                <div
                                    key={conversation.id}
                                    onClick={() =>
                                        handleOpenConversation(conversation.id)
                                    }
                                    className={`
                                        group flex cursor-pointer items-center gap-2
                                        rounded-lg px-3 py-3 transition
                                        ${
                                            activeConversationId === conversation.id
                                                ? "bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300"
                                                : "text-gray-700 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-800"
                                        }
                                    `}
                                >
                                    <MessageSquare
                                        size={17}
                                        className="shrink-0"
                                    />

                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium">
                                            {conversation.title || "New Conversation"}
                                        </p>

                                        <p className="mt-1 text-xs text-gray-500">
                                            {formatDate(
                                                conversation.updatedAt ||
                                                conversation.createdAt
                                            )}
                                        </p>
                                    </div>

                                    <button
                                        onClick={(event) =>
                                            handleDeleteConversation(
                                                event,
                                                conversation.id
                                            )
                                        }
                                        className="rounded-md p-1.5 text-gray-400 opacity-100 transition hover:bg-red-100 hover:text-red-600 md:opacity-0 md:group-hover:opacity-100"
                                        title="Delete conversation"
                                        aria-label="Delete conversation"
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Sidebar Footer */}
                <div className="border-t border-gray-200 p-4 dark:border-gray-700">
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Sparkles size={15} className="text-orange-500" />
                        Powered by LMS AI
                    </div>
                </div>
            </aside>

            {/* Main Chat */}
            <main className="flex min-w-0 flex-1 flex-col">

                {/* Topbar */}
                <header className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700 sm:px-6">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                            aria-label="Toggle sidebar"
                        >
                            <Menu size={21} />
                        </button>

                        <div>
                            <h1 className="font-bold text-gray-900 dark:text-white">
                                AI Loan Assistant
                            </h1>
                            <p className="text-xs text-gray-500">
                                Your intelligent loan management assistant
                            </p>
                        </div>
                    </div>

                    <div className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
                        isDemoMode()
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-400"
                    }`}>
                        <span className={`h-2 w-2 rounded-full ${isDemoMode() ? "bg-amber-500" : "bg-green-500"}`} />
                        {isDemoMode() ? "Demo Preview" : "Online"}
                    </div>
                </header>

                {isDemoMode() && (
                    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 sm:px-6">
                        <strong>Demo Preview:</strong> Live RAG AI Chat (Qdrant + Groq + SQL Server) requires real authenticated login. Responses below are generated locally from sample demo data with zero backend requests.
                    </div>
                )}

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">

                    {loadingMessages ? (
                        <div className="flex h-full items-center justify-center">
                            <div className="text-center">
                                <Loader2
                                    className="mx-auto mb-3 animate-spin text-orange-500"
                                    size={32}
                                />
                                <p className="text-sm text-gray-500">
                                    Loading conversation...
                                </p>
                            </div>
                        </div>
                    ) : messages.length === 0 ? (

                        /* Welcome Screen */
                        <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center text-center">

                            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-orange-100 text-orange-600 dark:bg-orange-950/50">
                                <Bot size={42} />
                            </div>

                            <h2 className="mb-3 text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">
                                Welcome to LMS AI Assistant
                            </h2>

                            <p className="mb-8 max-w-xl text-sm leading-6 text-gray-500 dark:text-gray-400">
                                Ask questions about your loan applications,
                                repayments, loan policies, and account
                                information. I'm here to help.
                            </p>

                            <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                                {suggestions.map((suggestion, index) => (
                                    <button
                                        key={index}
                                        onClick={() =>
                                            handleSuggestion(suggestion)
                                        }
                                        className="rounded-xl border border-gray-200 bg-white p-4 text-left text-sm text-gray-700 transition hover:border-orange-400 hover:bg-orange-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-orange-950/20"
                                    >
                                        <div className="mb-2 flex items-center gap-2 text-orange-500">
                                            <Sparkles size={16} />
                                            <span className="text-xs font-semibold">
                                                Suggested question
                                            </span>
                                        </div>

                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        </div>

                    ) : (

                        /* Chat Messages */
                        <div className="mx-auto max-w-4xl space-y-7">

                            {messages.map((message, index) => {
                                const isUser =
                                    message.role === "user" ||
                                    message.role === "human";

                                return (
                                    <div
                                        key={message.id || index}
                                        className={`flex gap-3 ${
                                            isUser ? "flex-row-reverse" : ""
                                        }`}
                                    >
                                        {/* Avatar */}
                                        <div
                                            className={`
                                                flex h-9 w-9 shrink-0
                                                items-center justify-center
                                                rounded-full
                                                ${
                                                    isUser
                                                        ? "bg-gray-800 text-white dark:bg-gray-700"
                                                        : "bg-orange-500 text-white"
                                                }
                                            `}
                                        >
                                            {isUser ? (
                                                <User size={18} />
                                            ) : (
                                                <Bot size={20} />
                                            )}
                                        </div>

                                        {/* Message */}
                                        <div
                                            className={`
                                                min-w-0 max-w-[88%] rounded-2xl p-4 sm:max-w-[85%]
                                                ${
                                                    isUser
                                                        ? "rounded-tr-sm bg-orange-500 text-white"
                                                        : "rounded-tl-sm bg-gray-100 dark:bg-gray-900"
                                                }
                                            `}
                                        >
                                            <p
                                                className={`mb-2 text-xs font-bold ${
                                                    isUser
                                                        ? "text-orange-100"
                                                        : "text-orange-600 dark:text-orange-400"
                                                }`}
                                            >
                                                {isUser
                                                    ? "You"
                                                    : "LMS AI Assistant"}
                                            </p>

                                            {isUser ? (
                                                <div className="whitespace-pre-wrap break-words text-sm leading-7 text-white">
                                                    {message.content}
                                                </div>
                                            ) : (
                                                <MessageContent
                                                    content={message.content}
                                                />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {/* AI Typing Indicator */}
                            {sending && (
                                <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-500 text-white">
                                        <Bot size={20} />
                                    </div>

                                    <div className="flex items-center gap-2 rounded-xl bg-gray-100 px-4 py-3 dark:bg-gray-900">
                                        <Loader2
                                            size={16}
                                            className="animate-spin text-orange-500"
                                        />
                                        <span className="text-sm text-gray-500">
                                            AI is thinking...
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>

                {/* Error Message */}
                {error && (
                    <div className="mx-auto mb-3 flex w-full max-w-4xl items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                        <AlertCircle size={18} className="shrink-0" />
                        <span className="flex-1">{error}</span>

                        <button
                            onClick={() => setError("")}
                            className="rounded p-1 hover:bg-red-100 dark:hover:bg-red-900"
                            aria-label="Dismiss error"
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                {/* Input Area */}
                <div className="border-t border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-950 sm:px-6">
                    <form
                        onSubmit={handleSendMessage}
                        className="mx-auto flex max-w-4xl items-end gap-3"
                    >
                        <div className="flex-1 rounded-xl border border-gray-300 bg-gray-50 transition focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 dark:border-gray-700 dark:bg-gray-900 dark:focus-within:ring-orange-950">
                            <textarea
                                ref={inputRef}
                                value={input}
                                onChange={(event) =>
                                    setInput(event.target.value)
                                }
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Enter" &&
                                        !event.shiftKey
                                    ) {
                                        event.preventDefault();
                                        handleSendMessage(event);
                                    }
                                }}
                                placeholder="Ask anything about your loans..."
                                rows={1}
                                disabled={sending || loadingMessages}
                                className="max-h-36 min-h-[48px] w-full resize-none bg-transparent px-4 py-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 disabled:opacity-60 dark:text-white"
                            />

                            <div className="flex items-center justify-between px-4 pb-2">
                                <span className="text-xs text-gray-400">
                                    Press Enter to send · Shift + Enter for a new line
                                </span>

                                <span className="text-xs text-gray-400">
                                    LMS AI
                                </span>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={
                                !input.trim() ||
                                sending ||
                                loadingMessages
                            }
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
                            aria-label="Send message"
                        >
                            {sending ? (
                                <Loader2
                                    size={21}
                                    className="animate-spin"
                                />
                            ) : (
                                <Send size={20} />
                            )}
                        </button>
                    </form>

                    <p className="mt-3 text-center text-xs text-gray-400">
                        AI-generated responses may not always be accurate.
                        Verify important financial information.
                    </p>
                </div>
            </main>
        </div>
    );
}
