
import { Navigate, useLocation } from "react-router-dom";
import { isAuthenticated } from "../../utils/auth";
import MainLayout from "../layout/MainLayout";

function ProtectedRoute({ authenticated }) {
    const location = useLocation();
    const authed = authenticated ?? isAuthenticated();

    if (!authed || !isAuthenticated()) {
        let isExplicitLogout = false;
        try {
            isExplicitLogout = sessionStorage.getItem("lms_explicit_logout") === "1";
        } catch {
            // Ignore storage errors
        }

        if (isExplicitLogout) {
            return <Navigate to="/login" replace />;
        }

        return (
            <Navigate
                to="/unauthorized?reason=login-required"
                replace
                state={{
                    status: 401,
                    from: `${location.pathname}${location.search}`
                }}
            />
        );
    }

    return <MainLayout />;
}

export default ProtectedRoute;
