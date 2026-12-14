import { cn } from '@/lib/utils';

/**
 * Eazitool's loader: the logo's pieces break apart and come back together,
 * each on its own beat, while something is being made. `brand` draws the
 * full mark on its dark tile (big loaders); `current` draws the pieces alone
 * in the text colour (inside buttons and lines of text). Under reduced motion
 * nothing moves: the mark only fades in and out.
 */
export function AssemblyLoader({
  tone = 'current',
  className = 'h-5 w-5',
  label,
}: {
  tone?: 'brand' | 'current';
  className?: string;
  /** Read out to screen readers; leave empty when the surrounding text already says it. */
  label?: string;
}) {
  const brand = tone === 'brand';
  return (
    <span role={label ? 'status' : undefined} className="inline-flex shrink-0 items-center">
      <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={cn('ez-asm', className)}>
        {brand && (
          <>
            <defs>
              <linearGradient id="ez-asm-tile" x1="6" y1="2" x2="42" y2="46" gradientUnits="userSpaceOnUse">
                <stop stopColor="#12305A" />
                <stop offset="1" stopColor="#050C18" />
              </linearGradient>
            </defs>
            <rect width="48" height="48" rx="12" fill="url(#ez-asm-tile)" />
          </>
        )}
        <g className="ez-asm-pieces" style={brand ? undefined : { transform: 'scale(1.32)', transformOrigin: '24px 24px' }}>
          <rect className="ez-asm-spine" x="10.5" y="10.5" width="7" height="27" rx="2.5" fill={brand ? '#4F8DFF' : 'currentColor'} />
          <rect className="ez-asm-top" x="19.5" y="10.5" width="18" height="7" rx="3" fill={brand ? '#22D38A' : 'currentColor'} />
          <rect className="ez-asm-mid" x="19.5" y="20.5" width="11.5" height="7" rx="3" fill={brand ? '#FFFFFF' : 'currentColor'} fillOpacity={brand ? 1 : 0.75} />
          <rect className="ez-asm-bottom" x="19.5" y="30.5" width="18" height="7" rx="3" fill={brand ? '#22D38A' : 'currentColor'} />
          <circle className="ez-asm-node" cx="35" cy="24" r="2.25" fill={brand ? '#34E8A1' : 'currentColor'} />
        </g>
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
