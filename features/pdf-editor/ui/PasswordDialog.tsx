'use client';

import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Spinner } from '@/components/ui/Spinner';

export function PasswordDialog({
  open,
  wrong,
  busy,
  onSubmit,
  onCancel,
}: {
  open: boolean;
  wrong: boolean;
  busy: boolean;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}) {
  const [password, setPassword] = useState('');
  return (
    <Dialog open={open} onClose={onCancel} title="This PDF is password-protected" description="Enter the password to open it. It stays on your device.">
      <form
        className="space-y-4 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (password) onSubmit(password);
        }}
      >
        <label className="block">
          <span className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-700">
            <LockKeyhole className="h-4 w-4" aria-hidden /> Password
          </span>
          <input
            autoFocus
            type="password"
            autoComplete="off"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={wrong}
            aria-describedby={wrong ? 'pdf-password-error' : undefined}
            className="h-11 w-full rounded-xl border border-slate-300 px-3 text-base focus:outline-2 focus:outline-blue-500"
          />
        </label>
        {wrong && (
          <p id="pdf-password-error" role="alert" className="text-sm text-red-600">
            That password didn’t work. Check it and try again.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="h-11 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!password || busy}
            className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy && <Spinner />} Open PDF
          </button>
        </div>
      </form>
    </Dialog>
  );
}
