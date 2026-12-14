import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight, Briefcase, Check, FilePenLine, LockKeyhole, WifiOff, Zap } from "lucide-react";
import { HeroScene } from "@/components/home/HeroScene";
import { Showcase } from "@/components/home/Showcase";
import { ToolIcon } from "@/components/icons";
import { TONES } from "@/components/ui/tones";
import { ToolTileGrid } from "@/components/layout/ToolTileGrid";
import { FaqList } from "@/components/ui/Faq";
import { getCategoryTiles, getSortedCategories } from "@/lib/tools/registry";

const faqs = [
  {
    question: "Is Eazitool free to use?",
    answer: "Yes. Every tool is free, with no account, no watermark and no paywall on downloads.",
  },
  {
    question: "Can I edit the text in a PDF?",
    answer:
      "Yes. Open the PDF Editor, choose Edit text and click any line to change it. You can also fill forms, add text, images and signatures, highlight, white out and rearrange pages, then download the new PDF.",
  },
  {
    question: "Are my files uploaded?",
    answer:
      "The PDF editor, merge, split, compress, sign, image compressor and scanner run entirely in your browser, so the file never leaves your device. Conversions that need a server process the file only to produce your download and do not keep it.",
  },
  {
    question: "Does it work on my phone?",
    answer:
      "Yes. Every tool is built for phones first, and the browser-based tools keep working on a weak connection once the page has loaded.",
  },
  {
    question: "What formats are supported?",
    answer:
      "PDF, Word (DOCX), TXT, JPG, PNG, WebP, AVIF, HEIC/HEIF, GIF, TIFF and SVG, depending on the tool.",
  },
];

const highlights = [
  { icon: LockKeyhole, title: "Private by design", body: "Most tools never upload your file." },
  { icon: Zap, title: "Fast on any phone", body: "No sign-up wall, no waiting room." },
  { icon: WifiOff, title: "Light on data", body: "Browser tools keep working offline." },
];

export default function Home() {
  const categories = getSortedCategories();
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <div className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      {/* Hero */}
      <section className="ez-hero relative overflow-hidden bg-night px-4 pb-10 pt-10 sm:px-8 md:pb-14 md:pt-14">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="ez-grid absolute inset-0" />
          <div className="absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-blue-600/25 blur-3xl" />
        </div>

        <div className="relative mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85 ring-1 ring-white/10 sm:text-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden />
              Free, no signup, made for your phone
            </p>
            <h1 className="text-[2rem] font-bold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
              Edit any PDF.{" "}
              <span className="bg-gradient-to-r from-blue-400 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
                Fix any file.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
              Change PDF text, fill and sign forms, resize photos for any portal, fix your CV and find a job. All
              in your browser, without sending your files anywhere.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/tools/pdf-editor"
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-500 px-6 py-3.5 font-semibold text-white shadow-lg shadow-blue-500/30 transition-colors hover:bg-blue-600"
              >
                <FilePenLine className="h-5 w-5" aria-hidden />
                Edit a PDF free
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
              <Link
                href="/jobs/remote"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 font-semibold text-white transition-colors hover:bg-white/15"
              >
                Find remote jobs
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
              {["Edit existing text", "Fill & sign forms", "Reorder & rotate pages"].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-400" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <HeroScene />
        </div>
        <div className="absolute inset-x-0 bottom-0 flex h-1" aria-hidden>
          <span className="flex-1 bg-emerald-600" />
          <span className="flex-1 bg-white" />
          <span className="flex-1 bg-emerald-600" />
        </div>
      </section>

      {/* Highlights */}
      <section className="border-b border-slate-100 px-4 py-7 sm:px-8">
        <ul className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-3">
          {highlights.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="ez-reveal flex items-center gap-3" style={{ "--d": i * 6 } as CSSProperties}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-emerald-50 text-blue-600 ring-1 ring-blue-100">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-semibold text-slate-900">{title}</span>
                <span className="block text-sm text-slate-500">{body}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <Showcase />

      {/* Sections */}
      <section className="bg-slate-50 px-4 py-12 sm:px-8 md:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="ez-reveal">
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Pick what you need to do</h2>
            <p className="mt-2 text-slate-600">Every tool, grouped the same way as the sidebar.</p>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {categories.map((category, i) => {
              const tone = TONES[category.color];
              return (
                <section
                  key={category.id}
                  aria-labelledby={`home-${category.id}`}
                  className="ez-reveal card"
                  style={{ "--d": (i % 2) * 8 } as CSSProperties}
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone.soft}`}>
                        <ToolIcon name={category.icon} className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 id={`home-${category.id}`} className="font-bold text-slate-900">
                          {category.label}
                        </h3>
                        <p className="text-xs text-slate-500">{category.description}</p>
                      </div>
                    </div>
                    <Link
                      href={category.hubHref}
                      className={`-mr-2 -mt-2 inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-semibold ${tone.text}`}
                      aria-label={`See all ${category.label}`}
                    >
                      See all
                    </Link>
                  </div>
                  <ToolTileGrid tiles={getCategoryTiles(category.id).slice(0, 6)} />
                </section>
              );
            })}
          </div>
        </div>
      </section>

      {/* Jobs */}
      <section className="px-4 py-12 sm:px-8 md:py-16">
        <div className="ez-reveal relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-night px-6 py-10 sm:px-10">
          <div className="ez-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden />
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-emerald-500/25 blur-3xl" aria-hidden />
          <div className="relative grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <Briefcase className="h-4 w-4" aria-hidden /> Jobs
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Looking for work, or hiring?</h2>
              <p className="mt-2 max-w-lg text-slate-300">
                Remote jobs open to Nigeria, updated every hour, and on-site jobs from employers we check by hand
                before anyone sees them.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row md:justify-end">
              <Link
                href="/jobs/remote"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                Find a job <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href="/jobs/post"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/20 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10"
              >
                Post a job free
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 py-12 sm:px-8 md:py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">Frequently asked questions</h2>
          <div className="mt-8">
            <FaqList faqs={faqs} />
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 px-4 py-6 text-center text-xs text-slate-500 sm:text-sm">
        Built in Nigeria for the world. ·{" "}
        <Link href="/privacy" className="inline-flex min-h-11 items-center px-1 underline-offset-2 hover:underline">
          Privacy
        </Link>
      </footer>
    </div>
  );
}
