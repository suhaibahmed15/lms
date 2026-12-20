import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    Briefcase,
    ChevronDown,
    Eye,
    EyeOff,
    Loader2,
    Lock,
    Mail,
    Phone,
    Shield,
    ShieldCheck,
    Sparkles,
    User,
    UserCheck
} from "lucide-react";
import api from "../../services/api";
import {
    DEMO_ACCOUNTS,
    authenticateDemoCredentials,
    isDemoEmail
} from "../../demo/demoConfig";

const DEMO_ROLE_ICONS = {
    ADMIN: ShieldCheck,
    MANAGER: Briefcase,
    OFFICER: UserCheck,
    CUSTOMER: User
};

export default function AuthSwitch({
    initialSignUp = false,
    onLoginSuccess,
    onDemoLoginSuccess,
    onModeChange
}) {
    const [isSignUp, setIsSignUp] = useState(Boolean(initialSignUp));
    const [demoLoadingRole, setDemoLoadingRole] = useState(null);

    // Sign-in state
    const [loginEmail, setLoginEmail] = useState("");
    const [loginPassword, setLoginPassword] = useState("");
    const [remember, setRemember] = useState(false);
    const [showLoginPassword, setShowLoginPassword] = useState(false);
    const [loginLoading, setLoginLoading] = useState(false);
    const [loginError, setLoginError] = useState("");

    // Sign-up state
    const [signupData, setSignupData] = useState({
        fullName: "",
        email: "",
        phoneNumber: "",
        password: "",
        confirmPassword: ""
    });
    const [showSignupPassword, setShowSignupPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [signupLoading, setSignupLoading] = useState(false);
    const [signupError, setSignupError] = useState("");

    useEffect(() => {
        setIsSignUp(Boolean(initialSignUp));
    }, [initialSignUp]);

    const switchMode = (toSignUp) => {
        setIsSignUp(toSignUp);
        setLoginError("");
        setSignupError("");
        if (onModeChange) {
            onModeChange(toSignUp ? "signup" : "login");
        }
    };

    const handleSignupChange = (e) => {
        const { name, value } = e.target;
        setSignupData((prev) => ({ ...prev, [name]: value }));
        setSignupError("");
    };

    const getPasswordStrength = (password) => {
        if (!password) return 0;
        let score = 0;
        if (password.length >= 8) score++;
        if (/[A-Z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^A-Za-z0-9]/.test(password)) score++;
        return score;
    };

    const strength = getPasswordStrength(signupData.password);
    const strengthLabels = ["", "Weak", "Fair", "Strong", "Vault Grade"];

    const handleDemoLogin = async (demoAccount) => {
        setLoginError("");
        setSignupError("");
        setDemoLoadingRole(demoAccount.role);

        try {
            // Short visual feedback only — NEVER calls the backend login API
            await new Promise((resolve) => setTimeout(resolve, 250));

            if (onDemoLoginSuccess) {
                onDemoLoginSuccess(demoAccount);
            }
        } finally {
            setDemoLoadingRole(null);
        }
    };

    const handleLoginSubmit = async (e) => {
        e.preventDefault();
        setLoginError("");

        const trimmedEmail = loginEmail.trim();

        // Strictly prevent demo credentials from ever calling the real backend login API
        if (isDemoEmail(trimmedEmail)) {
            const matchedDemo = authenticateDemoCredentials(trimmedEmail, loginPassword);
            if (!matchedDemo) {
                setLoginError("Invalid demo credentials. Use one of the Try Demo cards below.");
                return;
            }
            await handleDemoLogin(matchedDemo);
            return;
        }

        setLoginLoading(true);

        try {
            const response = await api.post("/auth/login", {
                email: trimmedEmail,
                password: loginPassword
            });

            const authData = response.data?.data;
            if (!authData?.token) {
                throw new Error("Authentication token was not received.");
            }

            if (onLoginSuccess) {
                onLoginSuccess(authData, remember);
            }
        } catch (err) {
            setLoginError(
                err.response?.data?.message ||
                err.message ||
                "Unable to sign in. Please check your credentials."
            );
        } finally {
            setLoginLoading(false);
        }
    };

    const handleSignupSubmit = async (e) => {
        e.preventDefault();
        setSignupError("");

        if (isDemoEmail(signupData.email)) {
            setSignupError("Demo emails (@lms.demo) are reserved for local Demo Mode and cannot register on the backend.");
            return;
        }

        if (signupData.password !== signupData.confirmPassword) {
            setSignupError("Passwords do not match.");
            return;
        }

        if (signupData.password.length < 8) {
            setSignupError("Password must contain at least 8 characters.");
            return;
        }

        setSignupLoading(true);

        try {
            const response = await api.post("/auth/register", {
                fullName: signupData.fullName.trim(),
                email: signupData.email.trim(),
                phoneNumber: signupData.phoneNumber.trim(),
                password: signupData.password,
                confirmPassword: signupData.confirmPassword
            });

            const authData = response.data?.data;
            if (!authData?.token) {
                throw new Error("Registration succeeded, but authentication token was not received.");
            }

            if (onLoginSuccess) {
                onLoginSuccess(authData, false);
            }
        } catch (err) {
            setSignupError(
                err.response?.data?.message ||
                err.message ||
                "Unable to create account. Please try again."
            );
        } finally {
            setSignupLoading(false);
        }
    };

    const scrollToDemoCredentials = () => {
        const el = document.getElementById("demo-credentials");
        if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    };

    const inputPillClass =
        "w-full max-w-[380px] bg-pink-50/70 border border-pink-200 my-1.5 h-12 rounded-full flex items-center gap-2.5 px-4 transition-all duration-200 focus-within:bg-white focus-within:border-pink-500 focus-within:ring-2 focus-within:ring-pink-500/20";
    const inputFieldClass =
        "w-full bg-transparent outline-none border-none font-medium text-sm text-zinc-900 placeholder:text-zinc-400 placeholder:font-normal";
    const primaryBtnClass =
        "w-full max-w-[380px] h-[46px] mt-2.5 mb-1 rounded-full bg-gradient-to-r from-pink-600 via-pink-500 to-rose-500 text-white uppercase tracking-wider font-bold text-xs inline-flex items-center justify-center gap-2 shadow-lg shadow-pink-500/30 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-pink-500/40 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer";
    const outlinePanelBtnClass =
        "mt-2.5 bg-white/10 border-2 border-white rounded-full text-white px-7 h-[42px] font-bold text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:bg-white hover:text-pink-600 hover:-translate-y-0.5";

    return (
        <div className="relative isolate flex min-h-screen w-full flex-col items-center justify-center overflow-x-hidden bg-gradient-to-br from-pink-50 via-white to-blue-50 px-4 py-6 sm:px-6 text-zinc-900">
            {/* Ambient Pink/Rose Backdrop */}
            <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(244,114,182,0.22),transparent_60%),radial-gradient(ellipse_at_bottom_left,rgba(251,113,133,0.16),transparent_60%)]" />

            {/* Top Bar */}
            <div className="mb-5 flex w-full max-w-[980px] items-center justify-between">
                <Link
                    to="/"
                    className="group inline-flex items-center gap-2 rounded-xl border border-pink-200 bg-white/90 px-4 py-2 text-xs font-bold text-pink-700 shadow-sm backdrop-blur-md transition hover:border-pink-400 hover:bg-pink-50"
                >
                    <ArrowLeft size={15} className="text-pink-600 transition-transform group-hover:-translate-x-0.5" />
                    <span>Back to Website</span>
                </Link>

                <div className="flex items-center gap-2.5 sm:gap-3">
                    <button
                        type="button"
                        onClick={scrollToDemoCredentials}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 shadow-sm transition hover:border-amber-400 hover:bg-amber-100 cursor-pointer"
                    >
                        <Shield size={14} className="text-amber-600" />
                        <span>Demo Credentials</span>
                        <ChevronDown size={15} className="text-amber-600 animate-bounce" />
                    </button>
                    <img
                        src="/logo.png"
                        alt="LMS Capital"
                        className="hidden sm:block h-9 w-auto object-contain"
                    />
                    <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white/90 px-3 py-1 text-[11px] font-semibold text-zinc-600">
                        <ShieldCheck size={13} className="text-pink-600" />
                        Institutional Banking Portal
                    </span>
                </div>
            </div>

            {/* Responsive Sliding Auth Container (100% Tailwind CSS) */}
            <div className="relative w-full max-w-[980px] min-h-[600px] lg:min-h-[620px] rounded-3xl border border-pink-200/80 bg-white shadow-2xl shadow-pink-500/15 overflow-hidden">
                {/* Mobile Header Banner */}
                <div className="flex flex-col items-center justify-center bg-gradient-to-r from-pink-600 via-pink-500 to-rose-500 px-6 py-6 text-center text-white lg:hidden">
                    <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[2px] mb-2">
                        {isSignUp ? "Welcome Back" : "LMS Capital"}
                    </span>
                    <h3 className="text-xl font-extrabold mb-1">
                        {isSignUp ? "One of us?" : "New here?"}
                    </h3>
                    <p className="text-xs text-pink-50 leading-relaxed max-w-md mb-3">
                        {isSignUp
                            ? "Sign in to continue managing your loan applications, schedules, and repayments securely."
                            : "Create your borrower account in seconds to apply for loans, submit documents, and monitor approvals."}
                    </p>
                    <button
                        type="button"
                        className={outlinePanelBtnClass}
                        onClick={() => switchMode(!isSignUp)}
                    >
                        {isSignUp ? "Sign In" : "Sign Up"}
                    </button>
                </div>

                {/* Desktop Sliding Circle Gradient Overlay */}
                <div
                    aria-hidden="true"
                    className={`hidden lg:block pointer-events-none absolute h-[2000px] w-[2000px] -top-[10%] rounded-full bg-gradient-to-br from-pink-600 via-pink-500 to-rose-500 transition-all duration-[1500ms] ease-in-out z-[6] ${
                        isSignUp
                            ? "right-[52%] translate-x-full -translate-y-1/2"
                            : "right-[48%] translate-x-0 -translate-y-1/2"
                    }`}
                />

                {/* Forms Wrapper */}
                <div className="relative lg:absolute lg:inset-0 w-full h-full">
                    <div
                        className={`relative w-full px-5 py-8 lg:p-0 lg:absolute lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:w-1/2 grid grid-cols-1 z-[5] transition-all duration-[1000ms] ease-in-out lg:delay-500 ${
                            isSignUp ? "lg:left-[25%]" : "lg:left-[75%]"
                        }`}
                    >
                        {/* SIGN IN FORM */}
                        <form
                            className={`col-start-1 row-start-1 w-full flex flex-col items-center justify-center lg:px-12 py-2 transition-all duration-300 lg:delay-500 ${
                                isSignUp
                                    ? "hidden lg:flex lg:opacity-0 lg:z-[1] lg:pointer-events-none"
                                    : "flex opacity-100 z-[2] pointer-events-auto"
                            }`}
                            onSubmit={handleLoginSubmit}
                        >
                            <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-pink-50 border border-pink-200 px-3 py-1 text-[10px] font-bold uppercase tracking-[1.5px] text-pink-600">
                                <Sparkles size={11} /> Secure Login
                            </span>
                            <h2 className="text-3xl font-extrabold text-zinc-900 mb-1">Sign In</h2>
                            <p className="text-xs text-zinc-500 mb-4 text-center">
                                Enter your credentials to access your LMS Capital account.
                            </p>

                            {loginError && (
                                <div className="mb-3 w-full max-w-[380px] rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-600">
                                    {loginError}
                                </div>
                            )}

                            <div className={inputPillClass}>
                                <Mail size={17} className="shrink-0 text-pink-500" />
                                <input
                                    type="email"
                                    placeholder="Email Address"
                                    autoComplete="email"
                                    value={loginEmail}
                                    onChange={(e) => setLoginEmail(e.target.value)}
                                    className={inputFieldClass}
                                    required
                                />
                            </div>

                            <div className={inputPillClass}>
                                <Lock size={17} className="shrink-0 text-pink-500" />
                                <input
                                    type={showLoginPassword ? "text" : "password"}
                                    placeholder="Password"
                                    autoComplete="current-password"
                                    value={loginPassword}
                                    onChange={(e) => setLoginPassword(e.target.value)}
                                    className={inputFieldClass}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowLoginPassword((p) => !p)}
                                    className="cursor-pointer text-zinc-400 hover:text-pink-600 transition"
                                    aria-label="Toggle password visibility"
                                >
                                    {showLoginPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>

                            <div className="mt-2 mb-1 flex w-full max-w-[380px] items-center justify-between px-1">
                                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600">
                                    <input
                                        type="checkbox"
                                        checked={remember}
                                        onChange={(e) => setRemember(e.target.checked)}
                                        className="h-3.5 w-3.5 cursor-pointer accent-pink-600 rounded"
                                    />
                                    Remember me
                                </label>
                                <button
                                    type="button"
                                    onClick={() => switchMode(true)}
                                    className="text-xs font-semibold text-pink-600 hover:text-pink-700 cursor-pointer"
                                >
                                    Create Account →
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={loginLoading}
                                className={primaryBtnClass}
                            >
                                {loginLoading ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        <span>Signing In...</span>
                                    </>
                                ) : (
                                    <span>Sign In</span>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={scrollToDemoCredentials}
                                className="mt-3 inline-flex w-full max-w-[380px] items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/90 px-4 py-2 text-xs font-bold text-amber-800 shadow-sm transition hover:border-amber-300 hover:bg-amber-100 cursor-pointer"
                            >
                                <Shield size={13} className="text-amber-600" />
                                <span>View Demo Credentials</span>
                                <ChevronDown size={15} className="text-amber-600 animate-bounce" />
                            </button>
                        </form>

                        {/* SIGN UP FORM */}
                        <form
                            className={`col-start-1 row-start-1 w-full flex flex-col items-center justify-center lg:px-12 py-2 transition-all duration-300 lg:delay-500 ${
                                isSignUp
                                    ? "flex opacity-100 z-[2] pointer-events-auto"
                                    : "hidden lg:flex lg:opacity-0 lg:z-[1] lg:pointer-events-none"
                            }`}
                            onSubmit={handleSignupSubmit}
                        >
                            <span className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-pink-50 border border-pink-200 px-3 py-1 text-[10px] font-bold uppercase tracking-[1.5px] text-pink-600">
                                <Sparkles size={11} /> Customer Registration
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 mb-1">
                                Create Account
                            </h2>
                            <p className="text-xs text-zinc-500 mb-3 text-center">
                                Register to apply for loans, upload documents, and track repayments.
                            </p>

                            {signupError && (
                                <div className="mb-2.5 w-full max-w-[380px] rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-600">
                                    {signupError}
                                </div>
                            )}

                            <div className={inputPillClass}>
                                <User size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type="text"
                                    name="fullName"
                                    placeholder="Full Name"
                                    autoComplete="name"
                                    value={signupData.fullName}
                                    onChange={handleSignupChange}
                                    className={inputFieldClass}
                                    required
                                />
                            </div>

                            <div className={inputPillClass}>
                                <Mail size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type="email"
                                    name="email"
                                    placeholder="Email Address"
                                    autoComplete="email"
                                    value={signupData.email}
                                    onChange={handleSignupChange}
                                    className={inputFieldClass}
                                    required
                                />
                            </div>

                            <div className={inputPillClass}>
                                <Phone size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type="tel"
                                    name="phoneNumber"
                                    placeholder="Phone Number (Optional)"
                                    autoComplete="tel"
                                    value={signupData.phoneNumber}
                                    onChange={handleSignupChange}
                                    className={inputFieldClass}
                                />
                            </div>

                            <div className={inputPillClass}>
                                <Lock size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type={showSignupPassword ? "text" : "password"}
                                    name="password"
                                    placeholder="Password (min 8 chars)"
                                    autoComplete="new-password"
                                    value={signupData.password}
                                    onChange={handleSignupChange}
                                    className={inputFieldClass}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowSignupPassword((p) => !p)}
                                    className="cursor-pointer text-zinc-400 hover:text-pink-600 transition"
                                    aria-label="Toggle password visibility"
                                >
                                    {showSignupPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                </button>
                            </div>

                            {signupData.password && (
                                <div className="w-full max-w-[380px] px-2 my-1">
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4].map((lvl) => (
                                            <div
                                                key={lvl}
                                                className={`h-1 flex-1 rounded-full ${
                                                    strength >= lvl
                                                        ? strength <= 1
                                                            ? "bg-red-500"
                                                            : strength === 2
                                                                ? "bg-amber-400"
                                                                : "bg-pink-500"
                                                        : "bg-pink-100"
                                                }`}
                                            />
                                        ))}
                                    </div>
                                    <p className="mt-0.5 text-[10px] font-medium text-zinc-500 text-right">
                                        Strength: {strengthLabels[strength]}
                                    </p>
                                </div>
                            )}

                            <div className={inputPillClass}>
                                <Lock size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type={showConfirmPassword ? "text" : "password"}
                                    name="confirmPassword"
                                    placeholder="Confirm Password"
                                    autoComplete="new-password"
                                    value={signupData.confirmPassword}
                                    onChange={handleSignupChange}
                                    className={inputFieldClass}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword((p) => !p)}
                                    className="cursor-pointer text-zinc-400 hover:text-pink-600 transition"
                                    aria-label="Toggle confirm password visibility"
                                >
                                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={signupLoading}
                                className={primaryBtnClass}
                            >
                                {signupLoading ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        <span>Creating Account...</span>
                                    </>
                                ) : (
                                    <span>Sign Up</span>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => switchMode(false)}
                                className="mt-2 text-xs font-semibold text-pink-600 hover:text-pink-700 lg:hidden cursor-pointer"
                            >
                                Already registered? Sign In
                            </button>
                        </form>
                    </div>
                </div>

                {/* Desktop Sliding Gradient Panels */}
                <div className="hidden lg:grid absolute inset-0 grid-cols-2 pointer-events-none">
                    <div
                        className={`flex flex-col items-center justify-center text-center z-[7] py-12 pr-[18%] pl-[10%] ${
                            isSignUp ? "pointer-events-none" : "pointer-events-auto"
                        }`}
                    >
                        <div
                            className={`text-white max-w-[320px] transition-transform duration-900 ease-in-out delay-500 ${
                                isSignUp ? "-translate-x-[800px]" : "translate-x-0"
                            }`}
                        >
                            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[2px] mb-3">
                                LMS Capital
                            </span>
                            <h3 className="text-2xl font-extrabold mb-2">New here?</h3>
                            <p className="text-sm text-pink-50 leading-relaxed mb-4">
                                Create your borrower account in seconds to apply for loans, submit documents, and monitor approvals.
                            </p>
                            <button
                                type="button"
                                className={outlinePanelBtnClass}
                                onClick={() => switchMode(true)}
                            >
                                Sign Up
                            </button>
                        </div>
                    </div>

                    <div
                        className={`flex flex-col items-center justify-center text-center z-[7] py-12 pl-[18%] pr-[10%] ${
                            isSignUp ? "pointer-events-auto" : "pointer-events-none"
                        }`}
                    >
                        <div
                            className={`text-white max-w-[320px] transition-transform duration-900 ease-in-out delay-500 ${
                                isSignUp ? "translate-x-0" : "translate-x-[800px]"
                            }`}
                        >
                            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[2px] mb-3">
                                Welcome Back
                            </span>
                            <h3 className="text-2xl font-extrabold mb-2">One of us?</h3>
                            <p className="text-sm text-pink-50 leading-relaxed mb-4">
                                Sign in to continue managing your loan applications, schedules, and repayments securely.
                            </p>
                            <button
                                type="button"
                                className={outlinePanelBtnClass}
                                onClick={() => switchMode(false)}
                            >
                                Sign In
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Downward Arrow Indicator to Demo Credentials */}
            <div className="mt-4 flex justify-center">
                <button
                    type="button"
                    onClick={scrollToDemoCredentials}
                    aria-label="Scroll down to demo credentials"
                    className="group inline-flex flex-col items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-700 transition hover:text-amber-800 cursor-pointer"
                >
                    <span>Demo Login Credentials Below</span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300 bg-amber-50 text-amber-700 shadow-md shadow-amber-500/15 transition group-hover:bg-amber-100">
                        <ChevronDown size={20} className="animate-bounce" />
                    </span>
                </button>
            </div>

            {/* Portfolio Demo Mode Quick Access */}
            <section
                id="demo-credentials"
                className="mt-3 scroll-mt-6 w-full max-w-[980px] rounded-3xl border border-pink-200/80 bg-white/95 p-5 sm:p-6 shadow-xl shadow-pink-500/10 backdrop-blur-md"
            >
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-bold uppercase tracking-[1.5px] text-amber-700">
                            <Shield size={12} />
                            Portfolio Demo Mode
                        </div>
                        <h3 className="mt-2 text-lg font-extrabold text-zinc-900">
                            Explore LMS Without Backend Setup
                        </h3>
                        <p className="text-xs text-zinc-500">
                            Try any role instantly with isolated sample data. Demo logins never call the backend API or modify SQL Server.
                        </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 self-start rounded-xl border border-pink-100 bg-pink-50/70 px-3 py-1.5 text-[11px] font-semibold text-pink-700 sm:self-center">
                        <Sparkles size={13} className="text-pink-600" />
                        No database changes
                    </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {DEMO_ACCOUNTS.map((account) => {
                        const IconComponent = DEMO_ROLE_ICONS[account.role] || User;
                        const isBusy = demoLoadingRole === account.role;
                        const isAnyBusy = Boolean(demoLoadingRole) || loginLoading || signupLoading;

                        return (
                            <div
                                key={account.role}
                                className="flex flex-col justify-between rounded-2xl border border-pink-100 bg-gradient-to-b from-white to-pink-50/35 p-4 transition hover:border-pink-300 hover:shadow-md hover:shadow-pink-500/10"
                            >
                                <div>
                                    <div className="mb-3 flex items-center justify-between">
                                        <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${account.accent} text-white shadow-sm`}>
                                            <IconComponent size={18} />
                                        </div>
                                        <span className="rounded-full border border-pink-200 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-pink-700">
                                            Role ID {account.roleId}
                                        </span>
                                    </div>

                                    <h4 className="text-sm font-extrabold text-zinc-900">
                                        {account.roleName}
                                    </h4>
                                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                                        {account.tagline}
                                    </p>

                                    <div className="mt-3 space-y-1 rounded-xl border border-pink-100 bg-white/90 px-2.5 py-2 font-mono text-[10px] text-zinc-600">
                                        <p className="truncate">
                                            <span className="font-semibold text-zinc-400">Email:</span> {account.email}
                                        </p>
                                        <p className="truncate">
                                            <span className="font-semibold text-zinc-400">Pass:</span> {account.password}
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    disabled={isAnyBusy}
                                    onClick={() => handleDemoLogin(account)}
                                    className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 via-pink-500 to-rose-500 px-3 text-xs font-bold text-white shadow-sm shadow-pink-500/25 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                                >
                                    {isBusy ? (
                                        <>
                                            <Loader2 size={14} className="animate-spin" />
                                            <span>Opening Demo...</span>
                                        </>
                                    ) : (
                                        <span>Try Demo</span>
                                    )}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </section>
        </div>
    );
}
