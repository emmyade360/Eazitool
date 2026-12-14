import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { ArrowRight, BadgeCheck, Check, Highlighter, ImageDown, MapPin, PenLine, Type } from 'lucide-react';

/**
 * "See it work": three drawn mockups (no photos, so nothing heavy to download)
 * showing what people come to do. Each tilts up into place as it scrolls in
 * (ez-reveal-3d) and its signature or score ring draws itself (ez-draw).
 */

function Row({
  eyebrow,
  title,
  body,
  href,
  cta,
  flip,
  children,
}: {
  eyebrow: string;
  title: string;
  body: string;
  href: string;
  cta: string;
  flip?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
      <div className={`ez-reveal ${flip ? 'md:order-2' : ''}`}>
        <p className="text-sm font-semibold text-emerald-600">{eyebrow}</p>
        <h3 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{title}</h3>
        <p className="mt-3 max-w-md text-base leading-7 text-slate-600">{body}</p>
        <Link href={href} className="group mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-blue-700 hover:text-blue-800">
          {cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      </div>
      <div className={`ez-reveal-3d flex justify-center ${flip ? 'md:order-1' : ''}`} aria-hidden>
        <div className={`ez-tilt ${flip ? 'ez-tilt-left' : ''}`}>{children}</div>
      </div>
    </div>
  );
}

function PdfPhone() {
  return (
    <div className="relative w-60 rounded-[2.2rem] bg-slate-900 p-2.5 shadow-2xl shadow-slate-900/30 ring-1 ring-slate-700">
      <div className="overflow-hidden rounded-[1.7rem] bg-slate-100">
        <div className="flex items-center justify-between bg-white px-4 py-3">
          <span className="text-xs font-bold text-slate-900">Invoice.pdf</span>
          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">Editing</span>
        </div>
        <div className="mx-3 my-3 rounded-lg bg-white p-3 shadow-sm">
          <div className="h-2 w-20 rounded bg-slate-800" />
          <div className="mt-1.5 h-1.5 w-28 rounded bg-slate-200" />
          <div className="mt-4 space-y-1.5">
            {[24, 32, 28, 20].map((w, i) => (
              <div key={i} className="h-1.5 rounded bg-slate-200" style={{ width: `${w * 4}px` }} />
            ))}
          </div>
          <div className="relative mt-4 rounded-md border-2 border-blue-500 bg-blue-50 px-2 py-1.5">
            <span className="text-[11px] font-bold text-slate-900">
              Total due: ₦250,000<span className="ml-0.5 inline-block h-3 w-px translate-y-0.5 bg-blue-600" />
            </span>
            <span className="absolute -right-1.5 -top-1.5 h-3 w-3 rounded-full border-2 border-white bg-blue-500" />
          </div>
          <div className="mt-4 space-y-1.5">
            {[30, 22].map((w, i) => (
              <div key={i} className="h-1.5 rounded bg-slate-200" style={{ width: `${w * 4}px` }} />
            ))}
          </div>
          <svg aria-hidden="true" viewBox="0 0 120 40" className="mt-3 h-10 w-28 text-slate-800" fill="none">
            <path
              className="ez-draw"
              style={{ '--len': 260 } as CSSProperties}
              strokeDasharray="260"
              d="M4 28c10-18 16-22 18-14s-6 18 2 14 10-20 16-18-4 16 4 15 8-12 14-12 2 10 8 9 10-8 16-8 6 6 12 5 10-6 18-6"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="h-px w-32 bg-slate-300" />
        </div>
        <div className="flex justify-around bg-white px-2 py-2.5">
          {[Type, PenLine, Highlighter].map((Icon, i) => (
            <span key={i} className={`flex h-9 w-9 items-center justify-center rounded-xl ${i === 1 ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-600'}`}>
              <Icon className="h-4 w-4" />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function PhotoCard() {
  return (
    <div className="relative">
      <div className="w-64 rounded-3xl bg-white p-3 shadow-2xl shadow-emerald-900/15 ring-1 ring-slate-200">
        <div className="relative overflow-hidden rounded-2xl">
          <svg aria-hidden="true" viewBox="0 0 200 200" className="block h-auto w-full">
            <defs>
              <linearGradient id="sc-photo-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#d1fae5" />
                <stop offset="1" stopColor="#bfdbfe" />
              </linearGradient>
            </defs>
            <rect width="200" height="200" fill="url(#sc-photo-bg)" />
            <circle cx="100" cy="82" r="34" fill="#7c4a2d" />
            <path d="M66 70c4-26 64-30 70 0-8-12-24-16-36-14s-26 4-34 14z" fill="#1f2937" />
            <path d="M40 200c4-42 30-62 60-62s56 20 60 62z" fill="#0f766e" />
            <path d="M86 140l14 18 14-18" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
          </svg>
          {['left-2 top-2 border-l-2 border-t-2', 'right-2 top-2 border-r-2 border-t-2', 'left-2 bottom-2 border-b-2 border-l-2', 'right-2 bottom-2 border-b-2 border-r-2'].map((c) => (
            <span key={c} className={`absolute h-5 w-5 border-white ${c}`} />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between px-1">
          <span className="text-sm font-bold text-slate-900">passport.jpg</span>
          <span className="text-xs text-slate-500">600 × 600</span>
        </div>
      </div>
      <div className="absolute -right-6 top-8 flex items-center gap-2 rounded-2xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-xl">
        <span className="text-slate-400 line-through">2.4 MB</span>
        <ArrowRight className="h-3.5 w-3.5" />
        <span className="text-emerald-300">48 KB</span>
      </div>
      <div className="absolute bottom-16 -left-5 flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-xs font-semibold text-emerald-700 shadow-xl ring-1 ring-emerald-100">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
        Under the upload limit
      </div>
      <ImageDown className="absolute -left-4 top-6 h-9 w-9 rounded-xl bg-emerald-500 p-2 text-white shadow-lg" />
    </div>
  );
}

function CvAndJob() {
  const r = 26;
  const len = 2 * Math.PI * r;
  return (
    <div className="relative pb-10 pr-10">
      <div className="w-60 rounded-2xl bg-white p-4 shadow-2xl shadow-violet-900/15 ring-1 ring-slate-200">
        <div className="flex items-start justify-between">
          <div>
            <div className="h-2.5 w-24 rounded bg-slate-800" />
            <div className="mt-1.5 h-1.5 w-16 rounded bg-violet-300" />
          </div>
          <div className="relative h-16 w-16">
            <svg aria-hidden="true" viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
              <circle cx="32" cy="32" r={r} fill="none" stroke="#ede9fe" strokeWidth="7" />
              <circle
                className="ez-draw"
                style={{ '--len': len } as CSSProperties}
                cx="32"
                cy="32"
                r={r}
                fill="none"
                stroke="#7c3aed"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={len}
                strokeDashoffset={len * (1 - 0.92)}
              />
            </svg>
            <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
              <span className="text-base font-black text-slate-900">92</span>
              <span className="text-[8px] font-semibold text-slate-400">ATS</span>
            </span>
          </div>
        </div>
        {['Experience', 'Skills'].map((section) => (
          <div key={section} className="mt-4">
            <div className="text-[10px] font-semibold text-slate-400">{section}</div>
            <div className="mt-1.5 space-y-1.5">
              {[36, 30, 24].map((w, i) => (
                <div key={i} className="h-1.5 rounded bg-slate-200" style={{ width: `${w * 4}px` }} />
              ))}
            </div>
          </div>
        ))}
        <div className="mt-4 flex flex-wrap gap-1">
          {['Excel', 'Customer care', 'Sales'].map((k) => (
            <span key={k} className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
              + {k}
            </span>
          ))}
        </div>
      </div>
      <div className="absolute bottom-0 right-0 w-56 rounded-2xl bg-white p-3.5 shadow-2xl shadow-slate-900/20 ring-1 ring-slate-200">
        <p className="text-sm font-bold text-slate-900">Front Desk Officer</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
          <MapPin className="h-3 w-3" /> Wuse 2, Abuja · Full-time
        </p>
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
          <BadgeCheck className="h-3 w-3" /> Checked by Eazitool
        </span>
      </div>
    </div>
  );
}

export function Showcase() {
  return (
    <section aria-labelledby="showcase-title" className="overflow-hidden px-4 py-14 sm:px-8 md:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="ez-reveal mx-auto max-w-2xl text-center">
          <h2 id="showcase-title" className="text-2xl font-bold text-slate-900 sm:text-4xl">
            The cyber café, in your pocket
          </h2>
          <p className="mt-3 text-slate-600">The jobs you’d queue for, done on your phone in a few taps.</p>
        </div>
        <div className="mt-14 space-y-20 md:space-y-28">
          <Row
            eyebrow="PDF Editor"
            title="Fix the PDF they sent you"
            body="Change a figure, fill in a form, sign it and send it back, without a laptop. The file stays on your phone."
            href="/tools/pdf-editor"
            cta="Edit a PDF"
          >
            <PdfPhone />
          </Row>
          <Row
            flip
            eyebrow="Image Resizer"
            title="Photos sized for any upload portal"
            body="Turn a 2 MB phone photo into the exact size and kilobytes a form asks for, in seconds."
            href="/tools/image-resizer"
            cta="Resize a photo"
          >
            <PhotoCard />
          </Row>
          <Row
            eyebrow="CV tools & Jobs"
            title="From CV to interview"
            body="See how your CV scores, let AI add the keywords recruiters search for, then apply to jobs we’ve checked."
            href="/tools/roast-cv"
            cta="Check my CV"
          >
            <CvAndJob />
          </Row>
        </div>
      </div>
    </section>
  );
}
