import { describe, expect, it } from 'vitest';
import { EMBEDDABLE_FAMILIES, chooseFont, fontRouteUrl, fontUrlFromCss, googleFontCssUrl, parseCssColor, wordsOf } from './fonts';

describe('chooseFont', () => {
  it('maps Word fonts to their metric-compatible Google twins', () => {
    expect(chooseFont('Calibri, Carlito, Arial, sans-serif', '400', 'normal')).toMatchObject({ family: 'Carlito', weight: 400, italic: false });
    expect(chooseFont('"Times New Roman", Tinos, serif', '700', 'italic')).toMatchObject({ family: 'Tinos', weight: 700, italic: true, serif: true });
    expect(chooseFont('Georgia', 'bold', 'normal')).toMatchObject({ family: 'Gelasio', weight: 700 });
    expect(chooseFont('"Some Unknown Font", monospace', '400', 'normal').family).toBe('Cousine');
    expect(chooseFont('"Some Unknown Font"', '400', 'normal').family).toBe('Arimo');
  });

  it('snaps weights to what the family has', () => {
    expect(chooseFont('Calibri', '600', 'normal').weight).toBe(700);
    expect(chooseFont('Calibri', '500', 'normal').weight).toBe(400);
    expect(chooseFont('Roboto', '500', 'normal').weight).toBe(500);
    expect(chooseFont('Impact', '700', 'italic')).toMatchObject({ family: 'Anton', weight: 400, italic: false });
  });

  it('only ever asks for families the font route allows', () => {
    for (const stack of ['Calibri', 'Verdana', 'Consolas', 'Comic Sans MS', 'nonsense']) {
      expect(EMBEDDABLE_FAMILIES.has(chooseFont(stack, '400', 'normal').family)).toBe(true);
    }
  });
});

describe('font addresses', () => {
  it('builds the route and Google addresses with the characters', () => {
    const choice = chooseFont('Calibri', '700', 'normal');
    expect(fontRouteUrl(choice, 'Ẹ₦a b')).toBe('/api/font?family=Carlito&weight=700&italic=0&text=%E1%BA%B8%E2%82%A6a+b');
    expect(googleFontCssUrl(choice, 'Hi')).toBe('https://fonts.googleapis.com/css2?family=Carlito:ital,wght@0,700&text=Hi');
    expect(googleFontCssUrl(chooseFont('Impact', '400', 'normal'), 'A')).toBe('https://fonts.googleapis.com/css2?family=Anton&text=A');
  });

  it('reads the font file address from Google CSS', () => {
    expect(fontUrlFromCss("src: url(https://fonts.gstatic.com/l/font?kit=abc&v=4) format('truetype');")).toBe('https://fonts.gstatic.com/l/font?kit=abc&v=4');
    expect(fontUrlFromCss('nothing here')).toBeNull();
  });
});

describe('parseCssColor and wordsOf', () => {
  it('parses computed colours, including transparent ones', () => {
    expect(parseCssColor('rgb(255, 0, 51)')).toEqual({ r: 1, g: 0, b: 0.2, a: 1 });
    expect(parseCssColor('rgba(0, 0, 0, 0)')?.a).toBe(0);
    expect(parseCssColor('rgb(0 0 0 / 50%)')?.a).toBe(0.5);
    expect(parseCssColor('transparent')).toBeNull();
  });

  it('splits text into words with their offsets', () => {
    expect(wordsOf('  Dear Mr. Adeyemi,  ')).toEqual([
      { word: 'Dear', start: 2, end: 6 },
      { word: 'Mr.', start: 7, end: 10 },
      { word: 'Adeyemi,', start: 11, end: 19 },
    ]);
  });
});
