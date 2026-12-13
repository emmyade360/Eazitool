import Link from "next/link";
import { ArrowRight, Check, FilePenLine, LockKeyhole, WifiOff, Zap } from "lucide-react";
import { ToolIcon } from "@/components/icons";
import { TONES } from "@/components/ui/tones";
import { ToolTileGrid } from "@/components/layout/ToolTileGrid";
import { TaskLinks } from "@/components/tool/TaskSections";
import { getTask, type TaskPage } from "@/lib/tasks";
import { getCategoryTiles, getSortedCategories } from "@/lib/tools/registry";

/** The jobs people most often go to a cyber café for, linked from the home page. */
const HOME_TASKS = [
  "compress-image-to-50kb",
  "heic-to-jpg",
  "scan-certificate-to-pdf",
  "merge-pdf-for-job-application",
  "pdf-to-word",
  "sign-pdf",
]
  .map(getTask)
  .filter((task): task is TaskPage => task !== undefined);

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
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 px-4 py-12 sm:px-8 md:py-20">
        <div className="pointer-events-none absolute inset-0 opacity-25" aria-hidden>
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-blue-500 blur-3xl" />
          <div className="absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-cyan-500 blur-3xl" />
        </div>

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/80 backdrop-blur-sm sm:text-sm">
              <span className="h-2 w-2 rounded-full bg-green-400" aria-hidden />
              Free · No signup · Works on your phone
            </p>
            <h1 className="text-3xl font-bold leading-tight text-white sm:text-5xl">
              Edit any PDF.{" "}
              <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
                Fix any file.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-base text-slate-300 sm:text-lg">
              Change PDF text, fill and sign forms, merge and compress documents, and get photos ready for any
              upload portal — all in your browser, without sending your files anywhere.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/tools/pdf-editor"
                className="group inline-flex items-center justify-center gap-2 rounded-xl bg-blue-500 px-6 py-3.5 font-semibold text-white shadow-lg shadow-blue-500/30 transition-colors hover:bg-blue-600"
              >
                <FilePenLine className="h-5 w-5" aria-hidden />
                Edit a PDF free
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
              <Link
                href="/tools"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                Browse all tools
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
              {["Edit existing text", "Fill & sign forms", "Reorder & rotate pages"].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-green-400" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Quick launcher */}
          <div className="rounded-3xl border border-white/10 bg-white p-4 shadow-2xl sm:p-5">
            <p className="mb-2 px-1 text-sm font-bold text-slate-900">PDF tools</p>
            <ToolTileGrid tiles={getCategoryTiles("pdf").slice(0, 6)} />
            <Link
              href="/pdf-tools"
              className="mt-2 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-slate-100"
            >
              All PDF tools <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Highlights */}
      <section className="border-b border-slate-100 px-4 py-6 sm:px-8">
        <ul className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-3">
          {highlights.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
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

      {/* Sections */}
      <section className="bg-slate-50 px-4 py-12 sm:px-8 md:py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Pick what you need to do</h2>
          <p className="mt-2 text-slate-600">Every tool, grouped the same way as the sidebar.</p>

          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            {categories.map((category) => {
              const tone = TONES[category.color];
              return (
                <section
                  key={category.id}
                  aria-labelledby={`home-${category.id}`}
                  className="rounded-3xl border border-slate-200 bg-white p-5"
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
                      className={`shrink-0 text-sm font-semibold ${tone.text}`}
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

      {/* Popular jobs */}
      <section className="px-4 pb-4 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <TaskLinks title="Popular jobs" tasks={HOME_TASKS} />
          <p className="mt-3 text-center text-sm">
            <Link href="/do" className="font-semibold text-slate-700 underline-offset-2 hover:underline">
              See all jobs
            </Link>
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 py-12 sm:px-8 md:py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">Frequently asked questions</h2>
          <div className="mt-8 space-y-3">
            {faqs.map((faq) => (
              <details key={faq.question} className="group rounded-2xl border border-slate-200 bg-slate-50 p-5 open:bg-white">
                <summary className="cursor-pointer list-none font-semibold text-slate-900 marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {faq.question}
                    <span className="text-slate-400 transition-transform group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-7 text-slate-600">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 px-4 py-6 text-center text-xs text-slate-500 sm:text-sm">
        Built in Nigeria for the world. ·{" "}
        <Link href="/do" className="underline-offset-2 hover:underline">
          Popular jobs
        </Link>{" "}
        ·{" "}
        <Link href="/privacy" className="underline-offset-2 hover:underline">
          Privacy
        </Link>
      </footer>
    </div>
  );
}
