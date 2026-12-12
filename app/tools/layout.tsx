import type { ReactNode } from "react";
import { buildMetadata } from "@/app/seo";

export const metadata = buildMetadata({
  title: "All Free Online Tools | PDF, Image, Document and CV Tools | Eazitool",
  description:
    "Browse every Eazitool tool: edit, sign, merge and compress PDFs, convert documents, compress and resize photos, build an ATS CV and check job offers. Free, no signup.",
  path: "/tools",
  keywords: [
    "free online tools",
    "file conversion tools",
    "job seeker tools",
    "PDF tools online",
    "image tools online",
  ],
});

export default function ToolsLayout({ children }: { children: ReactNode }) {
  return children;
}
