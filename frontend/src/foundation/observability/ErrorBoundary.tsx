import { Component, type ErrorInfo, type ReactNode } from 'react';
import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { captureError, type CapturedError } from './errors';
import { ErrorFallback } from './ErrorFallback';

interface RouteBoundaryProps {
  route: string;
  children: ReactNode;
  queryClient: QueryClient;
}

interface BoundaryState {
  error: Error | null;
  captured: CapturedError | null;
  resetKey: number;
}

export class RouteErrorBoundary extends Component<RouteBoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null, captured: null, resetKey: 0 };

  static getDerivedStateFromError(error: Error): Partial<BoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    const captured = captureError(error, {
      route: this.props.route,
      source: 'route.boundary',
      extra: { component_stack: errorInfo.componentStack },
    });
    this.setState({ captured });
  }

  reset = (): void => {
    this.props.queryClient.invalidateQueries();
    this.setState({ error: null, captured: null, resetKey: this.state.resetKey + 1 });
  };

  render(): ReactNode {
    if (this.state.error) {
      return (
        <ErrorFallback
          error={this.state.error}
          captured={this.state.captured}
          route={this.props.route}
          onRetry={this.reset}
        />
      );
    }
    return <div key={this.state.resetKey}>{this.props.children}</div>;
  }
}

/** Provider-less variant — uses useQueryClient internally via a small wrapper. */
export function RouteBoundary({ route, children }: { route: string; children: ReactNode }) {
  const qc = useQueryClient();
  return (
    <RouteErrorBoundary route={route} queryClient={qc}>
      {children}
    </RouteErrorBoundary>
  );
}

interface AppBoundaryState {
  error: Error | null;
  captured: CapturedError | null;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, AppBoundaryState> {
  state: AppBoundaryState = { error: null, captured: null };

  static getDerivedStateFromError(error: Error): Partial<AppBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    const captured = captureError(error, {
      source: 'app.boundary',
      extra: { component_stack: errorInfo.componentStack },
    });
    this.setState({ captured });
  }

  reset = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.error) {
      return (
        <ErrorFallback
          error={this.state.error}
          captured={this.state.captured}
          route={window.location.pathname}
          onRetry={this.reset}
          fullScreen
        />
      );
    }
    return this.props.children;
  }
}