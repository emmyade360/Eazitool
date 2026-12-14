import type { Block, Inline } from '../logic/markdown';

function Text({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.bold ? (
          <strong key={i}>{p.text}</strong>
        ) : p.italic ? (
          <em key={i}>{p.text}</em>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/** Renders the written document like a page. */
export function DocumentView({ blocks }: { blocks: Block[] }) {
  return (
    <article className="space-y-3 text-[15px] leading-7 text-slate-800" data-document>
      {blocks.map((block, i) => {
        switch (block.type) {
          case 'heading':
            return block.level === 1 ? (
              <h2 key={i} className="text-xl font-bold text-slate-900 sm:text-2xl">
                <Text parts={block.text} />
              </h2>
            ) : block.level === 2 ? (
              <h3 key={i} className="pt-2 text-lg font-bold text-slate-900">
                <Text parts={block.text} />
              </h3>
            ) : (
              <h4 key={i} className="pt-1 font-semibold text-slate-900">
                <Text parts={block.text} />
              </h4>
            );
          case 'paragraph':
            return (
              <p key={i}>
                <Text parts={block.text} />
              </p>
            );
          case 'bullets':
            return (
              <ul key={i} className="list-disc space-y-1 pl-6">
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Text parts={item} />
                  </li>
                ))}
              </ul>
            );
          case 'numbered':
            return (
              <ol key={i} className="list-decimal space-y-1 pl-6">
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Text parts={item} />
                  </li>
                ))}
              </ol>
            );
          case 'table':
            return (
              <div key={i} className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      {block.header.map((cell, j) => (
                        <th key={j} className="border border-slate-300 bg-slate-50 px-2 py-1.5 text-left font-semibold">
                          <Text parts={cell} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, j) => (
                          <td key={j} className="border border-slate-300 px-2 py-1.5 align-top">
                            <Text parts={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </article>
  );
}
