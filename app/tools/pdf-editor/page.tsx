import {
  Check,
  FilePenLine,
  Highlighter,
  ImagePlus,
  Layers,
  Signature,
  TextCursorInput,
} from "lucide-react";
import { PdfEditor } from "@/features/pdf-editor/ui/PdfEditor";

const FEATURES = [
  { icon: TextCursorInput, label: "Edit existing text" },
  { icon: Check, label: "Fill forms & tick boxes" },
  { icon: Signature, label: "Sign" },
  { icon: ImagePlus, label: "Add pictures" },
  { icon: Highlighter, label: "Highlight, draw, white-out" },
  { icon: Layers, label: "Rotate, reorder, delete pages" },
];

export default function PdfEditorPage() {
  return (
    <div className="min-h-[60vh] bg-slate-50">
      <PdfEditor
        intro={
          <header className="mb-6">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-500 text-white shadow-sm">
                <FilePenLine className="h-6 w-6" aria-hidden />
              </span>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">PDF Editor</h1>
                <p className="text-sm text-slate-500 sm:text-base">Edit, fill and sign any PDF — free, no signup, no upload.</p>
              </div>
            </div>
            <ul className="mt-5 flex flex-wrap gap-2">
              {FEATURES.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 sm:text-sm">
                  <Icon className="h-4 w-4 text-rose-500" aria-hidden />
                  {label}
                </li>
              ))}
            </ul>
          </header>
        }
      />
    </div>
  );
}
