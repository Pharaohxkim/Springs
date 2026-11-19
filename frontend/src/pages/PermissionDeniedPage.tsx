import { Link } from 'react-router-dom';

export default function PermissionDeniedPage() {
  return (
    <div className="min-h-full flex items-center justify-center px-6 py-16">
      <div className="text-center max-w-sm">
        <p className="text-micro uppercase tracking-[0.08em] text-ink-muted">403</p>
        <h1 className="font-display text-h2 mt-3">Access denied</h1>
        <p className="text-small text-ink-muted mt-2">
          You do not have permission to view this page. If you believe this is an error,
          contact your administrator.
        </p>
        <Link
          to="/"
          className="inline-block mt-6 text-small text-brass hover:text-brass-hover underline-offset-4 hover:underline"
        >
          Return home
        </Link>
      </div>
    </div>
  );
}