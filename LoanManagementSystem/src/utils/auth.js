import { resetDemoStore } from "../demo/demoSeedData.js";

export const AUTH_CHANGED_EVENT = "lms-auth-changed";
export const MENUS_UPDATED_EVENT = "lms-menus-updated";

const AUTH_MODE_KEY = "authMode";
const DEMO_SESSION_KEY = "demoSession";
const EXPIRY_KEY = "expiryAt";

export const notifyAuthChanged = () => {
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
};

export const notifyMenusUpdated = () => {
    window.dispatchEvent(new Event(MENUS_UPDATED_EVENT));
};

// Clear real auth keys only
const clearRealKeys = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem(EXPIRY_KEY);
};

// Clear demo auth keys and local demo mutations
const clearDemoKeys = () => {
    localStorage.removeItem(DEMO_SESSION_KEY);
    resetDemoStore();
};

// Get current auth mode: "demo" | "real" | null
export const getAuthMode = () => {
    const mode = localStorage.getItem(AUTH_MODE_KEY);
    if (mode === "demo" && getDemoSession()) {
        return "demo";
    }
    if (mode === "real" && getToken()) {
        return "real";
    }
    // Backwards compatibility with existing real sessions created before dual auth
    if (!mode && getToken()) {
        return "real";
    }
    return null;
};

export const isDemoMode = () => getAuthMode() === "demo";
export const isRealMode = () => getAuthMode() === "real";

// Get Demo Session (never contains a JWT token)
export const getDemoSession = () => {
    const raw = localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;

    try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.isAuthenticated && parsed.authMode === "demo" && parsed.roleId && parsed.userId) {
            return parsed;
        }
        return null;
    } catch {
        return null;
    }
};

// Get JWT Token (ALWAYS null in Demo Mode)
export const getToken = () => {
    if (localStorage.getItem(AUTH_MODE_KEY) === "demo") {
        return null;
    }
    return localStorage.getItem("token");
};

// Check JWT expiration if expiryAt is stored or present in JWT payload
const isRealTokenExpired = () => {
    const expiryAt = localStorage.getItem(EXPIRY_KEY);
    if (expiryAt) {
        const parsed = Date.parse(expiryAt);
        if (!Number.isNaN(parsed) && parsed <= Date.now()) {
            return true;
        }
    }

    const token = localStorage.getItem("token");
    if (!token) return true;

    try {
        const parts = token.split(".");
        if (parts.length === 3) {
            const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
            if (payload?.exp && payload.exp * 1000 <= Date.now()) {
                return true;
            }
        }
    } catch {
        // Leave backend JWT validation authoritative if payload cannot be decoded
    }

    return false;
};

// Save Real Authenticated Session (strictly clears any prior Demo Mode session, NO roleName stored)
export const setAuthSession = (authData) => {
    clearDemoKeys();

    localStorage.setItem(AUTH_MODE_KEY, "real");
    localStorage.setItem("token", authData.token);

    if (authData.expiryAt) {
        localStorage.setItem(EXPIRY_KEY, String(authData.expiryAt));
    } else {
        localStorage.removeItem(EXPIRY_KEY);
    }

    const userData = {
        userId: authData.userId,
        fullName: authData.fullName,
        email: authData.email,
        roleId: authData.roleId
    };

    localStorage.setItem("user", JSON.stringify(userData));
    notifyAuthChanged();
};

// Save Demo Authenticated Session (strictly clears any prior Real Mode session, NO JWT token stored)
export const setDemoAuthSession = (demoAccount) => {
    clearRealKeys();
    resetDemoStore();

    const demoSession = {
        isAuthenticated: true,
        authMode: "demo",
        userId: demoAccount.userId,
        fullName: demoAccount.fullName,
        email: demoAccount.email,
        roleId: demoAccount.roleId,
        role: demoAccount.role
    };

    localStorage.setItem(AUTH_MODE_KEY, "demo");
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoSession));
    notifyAuthChanged();
};

// Update Stored User Fields (e.g. after profile edit in Real Mode only)
export const updateStoredUser = (updates = {}) => {
    if (isDemoMode()) {
        return getDemoSession();
    }

    const current = getCurrentUser();
    if (!current) return null;

    const merged = {
        ...current,
        ...updates
    };

    localStorage.setItem("user", JSON.stringify(merged));
    notifyAuthChanged();
    return merged;
};

// Get Logged-in User (returns Demo session in Demo Mode, real user object in Real Mode)
export const getCurrentUser = () => {
    if (localStorage.getItem(AUTH_MODE_KEY) === "demo") {
        return getDemoSession();
    }

    const user = localStorage.getItem("user");
    if (!user) {
        return null;
    }

    try {
        return JSON.parse(user);
    } catch (error) {
        console.error("Invalid user data:", error);
        return null;
    }
};

// Get Current User ID
export const getUserId = () => {
    const user = getCurrentUser();
    return user?.userId || user?.id || null;
};

// Get Current Role ID
export const getRoleId = () => {
    const user = getCurrentUser();
    return user?.roleId || null;
};

// Check Login Status (independent Demo Mode vs Real Mode JWT check)
export const isAuthenticated = () => {
    const mode = localStorage.getItem(AUTH_MODE_KEY);

    if (mode === "demo") {
        return Boolean(getDemoSession());
    }

    const token = localStorage.getItem("token");
    if (typeof token !== "string" || token.trim().length === 0) {
        return false;
    }

    if (isRealTokenExpired()) {
        clearRealKeys();
        localStorage.removeItem(AUTH_MODE_KEY);
        return false;
    }

    return true;
};

// Logout User (clears both Real and Demo sessions and resets local demo data)
export const logoutUser = () => {
    clearRealKeys();
    clearDemoKeys();
    localStorage.removeItem(AUTH_MODE_KEY);
    notifyAuthChanged();
};
