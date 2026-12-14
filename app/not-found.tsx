import Link from "next/link";
import type { Metadata } from "next";
import { ToolTileGrid } from "@/components/layout/ToolTileGrid";
import { getAllTiles, getTool } from "@/lib/tools/registry";

// Overrides the site-wide "index", which would otherwise sit beside Next.js's own noindex.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

/** Shown for any address that doesn't exist, with the most-used tools to carry on. */
export default function NotFound() {
  const popular = getAllTiles().filter((tile) => getTool(tile.key)?.popular);
  return (
    <div className="min-h-[60vh] bg-slate-50 px-4 py-10 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold text-slate-500">Error 404</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">We couldn’t find that page</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
          The link may be old or mistyped. Every tool is still here: pick one below, or{" "}
          <Link href="/" className="font-semibold text-blue-700 underline-offset-2 hover:underline">
            go to the homepage
          </Link>
          .
        </p>
        <h2 className="mb-3 mt-8 text-lg font-bold text-slate-900">Popular tools</h2>
        <ToolTileGrid tiles={popular} size="card" />
      </div>
    </div>
  );
}
