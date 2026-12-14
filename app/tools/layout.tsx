import type { ReactNode } from "react";

// Tool pages are static, refreshed hourly so their star ratings stay current.
export const revalidate = 3600;

export default function ToolsLayout({ children }: { children: ReactNode }) {
  return children;
}
