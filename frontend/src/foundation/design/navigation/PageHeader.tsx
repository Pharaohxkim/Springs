import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CaretLeft } from '@phosphor-icons/react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumb?: { label: string; to?: string }[];
  actions?: ReactNode;
  back?: string;
}

export function PageHeader({ title, subtitle, breadcrumb, actions, back }: PageHeaderProps) {
  return (
    <header className="mb-8">
      {back && (
        <Link
          to={back}
          className="inline-flex items-center gap-1 text-caption text-ink-muted hover:text-ink mb-3 transition-colors duration-fast"
        >
          <CaretLeft size={12} weight="bold" />
          Back
        </Link>
      )}
      {breadcrumb && breadcrumb.length > 0 && (
        <nav className="flex items-center gap-1.5 text-caption text-ink-muted mb-2 md:hidden" aria-label="Breadcrumb">
          {breadcrumb.map((crumb, i) => (
            <span key={`${crumb.label}-${i}`} className="flex items-center gap-1.5">
              {crumb.to ? (
                <Link to={crumb.to} className="hover:text-ink transition-colors duration-fast">
                  {crumb.label}
                </Link>
              ) : (
                <span>{crumb.label}</span>
              )}
              {i < breadcrumb.length - 1 && <span className="text-ink-faint">/</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex items-start justify-between gap-6 flex-wrap">
        <div className="min-w-0">
          <h1 className="font-display text-h1 text-ink">{title}</h1>
          <div className="h-px w-12 bg-brass mt-3" />
          {subtitle && <p className="text-body text-ink-muted mt-3 max-w-2xl">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      </div>
    </header>
  );
}