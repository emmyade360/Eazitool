import { describe, expect, it } from 'vitest';
import {
  clientDeltaToLocal,
  clientToLocal,
  displayRectToUser,
  displaySize,
  displayToUser,
  normalizeRotation,
  userToDisplay,
  type PdfBox,
} from './geometry';
import type { Rotation } from '../model/types';

const ROTATIONS: Rotation[] = [0, 90, 180, 270];
// Deliberately offset, non-square box: catches swapped axes and ignored origins.
const BOX: PdfBox = [20, 30, 620, 830];

/** A real page with that box and /Rotate, as pdf.js itself places it on screen. */
async function pdfjsViewport(rotation: Rotation) {
  const { PDFDocument, degrees } = await import('@cantoo/pdf-lib');
  const doc = await PDFDocument.create();
  const page = doc.addPage([700, 900]);
  page.setMediaBox(BOX[0], BOX[1], BOX[2] - BOX[0], BOX[3] - BOX[1]);
  page.setRotation(degrees(rotation));
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: await doc.save(), verbosity: 0 });
  const pdf = await task.promise;
  const viewport = (await pdf.getPage(1)).getViewport({ scale: 1 });
  await task.destroy();
  return viewport;
}

describe('displayToUser / userToDisplay', () => {
  it.each(ROTATIONS)('matches pdf.js viewport.convertToPdfPoint at rotation %i', async (rotation) => {
    const viewport = await pdfjsViewport(rotation);
    const { width, height } = displaySize(BOX, rotation);
    expect(viewport.width).toBeCloseTo(width);
    expect(viewport.height).toBeCloseTo(height);
    for (const [dx, dy] of [
      [0, 0],
      [width, 0],
      [0, height],
      [width, height],
      [123.5, 77.25],
    ]) {
      const [ex, ey] = viewport.convertToPdfPoint(dx, dy) as [number, number];
      const [ux, uy] = displayToUser(BOX, rotation, dx, dy);
      expect(ux).toBeCloseTo(ex, 6);
      expect(uy).toBeCloseTo(ey, 6);
    }
  });

  it.each(ROTATIONS)('round-trips at rotation %i', (rotation) => {
    const [ux, uy] = displayToUser(BOX, rotation, 41, 299);
    const [dx, dy] = userToDisplay(BOX, rotation, ux, uy);
    expect(dx).toBeCloseTo(41);
    expect(dy).toBeCloseTo(299);
  });

  it.each(ROTATIONS)('maps a display rectangle to a same-area user rectangle at rotation %i', (rotation) => {
    const r = displayRectToUser(BOX, rotation, { x: 10, y: 20, w: 100, h: 40 });
    expect(r.width * r.height).toBeCloseTo(4000);
    expect(r.x).toBeGreaterThanOrEqual(BOX[0]);
    expect(r.y).toBeGreaterThanOrEqual(BOX[1]);
  });
});

describe('normalizeRotation', () => {
  it('wraps negative and oversize angles onto 0/90/180/270', () => {
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(360)).toBe(0);
    expect(normalizeRotation(180)).toBe(180);
  });
});

describe('clientToLocal', () => {
  const w = 200;
  const h = 100;

  it('is a plain offset when the element is not rotated', () => {
    const outer = { left: 50, top: 60, width: w, height: h };
    expect(clientToLocal(50, 60, outer, 0, w, h)).toEqual([0, 0]);
    expect(clientToLocal(250, 160, outer, 0, w, h)).toEqual([200, 100]);
  });

  it('undoes a 90° clockwise CSS rotation', () => {
    // Rotated 90° cw, the 200×100 element occupies a 100×200 screen box; its
    // local top-left corner ends up at the screen top-right.
    const outer = { left: 0, top: 0, width: h, height: w };
    const [x, y] = clientToLocal(100, 0, outer, 90, w, h);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(0);
    const [x2, y2] = clientToLocal(0, 200, outer, 90, w, h);
    expect(x2).toBeCloseTo(200);
    expect(y2).toBeCloseTo(100);
  });

  it('undoes 180° and 270°', () => {
    const outer180 = { left: 0, top: 0, width: w, height: h };
    expect(clientToLocal(200, 100, outer180, 180, w, h).map(Math.round)).toEqual([0, 0]);
    const outer270 = { left: 0, top: 0, width: h, height: w };
    expect(clientToLocal(0, 200, outer270, 270, w, h).map(Math.round)).toEqual([0, 0]);
  });

  it('rotates drag deltas the same way', () => {
    expect(clientDeltaToLocal(10, 0, 0)).toEqual([10, 0]);
    expect(clientDeltaToLocal(0, 10, 90).map(Math.round)).toEqual([10, 0]);
    expect(clientDeltaToLocal(10, 0, 180).map((v) => Math.round(v) + 0)).toEqual([-10, 0]);
  });
});
