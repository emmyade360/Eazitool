import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { downloadName, formRequest } from '@/test/route-helpers';
import { POST } from './route';

const URL_ = 'https://eazitool.test/api/convert/image';

describe('POST /api/convert/image', () => {
  it.each(['webp', 'jpeg', 'png', 'avif'])('converts PNG to %s', async (to) => {
    const data = await sharp({ create: { width: 64, height: 48, channels: 4, background: '#ff000080' } }).png().toBuffer();
    const res = await POST(formRequest(URL_, { file: [new Blob([new Uint8Array(data)], { type: 'image/png' }), 'Ìbàdàn.png'], to }));
    expect(res.status).toBe(200);
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    expect(meta.format).toBe(to === 'avif' ? 'heif' : to);
    expect([meta.width, meta.height]).toEqual([64, 48]);
    expect(downloadName(res)).toMatch(/^Ìbàdàn\./);
  });

  it('does not leak decoder internals for a corrupt image', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await POST(formRequest(URL_, { file: [new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), 'x.jpg'], to: 'png' }));
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect((await res.json()).error).not.toMatch(/vips|sharp|Input buffer/i);
  });
});
