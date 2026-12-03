import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
    PanelLeftClose,
    PanelLeftOpen,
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

function Sidebar({
    menus = [],
    onClose,
    collapsed = false,
    onToggleCollapse
}) {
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

    const renderNavLeaf = (item, isActive) => {
        if (collapsed) {
            return (
                <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigation(item.route)}
                    title={item.name}
                    aria-label={item.name}
                    className="flex w-full items-center justify-center py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 rounded-xl cursor-pointer"
                >
                    <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                            isActive
                                ? "bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/30"
                                : "text-pink-500 hover:bg-pink-50 hover:text-pink-600"
                        }`}
                    >
                        {getMenuIcon(item.icon)}
                    </span>
                </button>
            );
        }

        if (isActive) {
            return (
                <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigation(item.route)}
                    className="flex w-full items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 rounded-xl cursor-pointer"
                >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/30">
                        {getMenuIcon(item.icon)}
                    </span>

                    <span className="flex-1 truncate rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 py-2 text-left text-sm font-semibold text-white shadow-md shadow-pink-500/25">
                        {item.name}
                    </span>
                </button>
            );
        }

        return (
            <button
                key={item.id}
                type="button"
                onClick={() => handleNavigation(item.route)}
                className="group flex w-full items-center gap-2 rounded-xl px-1 py-1 text-left text-sm font-medium text-zinc-600 transition hover:bg-pink-50/80 hover:text-pink-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 cursor-pointer"
            >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-pink-500 transition group-hover:bg-white group-hover:text-pink-600 group-hover:shadow-sm">
                    {getMenuIcon(item.icon)}
                </span>

                <span className="truncate">{item.name}</span>
            </button>
        );
    };

    return (
        <aside className="flex h-full w-full flex-col rounded-3xl border border-pink-100 bg-white/95 text-zinc-800 shadow-xl shadow-pink-500/10 backdrop-blur-xl overflow-hidden">
            {/* Brand Header */}
            <div className={`flex h-16 shrink-0 items-center border-b border-pink-100/80 bg-white ${
                collapsed ? "justify-center px-2" : "justify-between px-4"
            }`}>
                {!collapsed && (
                    <div className="flex items-center gap-2.5 min-w-0">
                        <img src="/logo.png" alt="LMS Logo" className="h-9 w-auto max-w-[155px] object-contain" />
                    </div>
                )}

                <div className="flex items-center gap-1 shrink-0">
                    {onToggleCollapse && (
                        <button
                            type="button"
                            onClick={onToggleCollapse}
                            title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                            aria-label={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                            className={`flex items-center justify-center rounded-xl border border-pink-100 bg-pink-50/60 text-pink-500 transition hover:border-pink-300 hover:bg-pink-100/70 hover:text-pink-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 cursor-pointer ${
                                collapsed ? "p-2.5" : "p-2"
                            }`}
                        >
                            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={17} />}
                        </button>
                    )}

                    {onClose && !collapsed && (
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg p-1.5 text-pink-500 transition hover:bg-pink-50 hover:text-pink-600 lg:hidden focus:outline-none cursor-pointer"
                            aria-label="Close sidebar"
                        >
                            <X size={18} />
                        </button>
                    )}
                </div>
            </div>

            {/* Scrollable Navigation */}
            <nav className={`flex-1 space-y-2 overflow-y-auto py-4 ${collapsed ? "px-2" : "px-3"}`}>
                {!collapsed && (
                    <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[2px] text-pink-900/50">
                        Navigation
                    </p>
                )}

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
                        return renderNavLeaf(parent, isParentDirectlyActive);
                    }

                    // Parent with children -> collapsible soft tinted group container
                    return (
                        <div
                            key={parent.id}
                            className={`space-y-1 rounded-2xl transition-colors ${
                                isExpanded
                                    ? "border border-pink-100 bg-pink-50/55 p-1.5"
                                    : ""
                            }`}
                        >
                            {collapsed ? (
                                <button
                                    type="button"
                                    onClick={() => toggleParent(parent.id)}
                                    title={parent.name}
                                    aria-expanded={isExpanded}
                                    className="flex w-full items-center justify-center py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 rounded-xl cursor-pointer"
                                >
                                    <span
                                        className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                                            hasActiveChild && !isExpanded
                                                ? "bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/30"
                                                : hasActiveChild
                                                    ? "bg-white text-pink-600 shadow-sm border border-pink-200"
                                                    : "text-pink-500 hover:bg-pink-50 hover:text-pink-600"
                                        }`}
                                    >
                                        {getMenuIcon(parent.icon)}
                                    </span>
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => toggleParent(parent.id)}
                                    aria-expanded={isExpanded}
                                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2 py-2 text-left text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 cursor-pointer ${
                                        hasActiveChild
                                            ? "text-pink-700"
                                            : "text-zinc-700 hover:bg-pink-50/80 hover:text-pink-600"
                                    }`}
                                >
                                    <span className="flex min-w-0 items-center gap-2.5">
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-pink-500">
                                            {getMenuIcon(parent.icon)}
                                        </span>

                                        <span className="truncate">{parent.name}</span>
                                    </span>

                                    <span className="shrink-0 text-pink-400 transition-transform duration-200">
                                        {isExpanded ? (
                                            <ChevronDown size={15} />
                                        ) : (
                                            <ChevronRight size={15} />
                                        )}
                                    </span>
                                </button>
                            )}

                            {isExpanded && (
                                <div className={collapsed ? "space-y-1 pt-1" : "space-y-1 pt-0.5"}>
                                    {childMenus.map((child) =>
                                        renderNavLeaf(child, location.pathname === child.route)
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}

                {/* Individually assigned menus without their parent */}
                {orphanMenus.length > 0 && (
                    <div className="pt-2 space-y-1">
                        {!collapsed && (
                            <p className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-[2px] text-pink-900/50">
                                Additional Menus
                            </p>
                        )}

                        <div className="space-y-1">
                            {orphanMenus.map((menu) =>
                                renderNavLeaf(menu, location.pathname === menu.route)
                            )}
                        </div>
                    </div>
                )}
            </nav>

            {/* Bottom Status Card */}
            <div className={`border-t border-pink-100 bg-pink-50/30 ${collapsed ? "p-2.5 flex justify-center" : "p-3"}`}>
                {collapsed ? (
                    <div
                        title="System Connected • v2.4.0 Production Ready"
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-pink-200/80 bg-white shadow-sm"
                    >
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    </div>
                ) : (
                    <div className="flex items-center gap-2.5 rounded-2xl border border-pink-200/60 bg-white px-3 py-2.5 text-xs text-zinc-600 shadow-sm">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
                        <div className="min-w-0">
                            <p className="truncate font-semibold text-zinc-900">
                                System Connected
                            </p>
                            <p className="truncate text-[11px] text-zinc-500">
                                v2.4.0 • Production Ready
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );
}

export default Sidebar;
