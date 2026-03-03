import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
    errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
        errorInfo: null
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error, errorInfo: null };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('ErrorBoundary caught an error:', error, errorInfo);
        this.setState({
            error,
            errorInfo
        });
    }

    private handleReset = () => {
        this.setState({
            hasError: false,
            error: null,
            errorInfo: null
        });
        window.location.reload();
    };

    public render() {
        if (this.state.hasError) {
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
                    <Card className="max-w-2xl w-full border-red-200 dark:border-red-900">
                        <CardHeader>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-red-100 dark:bg-red-900/20 rounded-lg">
                                    <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" />
                                </div>
                                <div>
                                    <CardTitle className="text-xl">Something went wrong</CardTitle>
                                    <CardDescription>
                                        The dashboard encountered an unexpected error
                                    </CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {this.state.error && (
                                <div className="p-4 bg-slate-100 dark:bg-slate-900 rounded-lg border">
                                    <p className="font-mono text-sm text-red-600 dark:text-red-400">
                                        {this.state.error.toString()}
                                    </p>
                                </div>
                            )}

                            {process.env.NODE_ENV === 'development' && this.state.errorInfo && (
                                <details className="p-4 bg-slate-100 dark:bg-slate-900 rounded-lg border">
                                    <summary className="cursor-pointer text-sm font-semibold mb-2">
                                        Stack Trace (Development Only)
                                    </summary>
                                    <pre className="text-xs overflow-auto max-h-64 text-muted-foreground">
                                        {this.state.errorInfo.componentStack}
                                    </pre>
                                </details>
                            )}

                            <div className="flex gap-2">
                                <Button onClick={this.handleReset} className="flex-1">
                                    Reload Dashboard
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => window.location.href = '/'}
                                    className="flex-1"
                                >
                                    Go Home
                                </Button>
                            </div>

                            <p className="text-xs text-muted-foreground text-center">
                                If this problem persists, try clearing your browser cache or contact support.
                            </p>
                        </CardContent>
                    </Card>
                </div>
            );
        }

        return this.props.children;
    }
}
