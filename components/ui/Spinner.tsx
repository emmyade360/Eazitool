import { LoaderCircle } from 'lucide-react';

export function Spinner({ className = 'h-4 w-4', label }: { className?: string; label?: string }) {
  return (
    <span role={label ? 'status' : undefined} className="inline-flex items-center">
      <LoaderCircle className={`animate-spin ${className}`} aria-hidden />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
