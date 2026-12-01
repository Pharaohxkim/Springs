import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CaretLeftIcon } from '@phosphor-icons/react';
import { Breadcrumbs } from './Breadcrumbs';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumb?: { label: string; to?: string }[];
  actions?: ReactNode;
  back?: string;
  compactOnMobile?: boolean;
}

export function PageHeader({
  title,
  subtitle,
  breadcrumb,
  actions,
  back,
  compactOnMobile = false,
}: PageHeaderProps) {
  return (
    <header className={compactOnMobile ? 'mb-5 sm:mb-8' : 'mb-8'}>
      {back && (
        <Link
          to={back}
          className="inline-flex items-center gap-1 text-caption text-ink-muted hover:text-ink mb-3 transition-colors duration-fast"
        >
          <CaretLeftIcon size={12} weight="bold" />
          Back
        </Link>
      )}
      {breadcrumb && breadcrumb.length > 0 && (
        <Breadcrumbs items={breadcrumb} className="mb-2 text-caption md:hidden" />
      )}
      <div className="flex items-start justify-between gap-6 flex-wrap">
        <div className="min-w-0">
          <h1 className="font-display text-h1 text-ink">{title}</h1>
          <div className="h-px w-12 bg-brass mt-3" />
          {subtitle ? (
            <p
              className={`text-body text-ink-muted mt-3 max-w-2xl ${
                compactOnMobile ? 'hidden sm:block' : ''
              }`}
            >
              {subtitle}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div
            className={`flex items-center gap-2 flex-wrap ${
              compactOnMobile ? 'hidden sm:flex' : ''
            }`}
          >
            {actions}
          </div>
        ) : null}
      </div>
    </header>
  );
}
