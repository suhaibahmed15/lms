import AuthSwitch from "../ui/AuthSwitch";

export default function Signup({ onSwitch, onLoginSuccess }) {
    return (
        <AuthSwitch
            initialSignUp={true}
            onLoginSuccess={onLoginSuccess}
            onModeChange={(mode) => {
                if (mode === "login" && onSwitch) onSwitch();
            }}
        />
    );
}
