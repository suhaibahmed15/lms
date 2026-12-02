import AuthSwitch from "../ui/AuthSwitch";

export default function Login({ onSwitch, onLoginSuccess }) {
    return (
        <AuthSwitch
            initialSignUp={false}
            onLoginSuccess={onLoginSuccess}
            onModeChange={(mode) => {
                if (mode === "signup" && onSwitch) onSwitch();
            }}
        />
    );
}
