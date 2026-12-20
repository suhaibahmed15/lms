import axios from "axios";
import { isDemoMode, logoutUser } from "../utils/auth";
import { handleDemoRequest } from "../demo/demoApiHandler";

export const APP_ERROR_REDIRECT_EVENT = "lms-app-error-redirect";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    headers: {
        "Content-Type": "application/json"
    }
});

api.interceptors.request.use(
    (config) => {
        // In Demo Mode, completely intercept every request locally via custom adapter.
        // Zero HTTP requests leave the browser and no real JWT token is attached.
        if (isDemoMode()) {
            config.adapter = () => handleDemoRequest(config);
            return config;
        }

        const token = localStorage.getItem("token");

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Let the browser set the multipart boundary when sending FormData
        if (config.data instanceof FormData) {
            if (typeof config.headers.delete === "function") {
                config.headers.delete("Content-Type");
            } else {
                delete config.headers["Content-Type"];
            }
        }

        return config;
    },
    (error) => Promise.reject(error)
);

const PUBLIC_PATHS = [
    "/",
    "/home",
    "/landing",
    "/login",
    "/signup",
    "/register",
    "/unauthorized",
    "/error",
    "/404",
    "/not-found"
];

api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Never trigger real-mode session expiry redirects while exploring Demo Mode
        if (isDemoMode()) {
            return Promise.reject(error);
        }

        const status = error.response?.status;
        const url = error.config?.url || "";
        const isAuthEndpoint =
            url.includes("/auth/login") || url.includes("/auth/register");
        const hadToken = Boolean(localStorage.getItem("token"));
        const currentPath = (window.location.pathname || "/").toLowerCase().replace(/\/+$/, "") || "/";
        const isPublicPage = PUBLIC_PATHS.includes(currentPath);

        if (status === 401 && !isAuthEndpoint) {
            if (hadToken) {
                logoutUser();
            }

            if (hadToken && !isPublicPage) {
                window.dispatchEvent(
                    new CustomEvent(APP_ERROR_REDIRECT_EVENT, {
                        detail: {
                            path: "/login",
                            state: {
                                reason: "session-expired",
                                from: window.location.pathname
                            }
                        }
                    })
                );
            }
        }

        return Promise.reject(error);
    }
);

export default api;
