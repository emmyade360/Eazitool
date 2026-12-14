# Eazitool

Free online tools for everyday file and career tasks, built in Nigeria: PDF and image conversion, CV building and review, job-scam checks, and business and legal document generators. There's no signup.

Live site: <https://eazitool.com>

## Stack

- **Next.js 16** (App Router) on **Vercel**, React 19, Tailwind CSS 4
- **Tool registry**: [`lib/tools/registry.ts`](lib/tools/registry.ts) is the single source for every tool's route, category, SEO copy, FAQs, sitemap entry and navigation
- **Processing**: most tools run in the browser (pdf-lib, pdfjs, canvas). Server routes in [`app/api`](app/api) handle image work (sharp), document conversion ([`lib/convert`](lib/convert)) and AI calls (Groq through [`lib/ai/groq.ts`](lib/ai/groq.ts))
- **Storage**: Upstash Redis holds rate limits ([`lib/rate-limit.ts`](lib/rate-limit.ts)), reviews and daily usage counts ([`lib/feedback-store.ts`](lib/feedback-store.ts)), with a JSON-file fallback for local development

## Project structure

```
app/            routes only: each tool page is ~10 lines (metadata + <ToolPage> + the tool)
features/<tool> one folder per tool: ui/, logic/ (pure, unit-tested), server/ (server-only)
components/
  ui/           generic building blocks: Button, Card, OptionGroup, Field, Switch, Slider, Dialog…
  tool/         the tool page shell: ToolPage, FileDropZone, ResultCard, ToolStatus, ReviewModal
  layout/       site chrome: sidebar, top bar, mobile tabs, search
lib/            code shared by several tools: registry, SEO, rate limits, AI client, pdf.js loader
```

- A tool never imports another tool (ESLint enforces it); shared code goes in `components/` or `lib/`.
- Colours come from the tool's section in the registry via `ToolPage`, so a tool always matches its sidebar tile.

## Getting started

```bash
npm ci
cp .env.example .env.local   # fill in what you need; everything is optional locally
npm run dev                  # http://localhost:3000
```

The app runs without any keys. Without them:
- AI features use rule-based fallbacks or explain that AI is unavailable.
- Rate limits are kept in process memory.
- Visit `/admin` for usage, job moderation and feedback. Local reviews are written to `data/feedback.json` and anonymous daily counts to `data/usage.json`.

See [`.env.example`](.env.example) for every variable.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm test` | Vitest unit tests, plus route tests that call the real API handlers |
| `npm run test:e2e` | Playwright tests against a production build (run `npm run build` first) |

Playwright downloads its own Chromium (`npx playwright install chromium`). To reuse an installed one, set `PLAYWRIGHT_CHROMIUM_PATH=/usr/bin/chromium`.

## Testing approach

- **Libraries** (`lib/**/*.test.ts`) are tested directly. Fixtures are generated in code, for example the PDFs in [`test/fixtures/make-pdf.ts`](test/fixtures/make-pdf.ts), so tests never depend on binary files.
- **API routes** (`app/api/**/route.test.ts`) are tested by calling the exported `POST` handler with real `Request` objects.
- **External services are faked, not skipped**:
  - Groq is stubbed at `fetch`.
  - Upstash uses an in-memory implementation of the Redis commands ([`test/fake-upstash.ts`](test/fake-upstash.ts)).
- **End-to-end tests** (`e2e/`) drive real pages in Chromium and check the downloaded files.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, typecheck, unit tests, build and end-to-end tests on every push and pull request.

## Production checklist (Vercel)

- Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. The Vercel Upstash integration does this for you. Without them, rate limits don't work across instances and feedback isn't saved.
- Set `GROQ_API_KEY` and `ADMIN_DASHBOARD_PASSWORD`.
- Uploads to server routes are limited by Vercel's 4.5 MB request body cap.

## Fonts

PDF rendering embeds DejaVu Sans ([`public/fonts`](public/fonts), licence in `DejaVu-LICENSE.txt`), which covers Yoruba, Igbo and Hausa letters and the naira sign (₦).
