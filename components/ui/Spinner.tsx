import { AssemblyLoader } from './AssemblyLoader';

/** The small inline loader (buttons, status lines): the logo's pieces breaking apart and coming together. */
export function Spinner({ className = 'h-4 w-4', label }: { className?: string; label?: string }) {
  return <AssemblyLoader tone="current" className={className} label={label} />;
}
