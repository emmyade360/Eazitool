'use client';

import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';
import { CheckCircle2, Copy, Loader2, Send } from 'lucide-react';
import { inputClass } from '@/components/ui/Field';
import { cn } from '@/lib/utils';
import {
  LIMITS,
  POSTED_JOB_TYPES,
  POSTED_JOB_TYPE_LABEL,
  WORKPLACES,
  WORKPLACE_LABEL,
  addDays,
  lagosDate,
  validateSubmission,
  type FieldErrors,
  type Workplace,
} from '../logic/posted';

type Done = { statusPath: string | null };

/** The order fields appear in, so the first mistake gets focus. */
const FIELD_ORDER = ['title', 'company', 'companyWebsite', 'workplace', 'location', 'type', 'salaryMin', 'description', 'applyTo', 'closesOn', 'contactName', 'contactEmail', 'contactPhone', 'confirm'] as const;

function Field({
  name,
  label,
  hint,
  error,
  children,
  className,
}: {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={`job-${name}`} className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-semibold text-slate-700">
        <span>{label}</span>
        {hint && <span className="text-xs font-normal text-slate-400">{hint}</span>}
      </label>
      {children}
      {error && (
        <p id={`job-${name}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

const fieldProps = (name: string, errors: FieldErrors) => {
  const error = errors[name as keyof FieldErrors];
  return {
    id: `job-${name}`,
    name,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `job-${name}-error` : undefined,
    // cn() doesn't merge Tailwind classes, so swap the clashing ones instead of adding.
    className: cn(
      inputClass
        .replace('bg-slate-50', 'bg-white')
        .replace('border-slate-200', error ? 'border-red-400' : 'border-slate-200')
        .replace('focus:border-blue-400', error ? 'focus:border-red-500' : 'focus:border-indigo-400'),
      'text-base sm:text-sm',
    ),
  };
};

export function PostJobForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [workplace, setWorkplace] = useState<Workplace>('on-site');
  const [descriptionLength, setDescriptionLength] = useState(0);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const [done, setDone] = useState<Done | null>(null);
  const today = lagosDate();

  function showErrors(next: FieldErrors) {
    setErrors(next);
    const first = FIELD_ORDER.find((f) => next[f]);
    if (first) document.getElementById(`job-${first}`)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure('');
    const form = new FormData(event.currentTarget);
    const data: Record<string, unknown> = Object.fromEntries(form.entries());
    data.confirm = form.get('confirm') === 'on';

    const checked = validateSubmission(data);
    if (!checked.ok) {
      showErrors(checked.errors);
      return;
    }
    setErrors({});
    setSending(true);
    try {
      const res = await fetch('/api/jobs/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const reply = (await res.json().catch(() => ({}))) as { error?: string; fields?: FieldErrors; statusPath?: string | null };
      if (!res.ok) {
        if (reply.fields) showErrors(reply.fields);
        setFailure(reply.error ?? 'Your job couldn’t be sent. Please try again.');
        return;
      }
      setDone({ statusPath: reply.statusPath ?? null });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setFailure('You seem to be offline. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  }

  if (done) return <Submitted statusPath={done.statusPath} onAnother={() => setDone(null)} />;

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Section title="The job">
        <Field name="title" label="Job title" error={errors.title}>
          <input {...fieldProps('title', errors)} maxLength={LIMITS.title[1]} placeholder="e.g. Sales Executive" autoComplete="off" required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="company" label="Company name" error={errors.company}>
            <input {...fieldProps('company', errors)} maxLength={LIMITS.company[1]} autoComplete="organization" required />
          </Field>
          <Field name="companyWebsite" label="Company website" hint="Optional" error={errors.companyWebsite}>
            <input {...fieldProps('companyWebsite', errors)} type="url" inputMode="url" placeholder="https://" autoComplete="url" />
          </Field>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-slate-700">Where is the work?</legend>
          <div className="grid grid-cols-3 gap-2">
            {WORKPLACES.map((value) => (
              <label
                key={value}
                className={cn(
                  'flex cursor-pointer items-center justify-center rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-300',
                  workplace === value ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                )}
              >
                <input
                  type="radio"
                  name="workplace"
                  value={value}
                  checked={workplace === value}
                  onChange={() => setWorkplace(value)}
                  className="sr-only"
                  id={value === 'on-site' ? 'job-workplace' : undefined}
                />
                {WORKPLACE_LABEL[value]}
              </label>
            ))}
          </div>
          {errors.workplace && <p className="mt-1.5 text-sm text-red-600">{errors.workplace}</p>}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="location"
            label={workplace === 'remote' ? 'Who can apply' : 'Location'}
            hint={workplace === 'remote' ? 'Optional' : undefined}
            error={errors.location}
          >
            <input
              {...fieldProps('location', errors)}
              maxLength={LIMITS.location[1]}
              placeholder={workplace === 'remote' ? 'Anywhere in Nigeria' : 'e.g. Ikeja, Lagos'}
              autoComplete="off"
            />
          </Field>
          <Field name="type" label="Job type" error={errors.type}>
            <select {...fieldProps('type', errors)} defaultValue="full-time">
              {POSTED_JOB_TYPES.map((type) => (
                <option key={type} value={type}>
                  {POSTED_JOB_TYPE_LABEL[type]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <fieldset>
          <legend className="mb-1.5 flex w-full items-baseline justify-between text-sm font-semibold text-slate-700">
            Salary <span className="text-xs font-normal text-slate-400">Optional, but jobs with pay get more applicants</span>
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
            <label className="sr-only" htmlFor="job-salaryMin">Lowest salary</label>
            <input {...fieldProps('salaryMin', errors)} inputMode="numeric" placeholder="From, e.g. 150000" />
            <label className="sr-only" htmlFor="job-salaryMax">Highest salary</label>
            <input {...fieldProps('salaryMax', errors)} inputMode="numeric" placeholder="To (optional)" />
            <label className="sr-only" htmlFor="job-salaryCurrency">Currency</label>
            <select {...fieldProps('salaryCurrency', errors)} defaultValue="NGN">
              <option value="NGN">₦ Naira</option>
              <option value="USD">$ Dollars</option>
            </select>
            <label className="sr-only" htmlFor="job-salaryPeriod">Paid per</label>
            <select {...fieldProps('salaryPeriod', errors)} defaultValue="month">
              <option value="month">per month</option>
              <option value="year">per year</option>
              <option value="hour">per hour</option>
            </select>
          </div>
          {errors.salaryMin && <p id="job-salaryMin-error" className="mt-1.5 text-sm text-red-600">{errors.salaryMin}</p>}
        </fieldset>

        <Field
          name="description"
          label="Job description"
          hint={`${descriptionLength.toLocaleString('en-US')} / ${LIMITS.description[1].toLocaleString('en-US')}`}
          error={errors.description}
        >
          <textarea
            {...fieldProps('description', errors)}
            className={cn(fieldProps('description', errors).className, 'min-h-56 resize-y leading-6')}
            maxLength={LIMITS.description[1]}
            onChange={(e) => setDescriptionLength(e.target.value.length)}
            placeholder={'What the job involves, who you’re looking for, and what you offer.\n\nStart lines with “-” to make a list:\n- 2 years’ experience in sales\n- Lives in or near Ikeja'}
          />
        </Field>
      </Section>

      <Section title="How to apply">
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field name="applyTo" label="Email or web page for applications" error={errors.applyTo}>
            <input {...fieldProps('applyTo', errors)} placeholder="jobs@yourcompany.com or https://…" autoComplete="off" />
          </Field>
          <Field name="closesOn" label="Closing date" error={errors.closesOn}>
            <input
              {...fieldProps('closesOn', errors)}
              type="date"
              min={today}
              max={addDays(today, LIMITS.maxOpenDays)}
              defaultValue={addDays(today, LIMITS.defaultOpenDays)}
            />
          </Field>
        </div>
      </Section>

      <Section title="Your details" note="Only Eazitool sees these, to check the job or ask about it. They’re never shown on the listing.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="contactName" label="Your name" error={errors.contactName}>
            <input {...fieldProps('contactName', errors)} autoComplete="name" />
          </Field>
          <Field name="contactEmail" label="Your email" error={errors.contactEmail}>
            <input {...fieldProps('contactEmail', errors)} type="email" inputMode="email" autoComplete="email" />
          </Field>
          <Field name="contactPhone" label="Phone or WhatsApp" hint="Optional" error={errors.contactPhone}>
            <input {...fieldProps('contactPhone', errors)} type="tel" inputMode="tel" autoComplete="tel" />
          </Field>
        </div>
        {/* People never see this; bots fill it in. */}
        <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="job-fax">Fax</label>
          <input id="job-fax" name="fax" tabIndex={-1} autoComplete="off" />
        </div>
      </Section>

      <div>
        <label className={cn('flex gap-3 rounded-xl border p-4 text-sm text-slate-700', errors.confirm ? 'border-red-300 bg-red-50' : 'border-slate-200 bg-white')}>
          <input
            id="job-confirm"
            name="confirm"
            type="checkbox"
            className="mt-0.5 h-5 w-5 shrink-0 accent-indigo-600"
            aria-describedby={errors.confirm ? 'job-confirm-error' : undefined}
          />
          <span>
            This is a real job, and applicants will <strong>never be asked to pay</strong> for forms, training, uniforms or anything else to get it.
          </span>
        </label>
        {errors.confirm && (
          <p id="job-confirm-error" className="mt-1.5 text-sm text-red-600">
            {errors.confirm}
          </p>
        )}
      </div>

      {failure && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {failure}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
          {sending ? 'Sending…' : 'Send for review'}
        </button>
        <p className="text-sm text-slate-500">Free. We check every job, usually within a day, before it goes live.</p>
      </div>
    </form>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="relative space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        {note && <p className="mt-1 text-sm text-slate-500">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Submitted({ statusPath, onAnother }: { statusPath: string | null; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = statusPath ? `${window.location.origin}${statusPath}` : null;

  return (
    <div role="status" className="animate-rise rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm sm:p-8">
      <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden />
      <h2 className="mt-3 text-xl font-bold text-slate-900">Your job is waiting for review</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
        We check every job before it goes live, usually within a day. Once it’s approved, job seekers can see it and apply.
      </p>
      {link && (
        <div className="mx-auto mt-5 max-w-lg rounded-xl bg-slate-50 p-4 text-left">
          <p className="text-sm font-semibold text-slate-800">Your private status link</p>
          <p className="mt-1 text-xs text-slate-500">Save it: it’s the only way to see whether the job is live, or to close it once it’s filled.</p>
          <div className="mt-3 flex gap-2">
            <input readOnly value={link} aria-label="Status link" className={cn(inputClass.replace('bg-slate-50', 'bg-white'), 'font-mono text-xs')} onFocus={(e) => e.target.select()} />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(link).then(() => setCopied(true), () => undefined);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Copy className="h-4 w-4" aria-hidden /> {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <Link href={statusPath!} className="mt-3 inline-block text-sm font-semibold text-indigo-700 underline">
            Open the status page
          </Link>
        </div>
      )}
      <button type="button" onClick={onAnother} className="mt-6 text-sm font-semibold text-slate-600 underline hover:text-slate-900">
        Post another job
      </button>
    </div>
  );
}
