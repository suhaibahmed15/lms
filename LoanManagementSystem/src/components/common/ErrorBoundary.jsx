import { Component } from "react";
import ServerError from "../../pages/ServerError";

export default class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, errorMessage: "" };
    }

    static getDerivedStateFromError(error) {
        return {
            hasError: true,
            errorMessage: error?.message || "An unexpected error occurred."
        };
    }

    componentDidCatch(error, errorInfo) {
        console.error("LMS UI ErrorBoundary caught an error:", error, errorInfo);
    }

    handleReset = () => {
        this.setState({ hasError: false, errorMessage: "" });
    };

    render() {
        if (this.state.hasError) {
            return (
                <ServerError
                    status={500}
                    title="Unexpected Application Error"
                    message={this.state.errorMessage}
                    onReset={this.handleReset}
                />
            );
        }

        return this.props.children;
    }
}
