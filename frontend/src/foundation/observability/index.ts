export { initObservability } from './init';
export { captureError, describeError, setCurrentUser, initErrorTracking } from './errors';
export type { CapturedError } from './errors';
export { createLogger, type Logger } from './logger';
export { AppErrorBoundary, RouteErrorBoundary, RouteBoundary } from './ErrorBoundary';
export { ErrorFallback } from './ErrorFallback';
export { useWebVitals } from './useWebVitals';