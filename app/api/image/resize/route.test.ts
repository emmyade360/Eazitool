import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { downloadName, formRequest } from '@/test/route-helpers';
import { POST } from './route';

const URL_ = 'https://eazitool.test/api/image/resize';

async function png(width: number, height: number) {
  const data = await sharp({ create: { width, height, channels: 3, background: '#cc3333' } }).png().toBuffer();
  return new Blob([new Uint8Array(data)], { type: 'image/png' });
}

describe('POST /api/image/resize', () => {
  it('resizes to exact dimensions and format', async () => {
    const res = await POST(formRequest(URL_, { file: [await png(400, 300), 'photo.png'], width: '200', height: '200', format: 'jpeg' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([200, 200, 'jpeg']);
  });

  it('keeps the aspect ratio when only width is given', async () => {
    const res = await POST(formRequest(URL_, { file: [await png(400, 300), 'a.png'], width: '200', format: 'png' }));
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    expect([meta.width, meta.height]).toEqual([200, 150]);
  });

  it('returns a file for a name with Yoruba diacritics (used to 500)', async () => {
    const res = await POST(formRequest(URL_, { file: [await png(100, 100), 'Adéọlá passport.png'], width: '50', format: 'png' }));
    expect(res.status).toBe(200);
    expect(downloadName(res)).toBe('Adéọlá passport_50.png');
  });

  it('tolerates an out-of-range quality instead of failing', async () => {
    const res = await POST(formRequest(URL_, { file: [await png(100, 100), 'q.png'], width: '50', format: 'webp', quality: '9999' }));
    expect(res.status).toBe(200);
  });

  it('rejects an output that would exhaust memory, before allocating it', async () => {
    const res = await POST(formRequest(URL_, { file: [await png(100, 10), 'wide.png'], height: '9000', format: 'png' }));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/too large/);
  });

  it('rejects a decompression bomb (tiny SVG declaring a huge canvas)', async () => {
    const bomb = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="20000" height="20000"></svg>'], { type: 'image/svg+xml' });
    const res = await POST(formRequest(URL_, { file: [bomb, 'bomb.svg'], width: '100', format: 'png' }));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/too large/i);
  });

  it('returns a generic message, not library internals, for a corrupt file', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const corrupt = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4])], { type: 'image/png' });
    const res = await POST(formRequest(URL_, { file: [corrupt, 'broken.png'], width: '100', format: 'png' }));
    expect(res.status).toBeGreaterThanOrEqual(400);
    const { error } = await res.json();
    expect(error).not.toMatch(/vips|sharp|Input buffer|libspng/i);
    errorSpy.mockRestore();
  });

  it('validates parameters', async () => {
    const file: [Blob, string] = [await png(10, 10), 'x.png'];
    expect((await POST(formRequest(URL_, { file, format: 'png' }))).status).toBe(400);
    expect((await POST(formRequest(URL_, { file, width: '-5', format: 'png' }))).status).toBe(400);
    expect((await POST(formRequest(URL_, { file, width: '5', format: 'bmp' }))).status).toBe(400);
    expect((await POST(formRequest(URL_, { file, width: '5', fit: 'stretch' }))).status).toBe(400);
  });
});
