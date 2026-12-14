import Link from "next/link";
import { FaqList } from "@/components/ui/Faq";
import { buildFaqSchema } from "@/app/seo";
import { getRelatedTools, requireTool } from "@/lib/tools/registry";

export function ToolSeoSections({ toolId }: { toolId: string }) {
  const tool = requireTool(toolId);
  const { overview, faqs } = tool.seo;
  const relatedTools = getRelatedTools(toolId);
  const faqSchema = buildFaqSchema(tool.href, faqs);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <section className="mx-auto mt-10 max-w-4xl space-y-8 px-4 pb-16 sm:px-6">
        <div className="card">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">About {tool.title}</h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">{overview}</p>
        </div>

        {faqs.length > 0 && (
          <div>
            <h2 className="mb-3 text-xl font-bold text-slate-900 sm:text-2xl">Frequently asked questions</h2>
            <FaqList faqs={faqs} />
          </div>
        )}

        {relatedTools.length > 0 && (
          <div>
            <h2 className="mb-3 text-xl font-bold text-slate-900 sm:text-2xl">Related tools</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {relatedTools.map((related) => (
                <Link
                  key={related.href}
                  href={related.href}
                  className="card transition-colors hover:border-slate-300"
                >
                  <p className="text-base font-semibold text-slate-900">{related.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{related.description}</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
