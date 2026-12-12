'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { CircleCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field';

const ISSUE_TYPES = [
  'Bug / Something broke',
  'Tool not working',
  'File conversion failed',
  'Slow or unresponsive',
  'Wrong output / bad result',
  'UI / display problem',
  'Other',
];

/** Sends a bug report (issue type, description, page) through Web3Forms. */
export function ReportIssueModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');

  // Reset the form when the modal transitions to open, without an effect.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setIssueType('');
      setDescription('');
      setEmail('');
      setStatus('idle');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!issueType || !description.trim()) return;
    setStatus('sending');
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: process.env.NEXT_PUBLIC_WEB3FORMS_KEY,
          subject: `[Eazitool Bug] ${issueType}`,
          from_name: 'Eazitool User',
          email: email.trim() || 'noreply@eazitool.com',
          message: `Issue Type: ${issueType}\nPage: ${pathname}\n\n${description.trim()}`,
          botcheck: '',
        }),
      });
      const data = await res.json();
      setStatus(data.success ? 'success' : 'error');
    } catch {
      setStatus('error');
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Report an issue" description="Help us fix bugs faster" className="max-w-md">
      {status === 'success' ? (
        <div className="px-6 py-10 text-center">
          <CircleCheck className="mx-auto mb-4 h-12 w-12 text-green-500" aria-hidden />
          <h3 className="mb-2 text-base font-bold text-slate-900">Report received!</h3>
          <p className="text-sm text-slate-500">Thanks for letting us know. We&apos;ll look into it.</p>
          <Button className="mt-6 px-8" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <SelectField label="Issue type *" required value={issueType} onChange={(e) => setIssueType(e.target.value)}>
            <option value="">Select issue type...</option>
            {ISSUE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </SelectField>

          <div>
            <TextAreaField
              label="Description *"
              required
              rows={4}
              placeholder="Describe what happened, what you expected, and what tool you were using..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <p className="mt-1 text-right text-xs text-slate-400">
              Page: <span className="font-medium text-slate-500">{pathname}</span>
            </p>
          </div>

          <TextField
            label="Your email"
            hint="optional — for follow-up"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          {status === 'error' && (
            <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-xs font-medium text-red-600">
              Failed to send. Please try again or email us directly.
            </p>
          )}

          {/* Honeypot — hidden from real users */}
          <input type="checkbox" name="botcheck" className="hidden" tabIndex={-1} aria-hidden="true" />

          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" loading={status === 'sending'} loadingText="Sending...">
              Send report
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
