/** The Jobs part of the sidebar and the job pages' section switcher. */
export interface JobNavItem {
  href: `/${string}`;
  label: string;
  /** Picked by the sidebar: lib/ can't hold React icons. */
  icon: 'remote' | 'on-site' | 'post';
  children?: Array<{ href: `/${string}`; label: string }>;
}

export const JOBS_BASE = '/jobs';

export const JOB_NAV: JobNavItem[] = [
  {
    href: '/jobs/remote',
    label: 'Remote jobs',
    icon: 'remote',
    children: [
      { href: '/jobs/remote/full-time', label: 'Full-time' },
      { href: '/jobs/remote/part-time', label: 'Part-time' },
    ],
  },
  { href: '/jobs/on-site', label: 'On-site & hybrid', icon: 'on-site' },
  { href: '/jobs/post', label: 'Post a job', icon: 'post' },
];

/** Whether a page is one of the job pages (for highlighting the Jobs menu). */
export function isJobsPath(pathname: string): boolean {
  return pathname === JOBS_BASE || pathname.startsWith(`${JOBS_BASE}/`);
}

/** Which top-level jobs item a page belongs to, e.g. a job listing → none. */
export function jobSectionOf(pathname: string): JobNavItem['icon'] | null {
  if (pathname === '/jobs/remote' || pathname.startsWith('/jobs/remote/')) return 'remote';
  if (pathname === '/jobs/on-site') return 'on-site';
  if (pathname === '/jobs/post' || pathname.startsWith('/jobs/post/')) return 'post';
  return null;
}
