import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="min-h-full flex items-center justify-center px-6 py-16">
      <div className="text-center max-w-sm">
        <p className="text-micro uppercase tracking-[0.08em] text-ink-muted">404</p>
        <h1 className="font-display text-h2 mt-3">Page not found</h1>
        <p className="text-small text-ink-muted mt-2">
          The page you are looking for does not exist.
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