import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    Eye,
    EyeOff,
    Loader2,
    Lock,
    Mail,
    Phone,
    ShieldCheck,
    Sparkles,
    User
} from "lucide-react";
import api from "../../services/api";

export default function AuthSwitch({
    initialSignUp = false,
    onLoginSuccess,
    onModeChange
}) {
    const [isSignUp, setIsSignUp] = useState(Boolean(initialSignUp));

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

    const handleLoginSubmit = async (e) => {
        e.preventDefault();
        setLoginError("");
        setLoginLoading(true);

        try {
            const response = await api.post("/auth/login", {
                email: loginEmail.trim(),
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

    return (
        <div className="lms-auth-switch relative isolate flex min-h-screen w-full flex-col items-center justify-center overflow-x-hidden bg-gradient-to-br from-pink-50 via-white to-blue-50 px-4 py-6 sm:px-6 text-zinc-900">
            {/* Ambient Pink/Rose Backdrop */}
            <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(244,114,182,0.22),transparent_60%),radial-gradient(ellipse_at_bottom_left,rgba(251,113,133,0.16),transparent_60%)]" />

            <style>{`
                .lms-auth-switch,
                .lms-auth-switch * {
                    box-sizing: border-box;
                }

                .lms-auth-container {
                    position: relative;
                    width: 100%;
                    max-width: 980px;
                    min-height: 620px;
                    background: #ffffff;
                    border-radius: 24px;
                    border: 1px solid rgba(244, 114, 182, 0.25);
                    box-shadow: 0 25px 50px -12px rgba(219, 39, 119, 0.16);
                    overflow: hidden;
                }

                .lms-forms-container {
                    position: absolute;
                    width: 100%;
                    height: 100%;
                    top: 0;
                    left: 0;
                }

                .lms-signin-signup {
                    position: absolute;
                    top: 50%;
                    transform: translate(-50%, -50%);
                    left: 75%;
                    width: 50%;
                    transition: 1s 0.7s ease-in-out;
                    display: grid;
                    grid-template-columns: 1fr;
                    z-index: 5;
                }

                .lms-auth-form {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-direction: column;
                    padding: 1.5rem 3rem;
                    transition: all 0.25s 0.7s;
                    overflow: hidden;
                    grid-column: 1 / 2;
                    grid-row: 1 / 2;
                    width: 100%;
                }

                .lms-auth-form.sign-up-form {
                    opacity: 0;
                    z-index: 1;
                    pointer-events: none;
                }

                .lms-auth-form.sign-in-form {
                    opacity: 1;
                    z-index: 2;
                    pointer-events: all;
                }

                .lms-input-pill {
                    max-width: 380px;
                    width: 100%;
                    background-color: #fdf2f8;
                    border: 1px solid #fbcfe8;
                    margin: 6px 0;
                    height: 48px;
                    border-radius: 9999px;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 0 16px;
                    transition: 0.25s ease;
                }

                .lms-input-pill:focus-within {
                    background-color: #ffffff;
                    border-color: #ec4899;
                    box-shadow: 0 0 0 3px rgba(236, 72, 153, 0.16);
                }

                .lms-input-pill input {
                    background: none;
                    outline: none;
                    border: none;
                    font-weight: 500;
                    font-size: 0.92rem;
                    color: #18181b;
                    width: 100%;
                }

                .lms-input-pill input::placeholder {
                    color: #a1a1aa;
                    font-weight: 400;
                }

                .lms-btn-primary {
                    max-width: 380px;
                    width: 100%;
                    background: linear-gradient(135deg, rgba(219, 39, 119, 0.92) 0%, rgba(236, 72, 153, 0.92) 55%, rgba(244, 63, 94, 0.92) 100%);
                    backdrop-filter: url("#container-glass") blur(8px);
                    border: none;
                    outline: none;
                    height: 46px;
                    border-radius: 9999px;
                    color: #ffffff;
                    text-transform: uppercase;
                    letter-spacing: 0.06em;
                    font-weight: 700;
                    margin: 10px 0 4px;
                    cursor: pointer;
                    transition: 0.3s ease;
                    font-size: 0.85rem;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    box-shadow: 0 10px 20px -6px rgba(219, 39, 119, 0.45), inset 2px 2px 1px -1px rgba(255, 255, 255, 0.85), inset -2px -2px 1px -1px rgba(255, 255, 255, 0.45);
                }

                .lms-btn-primary:hover:not(:disabled) {
                    transform: translateY(-1px);
                    box-shadow: 0 14px 24px -6px rgba(219, 39, 119, 0.55);
                }

                .lms-btn-primary:disabled {
                    opacity: 0.65;
                    cursor: not-allowed;
                }

                .lms-panels-container {
                    position: absolute;
                    height: 100%;
                    width: 100%;
                    top: 0;
                    left: 0;
                    display: grid;
                    grid-template-columns: repeat(2, 1fr);
                    pointer-events: none;
                }

                .lms-panel {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    text-align: center;
                    z-index: 7;
                }

                .lms-left-panel {
                    pointer-events: all;
                    padding: 3rem 18% 3rem 10%;
                }

                .lms-right-panel {
                    pointer-events: none;
                    padding: 3rem 10% 3rem 18%;
                }

                .lms-panel .lms-panel-content {
                    color: #ffffff;
                    transition: transform 0.9s ease-in-out;
                    transition-delay: 0.55s;
                    max-width: 320px;
                }

                .lms-btn-transparent {
                    margin-top: 10px;
                    background: rgba(255, 255, 255, 0.1);
                    border: 2px solid #ffffff;
                    border-radius: 9999px;
                    color: #ffffff;
                    padding: 0 28px;
                    height: 42px;
                    font-weight: 700;
                    font-size: 0.8rem;
                    text-transform: uppercase;
                    letter-spacing: 0.06em;
                    cursor: pointer;
                    transition: 0.25s ease;
                }

                .lms-btn-transparent:hover {
                    background: #ffffff;
                    color: #db2777;
                    transform: translateY(-1px);
                }

                .lms-right-panel .lms-panel-content {
                    transform: translateX(800px);
                }

                .lms-auth-container::before {
                    content: "";
                    position: absolute;
                    height: 2000px;
                    width: 2000px;
                    top: -10%;
                    right: 48%;
                    transform: translateY(-50%);
                    background: linear-gradient(-45deg, #db2777 0%, #ec4899 50%, #f43f5e 100%);
                    transition: 1.8s ease-in-out;
                    border-radius: 50%;
                    z-index: 6;
                }

                .lms-auth-container.sign-up-mode::before {
                    transform: translate(100%, -50%);
                    right: 52%;
                }

                .lms-auth-container.sign-up-mode .lms-left-panel .lms-panel-content {
                    transform: translateX(-800px);
                }

                .lms-auth-container.sign-up-mode .lms-signin-signup {
                    left: 25%;
                }

                .lms-auth-container.sign-up-mode .lms-auth-form.sign-up-form {
                    opacity: 1;
                    z-index: 2;
                    pointer-events: all;
                }

                .lms-auth-container.sign-up-mode .lms-auth-form.sign-in-form {
                    opacity: 0;
                    z-index: 1;
                    pointer-events: none;
                }

                .lms-auth-container.sign-up-mode .lms-right-panel .lms-panel-content {
                    transform: translateX(0%);
                }

                .lms-auth-container.sign-up-mode .lms-left-panel {
                    pointer-events: none;
                }

                .lms-auth-container.sign-up-mode .lms-right-panel {
                    pointer-events: all;
                }

                @media (max-width: 870px) {
                    .lms-auth-container {
                        min-height: 820px;
                    }
                    .lms-signin-signup {
                        width: 100%;
                        top: 95%;
                        transform: translate(-50%, -100%);
                        transition: 1s 0.7s ease-in-out;
                    }
                    .lms-signin-signup,
                    .lms-auth-container.sign-up-mode .lms-signin-signup {
                        left: 50%;
                    }
                    .lms-panels-container {
                        grid-template-columns: 1fr;
                        grid-template-rows: 1fr 2.2fr 1fr;
                    }
                    .lms-panel {
                        flex-direction: row;
                        padding: 1.5rem 8%;
                        grid-column: 1 / 2;
                    }
                    .lms-left-panel {
                        grid-row: 1 / 2;
                    }
                    .lms-right-panel {
                        grid-row: 3 / 4;
                    }
                    .lms-panel .lms-panel-content {
                        max-width: 100%;
                        transition: transform 0.9s ease-in-out;
                        transition-delay: 0.7s;
                    }
                    .lms-auth-container::before {
                        width: 1500px;
                        height: 1500px;
                        transform: translateX(-50%);
                        left: 30%;
                        bottom: 68%;
                        right: initial;
                        top: initial;
                        transition: 1.8s ease-in-out;
                    }
                    .lms-auth-container.sign-up-mode::before {
                        transform: translate(-50%, 100%);
                        bottom: 30%;
                        right: initial;
                    }
                    .lms-auth-container.sign-up-mode .lms-left-panel .lms-panel-content {
                        transform: translateY(-300px);
                    }
                    .lms-auth-container.sign-up-mode .lms-right-panel .lms-panel-content {
                        transform: translateY(0px);
                    }
                    .lms-right-panel .lms-panel-content {
                        transform: translateY(300px);
                    }
                    .lms-auth-container.sign-up-mode .lms-signin-signup {
                        top: 5%;
                        transform: translate(-50%, 0);
                    }
                }

                @media (max-width: 570px) {
                    .lms-auth-form {
                        padding: 1rem 1.5rem;
                    }
                }
            `}</style>

            {/* Top Bar */}
            <div className="mb-5 flex w-full max-w-[980px] items-center justify-between">
                <Link
                    to="/"
                    className="group inline-flex items-center gap-2 rounded-xl border border-pink-200 bg-white/90 px-4 py-2 text-xs font-bold text-pink-700 shadow-sm backdrop-blur-md transition hover:border-pink-400 hover:bg-pink-50"
                >
                    <ArrowLeft size={15} className="text-pink-600 transition-transform group-hover:-translate-x-0.5" />
                    <span>Back to Website</span>
                </Link>

                <div className="flex items-center gap-3">
                    <img
                        src="/logo.png"
                        alt="LMS Capital"
                        className="h-9 w-auto object-contain"
                    />
                    <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white/90 px-3 py-1 text-[11px] font-semibold text-zinc-600">
                        <ShieldCheck size={13} className="text-pink-600" />
                        Institutional Banking Portal
                    </span>
                </div>
            </div>

            {/* Sliding Auth Container */}
            <div className={`lms-auth-container ${isSignUp ? "sign-up-mode" : ""}`}>
                <div className="lms-forms-container">
                    <div className="lms-signin-signup">
                        {/* SIGN IN FORM */}
                        <form className="lms-auth-form sign-in-form" onSubmit={handleLoginSubmit}>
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

                            <div className="lms-input-pill">
                                <Mail size={17} className="shrink-0 text-pink-500" />
                                <input
                                    type="email"
                                    placeholder="Email Address"
                                    autoComplete="email"
                                    value={loginEmail}
                                    onChange={(e) => setLoginEmail(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="lms-input-pill">
                                <Lock size={17} className="shrink-0 text-pink-500" />
                                <input
                                    type={showLoginPassword ? "text" : "password"}
                                    placeholder="Password"
                                    autoComplete="current-password"
                                    value={loginPassword}
                                    onChange={(e) => setLoginPassword(e.target.value)}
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
                                className="lms-btn-primary"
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
                        </form>

                        {/* SIGN UP FORM */}
                        <form className="lms-auth-form sign-up-form" onSubmit={handleSignupSubmit}>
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

                            <div className="lms-input-pill">
                                <User size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type="text"
                                    name="fullName"
                                    placeholder="Full Name"
                                    autoComplete="name"
                                    value={signupData.fullName}
                                    onChange={handleSignupChange}
                                    required
                                />
                            </div>

                            <div className="lms-input-pill">
                                <Mail size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type="email"
                                    name="email"
                                    placeholder="Email Address"
                                    autoComplete="email"
                                    value={signupData.email}
                                    onChange={handleSignupChange}
                                    required
                                />
                            </div>

                            <div className="lms-input-pill">
                                <Phone size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type="tel"
                                    name="phoneNumber"
                                    placeholder="Phone Number (Optional)"
                                    autoComplete="tel"
                                    value={signupData.phoneNumber}
                                    onChange={handleSignupChange}
                                />
                            </div>

                            <div className="lms-input-pill">
                                <Lock size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type={showSignupPassword ? "text" : "password"}
                                    name="password"
                                    placeholder="Password (min 8 chars)"
                                    autoComplete="new-password"
                                    value={signupData.password}
                                    onChange={handleSignupChange}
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

                            <div className="lms-input-pill">
                                <Lock size={16} className="shrink-0 text-pink-500" />
                                <input
                                    type={showConfirmPassword ? "text" : "password"}
                                    name="confirmPassword"
                                    placeholder="Confirm Password"
                                    autoComplete="new-password"
                                    value={signupData.confirmPassword}
                                    onChange={handleSignupChange}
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
                                className="lms-btn-primary"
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

                {/* Sliding Gradient Panels */}
                <div className="lms-panels-container">
                    <div className="lms-panel lms-left-panel">
                        <div className="lms-panel-content">
                            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[2px] mb-3">
                                LMS Capital
                            </span>
                            <h3 className="text-2xl font-extrabold mb-2">New here?</h3>
                            <p className="text-sm text-pink-50 leading-relaxed mb-4">
                                Create your borrower account in seconds to apply for loans, submit documents, and monitor approvals.
                            </p>
                            <button
                                type="button"
                                className="lms-btn-transparent"
                                onClick={() => switchMode(true)}
                            >
                                Sign Up
                            </button>
                        </div>
                    </div>

                    <div className="lms-panel lms-right-panel">
                        <div className="lms-panel-content">
                            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[2px] mb-3">
                                Welcome Back
                            </span>
                            <h3 className="text-2xl font-extrabold mb-2">One of us?</h3>
                            <p className="text-sm text-pink-50 leading-relaxed mb-4">
                                Sign in to continue managing your loan applications, schedules, and repayments securely.
                            </p>
                            <button
                                type="button"
                                className="lms-btn-transparent"
                                onClick={() => switchMode(false)}
                            >
                                Sign In
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
