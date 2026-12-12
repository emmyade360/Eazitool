import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import ts from 'typescript';

// Runs lib/print-html.ts itself in the browser (transpiled, not copied).
const source = readFileSync(join(__dirname, '../features/cv/builder/logic/print-html.ts'), 'utf8');
const printHtmlJs = ts
  .transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } })
  .outputText.replace(/^export /gm, '');

const ATTACK = `<!DOCTYPE html><html><body>
  <h1>CV</h1>
  <img src="x" onerror="parent.__pwned = (parent.__pwned || 0) + 1">
  <script>parent.__pwned = (parent.__pwned || 0) + 1</script>
  <div id="ok">Adéọlá</div>
</body></html>`;

test.use({ baseURL: undefined });

test.beforeEach(async ({ page }) => {
  await page.setContent('<!DOCTYPE html><html><body></body></html>');
  await page.addScriptTag({ content: `${printHtmlJs}\nwindow.printHtml = printHtml;` });
});

test('control: the same HTML executes in an unsandboxed iframe', async ({ page }) => {
  const pwned = await page.evaluate(async (html) => {
    const frame = document.createElement('iframe');
    frame.srcdoc = html;
    document.body.appendChild(frame);
    await new Promise((r) => (frame.onload = r));
    await new Promise((r) => setTimeout(r, 200));
    return (window as unknown as { __pwned?: number }).__pwned ?? 0;
  }, ATTACK);
  expect(pwned).toBeGreaterThan(0);
});

test('printHtml prints the document without running any of its scripts', async ({ page }) => {
  const result = await page.evaluate(async (html) => {
    let printed = false;
    let frameText = '';
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node instanceof HTMLIFrameElement) {
            node.addEventListener('load', () => {
              // Same-origin access is allowed (allow-same-origin), so this page
              // can observe the frame and intercept print().
              const win = node.contentWindow!;
              frameText = win.document.getElementById('ok')?.textContent ?? '';
              win.print = () => { printed = true; };
            }, { capture: true, once: true });
          }
        });
      }
    });
    observer.observe(document.body, { childList: true });

    await (window as unknown as { printHtml: (h: string) => Promise<void> }).printHtml(html);
    await new Promise((r) => setTimeout(r, 300));
    const frame = document.querySelector('iframe');
    return {
      printed,
      frameText,
      sandbox: frame?.getAttribute('sandbox'),
      pwned: (window as unknown as { __pwned?: number }).__pwned ?? 0,
    };
  }, ATTACK);

  expect(result.printed).toBe(true);
  expect(result.frameText).toBe('Adéọlá');
  expect(result.sandbox).toBe('allow-same-origin allow-modals');
  expect(result.sandbox).not.toContain('allow-scripts');
  expect(result.pwned).toBe(0);
});

test('printHtml removes its frame afterwards', async ({ page }) => {
  await page.evaluate(async () => {
    const w = window as unknown as { printHtml: (h: string) => Promise<void> };
    await w.printHtml('<p>x</p>');
  });
  await expect(page.locator('iframe')).toHaveCount(0, { timeout: 3000 });
});
