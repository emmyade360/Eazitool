'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, LockKeyhole, LockKeyholeOpen, ShieldCheck } from 'lucide-react';
import { FILE_KINDS, FileDropZone } from '@/components/tool/FileDropZone';
import { ResultCard } from '@/components/tool/ResultCard';
import { ErrorBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { baseName } from '@/lib/format';
import { useDownloadResult } from '@/lib/hooks/use-download-result';
import { useReviewPrompt } from '@/lib/hooks/use-review-prompt';
import type { LockState } from '../logic/unlock';

const HINT =
  'Banks often use your date of birth (e.g. 01011990 or 01/01/1990), the last digits of your account or phone number, or a code sent in the same email or SMS as the statement.';

/**
 * Remove a PDF's password: the user proves they know it, and gets a copy that
 * opens without one. Everything happens in the browser.
 */
export function PdfUnlock() {
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<LockState | null>(null);
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(0);
  const [error, setError] = useState('');
  const [pages, setPages] = useState(0);
  const passwordRef = useRef<HTMLInputElement>(null);
  const { result, setResultFromBlob, clear } = useDownloadResult();
  const { promptReview, reviewModal } = useReviewPrompt();

  async function pick(next: File) {
    setFile(next);
    setState(null);
    setPassword('');
    setWrong(0);
    setError('');
    clear();
    try {
      const { inspectPdf } = await import('../logic/unlock');
      const found = await inspectPdf(new Uint8Array(await next.arrayBuffer()));
      setState(found);
      if (found === 'password') window.setTimeout(() => passwordRef.current?.focus(), 50);
    } catch {
      setFile(null);
      setError('This file couldn’t be read as a PDF. It may be damaged or not really a PDF.');
    }
  }

  async function unlock(withPassword: string) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const { unlockPdf, PdfPasswordError } = await import('../logic/unlock');
      try {
        const out = await unlockPdf(new Uint8Array(await file.arrayBuffer()), withPassword);
        setPages(out.pages);
        setResultFromBlob(new Blob([out.bytes as BlobPart], { type: 'application/pdf' }), `${baseName(file.name, 'document')}-unlocked.pdf`);
        setWrong(0);
      } catch (err) {
        if (err instanceof PdfPasswordError) {
          setWrong((n) => n + 1);
          passwordRef.current?.select();
          return;
        }
        throw err;
      }
    } catch {
      setError('This PDF couldn’t be unlocked. It may use a protection this tool can’t open (for example a certificate instead of a password).');
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (password) void unlock(password);
  }

  return (
    <div className="space-y-5">
      <FileDropZone
        {...FILE_KINDS.pdf}
        title="Choose the locked PDF"
        hint="Bank statements, payslips, e-statements — unlocked on your device"
        files={file ? [file] : []}
        onFiles={([next]) => void pick(next)}
        onError={setError}
      />

      {state === 'none' && !result && (
        <Card>
          <p className="flex items-start gap-2 text-sm text-slate-700">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
            <span>
              <strong>This PDF has no password.</strong> It already opens without one, so you can upload it as it is.
            </span>
          </p>
        </Card>
      )}

      {state === 'restrictions' && !result && (
        <Card title="No password needed to open it">
          <p className="text-sm text-slate-600">
            This PDF opens freely but blocks printing, copying or editing. Remove those restrictions to get a normal copy.
          </p>
          <Button className="mt-4" block size="lg" loading={busy} loadingText="Removing…" icon={<LockKeyholeOpen className="h-4 w-4" aria-hidden />} onClick={() => void unlock('')}>
            Remove restrictions
          </Button>
        </Card>
      )}

      {state === 'password' && !result && (
        <Card title="Enter the PDF’s password">
          <form onSubmit={submit} noValidate>
            <label htmlFor="pdf-password" className="sr-only">
              Password
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  ref={passwordRef}
                  id="pdf-password"
                  name="pdf-password"
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  aria-invalid={wrong > 0 || undefined}
                  aria-describedby="pdf-password-help"
                  placeholder="Password"
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-11 text-sm text-slate-900 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100 aria-[invalid]:border-red-400"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-slate-800"
                  aria-label={show ? 'Hide password' : 'Show password'}
                  aria-pressed={show}
                >
                  {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                </button>
              </div>
              <Button type="submit" loading={busy} loadingText="Checking…" disabled={!password} icon={<LockKeyholeOpen className="h-4 w-4" aria-hidden />}>
                Unlock
              </Button>
            </div>
            <div id="pdf-password-help" className="mt-2 text-xs text-slate-500" aria-live="polite">
              {wrong > 0 ? (
                <p className="font-semibold text-red-600">
                  That password isn’t correct{wrong > 1 ? ` (${wrong} tries)` : ''}. Passwords are case-sensitive.
                </p>
              ) : (
                <p>We check it on your device. It’s never sent or saved.</p>
              )}
              {wrong > 0 && <p className="mt-1">{HINT}</p>}
            </div>
          </form>
        </Card>
      )}

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {result && (
        <ResultCard
          title="Password removed. This copy opens without a password."
          download={result}
          onDownload={() => promptReview('pdf-unlock')}
          actions={
            <Link href="/tools/pdf-compress" className="text-sm font-semibold text-green-800 underline underline-offset-2">
              Too big for the portal? Compress it
            </Link>
          }
        >
          <p>
            {pages} {pages === 1 ? 'page' : 'pages'} · text and layout unchanged. Your original file still has its password.
          </p>
          <p className="mt-1 text-xs">Anyone with this copy can open it, so share it only where it’s needed.</p>
        </ResultCard>
      )}
      {reviewModal}
    </div>
  );
}
