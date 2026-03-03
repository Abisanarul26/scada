"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
    name?: string;
}

interface State {
    hasError: boolean;
    error: Error | null;
    errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = {
            hasError: false,
            error: null,
            errorInfo: null,
        };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error, errorInfo: null };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error("ErrorBoundary caught an error:", error, errorInfo);
        this.setState({ errorInfo });
        // You could also log to an error reporting service here
    }

    handleReset = () => {
        this.setState({ hasError: false, error: null, errorInfo: null });
    };

    render() {
        if (this.state.hasError) {
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <div className="flex flex-col items-center justify-center min-h-[200px] p-6 text-center bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-xl">
                    <AlertTriangle className="h-10 w-10 text-red-500 mb-4" />
                    <h3 className="text-lg font-bold text-red-700 dark:text-red-400 mb-2">
                        Something went wrong
                        {this.props.name ? ` in ${this.props.name}` : ""}
                    </h3>
                    <p className="text-sm text-red-600 dark:text-red-300/80 mb-4 max-w-md">
                        {this.state.error?.message || "An unexpected error occurred."}
                    </p>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.location.reload()}
                            className="bg-white dark:bg-black/20 hover:bg-neutral-100"
                        >
                            <RefreshCw className="mr-2 h-3 w-3" /> Reload Page
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={this.handleReset}
                        >
                            Try Again
                        </Button>
                    </div>
                    {process.env.NODE_ENV === "development" && this.state.errorInfo && (
                        <details className="mt-4 text-left p-4 bg-white/50 dark:bg-black/20 rounded text-xs font-mono max-w-2xl overflow-auto border border-red-100 dark:border-red-900/50">
                            <summary className="cursor-pointer font-bold mb-2">Stack Trace</summary>
                            {this.state.errorInfo.componentStack}
                        </details>
                    )}
                </div>
            );
        }

        return this.props.children;
    }
}
