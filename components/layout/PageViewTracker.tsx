'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { trackPageView } from '@/lib/track';

/** Counts each page view (anonymously) for the admin dashboard. */
export function PageViewTracker() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    last.current = pathname;
    if (!pathname.startsWith('/admin')) trackPageView();
  }, [pathname]);

  return null;
}
