import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Job review',
  robots: { index: false, follow: false },
};

export default function AdminJobsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
