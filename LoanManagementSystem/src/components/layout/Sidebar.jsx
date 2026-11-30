import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { openAIChatbot } from "../common/FloatingAIChatbot";
import {
    Wallet,FileText,LayoutDashboard, Users,  Settings,ShieldCheck,
    CircleHelp,
    Folder,
    CreditCard,
    Bell,
    UserRound,
    ClipboardList,
    FileCheck,
    CalendarDays,
    ListChecks,
    UserCheck,
    CheckCircle,
    Landmark,
    ClipboardCheck,
    CalendarCheck,
    LayoutList,
    KeyRound,
    Layers,
    List,
    History,
    Menu,
    Bot,
    MessageSquare,
    Sparkles,
    ChevronDown,
    ChevronRight,
    X
} from "lucide-react";

const getMenuIcon = (iconName) => {
    const icons = {
        wallet: Wallet,
        "file-text": FileText,
        dashboard: LayoutDashboard,
        users: Users,
        settings: Settings,
        shield: ShieldCheck,
        "shield-check": ShieldCheck,
        help: CircleHelp,
        folder: Folder,
        creditcard: CreditCard,
        "credit-card": CreditCard,
        bell: Bell,
        user: UserRound,
        "clipboard-list": ClipboardList,
        "file-check": FileCheck,
        "calendar-days": CalendarDays,
        "list-check": ListChecks,
        "list-checks": ListChecks,
        list: List,
        "layout-list": LayoutList,
        "key-round": KeyRound,
        key: KeyRound,
        layers: Layers,
        history: History,
        "user-check": UserCheck,
        "check-circle": CheckCircle,
        landmark: Landmark,
        "clipboard-check": ClipboardCheck,
        "calendar-check": CalendarCheck,
        "wallet-cards": Wallet,
        bot: Bot,
        ai: Bot,
        chat: MessageSquare,
        "message-square": MessageSquare,
        sparkles: Sparkles
    };

    const IconComponent = icons[iconName?.toLowerCase()] || Menu;

    return <IconComponent size={18} />;
};

function Sidebar({ menus = [], onClose }) {
    const navigate = useNavigate();
    const location = useLocation();

    // Deduplicate menus by unique route and name per parent so duplicate menus never render twice
    const activeMenus = useMemo(() => {
        const seenRoutes = new Set();
        const seenNamesPerParent = new Set();

        return menus
            .filter((menu) => {
                if (!menu || !menu.isActive) return false;

                const parentId = menu.parentMenuId ?? "root";
                const normalizedName = (menu.name || "").trim().toLowerCase();
                const parentNameKey = `${parentId}:${normalizedName}`;

                // If this parent already has a menu with the exact same name, strip out duplicate
                if (normalizedName && seenNamesPerParent.has(parentNameKey)) {
                    return false;
                }

                const routeKey = (menu.route && menu.route.trim())
                    ? menu.route.trim().toLowerCase()
                    : null;

                if (routeKey && (routeKey.includes("ai-") || routeKey.includes("chatbot") || routeKey === "/ai")) {
                    return false;
                }

                if (routeKey && seenRoutes.has(routeKey)) {
                    return false;
                }

                if (normalizedName) seenNamesPerParent.add(parentNameKey);
                if (routeKey) seenRoutes.add(routeKey);

                return true;
            })
            .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    }, [menus]);

    const routableMenus = useMemo(
        () => activeMenus.filter((menu) => Boolean(menu.route && menu.route.trim())),
        [activeMenus]
    );

    const parentMenus = useMemo(() => {
        const roots = activeMenus
            .filter((menu) => menu.parentMenuId == null)
            .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

        // Keep only parent menus that either have at least one active accessible child
        // OR are independently accessible with their own route.
        return roots.filter((parent) => {
            const hasChildren = routableMenus.some(
                (child) => child.parentMenuId === parent.id
            );
            const hasOwnRoute = Boolean(parent.route && parent.route.trim());
            return hasChildren || hasOwnRoute;
        });
    }, [activeMenus, routableMenus]);

    const getChildMenus = (parentId) => {
        return routableMenus
            .filter((menu) => menu.parentMenuId === parentId)
            .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    };

    // Orphan child menus whose parent is not included in activeMenus
    const orphanMenus = useMemo(() => {
        return routableMenus
            .filter(
                (menu) =>
                    menu.parentMenuId != null &&
                    !activeMenus.some((parent) => parent.id === menu.parentMenuId)
            )
            .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    }, [activeMenus, routableMenus]);

    const [expandedParents, setExpandedParents] = useState({});

    // Automatically expand the parent containing the currently active route
    useEffect(() => {
        const activeChild = routableMenus.find(
            (menu) => menu.parentMenuId != null && menu.route === location.pathname
        );

        if (activeChild?.parentMenuId != null) {
            setExpandedParents((prev) => ({
                ...prev,
                [activeChild.parentMenuId]: true
            }));
        }
    }, [location.pathname, routableMenus]);

    const toggleParent = (parentId) => {
        setExpandedParents((prev) => ({
            ...prev,
            [parentId]: !prev[parentId]
        }));
    };

    const handleNavigation = (route) => {
        if (!route) return;

        navigate(route);

        if (onClose) {
            onClose();
        }
    };

    return (
        <aside className="flex h-screen w-64 flex-col border-r border-pink-100 bg-white/95 text-zinc-800 shadow-xl shadow-pink-500/5 backdrop-blur-xl">
            {/* Brand Header */}
            <div className="flex h-20 shrink-0 items-center justify-between border-b border-pink-100 px-4 bg-white">
                <div className="flex items-center gap-2.5">
                    <img src="/logo.png" alt="LMS Logo" className="h-10 w-auto max-w-[170px] object-contain drop-shadow-sm" />
                </div>

                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-pink-50 hover:text-pink-600 lg:hidden"
                        aria-label="Close sidebar"
                    >
                        <X size={18} />
                    </button>
                )}
            </div>

            {/* Scrollable Navigation */}
            <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-5 custom-scrollbar">
                <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[2px] text-pink-900/60">
                    Navigation
                </p>

                {/* Always-Visible AI Loan Copilot Menu Item */}
                <button
                    type="button"
                    onClick={() => {
                        openAIChatbot();
                        if (onClose) onClose();
                    }}
                    className="group mb-3 flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left transition-all duration-200 border border-pink-200/90 bg-gradient-to-r from-pink-50/80 via-white to-pink-50/40 text-pink-900 hover:border-pink-300 hover:bg-pink-100/50 hover:shadow-md hover:shadow-pink-500/10"
                >
                    <div className="flex items-center gap-2.5">
                        <span className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                            location.pathname === "/ai-chatbot" || location.pathname === "/ai-analysis" || location.pathname === "/chatbot"
                                ? "bg-white/20 text-white"
                                : "bg-pink-100 text-pink-600 group-hover:scale-105"
                        }`}>
                            <Bot size={18} />
                        </span>
                        <div>
                            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-pink-500 leading-tight">
                                Smart Copilot
                            </span>
                            <span className="block text-xs font-bold leading-tight text-zinc-900 group-hover:text-pink-700">
                                AI Loan Assistant
                            </span>
                        </div>
                    </div>
                    <span className="flex items-center gap-0.5 rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-extrabold text-pink-600 border border-pink-200">
                        <Sparkles size={10} className="text-pink-500 animate-pulse" />
                        AI
                    </span>
                </button>

                {parentMenus.map((parent) => {
                    const childMenus = getChildMenus(parent.id);
                    const hasChildren = childMenus.length > 0;
                    const isExpanded = Boolean(expandedParents[parent.id]);
                    const hasActiveChild = childMenus.some(
                        (child) => location.pathname === child.route
                    );
                    const isParentDirectlyActive =
                        !hasChildren && Boolean(parent.route) && location.pathname === parent.route;

                    // Parent without children -> direct navigation button
                    if (!hasChildren && parent.route) {
                        return (
                            <button
                                key={parent.id}
                                type="button"
                                onClick={() => handleNavigation(parent.route)}
                                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium transition ${isParentDirectlyActive
                                    ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/25 font-semibold"
                                    : "text-zinc-600 hover:bg-pink-50 hover:text-pink-600"
                                    }`}
                            >
                                <span
                                    className={
                                        isParentDirectlyActive
                                            ? "text-white"
                                            : "text-pink-500"
                                    }
                                >
                                    {getMenuIcon(parent.icon)}
                                </span>

                                <span className="truncate">{parent.name}</span>
                            </button>
                        );
                    }

                    // Parent with children -> collapsible group
                    return (
                        <div key={parent.id} className="space-y-1">
                            <button
                                type="button"
                                onClick={() => toggleParent(parent.id)}
                                aria-expanded={isExpanded}
                                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition ${hasActiveChild
                                    ? "border border-pink-200 bg-pink-50/70 text-pink-700"
                                    : "text-zinc-700 hover:bg-pink-50 hover:text-pink-600"
                                    }`}
                            >
                                <span className="flex min-w-0 items-center gap-3">
                                    <span
                                        className={
                                            hasActiveChild
                                                ? "text-pink-600"
                                                : "text-zinc-400"
                                        }
                                    >
                                        {getMenuIcon(parent.icon)}
                                    </span>

                                    <span className="truncate">{parent.name}</span>
                                </span>

                                <span
                                    className={`shrink-0 transition-transform duration-200 ${hasActiveChild ? "text-pink-600" : "text-zinc-400"
                                        }`}
                                >
                                    {isExpanded ? (
                                        <ChevronDown size={16} />
                                    ) : (
                                        <ChevronRight size={16} />
                                    )}
                                </span>
                            </button>

                            {isExpanded && (
                                <div className="ml-3 space-y-1 border-l border-pink-200/60 pl-3 pt-0.5">
                                    {childMenus.map((child) => {
                                        const isActive =
                                            location.pathname === child.route;

                                        return (
                                            <button
                                                key={child.id}
                                                type="button"
                                                onClick={() =>
                                                    handleNavigation(child.route)
                                                }
                                                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${isActive
                                                    ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm shadow-pink-500/20 font-semibold"
                                                    : "text-zinc-600 hover:bg-pink-50 hover:text-pink-600"
                                                    }`}
                                            >
                                                <span
                                                    className={
                                                        isActive
                                                            ? "text-white"
                                                            : "text-zinc-400"
                                                    }
                                                >
                                                    {getMenuIcon(child.icon)}
                                                </span>

                                                <span className="truncate">
                                                    {child.name}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}

                {/* Individually assigned menus without their parent */}
                {orphanMenus.length > 0 && (
                    <div className="pt-3">
                        <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[2px] text-pink-900/60">
                            Additional Menus
                        </p>

                        <div className="space-y-1">
                            {orphanMenus.map((menu) => {
                                const isActive = location.pathname === menu.route;

                                return (
                                    <button
                                        key={menu.id}
                                        type="button"
                                        onClick={() =>
                                            handleNavigation(menu.route)
                                        }
                                        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${isActive
                                            ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm shadow-pink-500/20 font-semibold"
                                            : "text-zinc-600 hover:bg-pink-50 hover:text-pink-600"
                                            }`}
                                    >
                                        <span
                                            className={
                                                isActive
                                                    ? "text-white"
                                                    : "text-pink-500"
                                            }
                                        >
                                            {getMenuIcon(menu.icon)}
                                        </span>

                                        <span className="truncate">
                                            {menu.name}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </nav>

            {/* Bottom Status Card */}
            <div className="border-t border-pink-100 p-4 bg-pink-50/30">
                <div className="rounded-xl border border-pink-200/60 bg-white p-3 text-xs text-zinc-600 shadow-sm">
                    <p className="font-semibold text-zinc-900">
                        System Connected
                    </p>
                    <p className="text-zinc-500">
                        v2.4.0 • Production Ready
                    </p>
                </div>
            </div>
        </aside>
    );
}

export default Sidebar;
