import { AlertTriangle, Home, LayoutDashboard, RotateCw } from "lucide-react";
import { isAuthenticated } from "../utils/auth";

export default function ServerError({
    status = 500,
    title = "Something Went Wrong",
    message = "An unexpected application error occurred while loading this view. You can reload the page or return to the LMS portal.",
    onReset
}) {
    const authed = isAuthenticated();

    const handleReload = () => {
        if (onReset) {
            onReset();
        } else {
            window.location.reload();
        }
    };

    const handleGoProject = () => {
        if (onReset) onReset();
        window.location.assign(authed ? "/dashboard" : "/");
    };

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

                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-200 bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-pink-500/25">
                    <AlertTriangle size={28} />
                </div>

                <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-700">
                    HTTP {status} • Application Error
                </span>

                <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-zinc-900 sm:text-3xl">
                    {title}
                </h1>

                <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
                    {message}
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
                    <button
                        type="button"
                        onClick={handleReload}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-pink-600 via-pink-500 to-rose-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-pink-500/25 transition hover:brightness-105 cursor-pointer"
                    >
                        <RotateCw size={16} />
                        <span>Try Again</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleGoProject}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-pink-200 bg-white px-6 py-2.5 text-sm font-semibold text-zinc-700 shadow-sm transition hover:border-pink-300 hover:bg-pink-50 hover:text-pink-700 cursor-pointer"
                    >
                        {authed ? <LayoutDashboard size={16} /> : <Home size={16} />}
                        <span>{authed ? "Back to Dashboard" : "Back to Website"}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
