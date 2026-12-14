import { ChevronDown } from 'lucide-react';

/**
 * Questions and answers that open one at a time on tap: short on a phone,
 * with the answers still in the page for search engines. Used on the home
 * page, the hubs and every tool page, so FAQs look and behave the same.
 */
export function FaqList({ faqs, headingLevel = 3 }: { faqs: Array<{ question: string; answer: string }>; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {faqs.map((faq) => (
        <details key={faq.question} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
            <Heading className="text-[15px] font-semibold leading-6 text-slate-900">{faq.question}</Heading>
            <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180" aria-hidden />
          </summary>
          <p className="px-4 pb-4 text-sm leading-7 text-slate-600 sm:px-5 sm:pb-5">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}
