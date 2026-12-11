import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  MAX_OUTPUT_SIDE,
  clampQuality,
  outputSizeError,
  predictResizeOutput,
  type ResizeFit,
} from './server-limits';

describe('clampQuality', () => {
  it.each([
    [85, 85], [0, 1], [-20, 1], [100, 100], [9999, 100], [72.6, 73], [NaN, 90], [Infinity, 90],
  ])('%s → %s', (input, expected) => {
    expect(clampQuality(input, 90)).toBe(expected);
  });
});

describe('outputSizeError', () => {
  it('allows ordinary sizes', () => {
    expect(outputSizeError(1920, 1080)).toBeNull();
    expect(outputSizeError(MAX_OUTPUT_SIDE, 4000)).toBeNull();
  });

  it('rejects a side over the limit', () => {
    expect(outputSizeError(MAX_OUTPUT_SIDE + 1, 10)).toMatch(/too large/);
  });

  it('rejects too many total pixels even when each side is allowed', () => {
    expect(outputSizeError(9000, 9000)).toMatch(/megapixels/);
  });

  it('rejects invalid sizes', () => {
    expect(outputSizeError(0, 10)).not.toBeNull();
    expect(outputSizeError(NaN, 10)).not.toBeNull();
  });
});

describe('predictResizeOutput matches what sharp actually produces', () => {
  const source = { width: 640, height: 360 };
  const targets: Array<{ width?: number; height?: number }> = [
    { width: 300 },
    { height: 500 },
    { width: 300, height: 300 },
    { width: 1000, height: 200 },
    { width: 123, height: 457 },
  ];
  const fits: ResizeFit[] = ['contain', 'cover', 'fill', 'inside', 'outside'];

  for (const fit of fits) {
    for (const target of targets) {
      it(`${fit} ${JSON.stringify(target)}`, async () => {
        const input = await sharp({
          create: { ...source, channels: 3, background: '#3366cc' },
        }).png().toBuffer();
        const { info } = await sharp(input)
          .resize(target.width, target.height, { fit })
          .toBuffer({ resolveWithObject: true });
        expect(predictResizeOutput(source, target, fit)).toEqual({ width: info.width, height: info.height });
      });
    }
  }
});
