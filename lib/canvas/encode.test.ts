import { describe, expect, it } from 'vitest';
import { dataUrlToBlob } from './encode';

describe('dataUrlToBlob', () => {
  it('decodes base64 data URLs byte for byte', async () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0x10]);
    const url = `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`;
    const blob = dataUrlToBlob(url);
    expect(blob.type).toBe('image/png');
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
  });

  it('decodes plain (URL-encoded) data URLs', async () => {
    const blob = dataUrlToBlob('data:text/plain,hello%20world');
    expect(await blob.text()).toBe('hello world');
  });

  it('rejects anything that is not a data URL', () => {
    expect(() => dataUrlToBlob('blob:http://x/1')).toThrow();
  });
});
