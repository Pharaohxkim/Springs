import { tokens } from './tokens';

export interface CrestProps {
  /** Rendered size in CSS pixels. */
  size?: number;
  className?: string;
  /** When provided, the crest is exposed to assistive tech as an image. */
  title?: string;
}

/**
 * Placeholder crest. The real mark must be an SVG (plus a monochrome variant
 * for print) at `_foundation/branding/`; this component is the only place the
 * app should render it, so the swap is one file.
 */
export function Crest({ size = 32, className = 'text-petrol', title }: CrestProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
    >
      {title ? <title>{title}</title> : null}
      <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" />
      <text
        x="24"
        y="30"
        textAnchor="middle"
        fontFamily={tokens.font.display}
        fontSize="16"
        fontWeight="600"
        fill="currentColor"
      >
        SS
      </text>
    </svg>
  );
}
