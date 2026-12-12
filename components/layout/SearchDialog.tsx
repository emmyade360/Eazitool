'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CornerDownLeft, Search } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { ToolIcon } from '@/components/icons';
import { TONES } from '@/components/ui/tones';
import { getCategory, searchTiles } from '@/lib/tools/registry';

/** Ctrl/⌘+K tool finder. Arrow keys move, Enter opens. */
export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Search tools" hideTitle className="sm:mt-[12vh] sm:mb-auto">
      {open && <SearchBody onClose={onClose} />}
    </Dialog>
  );
}

function SearchBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchTiles(query), [query]);
  const activeIndex = Math.min(active, Math.max(0, results.length - 1));

  function go(href: string) {
    onClose();
    router.push(href);
  }

  return (
    <div className="flex max-h-[70dvh] flex-col">
      <div className="flex items-center gap-3 border-b border-slate-100 px-4">
        <Search className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
        <input
          autoFocus
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActive(Math.min(activeIndex + 1, results.length - 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive(Math.max(activeIndex - 1, 0));
            } else if (event.key === 'Enter' && results[activeIndex]) {
              event.preventDefault();
              go(results[activeIndex].href);
            }
          }}
          placeholder="Search tools — e.g. edit pdf, compress to 50kb, heic to jpg"
          aria-label="Search tools"
          aria-controls="ez-search-results"
          aria-activedescendant={results[activeIndex] ? `ez-search-${activeIndex}` : undefined}
          className="h-14 w-full bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400"
        />
        <kbd className="hidden rounded-md border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 sm:block">
          ESC
        </kbd>
      </div>

      <ul id="ez-search-results" role="listbox" aria-label="Matching tools" className="overflow-y-auto p-2">
        {results.length === 0 && (
          <li className="px-4 py-10 text-center text-sm text-slate-500">
            No tool matches “{query}”. Try a shorter word like “pdf” or “photo”.
          </li>
        )}
        {results.map((tile, index) => {
          const category = getCategory(tile.categoryId);
          const tone = TONES[category.color];
          const selected = index === activeIndex;
          return (
            <li
              key={tile.key}
              id={`ez-search-${index}`}
              role="option"
              aria-selected={selected}
              onMouseMove={() => setActive(index)}
              onClick={() => go(tile.href)}
              className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ${
                selected ? 'bg-slate-100' : ''
              }`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone.tile}`}>
                <ToolIcon name={tile.icon} className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">{tile.title}</span>
                <span className="block truncate text-xs text-slate-500">{tile.description}</span>
              </span>
              <span className="hidden shrink-0 text-xs text-slate-400 sm:block">{category.shortLabel}</span>
              {selected && <CornerDownLeft className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
