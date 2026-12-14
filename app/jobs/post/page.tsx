import { BadgeCheck, ClipboardList, Megaphone, ShieldCheck } from 'lucide-react';
import { buildMetadata } from '@/app/seo';
import { JobsSectionNav } from '@/features/jobs/ui/JobsSectionNav';
import { PostJobForm } from '@/features/jobs/ui/PostJobForm';

export const metadata = buildMetadata({
  title: 'Post a Job for Free in Nigeria | Eazitool Jobs',
  description:
    'Hiring? Post your job on Eazitool for free. Every job is checked before it goes live, so job seekers can trust what they apply for.',
  path: '/jobs/post',
  keywords: ['post a job nigeria', 'free job posting nigeria', 'advertise job vacancy nigeria', 'hire staff lagos'],
});

const STEPS = [
  { icon: ClipboardList, title: 'Describe the job', text: 'Title, location, pay and how to apply.' },
  { icon: ShieldCheck, title: 'We check it', text: 'Usually within a day. Scams and fees are turned down.' },
  { icon: Megaphone, title: 'It goes live', text: 'Job seekers find it under Jobs and apply to you directly.' },
] as const;

export default function PostJobPage() {
  return (
    <div className="min-h-[60vh] bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <JobsSectionNav current="post" />
        <header className="mb-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white">
              <BadgeCheck className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Post a job</h1>
              <p className="text-sm text-slate-500 sm:text-base">Free for employers. Every job is checked before anyone sees it.</p>
            </div>
          </div>
          <ol className="mt-5 grid gap-2 sm:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    {i + 1}. {title}
                  </span>
                  <span className="block text-xs text-slate-500">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </header>
        <PostJobForm />
      </div>
    </div>
  );
}
