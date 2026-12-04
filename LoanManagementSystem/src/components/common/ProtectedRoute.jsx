import { Navigate, useLocation } from "react-router-dom";
import { isAuthenticated } from "../../utils/auth";
import MainLayout from "../layout/MainLayout";

function ProtectedRoute({ authenticated }) {
    const location = useLocation();
    const authed = authenticated ?? isAuthenticated();

    if (!authed || !isAuthenticated()) {
        const redirectTarget =
            location.pathname && location.pathname !== "/dashboard"
                ? `/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`
                : "/login";

        return <Navigate to={redirectTarget} replace />;
    }

    return <MainLayout />;
}

export default ProtectedRoute;
