import { describe, expect, it } from 'vitest';
import { sanitizeCss, sanitizeHtml, sanitizeTemplateDocument } from './sanitize';

/** Known bypasses of the old regex sanitizer plus classic XSS vectors. */
const ATTACKS = [
  '<div onclick=alert(1)>x</div>',
  '<a href=javascript:alert(1)>x</a>',
  '<a href="JaVaScRiPt:alert(1)">x</a>',
  '<a href="&#106;avascript:alert(1)">x</a>',
  '<a href="  javascript:alert(1)">x</a>',
  '<img src=x onerror=alert(1)>',
  '<svg/onload=alert(1)>',
  '<script>alert(1)</script>',
  '<scr<script>ipt>alert(1)</script>',
  '<iframe src="https://evil.test"></iframe>',
  '<object data="evil.swf"></object>',
  '<body onload=alert(1)>',
  '<p style="background:url(javascript:alert(1))">x</p>',
  '<style>@import "https://evil.test/x.css"; body{background:url(https://evil.test/track)}</style>',
  '<meta http-equiv="refresh" content="0;url=https://evil.test">',
  '<form action="https://evil.test"><input name=p></form>',
  '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>',
  '<a href="data:text/html,<script>alert(1)</script>">x</a>',
  '<div style="width: expression(alert(1))">x</div>',
  '<a href="https://ok.test" style="background:url(https://evil.test/t)">x</a>',
];

describe('sanitizeHtml', () => {
  it.each(ATTACKS)('neutralizes %s', (attack) => {
    const out = sanitizeHtml(attack).toLowerCase();
    // Text inside <style> is raw CSS, never parsed as markup, so handler-like
    // text there is inert; check markup outside style elements.
    const markup = out.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '');
    expect(markup).not.toMatch(/<script|<iframe|<object|<img|<svg|<form|<input/);
    expect(markup).not.toMatch(/\son\w+\s*=/);
    // A style element must not be closable early to smuggle markup out.
    expect(out).not.toMatch(/<\/style>[\s\S]*<img/);
    expect(out).not.toMatch(/javascript:|data:text|vbscript:/);
    expect(out).not.toMatch(/http-equiv|@import|url\(|expression\(/);
  });

  it('keeps legitimate CV markup and layout CSS', () => {
    const html = `<html><head><style>body{font-family:Georgia;margin:2rem} h1{color:#1e3a8a}</style></head>
      <body><header><h1 class="name">Adéọlá Ògúnlẹ́yẹ</h1></header>
      <section><h2>Experience</h2><ul><li><strong>Data Analyst</strong> — Paystack</li></ul></section>
      <p style="margin-top:4px">Contact: <a href="mailto:adeola@example.com">adeola@example.com</a></p>
      <table><tr><td colspan="2">Skills</td></tr></table></body></html>`;
    const out = sanitizeHtml(html);
    expect(out).toContain('font-family:Georgia');
    expect(out).toContain('<h1 class="name">Adéọlá Ògúnlẹ́yẹ</h1>');
    expect(out).toContain('href="mailto:adeola@example.com"');
    expect(out).toContain('style="margin-top:4px"');
    expect(out).toContain('colspan="2"');
  });

  it('opens links safely', () => {
    expect(sanitizeHtml('<a href="https://linkedin.com/in/x">in</a>')).toContain('rel="noopener noreferrer"');
  });
});

describe('sanitizeCss', () => {
  it('removes remote fetches but keeps normal declarations', () => {
    expect(sanitizeCss('a{color:red;background:url("https://x")}')).toBe('a{color:red;background:none}');
  });
});

describe('sanitizeTemplateDocument', () => {
  it('wraps fragments in a full document with an escaped title', () => {
    const doc = sanitizeTemplateDocument('<p>Hi</p>', '<script>x</script>harvard');
    expect(doc.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(doc).toContain('<title>harvard</title>');
    expect(doc).toContain('<p>Hi</p>');
  });

  it('keeps an existing html element and adds the doctype once', () => {
    const doc = sanitizeTemplateDocument('<!DOCTYPE html><html><body><p>x</p></body></html>', 't');
    expect(doc.match(/<!DOCTYPE html>/gi)).toHaveLength(1);
    expect(doc).toContain('<p>x</p>');
  });
});
