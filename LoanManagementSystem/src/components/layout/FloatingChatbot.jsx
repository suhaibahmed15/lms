import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CornerDownRight,
  Database,
  History,
  Loader2,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  askLoanAssistant,
  createConversation,
  deleteConversation,
  getConversationMessages,
  getConversations,
  renameConversation,
} from "../../services/aiService";
import { getMyRole } from "../../services/roleService";
import { getEffectivePermissionsByUser } from "../../services/permissionService";
import { getUserId } from "../../utils/auth";

const BUTTON_SIZE = 52;
const EDGE_MARGIN = 16;
const POS_STORAGE_KEY = "lms_chatbot_button_pos";

const clamp = (value, min, max) =>
  Math.min(Math.max(value, min), Math.max(min, max));

const QUICK_PROMPTS = [
  "How many active loans are currently available?",
  "What are the late payment policy rules and penalty percentages?",
  "Which loans have overdue installments?",
  "What is the total outstanding loan amount?",
];

export default function FloatingChatbot() {
  const [authorized, setAuthorized] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [activeTitle, setActiveTitle] = useState("LMS Assistant");
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");

  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [dataScope, setDataScope] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState("");

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== "undefined" ? window.innerWidth : 1280,
    height: typeof window !== "undefined" ? window.innerHeight : 800,
  }));

  const [buttonPos, setButtonPos] = useState(() => {
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const fallback = {
      x: Math.max(EDGE_MARGIN, vw - BUTTON_SIZE - 24),
      y: Math.max(EDGE_MARGIN, vh - BUTTON_SIZE - 24),
    };

    try {
      const saved = localStorage.getItem(POS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
          return {
            x: clamp(parsed.x, EDGE_MARGIN, vw - BUTTON_SIZE - EDGE_MARGIN),
            y: clamp(parsed.y, EDGE_MARGIN, vh - BUTTON_SIZE - EDGE_MARGIN),
          };
        }
      }
    } catch {
      // Ignore malformed storage values
    }

    return fallback;
  });

  const [panelPosOverride, setPanelPosOverride] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef(null);
  const didDragRef = useRef(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const panelWidth = Math.min(
    isExpanded ? 700 : 420,
    Math.max(300, viewport.width - EDGE_MARGIN * 2),
  );
  const panelHeight = Math.min(
    isExpanded ? 640 : 540,
    Math.max(360, viewport.height - EDGE_MARGIN * 2),
  );

  // Keep floating button & panel cleanly inside viewport when browser window resizes
  useEffect(() => {
    const handleResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ width: vw, height: vh });
      setButtonPos((prev) => ({
        x: clamp(prev.x, EDGE_MARGIN, vw - BUTTON_SIZE - EDGE_MARGIN),
        y: clamp(prev.y, EDGE_MARGIN, vh - BUTTON_SIZE - EDGE_MARGIN),
      }));
      setPanelPosOverride((prev) => {
        if (!prev) return null;
        const w = Math.min(
          isExpanded ? 700 : 420,
          Math.max(300, vw - EDGE_MARGIN * 2),
        );
        const h = Math.min(
          isExpanded ? 640 : 540,
          Math.max(360, vh - EDGE_MARGIN * 2),
        );
        return {
          x: clamp(prev.x, EDGE_MARGIN, vw - w - EDGE_MARGIN),
          y: clamp(prev.y, EDGE_MARGIN, vh - h - EDGE_MARGIN),
        };
      });
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isExpanded]);

  // Global mouse/pointer drag tracking so launcher and window float smoothly with cursor
  useEffect(() => {
    const handlePointerMove = (e) => {
      const drag = dragStateRef.current;
      if (!drag) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;

      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        setIsDragging(true);
      }

      if (!drag.moved) return;

      if (drag.mode === "button") {
        const nextPos = {
          x: clamp(
            drag.originX + dx,
            EDGE_MARGIN,
            window.innerWidth - BUTTON_SIZE - EDGE_MARGIN,
          ),
          y: clamp(
            drag.originY + dy,
            EDGE_MARGIN,
            window.innerHeight - BUTTON_SIZE - EDGE_MARGIN,
          ),
        };
        drag.latestPos = nextPos;
        setButtonPos(nextPos);
        setPanelPosOverride(null);
      } else if (drag.mode === "panel") {
        const nextPos = {
          x: clamp(
            drag.originX + dx,
            EDGE_MARGIN,
            window.innerWidth - drag.panelW - EDGE_MARGIN,
          ),
          y: clamp(
            drag.originY + dy,
            EDGE_MARGIN,
            window.innerHeight - drag.panelH - EDGE_MARGIN,
          ),
        };
        drag.latestPos = nextPos;
        setPanelPosOverride(nextPos);
      }
    };

    const handlePointerUp = () => {
      const drag = dragStateRef.current;
      if (!drag) return;
      dragStateRef.current = null;
      setIsDragging(false);

      if (drag.moved) {
        didDragRef.current = true;
        setTimeout(() => {
          didDragRef.current = false;
        }, 140);

        if (drag.mode === "button" && drag.latestPos) {
          try {
            localStorage.setItem(
              POS_STORAGE_KEY,
              JSON.stringify(drag.latestPos),
            );
          } catch {
            // Ignore storage quota errors
          }
        }
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, []);

  // Determine whether logged-in user is an internal employee allowed to use the assistant
  useEffect(() => {
    let mounted = true;
    const checkAccess = async () => {
      try {
        const userId = getUserId();
        if (!userId) return;

        const [roleRes, permRes] = await Promise.all([
          getMyRole().catch(() => null),
          getEffectivePermissionsByUser(userId).catch(() => []),
        ]);

        if (!mounted) return;

        const roleKey = (
          roleRes?.data?.key ||
          roleRes?.key ||
          ""
        ).toUpperCase();
        const perms = Array.isArray(permRes?.data)
          ? permRes.data
          : Array.isArray(permRes)
            ? permRes
            : [];
        const permKeys = perms.map((p) => p.key?.toUpperCase());

        const canUse =
          roleKey !== "CUSTOMER" &&
          (roleKey === "ADMIN" ||
            roleKey === "MANAGER" ||
            roleKey === "OFFICER" ||
            roleKey === "LOAN_OFFICER" ||
            permKeys.includes("AI_LOAN_ASSISTANT_VIEW"));

        setAuthorized(canUse);
      } catch {
        if (mounted) setAuthorized(false);
      }
    };

    checkAccess();
    return () => {
      mounted = false;
    };
  }, []);

  const loadConversations = useCallback(async () => {
    if (!authorized) return;
    try {
      setLoadingConversations(true);
      const res = await getConversations();
      const list = Array.isArray(res?.data) ? res.data : [];
      setConversations(list);

      if (list.length > 0 && activeConversationId == null) {
        setActiveConversationId(list[0].id);
        setActiveTitle(list[0].title);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load saved conversations.",
      );
    } finally {
      setLoadingConversations(false);
    }
  }, [authorized, activeConversationId]);

  useEffect(() => {
    if (isOpen && authorized) {
      loadConversations();
    }
  }, [isOpen, authorized, loadConversations]);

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
          createdAt: m.createdAt,
        })),
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load conversation messages.",
      );
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && activeConversationId) {
      loadMessages(activeConversationId);
    } else if (!activeConversationId) {
      setMessages([]);
    }
  }, [isOpen, activeConversationId, loadMessages]);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending, isOpen]);

  const handleNewChat = async () => {
    try {
      setError("");
      const res = await createConversation("New Conversation");
      const created = res?.data || res;
      setConversations((prev) => [created, ...prev]);
      setActiveConversationId(created.id);
      setActiveTitle(created.title);
      setMessages([]);
      setShowHistory(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to create a new conversation.",
      );
    }
  };

  const handleSaveRename = async (e, convId) => {
    e.stopPropagation();
    if (!editingTitle.trim()) return;
    try {
      const res = await renameConversation(convId, editingTitle.trim());
      const updated = res?.data || res;
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, title: updated.title } : c)),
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
          setActiveTitle("LMS Assistant");
          setMessages([]);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete conversation.");
    }
  };

  const handleSend = async (customText = null) => {
    const text = (
      typeof customText === "string" ? customText : question
    ).trim();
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
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const res = await askLoanAssistant({
        conversationId: activeConversationId,
        question: text,
      });

      const payload = res?.data || res;
      if (payload.dataScope) setDataScope(payload.dataScope);

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempUserId),
        {
          id: payload.userMessage.id,
          role: "User",
          message: payload.userMessage.message,
          createdAt: payload.userMessage.createdAt,
        },
        {
          id: payload.assistantMessage.id,
          role: "Assistant",
          message: payload.assistantMessage.message,
          modelName: payload.assistantMessage.modelName,
          createdAt: payload.assistantMessage.createdAt,
          keyMetricsCited: payload.keyMetricsCited || [],
          suggestedFollowUps: payload.suggestedFollowUps || [],
        },
      ]);

      setActiveConversationId(payload.conversationId);
      setActiveTitle(payload.conversationTitle);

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
          "Unable to get response from LMS Assistant.",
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

  if (!authorized) return null;

  const buttonOnRight = buttonPos.x + BUTTON_SIZE / 2 >= viewport.width / 2;

  // Always open at the same clean docked bottom-right spot with animation
  const defaultPanelCoords = {
    x: clamp(
      viewport.width - panelWidth - 20,
      EDGE_MARGIN,
      viewport.width - panelWidth - EDGE_MARGIN,
    ),
    y: clamp(
      viewport.height - panelHeight - 20,
      EDGE_MARGIN,
      viewport.height - panelHeight - EDGE_MARGIN,
    ),
  };
  const panelCoords = panelPosOverride || defaultPanelCoords;

  const startButtonDrag = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    dragStateRef.current = {
      mode: "button",
      startX: e.clientX,
      startY: e.clientY,
      originX: buttonPos.x,
      originY: buttonPos.y,
      moved: false,
    };
  };

  const startPanelDrag = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest("button")) return;
    e.preventDefault();
    dragStateRef.current = {
      mode: "panel",
      startX: e.clientX,
      startY: e.clientY,
      originX: panelCoords.x,
      originY: panelCoords.y,
      panelW: panelWidth,
      panelH: panelHeight,
      moved: false,
    };
  };

  const handleTriggerClick = () => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    setPanelPosOverride(null);
    setIsOpen(true);
    setTimeout(() => inputRef.current?.focus(), 180);
  };

  const handleCloseChatbot = () => {
    setIsOpen(false);
    setPanelPosOverride(null);
  };

  return (
    <>
      {/* Fixed Docked Chatbot Window (Animated open & close at the same place) */}
      <div
        aria-hidden={!isOpen}
        style={{
          left: `${panelCoords.x}px`,
          top: `${panelCoords.y}px`,
          width: `${panelWidth}px`,
          height: `${panelHeight}px`,
        }}
        className={`fixed z-50 print:hidden flex flex-col overflow-hidden rounded-3xl border border-pink-200 bg-white shadow-2xl shadow-pink-500/20 origin-bottom-right ${
          isDragging
            ? "transition-none"
            : "transition-all duration-200 ease-out"
        } ${
          isOpen
            ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
            : "opacity-0 scale-90 translate-y-4 pointer-events-none"
        }`}
      >
        {/* Header (Drag handle to reposition open window) */}
        <div
          onPointerDown={startPanelDrag}
          title="Drag to move window"
          className="flex items-center justify-between gap-2 bg-gradient-to-r from-pink-600 via-pink-500 to-rose-500 px-4 py-3 text-white cursor-grab active:cursor-grabbing select-none touch-none"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-sm">
              <img
                src="/logo.png"
                alt="LMS Assistant"
                draggable={false}
                className="h-full w-full object-contain pointer-events-none select-none"
              />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold leading-tight">
                {activeTitle || "LMS Loan Assistant"}
              </h3>
              <p className="flex items-center gap-1 text-[11px] text-pink-100 truncate">
                <ShieldCheck size={11} className="shrink-0" />
                <span className="truncate">
                  {dataScope || "Live SQL LMS Assistant"}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              title="Chat History"
              className={`rounded-xl p-2 transition cursor-pointer ${
                showHistory ? "bg-white/25" : "hover:bg-white/15"
              }`}
            >
              <History size={16} />
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              title="New Chat"
              className="rounded-xl p-2 hover:bg-white/15 transition cursor-pointer"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              title={isExpanded ? "Compact View" : "Expand View"}
              className="hidden sm:inline-flex rounded-xl p-2 hover:bg-white/15 transition cursor-pointer"
            >
              {isExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
            <button
              type="button"
              onClick={handleCloseChatbot}
              title="Close Chatbot"
              className="rounded-xl p-2 hover:bg-white/15 transition cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body: History Drawer + Messages */}
        <div className="relative flex flex-1 min-h-0 overflow-hidden">
          {/* Saved Conversations Drawer */}
          {showHistory && (
            <div className="w-60 shrink-0 border-r border-pink-100 bg-pink-50/30 flex flex-col">
              <div className="p-3 border-b border-pink-100 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                  Saved Chats
                </span>
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="inline-flex items-center gap-1 rounded-full bg-pink-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer hover:bg-pink-700"
                >
                  <Plus size={11} /> New
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {loadingConversations ? (
                  <p className="py-6 text-center text-xs text-zinc-400">
                    Loading...
                  </p>
                ) : conversations.length === 0 ? (
                  <p className="py-6 px-2 text-center text-xs text-zinc-400">
                    No saved chats yet.
                  </p>
                ) : (
                  conversations.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    const isEditing = editingId === conv.id;
                    return (
                      <div
                        key={conv.id}
                        onClick={() => {
                          if (!isEditing) {
                            setActiveConversationId(conv.id);
                            setActiveTitle(conv.title);
                            setShowHistory(false);
                          }
                        }}
                        className={`group flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-xs cursor-pointer transition ${
                          isActive
                            ? "bg-pink-100/80 text-pink-900 font-semibold"
                            : "hover:bg-white text-zinc-700"
                        }`}
                      >
                        {isEditing ? (
                          <div
                            className="flex items-center gap-1 flex-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              className="w-full rounded border border-pink-300 bg-white px-1.5 py-0.5 text-xs focus:outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={(e) => handleSaveRename(e, conv.id)}
                              className="text-emerald-600 p-0.5 cursor-pointer"
                            >
                              <Check size={12} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0 flex-1">
                              <p className="truncate">{conv.title}</p>
                              <p className="text-[10px] text-zinc-400">
                                {conv.messageCount} msgs
                              </p>
                            </div>
                            <div className="hidden group-hover:flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingId(conv.id);
                                  setEditingTitle(conv.title);
                                }}
                                className="p-1 text-zinc-400 hover:text-pink-600 cursor-pointer"
                              >
                                <Pencil size={11} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleDeleteConversation(e, conv.id)
                                }
                                className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 size={11} />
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
          )}

          {/* Messages Area */}
          <div className="flex-1 flex flex-col min-w-0 bg-gradient-to-b from-white via-pink-50/15 to-white">
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loadingMessages ? (
                <div className="flex h-full items-center justify-center gap-2 text-xs text-zinc-400">
                  <Loader2 size={15} className="animate-spin text-pink-500" />
                  Loading chat history...
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center px-3">
                  <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-pink-100 bg-white p-2 shadow-sm">
                    <img
                      src="/logo.png"
                      alt="LMS Assistant"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <h4 className="text-sm font-bold text-zinc-900">
                    LMS Operations Assistant
                  </h4>
                  <p className="mt-1 text-xs text-zinc-500 leading-relaxed">
                    Ask questions about live loans, overdue installments,
                    penalties, or applications.
                  </p>
                  <div className="mt-4 flex flex-col gap-1.5 w-full">
                    {QUICK_PROMPTS.map((q, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={sending}
                        onClick={() => handleSend(q)}
                        className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:border-pink-400 hover:bg-pink-50 hover:text-pink-700 transition cursor-pointer"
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
                      className={`flex items-start gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}
                    >
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl overflow-hidden ${
                          isUser
                            ? "bg-gradient-to-br from-pink-500 to-rose-500 text-white"
                            : "border border-pink-200 bg-white p-1"
                        }`}
                      >
                        {isUser ? (
                          <User size={13} />
                        ) : (
                          <img
                            src="/logo.png"
                            alt="LMS"
                            className="h-full w-full object-contain"
                          />
                        )}
                      </div>

                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs shadow-sm ${
                          isUser
                            ? "bg-gradient-to-r from-pink-600 to-rose-500 text-white font-medium rounded-tr-none"
                            : "border border-pink-100 bg-white text-zinc-800 rounded-tl-none space-y-2"
                        }`}
                      >
                        <div className="whitespace-pre-line leading-relaxed">
                          {m.message}
                        </div>

                        {!isUser && m.keyMetricsCited?.length > 0 && (
                          <div className="pt-1.5 border-t border-pink-100 flex flex-wrap gap-1">
                            {m.keyMetricsCited.map((metric, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded-md border border-pink-200 bg-pink-50/70 px-2 py-0.5 text-[10px] font-semibold text-pink-800"
                              >
                                <Database size={9} /> {metric}
                              </span>
                            ))}
                          </div>
                        )}

                        {!isUser && m.suggestedFollowUps?.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {m.suggestedFollowUps.map((f, idx) => (
                              <button
                                key={idx}
                                type="button"
                                disabled={sending}
                                onClick={() => handleSend(f)}
                                className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-left text-[10px] text-zinc-600 hover:border-pink-300 hover:bg-pink-50 hover:text-pink-700 transition cursor-pointer"
                              >
                                <CornerDownRight
                                  size={10}
                                  className="shrink-0 text-pink-500"
                                />
                                <span>{f}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        <div
                          className={`text-[9px] ${isUser ? "text-pink-100 text-right" : "text-zinc-400"}`}
                        >
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {sending && (
                <div className="flex items-start gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-pink-200 bg-white p-1">
                    <img
                      src="/logo.png"
                      alt="LMS"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="rounded-2xl rounded-tl-none border border-pink-100 bg-white px-3.5 py-2.5 text-xs text-zinc-600 shadow-sm flex items-center gap-2">
                    <Loader2 size={13} className="text-pink-500 animate-spin" />
                    <span>Querying LMS database...</span>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {error && (
              <div className="mx-3 mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700 flex items-center gap-1.5">
                <AlertTriangle size={13} className="shrink-0 text-red-600" />
                <span className="truncate">{error}</span>
              </div>
            )}

            {/* Input Bar */}
            <div className="border-t border-pink-100 bg-white p-3 flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={sending}
                placeholder="Ask about loans, overdue payments, policies..."
                className="flex-1 rounded-full border border-pink-200 bg-pink-50/30 px-4 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:border-pink-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!question.trim() || sending}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md shadow-pink-500/25 transition hover:brightness-110 active:scale-95 disabled:opacity-50 cursor-pointer"
                aria-label="Send message"
              >
                <Send size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Draggable Floating Logo Button (Automatically hidden while open, shown when closed) */}
      <div
        aria-hidden={isOpen}
        style={{
          left: `${buttonPos.x}px`,
          top: `${buttonPos.y}px`,
          width: `${BUTTON_SIZE}px`,
          height: `${BUTTON_SIZE}px`,
        }}
        className={`fixed z-50 print:hidden select-none ${
          isDragging
            ? "transition-none"
            : "transition-opacity duration-200 ease-out"
        } ${
          !isOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          type="button"
          onPointerDown={startButtonDrag}
          onClick={handleTriggerClick}
          aria-label={isOpen ? "Close LMS Chatbot" : "Open LMS Chatbot"}
          title="LMS Assistant — Click to open or drag to move"
          className={`group relative flex h-full w-full items-center justify-center rounded-full p-[2px] bg-gradient-to-tr from-pink-600 via-rose-500 to-pink-400 shadow-lg shadow-pink-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 touch-none ${
            isDragging
              ? "cursor-grabbing"
              : "cursor-grab transition-shadow duration-200 hover:shadow-xl hover:shadow-pink-500/30"
          }`}
        >
          <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-white p-1">
            <img
              src="/logo.png"
              alt="Open LMS Assistant"
              draggable={false}
              className="h-full w-full object-contain pointer-events-none select-none"
            />
          </span>

          <span className="pointer-events-none absolute -right-0.5 -top-0.5 inline-flex h-3 w-3 rounded-full border-2 border-white bg-emerald-500 shadow-sm" />

          {!isOpen && !isDragging && (
            <span
              className={`pointer-events-none hidden sm:flex items-center gap-1.5 whitespace-nowrap rounded-full border border-pink-100 bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-zinc-700 shadow-lg shadow-pink-500/10 opacity-0 transition-all duration-200 group-hover:opacity-100 absolute top-1/2 -translate-y-1/2 ${
                buttonOnRight ? "right-full mr-3" : "left-full ml-3"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>LMS Assistant</span>
            </span>
          )}
        </button>
      </div>
    </>
  );
}
