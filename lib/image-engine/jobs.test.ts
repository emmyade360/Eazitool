import { describe, expect, it } from 'vitest';
import { kindOfEngineMessage, sniffContainer } from './jobs';

function ftyp(major: string, ...compatible: string[]) {
  const brands = [major, '\0\0\0\0', ...compatible].join('');
  const size = 8 + brands.length;
  const out = new Uint8Array(size + 8);
  out.set([0, 0, 0, size]);
  out.set(new TextEncoder().encode('ftyp' + brands), 4);
  return out;
}

describe('sniffContainer', () => {
  it('spots iPhone HEIC even when it is named .jpg', () => {
    expect(sniffContainer(ftyp('heic', 'mif1', 'heic'))).toBe('heif');
    expect(sniffContainer(ftyp('mif1', 'heic'))).toBe('heif');
  });

  it('tells AVIF apart from HEIC although both are mif1', () => {
    expect(sniffContainer(ftyp('avif', 'mif1', 'miaf'))).toBe('avif');
    expect(sniffContainer(ftyp('mif1', 'avif'))).toBe('avif');
  });

  it('finds SVG with or without an XML header', () => {
    const enc = new TextEncoder();
    expect(sniffContainer(enc.encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe('svg');
    expect(sniffContainer(enc.encode('<?xml version="1.0"?>\n<svg/>'))).toBe('svg');
  });

  it('leaves JPEG, PNG and MP4 to the main decoder', () => {
    expect(sniffContainer(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('other');
    expect(sniffContainer(ftyp('isom', 'mp41'))).toBe('other');
    expect(sniffContainer(new Uint8Array())).toBe('other');
  });
});

describe('kindOfEngineMessage', () => {
  it('reads the kind the Rust engine puts first', () => {
    expect(kindOfEngineMessage('unsupported: unknown image format')).toBe('unsupported');
    expect(kindOfEngineMessage('too-large: 30000 x 30000 pixels')).toBe('too-large');
    expect(kindOfEngineMessage('damaged: unexpected end of file')).toBe('damaged');
  });

  it('treats a WebAssembly trap as running out of memory', () => {
    expect(kindOfEngineMessage('RuntimeError: unreachable')).toBe('memory');
    expect(kindOfEngineMessage('Cannot allocate Wasm memory for new instance')).toBe('memory');
  });
});
