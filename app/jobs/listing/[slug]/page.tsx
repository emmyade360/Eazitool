import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, ExternalLink, Globe, Mail } from 'lucide-react';
import { absoluteUrl, buildMetadata } from '@/app/seo';
import {
  POSTED_JOB_TYPE_LABEL,
  applyHref,
  closesAt,
  descriptionHtml,
  excerptOf,
  idFromListingSlug,
  isEmail,
  placeLabel,
  postedJobPath,
  type PublicPostedJob,
} from '@/features/jobs/logic/posted';
import { PostingUnavailableError, getLiveJob } from '@/features/jobs/server/posted-store';
import { ApplyTools } from '@/features/jobs/ui/ApplyTools';
import { CompanyLogo } from '@/features/jobs/ui/CompanyLogo';
import { CheckedBadge, JobDescription, postedFacts } from '@/features/jobs/ui/PostedJob';

export const dynamic = 'force-dynamic';

async function load(slug: string): Promise<PublicPostedJob | null> {
  const id = idFromListingSlug(slug);
  if (!id) return null;
  try {
    return await getLiveJob(id);
  } catch (error) {
    if (error instanceof PostingUnavailableError) return null;
    throw error;
  }
}

export async function generateMetadata({ params }: PageProps<'/jobs/listing/[slug]'>): Promise<Metadata> {
  const job = await load((await params).slug);
  if (!job) return { title: 'Job not found', robots: { index: false } };
  return buildMetadata({
    title: `${job.title} at ${job.company} (${placeLabel(job)}) | Eazitool Jobs`,
    description: excerptOf(job.description, 160),
    path: postedJobPath(job),
  });
}

const EMPLOYMENT_TYPE: Record<PublicPostedJob['type'], string> = {
  'full-time': 'FULL_TIME',
  'part-time': 'PART_TIME',
  contract: 'CONTRACTOR',
  internship: 'INTERN',
};

/** Google Jobs structured data: these listings are our own, checked by hand. */
function jobPostingSchema(job: PublicPostedJob) {
  const remote = job.workplace === 'remote';
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: descriptionHtml(job.description),
    datePosted: job.reviewedAt ?? job.createdAt,
    validThrough: new Date(closesAt(job.closesOn)).toISOString(),
    employmentType: EMPLOYMENT_TYPE[job.type],
    hiringOrganization: { '@type': 'Organization', name: job.company, ...(job.companyWebsite ? { sameAs: job.companyWebsite } : {}) },
    ...(remote
      ? { jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: { '@type': 'Country', name: 'Nigeria' } }
      : { jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: job.location, addressCountry: 'NG' } } }),
    ...(job.salaryMin || job.salaryMax
      ? {
          baseSalary: {
            '@type': 'MonetaryAmount',
            currency: job.salaryCurrency,
            value: {
              '@type': 'QuantitativeValue',
              ...(job.salaryMin && job.salaryMax ? { minValue: job.salaryMin, maxValue: job.salaryMax } : { value: job.salaryMin ?? job.salaryMax }),
              unitText: job.salaryPeriod.toUpperCase(),
            },
          },
        }
      : {}),
    directApply: false,
    url: absoluteUrl(postedJobPath(job)),
  };
}

export default async function PostedJobPage({ params }: PageProps<'/jobs/listing/[slug]'>) {
  const { slug } = await params;
  const job = await load(slug);
  if (!job) notFound();
  const canonical = postedJobPath(job);
  if (`/jobs/listing/${slug}` !== canonical) permanentRedirect(canonical);
  const email = isEmail(job.applyTo);
  const back = job.workplace === 'remote' ? { href: '/jobs/remote', label: 'Remote jobs' } : { href: '/jobs/on-site', label: 'On-site & hybrid jobs' };

  return (
    <div className="min-h-[60vh] bg-slate-50 px-4 py-6 sm:px-6 sm:py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPostingSchema(job)).replace(/</g, '\\u003c') }}
      />
      <div className="mx-auto max-w-3xl">
        <Link href={back.href} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {back.label}
        </Link>

        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8">
          <header className="flex gap-4">
            <CompanyLogo name={job.company} size="lg" />
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{job.title}</h1>
              <p className="text-slate-600">
                {job.company}
                {job.companyWebsite && (
                  <>
                    {' · '}
                    <a href={job.companyWebsite} target="_blank" rel="noopener nofollow ugc" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 underline">
                      <Globe className="h-3.5 w-3.5" aria-hidden /> Website
                    </a>
                  </>
                )}
              </p>
              <div className="mt-1.5">
                <CheckedBadge />
              </div>
            </div>
          </header>

          <ul className="mt-4 flex flex-wrap gap-2 text-sm">
            {postedFacts(job).map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                <Icon className="h-4 w-4 text-slate-500" aria-hidden /> {text}
              </li>
            ))}
          </ul>

          <a
            href={applyHref(job.applyTo, job.title)}
            {...(email ? {} : { target: '_blank', rel: 'noopener nofollow ugc' })}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white shadow-sm hover:bg-indigo-700 sm:w-auto"
          >
            {email ? (
              <>
                Apply by email <Mail className="h-4 w-4" aria-hidden />
              </>
            ) : (
              <>
                Apply on the employer’s site <ExternalLink className="h-4 w-4" aria-hidden />
              </>
            )}
          </a>
          {email && <p className="mt-2 text-sm text-slate-500">Send your CV and cover letter to {job.applyTo}.</p>}

          <div className="mt-6 border-t border-slate-100 pt-6">
            <h2 className="sr-only">About the job</h2>
            <JobDescription text={job.description} />
          </div>

          <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
            {POSTED_JOB_TYPE_LABEL[job.type]} job posted by the employer and checked by Eazitool before it went live. Never pay to apply:
            real employers don’t charge for forms, training or uniforms. If this employer asks you for money, stop, and tell us with
            “Report an issue” in the menu.
          </p>
        </article>

        <ApplyTools className="mt-6" />
      </div>
    </div>
  );
}
