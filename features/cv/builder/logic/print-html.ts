/**
 * Prints an HTML document without giving it a script context on our origin.
 *
 * The old approach — window.open('') + document.write(html) — ran the HTML in
 * a same-origin window, so any handler that slipped through sanitization
 * would execute as Eazitool. Here the document lives in a hidden iframe
 * sandboxed with `allow-same-origin` (so this page may call print() on it)
 * and `allow-modals` (so the print dialog may open) but never
 * `allow-scripts`: nothing inside it can run.
 */
export const PRINT_SANDBOX = 'allow-same-origin allow-modals';

export function printHtml(html: string, doc: Document = document): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = doc.createElement('iframe');
    frame.setAttribute('sandbox', PRINT_SANDBOX);
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    Object.assign(frame.style, {
      position: 'fixed',
      right: '0',
      bottom: '0',
      width: '0',
      height: '0',
      border: '0',
      visibility: 'hidden',
    });

    const cleanup = () => setTimeout(() => frame.remove(), 1000);

    frame.onload = () => {
      try {
        const win = frame.contentWindow;
        if (!win) throw new Error('Print frame is not available.');
        win.focus();
        win.print();
        resolve();
      } catch (error) {
        reject(error instanceof Error ? error : new Error('Could not open the print dialog.'));
      } finally {
        cleanup();
      }
    };

    frame.srcdoc = html;
    doc.body.appendChild(frame);
  });
}
