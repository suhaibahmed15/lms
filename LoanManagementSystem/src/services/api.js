import axios from "axios";
import { logoutUser } from "../utils/auth";

export const APP_ERROR_REDIRECT_EVENT = "lms-app-error-redirect";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    headers: {
        "Content-Type": "application/json"
    }
});

api.interceptors.request.use(
    (config) => {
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
                            path: "/unauthorized?reason=session-expired",
                            state: {
                                status: 401,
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