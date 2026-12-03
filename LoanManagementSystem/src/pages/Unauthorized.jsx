import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Home, LayoutDashboard, Lock, LogIn, ShieldAlert } from "lucide-react";
import { isAuthenticated } from "../utils/auth";

export default function Unauthorized({ status: propStatus, message: propMessage }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();

    const authed = isAuthenticated();
    const reason = searchParams.get("reason");
    const stateStatus = location.state?.status;
    const statusCode =
        propStatus ||
        stateStatus ||
        (reason === "session-expired" || reason === "login-required" || !authed ? 401 : 403);

    const isSessionOrAuthError = statusCode === 401 || !authed;
    const requestedPath = location.state?.from || searchParams.get("from");

    const title = isSessionOrAuthError
        ? "Unauthorized Access"
        : "Access Denied";

    const description =
        propMessage ||
        location.state?.message ||
        (reason === "session-expired"
            ? "Your session has expired or your authentication token is invalid. Please sign in again to continue."
            : isSessionOrAuthError
                ? "You must be signed in with a valid LMS account to view this page."
                : "Your current role does not have permission to access this module or resource.");

    const loginTarget = requestedPath
        ? `/login?redirect=${encodeURIComponent(requestedPath)}`
        : "/login";

    return (
        <div className="relative isolate flex min-h-screen w-full items-center justify-center overflow-hidden bg-gradient-to-br from-pink-50 via-white to-sky-50 px-4 py-10 text-zinc-900">
            <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(244,114,182,0.18),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(251,113,133,0.12),transparent_55%)]" />

            <div className="w-full max-w-lg rounded-3xl border border-pink-200/80 bg-white/95 p-8 text-center shadow-2xl shadow-pink-500/10 backdrop-blur-xl">
                <div className="mb-6 flex justify-center">
                    <img
                        src="/logo.png"
                        alt="LMS Logo"
                        className="h-10 w-auto object-contain"
                    />
                </div>

                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-lg shadow-pink-500/25">
                    {isSessionOrAuthError ? <Lock size={28} /> : <ShieldAlert size={28} />}
                </div>

                <span className="inline-flex items-center rounded-full border border-pink-200 bg-pink-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-pink-700">
                    HTTP {statusCode} • {isSessionOrAuthError ? "Authentication Required" : "Permission Restricted"}
                </span>

                <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-zinc-900 sm:text-3xl">
                    {title}
                </h1>

                <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
                    {description}
                </p>

                {requestedPath && (
                    <div className="mt-4 rounded-xl border border-pink-100 bg-pink-50/50 px-3.5 py-2 text-xs text-zinc-600">
                        Requested path:{" "}
                        <code className="font-mono font-semibold text-pink-700">{requestedPath}</code>
                    </div>
                )}

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
                    {isSessionOrAuthError ? (
                        <>
                            <Link
                                to={loginTarget}
                                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-pink-600 via-pink-500 to-rose-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-pink-500/25 transition hover:brightness-105"
                            >
                                <LogIn size={16} />
                                <span>Sign In to Continue</span>
                            </Link>
                            <Link
                                to="/"
                                className="inline-flex items-center justify-center gap-2 rounded-full border border-pink-200 bg-white px-6 py-2.5 text-sm font-semibold text-zinc-700 shadow-sm transition hover:border-pink-300 hover:bg-pink-50 hover:text-pink-700"
                            >
                                <Home size={16} />
                                <span>Back to Website</span>
                            </Link>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/dashboard"
                                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-pink-600 via-pink-500 to-rose-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-pink-500/25 transition hover:brightness-105"
                            >
                                <LayoutDashboard size={16} />
                                <span>Back to Dashboard</span>
                            </Link>
                            <button
                                type="button"
                                onClick={() => navigate(-1)}
                                className="inline-flex items-center justify-center gap-2 rounded-full border border-pink-200 bg-white px-6 py-2.5 text-sm font-semibold text-zinc-700 shadow-sm transition hover:border-pink-300 hover:bg-pink-50 hover:text-pink-700 cursor-pointer"
                            >
                                <ArrowLeft size={16} />
                                <span>Go Back</span>
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
