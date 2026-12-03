import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import FloatingChatbot from "./FloatingChatbot";
import Loading from "../common/Loading";
import { getMenusByUser } from "../../services/menuService";
import { getMyRole } from "../../services/roleService";
import { getUserId, getCurrentUser, isAuthenticated, AUTH_CHANGED_EVENT, MENUS_UPDATED_EVENT } from "../../utils/auth";

const MainLayoutContext = createContext(false);

const SIDEBAR_COLLAPSED_KEY = "lms_sidebar_collapsed";

const ROUTE_MENU_REQUIREMENTS = {
    "/users": ["/users"],
    "/user-management": ["/users"],
    "/users-management": ["/users"],
    "/roles": ["/roles"],
    "/access-management": ["/roles"],
    "/permissions": ["/permissions"],
    "/role-permissions": ["/role-permissions"],
    "/user-permissions": ["/user-permissions"],
    "/menus": ["/menus"],
    "/menu-settings": ["/menus"],
    "/role-menus": ["/role-menus"],
    "/user-menus": ["/user-menus"],
    "/statuses": ["/statuses"],
    "/status": ["/statuses"],
    "/workflow-statuses": ["/statuses"],
    "/loan-types": ["/loan-types"],
    "/loan-products": ["/loan-types"],
    "/loan-applications": ["/loan-applications"],
    "/loans/applications": ["/loan-applications"],
    "/applications": ["/loan-applications"],
    "/apply": ["/loan-applications"],
    "/application-assignments": ["/loans/assignments", "/application-assignments"],
    "/loans/assignments": ["/loans/assignments", "/application-assignments"],
    "/loan-approvals": ["/loan-approvals"],
    "/loans/approvals": ["/loan-approvals"],
    "/loan-processing": ["/loan-approvals"],
    "/loans/processing": ["/loan-approvals"],
    "/loan-documents": ["/loan-documents"],
    "/loans/documents": ["/loan-documents"],
    "/documents": ["/loan-documents"],
    "/loan-guarantors": ["/loan-guarantors"],
    "/loans/guarantors": ["/loan-guarantors"],
    "/guarantors": ["/loan-guarantors"],
    "/loans": ["/loans", "/loans/active"],
    "/loans/all": ["/loans", "/loans/active"],
    "/loans/list": ["/loans", "/loans/active"],
    "/active-loans": ["/loans/active", "/loans"],
    "/loans/active": ["/loans/active", "/loans"],
    "/loan-management": ["/loans", "/loans/active"],
    "/my-loans": ["/loans", "/loans/active"],
    "/loans/my-loans": ["/loans", "/loans/active"],
    "/repayment-schedules": ["/repayment-schedules"],
    "/schedules": ["/repayment-schedules"],
    "/loans/schedules": ["/repayment-schedules"],
    "/repayment-management": ["/repayment-schedules"],
    "/repayments": ["/repayments"],
    "/loans/repayments": ["/repayments"],
    "/payments": ["/repayments"],
    "/loans/payments": ["/repayments"],
    "/reports": ["/reports"],
    "/reports/loans": ["/reports"],
    "/reports/repayments": ["/reports"],
    "/late-payment-policies": ["/late-payment-policies"],
    "/overdue-penalties": ["/overdue-penalties"]
};

function MainLayoutShell({ children, user, onLogout }) {
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
        try {
            return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
        } catch {
            return false;
        }
    });
    const [menus, setMenus] = useState([]);
    const [roleKey, setRoleKey] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [storedUser, setStoredUser] = useState(() => getCurrentUser());

    const resolvedUser = user || storedUser;

    const handleToggleCollapse = () => {
        setSidebarCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
            } catch {
                // Ignore storage errors
            }
            return next;
        });
    };

    const fetchMenus = useCallback(async () => {
        if (!isAuthenticated()) {
            setMenus([]);
            setError("");
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const userId = getUserId();

            if (!userId) {
                setMenus([]);
                setError("User information not found.");
                return;
            }

            const [response, roleRes] = await Promise.all([
                getMenusByUser(userId),
                getMyRole().catch(() => null)
            ]);

            setRoleKey((roleRes?.data?.key || roleRes?.key || "").toUpperCase());

            const menuData = Array.isArray(response)
                ? response
                : response?.data || [];

            const activeMenus = menuData
                .filter((menu) => {
                    if (!menu.isActive) return false;
                    const key = (menu.key || "").toUpperCase();
                    const route = (menu.route || "").toLowerCase();
                    return (
                        key !== "AUDIT_LOGS" &&
                        key !== "AI_FEATURES" &&
                        key !== "AI_LOAN_ASSISTANT" &&
                        // Hidden from frontend sidebar (comment out these two lines to show Token Usage Audit again)
                        key !== "AI_TOKEN_USAGE" &&
                        !route.includes("audit-log") &&
                        !route.includes("auditlog") &&
                        !route.includes("ai-loan-assistant") &&
                        !route.includes("ai-token-usage")
                    );
                })
                .sort((a, b) => a.displayOrder - b.displayOrder);

            setMenus(activeMenus);
        } catch (err) {
            setMenus([]);
            setError(
                err.response?.data?.message ||
                "Unable to load navigation menus."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    // Load menus when layout mounts
    useEffect(() => {
        fetchMenus();
    }, [fetchMenus]);

    // Refresh menus and user session whenever login/logout/profile update happens
    useEffect(() => {
        const handleAuthChanged = () => {
            setStoredUser(getCurrentUser());
            fetchMenus();
        };

        window.addEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);

        return () => {
            window.removeEventListener(
                AUTH_CHANGED_EVENT,
                handleAuthChanged
            );
        };
    }, [fetchMenus]);

    // Refresh menus when menu permissions are updated
    useEffect(() => {
        const handleMenusUpdated = () => {
            fetchMenus();
        };

        window.addEventListener(MENUS_UPDATED_EVENT, handleMenusUpdated);

        return () => {
            window.removeEventListener(
                MENUS_UPDATED_EVENT,
                handleMenusUpdated
            );
        };
    }, [fetchMenus]);

    if (!isAuthenticated()) {
        return null;
    }

    const normalizedPath = (location.pathname || "").toLowerCase().replace(/\/+$/, "") || "/";

    if (!loading && !error) {
        if (normalizedPath === "/ai-loan-assistant") {
            const canUseAssistant =
                roleKey === "ADMIN" ||
                roleKey === "MANAGER" ||
                roleKey === "OFFICER" ||
                roleKey === "LOAN_OFFICER";
            if (roleKey && !canUseAssistant) {
                return (
                    <Navigate
                        to="/unauthorized"
                        replace
                        state={{ status: 403, from: location.pathname }}
                    />
                );
            }
        } else if (ROUTE_MENU_REQUIREMENTS[normalizedPath] && roleKey !== "ADMIN") {
            const allowedRoutes = new Set(
                menus
                    .map((m) => (m.route || "").toLowerCase().replace(/\/+$/, ""))
                    .filter(Boolean)
            );
            const required = ROUTE_MENU_REQUIREMENTS[normalizedPath];
            const hasRouteAccess = required.some((r) => allowedRoutes.has(r));

            if (!hasRouteAccess) {
                return (
                    <Navigate
                        to="/unauthorized"
                        replace
                        state={{ status: 403, from: location.pathname }}
                    />
                );
            }
        }
    }

    return (
        <div className="relative min-h-screen bg-gradient-to-br from-[#f0f9ff] via-[#ffffff] to-[#f8fafc] text-zinc-900">

            {/* Background glowing gradients */}
            <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(244,114,182,0.15),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(251,113,133,0.12),transparent_50%)]" />

            {/* Desktop Floating Pill Sidebar */}
            <div
                className={`fixed inset-y-3 left-3 z-30 hidden lg:block transition-all duration-300 ease-in-out ${
                    sidebarCollapsed ? "w-[76px]" : "w-64"
                }`}
            >
                <Sidebar
                    menus={menus}
                    collapsed={sidebarCollapsed}
                    onToggleCollapse={handleToggleCollapse}
                />
            </div>

            {/* Mobile Sidebar */}
            {sidebarOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden">

                    <div
                        className="absolute inset-0 bg-pink-950/25 backdrop-blur-sm"
                        onClick={() => setSidebarOpen(false)}
                    />

                    <div className="relative z-10 h-full w-72 p-2">
                        <Sidebar
                            menus={menus}
                            onClose={() => setSidebarOpen(false)}
                        />
                    </div>
                </div>
            )}

            {/* Main Content */}
            <div
                className={`flex min-h-screen min-w-0 flex-1 flex-col transition-all duration-300 ease-in-out ${
                    sidebarCollapsed ? "lg:pl-[100px]" : "lg:pl-[280px]"
                }`}
            >

                <Header
                    user={resolvedUser}
                    onLogout={onLogout}
                    onMenuClick={() => setSidebarOpen(true)}
                />

                <main className="flex-1 p-4 sm:p-6 lg:p-8">

                    {loading ? (
                        <Loading message="Loading navigation..." />
                    ) : error ? (
                        <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-4 text-sm text-red-600">
                            {error}
                        </div>
                    ) : (
                        children
                    )}

                </main>
            </div>

            <FloatingChatbot />
        </div>
    );
}

function MainLayout({ children, user, onLogout }) {
    const hasOuterLayout = useContext(MainLayoutContext);

    if (hasOuterLayout) {
        return <>{children}</>;
    }

    return (
        <MainLayoutContext.Provider value={true}>
            <MainLayoutShell user={user} onLogout={onLogout}>
                {children ?? <Outlet />}
            </MainLayoutShell>
        </MainLayoutContext.Provider>
    );
}

export default MainLayout;
