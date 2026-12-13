import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { readdirSync } from "node:fs";

// Each tool lives in features/<tool>/ and must not reach into another tool:
// shared code belongs in components/ or lib/. This keeps a change to one tool
// from breaking another.
const FEATURES = readdirSync(new URL("./features", import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const featureBoundaries = FEATURES.map((feature) => ({
  files: [`features/${feature}/**`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: FEATURES.filter((other) => other !== feature).map((other) => ({
          group: [`@/features/${other}`, `@/features/${other}/**`],
          message: "Tools must not import each other. Move shared code to components/ or lib/.",
        })),
      },
    ],
  },
}));

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...featureBoundaries,
  {
    // Shared building blocks know nothing about specific tools.
    files: ["components/**", "lib/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/features/*", "@/features/**"], message: "Shared code must not depend on a tool. Pass what it needs in as props." }] },
      ],
    },
  },
  {
    // UI primitives stay generic: no registry, no app state.
    files: ["components/ui/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/features/*", "@/features/**"], message: "UI primitives must not depend on a tool." },
            { group: ["@/lib/tools/*", "@/components/tool/*", "@/components/layout/*"], message: "UI primitives must stay generic." },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vendored/static assets (e.g. the pdf.js worker) are not our code.
    "public/**",
    // wasm-pack output for the Rust image engine, and its build cache.
    "engine/dist/**",
    "engine/target/**",
  ]),
]);

export default eslintConfig;
