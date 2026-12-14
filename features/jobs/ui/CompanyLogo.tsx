/**
 * The employer's initials. (Jobicy's logo files refuse requests from other
 * sites, so their URLs can't be shown.)
 */
export function CompanyLogo({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-16 w-16 text-xl' : 'h-12 w-12 text-base';
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <span aria-hidden className={`${box} flex shrink-0 items-center justify-center rounded-xl bg-indigo-50 font-bold text-indigo-700`}>
      {initials || '•'}
    </span>
  );
}
