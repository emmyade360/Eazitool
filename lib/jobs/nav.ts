/** The Jobs part of the sidebar and mobile menu. */
export interface JobNavItem {
  href: `/${string}`;
  label: string;
  children?: JobNavItem[];
}

export const JOBS_BASE = '/jobs';

export const JOB_NAV: JobNavItem[] = [
  {
    href: '/jobs/remote',
    label: 'Remote',
    children: [
      { href: '/jobs/remote/full-time', label: 'Full-time' },
      { href: '/jobs/remote/part-time', label: 'Part-time' },
    ],
  },
];

/** Whether a page is one of the job pages (for highlighting the Jobs menu). */
export function isJobsPath(pathname: string): boolean {
  return pathname === JOBS_BASE || pathname.startsWith(`${JOBS_BASE}/`);
}
