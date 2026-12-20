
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
import AuthSwitch from "./components/ui/AuthSwitch";

// Common Components
import ProtectedRoute from "./components/common/ProtectedRoute";
import RouteDispatcher from "./components/common/RouteDispatcher";
import ErrorBoundary from "./components/common/ErrorBoundary";

// Pages
import LandingPage from "./pages/LandingPage";
import Unauthorized from "./pages/Unauthorized";
import NotFound from "./pages/NotFound";
import ServerError from "./pages/ServerError";
import Dashboard from "./pages/Dashboard";
import AIChat from "./pages/AIChat";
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
import Reports from "./pages/Reports";
import Statuses from "./pages/Statuses";
import LatePaymentPolicies from "./pages/LatePaymentPolicies";
import OverduePenalties from "./pages/OverduePenalties";

// Services & Utilities
import { APP_ERROR_REDIRECT_EVENT } from "./services/api";

import {
    AUTH_CHANGED_EVENT,
    isAuthenticated,
    setAuthSession,
    setDemoAuthSession
} from "./utils/auth";


function AuthPage({ onAuthChange, initialMode }) {
    const [searchParams] = useSearchParams();

    const mode = searchParams.get("mode");
    const redirectParam = searchParams.get("redirect");

    const safeRedirect =
        redirectParam &&
        redirectParam.startsWith("/") &&
        !redirectParam.startsWith("//")
            ? redirectParam
            : "/dashboard";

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

        navigate(safeRedirect, { replace: true });
    };

    const handleDemoLoginSuccess = (demoAccount) => {
        setDemoAuthSession(demoAccount);

        if (onAuthChange) {
            onAuthChange(true);
        }

        navigate(safeRedirect, { replace: true });
    };

    return (
        <AuthSwitch
            initialSignUp={!showLogin}
            onLoginSuccess={handleLoginSuccess}
            onDemoLoginSuccess={handleDemoLoginSuccess}
            onModeChange={(nextMode) =>
                setShowLogin(nextMode !== "signup")
            }
        />
    );
}


function AppRoutes() {
    const [authenticated, setAuthenticated] = useState(
        () => isAuthenticated()
    );

    const navigate = useNavigate();

    useEffect(() => {
        const syncAuthState = () => {
            setAuthenticated(isAuthenticated());
        };

        const handleErrorRedirect = (event) => {
            const { path, state } = event.detail || {};

            if (path) {
                navigate(path, {
                    replace: true,
                    state
                });
            }
        };

        window.addEventListener(
            AUTH_CHANGED_EVENT,
            syncAuthState
        );

        window.addEventListener(
            "storage",
            syncAuthState
        );

        window.addEventListener(
            APP_ERROR_REDIRECT_EVENT,
            handleErrorRedirect
        );

        return () => {
            window.removeEventListener(
                AUTH_CHANGED_EVENT,
                syncAuthState
            );

            window.removeEventListener(
                "storage",
                syncAuthState
            );

            window.removeEventListener(
                APP_ERROR_REDIRECT_EVENT,
                handleErrorRedirect
            );
        };
    }, [navigate]);

    return (
        <Routes>

            {/* Public Website Landing Page */}
            <Route
                path="/"
                element={<LandingPage />}
            />

            <Route
                path="/home"
                element={<LandingPage />}
            />

            <Route
                path="/landing"
                element={<LandingPage />}
            />


            {/* Public Authentication Routes */}
            <Route
                path="/login"
                element={
                    authenticated
                        ? <Navigate to="/dashboard" replace />
                        : (
                            <AuthPage
                                onAuthChange={setAuthenticated}
                            />
                        )
                }
            />

            <Route
                path="/signup"
                element={
                    authenticated
                        ? <Navigate to="/dashboard" replace />
                        : (
                            <AuthPage
                                onAuthChange={setAuthenticated}
                                initialMode="signup"
                            />
                        )
                }
            />

            <Route
                path="/register"
                element={
                    authenticated
                        ? <Navigate to="/dashboard" replace />
                        : (
                            <AuthPage
                                onAuthChange={setAuthenticated}
                                initialMode="signup"
                            />
                        )
                }
            />


            {/* System Error & Status Pages */}
            <Route
                path="/unauthorized"
                element={<Unauthorized />}
            />

            <Route
                path="/error"
                element={<ServerError />}
            />

            <Route
                path="/404"
                element={<NotFound />}
            />

            <Route
                path="/not-found"
                element={<NotFound />}
            />


            {/* Protected Management Routes */}
            <Route
                element={
                    <ProtectedRoute
                        authenticated={authenticated}
                    />
                }
            >

                {/* Dashboard */}
                <Route
                    path="/dashboard"
                    element={<Dashboard />}
                />

                {/* AI Chat */}
                <Route
                    path="/ai-chat"
                    element={<AIChat />}
                />


                {/* User & Access Management */}
                <Route
                    path="/roles"
                    element={<Roles />}
                />

                <Route
                    path="/access-management"
                    element={<Roles />}
                />

                <Route
                    path="/menus"
                    element={<Menus />}
                />

                <Route
                    path="/menu-settings"
                    element={<Menus />}
                />

                <Route
                    path="/users"
                    element={<Users />}
                />

                <Route
                    path="/user-management"
                    element={<Users />}
                />

                <Route
                    path="/users-management"
                    element={<Users />}
                />

                <Route
                    path="/user-menus"
                    element={<UserMenus />}
                />

                <Route
                    path="/user-permissions"
                    element={<UserPermissions />}
                />

                <Route
                    path="/permissions"
                    element={<Permissions />}
                />

                <Route
                    path="/role-menus"
                    element={<RoleMenus />}
                />

                <Route
                    path="/role-permissions"
                    element={<RolePermissions />}
                />

                <Route
                    path="/loan-types"
                    element={<LoanTypes />}
                />

                <Route
                    path="/loan-products"
                    element={<LoanTypes />}
                />


                {/* Loans & Portfolio */}
                <Route
                    path="/loans"
                    element={<Loans />}
                />

                <Route
                    path="/loans/all"
                    element={<Loans />}
                />

                <Route
                    path="/loans/list"
                    element={<Loans />}
                />

                <Route
                    path="/active-loans"
                    element={<Loans />}
                />

                <Route
                    path="/loans/active"
                    element={<Loans />}
                />

                <Route
                    path="/loan-management"
                    element={<Loans />}
                />

                <Route
                    path="/my-loans"
                    element={<Loans />}
                />

                <Route
                    path="/loans/my-loans"
                    element={<Loans />}
                />


                {/* Applications & Processing */}
                <Route
                    path="/loans/applications"
                    element={<LoanApplications />}
                />

                <Route
                    path="/loan-applications"
                    element={<LoanApplications />}
                />

                <Route
                    path="/applications"
                    element={<LoanApplications />}
                />

                <Route
                    path="/apply"
                    element={<LoanApplications />}
                />


                {/* Application Assignments */}
                <Route
                    path="/application-assignments"
                    element={<ApplicationAssignments />}
                />

                <Route
                    path="/loans/assignments"
                    element={<ApplicationAssignments />}
                />


                {/* Loan Approvals */}
                <Route
                    path="/loan-approvals"
                    element={<LoanApprovals />}
                />

                <Route
                    path="/loans/approvals"
                    element={<LoanApprovals />}
                />

                <Route
                    path="/loan-processing"
                    element={<LoanApprovals />}
                />

                <Route
                    path="/loans/processing"
                    element={<LoanApprovals />}
                />


                {/* Documents */}
                <Route
                    path="/loan-documents"
                    element={<LoanDocuments />}
                />

                <Route
                    path="/loans/documents"
                    element={<LoanDocuments />}
                />

                <Route
                    path="/documents"
                    element={<LoanDocuments />}
                />


                {/* Guarantors */}
                <Route
                    path="/loan-guarantors"
                    element={<LoanGuarantors />}
                />

                <Route
                    path="/loans/guarantors"
                    element={<LoanGuarantors />}
                />

                <Route
                    path="/guarantors"
                    element={<LoanGuarantors />}
                />


                {/* Repayment Schedules */}
                <Route
                    path="/repayment-schedules"
                    element={<RepaymentSchedules />}
                />

                <Route
                    path="/schedules"
                    element={<RepaymentSchedules />}
                />

                <Route
                    path="/loans/schedules"
                    element={<RepaymentSchedules />}
                />

                <Route
                    path="/repayment-management"
                    element={<RepaymentSchedules />}
                />


                {/* Repayments */}
                <Route
                    path="/repayments"
                    element={<Repayments />}
                />

                <Route
                    path="/loans/repayments"
                    element={<Repayments />}
                />

                <Route
                    path="/payments"
                    element={<Repayments />}
                />

                <Route
                    path="/loans/payments"
                    element={<Repayments />}
                />


                {/* Reports */}
                <Route
                    path="/reports"
                    element={<Reports />}
                />

                <Route
                    path="/reports/loans"
                    element={<Reports />}
                />

                <Route
                    path="/reports/repayments"
                    element={<Reports />}
                />


                {/* Statuses */}
                <Route
                    path="/statuses"
                    element={<Statuses />}
                />

                <Route
                    path="/status"
                    element={<Statuses />}
                />

                <Route
                    path="/workflow-statuses"
                    element={<Statuses />}
                />


                {/* Late Payment & Overdue Penalty Management */}
                <Route
                    path="/late-payment-policies"
                    element={<LatePaymentPolicies />}
                />

                <Route
                    path="/overdue-penalties"
                    element={<OverduePenalties />}
                />


                {/* Catch unknown URLs for logged-in users */}
                {authenticated && (
                    <Route
                        path="*"
                        element={<RouteDispatcher />}
                    />
                )}

            </Route>


            {/* Unauthenticated / unmatched fallback */}
            <Route
                path="*"
                element={<NotFound />}
            />

        </Routes>
    );
}


function App() {
    return (
        <BrowserRouter>
            <ErrorBoundary>
                <AppRoutes />
            </ErrorBoundary>
        </BrowserRouter>
    );
}

export default App;
