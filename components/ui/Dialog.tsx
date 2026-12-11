'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/**
 * Modal built on the native <dialog>: the browser supplies the focus trap,
 * Escape handling, top-layer stacking and inert background, so it can't end up
 * behind a fixed header or inside a transformed parent.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  variant = 'center',
  className = '',
  hideTitle = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** `sheet` slides up from the bottom on phones (and stays centred on desktop). */
  variant?: 'center' | 'sheet';
  className?: string;
  hideTitle?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      document.documentElement.style.overflow = 'hidden';
    } else if (!open && dialog.open) {
      dialog.close();
    }
    return () => {
      if (!open) return;
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  // Unmounting while open must still release the scroll lock.
  useEffect(() => {
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, []);

  const position =
    variant === 'sheet'
      ? 'ez-sheet mb-0 mt-auto w-full max-w-none rounded-t-3xl sm:m-auto sm:max-w-2xl sm:rounded-3xl'
      : 'm-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl';

  return (
    <dialog
      ref={ref}
      aria-labelledby={hideTitle ? undefined : 'ez-dialog-title'}
      aria-label={hideTitle ? title : undefined}
      className={`ez-dialog max-h-[85dvh] overflow-hidden bg-white p-0 text-slate-900 shadow-2xl ${position} ${className}`}
      onClose={() => {
        document.documentElement.style.overflow = '';
        onCloseRef.current();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onCloseRef.current();
      }}
      onClick={(event) => {
        // A click on the <dialog> itself (not its content) is the backdrop.
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          {!hideTitle && (
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 id="ez-dialog-title" className="text-base font-bold text-slate-900">
                  {title}
                </h2>
                {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </div>
      )}
    </dialog>
  );
}
