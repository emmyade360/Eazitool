import { AssemblyLoader } from './AssemblyLoader';

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`skeleton rounded-lg ${className}`} />;
}

/** The tool area while its script loads: drop zone, options and button. */
export function ToolBodySkeleton() {
  return (
    <div role="status" aria-label="Loading tool">
      <div className="relative">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <AssemblyLoader tone="brand" className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2" />
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="mt-6 h-12 w-40 rounded-xl" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** Placeholder shaped like a whole tool page, for route navigation. */
export function ToolSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading tool"
      className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10"
    >
      <div className="mb-8 flex items-center gap-3">
        <AssemblyLoader tone="brand" className="h-12 w-12" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72 max-w-[60vw]" />
        </div>
      </div>
      <Skeleton className="h-48 w-full rounded-2xl" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="mt-6 h-12 w-40 rounded-xl" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
