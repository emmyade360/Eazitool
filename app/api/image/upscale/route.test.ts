import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { formRequest } from '@/test/route-helpers';
import { POST } from './route';

const URL_ = 'https://eazitool.test/api/image/upscale';

async function png(width: number, height: number) {
  const data = await sharp({ create: { width, height, channels: 3, background: '#22aa66' } }).png().toBuffer();
  return new Blob([new Uint8Array(data)], { type: 'image/png' });
}

describe('POST /api/image/upscale', () => {
  it('enlarges by the requested factor', async () => {
    const res = await POST(formRequest(URL_, { file: [await png(120, 80), 'small.png'], scale: '3', format: 'png' }));
    expect(res.status).toBe(200);
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    expect([meta.width, meta.height]).toEqual([360, 240]);
  });

  it('refuses an upscale past the output limit', async () => {
    const res = await POST(formRequest(URL_, { file: [await png(3000, 100), 'wide.png'], scale: '4', format: 'png' }));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/smaller scale/);
  });

  it('rejects unsupported scale factors', async () => {
    const res = await POST(formRequest(URL_, { file: [await png(10, 10), 'x.png'], scale: '8', format: 'png' }));
    expect(res.status).toBe(400);
  });
});
