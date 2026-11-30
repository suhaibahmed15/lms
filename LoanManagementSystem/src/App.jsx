import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    useNavigate,
    useSearchParams
} from "react-router-dom";

import { useEffect, useState } from "react";

// Authentication Components
import Login from "./components/auth/Login";
import Signup from "./components/auth/Signup";

// Common Components
import ProtectedRoute from "./components/common/ProtectedRoute";
import RouteDispatcher from "./components/common/RouteDispatcher";

// Pages
import LandingPage from "./pages/LandingPage";
import Dashboard from "./pages/Dashboard";
import Roles from "./pages/Roles";
import Menus from "./pages/Menus";
import Users from "./pages/Users";
import UserMenus from "./pages/UserMenus";
import UserPermissions from "./pages/UserPermissions";
import Permissions from "./pages/Permissions";
import RoleMenus from "./pages/RoleMenus";
import RolePermissions from "./pages/RolePermissions";
import LoanTypes from "./pages/LoanTypes";
import LoanApplications from "./pages/LoanApplications";
import ApplicationAssignments from "./pages/ApplicationAssignments";
import LoanApprovals from "./pages/LoanApprovals";
import LoanDocuments from "./pages/LoanDocuments";
import LoanGuarantors from "./pages/LoanGuarantors";
import Loans from "./pages/Loans";
import Repayments from "./pages/Repayments";
import RepaymentSchedules from "./pages/RepaymentSchedules";
import AuditLogs from "./pages/AuditLogs";
import Reports from "./pages/Reports";
import Statuses from "./pages/Statuses";
import { openAIChatbot } from "./components/common/FloatingAIChatbot";

// Utilities
import {
    AUTH_CHANGED_EVENT,
    isAuthenticated,
    setAuthSession
} from "./utils/auth";

function AIChatbotRedirect() {
    useEffect(() => {
        openAIChatbot();
    }, []);
    return <Navigate to="/dashboard" replace />;
}

function AuthPage({ onAuthChange, initialMode }) {
    const [searchParams] = useSearchParams();
    const mode = searchParams.get("mode");
    const [showLogin, setShowLogin] = useState(() => {
        if (initialMode === "signup" || mode === "signup") {
            return false;
        }
        return true;
    });
    const navigate = useNavigate();

    useEffect(() => {
        if (mode === "signup") {
            setShowLogin(false);
        } else if (mode === "login") {
            setShowLogin(true);
        }
    }, [mode]);

    const handleLoginSuccess = (authData) => {
        setAuthSession(authData);

        if (onAuthChange) {
            onAuthChange(true);
        }

        navigate("/dashboard", { replace: true });
    };

    return (
        <>
            {showLogin ? (
                <Login
                    onLoginSuccess={handleLoginSuccess}
                    onSwitch={() => setShowLogin(false)}
                />
            ) : (
                <Signup
                    onLoginSuccess={handleLoginSuccess}
                    onSwitch={() => setShowLogin(true)}
                />
            )}
        </>
    );
}

function AppRoutes() {
    const [authenticated, setAuthenticated] = useState(() => isAuthenticated());

    useEffect(() => {
        const syncAuthState = () => {
            setAuthenticated(isAuthenticated());
        };

        window.addEventListener(AUTH_CHANGED_EVENT, syncAuthState);
        window.addEventListener("storage", syncAuthState);

        return () => {
            window.removeEventListener(AUTH_CHANGED_EVENT, syncAuthState);
            window.removeEventListener("storage", syncAuthState);
        };
    }, []);

    return (
        <Routes>
            {/* Public Website Landing Page - Default Root Route */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/home" element={<LandingPage />} />
            <Route path="/landing" element={<LandingPage />} />

            {/* Public Authentication Routes */}
            <Route
                path="/login"
                element={
                    authenticated
                        ? <Navigate to="/dashboard" replace />
                        : <AuthPage onAuthChange={setAuthenticated} />
                }
            />
            <Route
                path="/signup"
                element={
                    authenticated
                        ? <Navigate to="/dashboard" replace />
                        : <AuthPage onAuthChange={setAuthenticated} initialMode="signup" />
                }
            />
            <Route
                path="/register"
                element={
                    authenticated
                        ? <Navigate to="/dashboard" replace />
                        : <AuthPage onAuthChange={setAuthenticated} initialMode="signup" />
                }
            />

            {/* Protected Management Routes - Wrapped so all authenticated views work */}
            <Route element={<ProtectedRoute authenticated={authenticated} />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/roles" element={<Roles />} />
                <Route path="/access-management" element={<Roles />} />
                <Route path="/menus" element={<Menus />} />
                <Route path="/menu-settings" element={<Menus />} />
                <Route path="/users" element={<Users />} />
                <Route path="/user-management" element={<Users />} />
                <Route path="/users-management" element={<Users />} />
                <Route path="/user-menus" element={<UserMenus />} />
                <Route path="/user-permissions" element={<UserPermissions />} />
                <Route path="/permissions" element={<Permissions />} />
                <Route path="/role-menus" element={<RoleMenus />} />
                <Route path="/role-permissions" element={<RolePermissions />} />
                <Route path="/loan-types" element={<LoanTypes />} />
                <Route path="/loan-products" element={<LoanTypes />} />

                {/* Loans & Portfolio */}
                <Route path="/loans" element={<Loans />} />
                <Route path="/loans/all" element={<Loans />} />
                <Route path="/loans/list" element={<Loans />} />
                <Route path="/active-loans" element={<Loans />} />
                <Route path="/loans/active" element={<Loans />} />
                <Route path="/loan-management" element={<Loans />} />
                <Route path="/my-loans" element={<Loans />} />
                <Route path="/loans/my-loans" element={<Loans />} />

                {/* Applications & Processing - Dedicated Views */}
                <Route path="/loans/applications" element={<LoanApplications />} />
                <Route path="/loan-applications" element={<LoanApplications />} />
                <Route path="/applications" element={<LoanApplications />} />
                <Route path="/apply" element={<LoanApplications />} />

                {/* Application Assignments - Dedicated Assignment Desk */}
                <Route path="/application-assignments" element={<ApplicationAssignments />} />
                <Route path="/loans/assignments" element={<ApplicationAssignments />} />

                {/* Loan Approvals - Dedicated Underwriting & Approval Desk */}
                <Route path="/loan-approvals" element={<LoanApprovals />} />
                <Route path="/loans/approvals" element={<LoanApprovals />} />
                <Route path="/loan-processing" element={<LoanApprovals />} />
                <Route path="/loans/processing" element={<LoanApprovals />} />

                {/* Documents */}
                <Route path="/loan-documents" element={<LoanDocuments />} />
                <Route path="/loans/documents" element={<LoanDocuments />} />
                <Route path="/documents" element={<LoanDocuments />} />

                {/* Guarantors */}
                <Route path="/loan-guarantors" element={<LoanGuarantors />} />
                <Route path="/loans/guarantors" element={<LoanGuarantors />} />
                <Route path="/guarantors" element={<LoanGuarantors />} />

                {/* Repayment Schedules - Dedicated Child Page */}
                <Route path="/repayment-schedules" element={<RepaymentSchedules />} />
                <Route path="/schedules" element={<RepaymentSchedules />} />
                <Route path="/loans/schedules" element={<RepaymentSchedules />} />
                <Route path="/repayment-management" element={<RepaymentSchedules />} />

                {/* Repayments (Transactions & Receipts) - Dedicated Child Page */}
                <Route path="/repayments" element={<Repayments />} />
                <Route path="/loans/repayments" element={<Repayments />} />
                <Route path="/payments" element={<Repayments />} />
                <Route path="/loans/payments" element={<Repayments />} />

                {/* Audit & Reports */}
                <Route path="/audit-logs" element={<AuditLogs />} />
                <Route path="/auditlogs" element={<AuditLogs />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/reports/loans" element={<Reports />} />
                <Route path="/reports/repayments" element={<Reports />} />

                {/* Statuses */}
                <Route path="/statuses" element={<Statuses />} />
                <Route path="/status" element={<Statuses />} />
                <Route path="/workflow-statuses" element={<Statuses />} />

                {/* AI Loan Assistant Chatbot - Launches floating copilot drawer */}
                <Route path="/ai-chatbot" element={<AIChatbotRedirect />} />
                <Route path="/chatbot" element={<AIChatbotRedirect />} />
                <Route path="/chat" element={<AIChatbotRedirect />} />
                <Route path="/ai-analysis" element={<AIChatbotRedirect />} />
                <Route path="/ai" element={<AIChatbotRedirect />} />
                <Route path="/analysis" element={<AIChatbotRedirect />} />
                <Route path="/loan-processing/ai-analysis" element={<AIChatbotRedirect />} />
                <Route path="/loans/ai-analysis" element={<AIChatbotRedirect />} />
                <Route path="/loans/chatbot" element={<AIChatbotRedirect />} />

                {/* Catch any other authenticated route, resolving to the appropriate view without ever redirecting to landing */}
                <Route path="*" element={<RouteDispatcher />} />
            </Route>

            {/* Unauthenticated fallback: redirect to landing page */}
            <Route
                path="*"
                element={<Navigate to="/" replace />}
            />
        </Routes>
    );
}

function App() {
    return (
        <BrowserRouter>
            <AppRoutes />
        </BrowserRouter>
    );
}

export default App;
