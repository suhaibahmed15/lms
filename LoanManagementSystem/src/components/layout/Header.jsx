
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Globe } from "lucide-react";
import { getMyRole } from "../../services/roleService";
import { getMyProfile, getUserById } from "../../services/userService";
import {
    AUTH_CHANGED_EVENT,
    getCurrentUser,
    getUserId,
    isDemoMode,
    logoutUser
} from "../../utils/auth";

function Header({ user, onLogout, onMenuClick }) {
    const [showProfile, setShowProfile] = useState(false);
    const [roleName, setRoleName] = useState("Loading...");
    const [profileUser, setProfileUser] = useState(() => user || getCurrentUser());

    const profileRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        setProfileUser(user || getCurrentUser());
    }, [user]);

    useEffect(() => {
        const handleAuthChanged = () => {
            setProfileUser(getCurrentUser());
        };

        window.addEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);

        return () => {
            window.removeEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
        };
    }, []);

    const effectiveUserId =
        profileUser?.userId || profileUser?.id || getUserId();

    useEffect(() => {
        let isMounted = true;

        const fetchProfileAndRole = async () => {
            try {
                if (!effectiveUserId) {
                    if (isMounted) setRoleName("Unknown Role");
                    return;
                }

                const [roleRes, userRes] = await Promise.all([
                    getMyRole().catch(() => null),
                    getMyProfile()
                        .catch(() => getUserById(effectiveUserId))
                        .catch(() => null)
                ]);

                if (!isMounted) return;

                const liveUser = userRes?.data || userRes;

                if (liveUser?.fullName) {
                    setProfileUser((prev) => ({
                        ...(prev || {}),
                        userId: liveUser.id ?? effectiveUserId,
                        fullName: liveUser.fullName,
                        email: liveUser.email ?? prev?.email,
                        roleId: liveUser.roleId ?? prev?.roleId
                    }));

                    const stored = getCurrentUser();

                    if (
                        !isDemoMode() &&
                        stored &&
                        (
                            stored.fullName !== liveUser.fullName ||
                            stored.email !== liveUser.email
                        )
                    ) {
                        localStorage.setItem(
                            "user",
                            JSON.stringify({
                                ...stored,
                                fullName: liveUser.fullName,
                                email: liveUser.email ?? stored.email,
                                roleId: liveUser.roleId ?? stored.roleId
                            })
                        );
                    }
                }

                setRoleName(
                    roleRes?.data?.name ||
                    roleRes?.name ||
                    liveUser?.roleName ||
                    "Unknown Role"
                );
            } catch (error) {
                console.error("Unable to load role:", error);

                if (isMounted) {
                    setRoleName("Unknown Role");
                }
            }
        };

        fetchProfileAndRole();

        return () => {
            isMounted = false;
        };
    }, [effectiveUserId]);

    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (
                profileRef.current &&
                !profileRef.current.contains(event.target)
            ) {
                setShowProfile(false);
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
        };
    }, []);

    // Visit Landing Page
    const handleVisitLandingPage = () => {
        setShowProfile(false);
        navigate("/");
    };

    // Logout
    const handleLogout = () => {
        setShowProfile(false);

        if (onLogout) {
            onLogout();
        } else {
            logoutUser();
            navigate("/login", { replace: true });
        }
    };

    const fullName =
        profileUser?.fullName || profileUser?.name || "User";

    return (
        <header className="sticky top-0 z-20 flex h-20 shrink-0 items-center justify-between border-b border-pink-100 bg-white/90 px-4 backdrop-blur-xl sm:px-6 shadow-sm">

            {/* Left Section */}
            <div className="flex items-center gap-4">

                <button
                    type="button"
                    onClick={onMenuClick}
                    className="rounded-xl border border-pink-200/80 bg-pink-50/50 p-2 text-zinc-600 transition hover:bg-pink-100 hover:text-pink-700 lg:hidden"
                    aria-label="Open sidebar"
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-6 w-6"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M4 6h16M4 12h16M4 18h16"
                        />
                    </svg>
                </button>

                <div>
                    <h1 className="text-lg font-bold tracking-tight text-zinc-900 flex items-center gap-2">
                        <span>Welcome Back</span>
                    </h1>

                    <p className="hidden text-xs text-zinc-500 sm:block">
                        Manage your loan operations securely and efficiently.
                    </p>
                </div>
            </div>

            {/* Right Section */}
            <div className="flex items-center gap-3">
                {/* Visible Demo Mode Badge (ONLY in Demo Mode) */}
                {isDemoMode() && (
                    <div
                        className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 shadow-sm"
                        title="Viewing isolated sample data — no backend database changes are made."
                    >
                        <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                        <span>Demo Mode</span>
                        <span className="hidden sm:inline text-amber-600">· {roleName}</span>
                    </div>
                )}

                {/* User Profile */}
                <div className="relative" ref={profileRef}>

                    <button
                        type="button"
                        onClick={() => setShowProfile((prev) => !prev)}
                        className="flex items-center gap-3 rounded-xl border border-pink-200/80 bg-pink-50/30 px-2.5 py-1.5 transition hover:border-pink-300 hover:bg-pink-50"
                    >
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-pink-500 to-rose-500 text-sm font-bold text-white shadow-md shadow-pink-500/25">
                            {fullName.charAt(0).toUpperCase()}
                        </div>

                        <div className="hidden text-left sm:block">
                            <p className="text-sm font-semibold text-zinc-900">
                                {fullName}
                            </p>

                            <p className="text-xs text-pink-600 font-medium">
                                {roleName}
                            </p>
                        </div>

                        <ChevronDown
                            size={16}
                            className={`hidden text-zinc-400 transition-transform sm:block ${
                                showProfile ? "rotate-180" : ""
                            }`}
                        />
                    </button>

                    {/* Profile Dropdown */}
                    {showProfile && (
                        <div className="absolute right-0 top-14 z-50 w-60 rounded-2xl border border-pink-200 bg-white p-2 shadow-2xl shadow-pink-500/10 backdrop-blur-xl">

                            {/* User Information */}
                            <div className="border-b border-pink-100 bg-pink-50/40 rounded-xl px-3 py-2.5">

                                <p className="text-sm font-semibold text-zinc-900">
                                    {fullName}
                                </p>

                                <p className="truncate text-xs text-zinc-500">
                                    {profileUser?.email || ""}
                                </p>

                                <span className="mt-2 inline-block rounded-full border border-pink-200 bg-pink-100/70 px-2.5 py-0.5 text-[11px] font-semibold text-pink-700">
                                    {roleName}
                                </span>
                            </div>

                            {/* Landing Page */}
                            <button
                                type="button"
                                onClick={handleVisitLandingPage}
                                className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-600 transition hover:bg-pink-50 hover:text-pink-700"
                            >
                                <Globe size={16} />
                                Visit Website
                            </button>

                            {/* Sign Out */}
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-pink-600 transition hover:bg-pink-50 hover:text-pink-700"
                            >
                                <LogOut size={16} />
                                Sign Out
                            </button>

                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}

export default Header;
