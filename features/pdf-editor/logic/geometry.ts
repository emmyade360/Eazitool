import type { Rotation } from '../model/types';

/** A page's visible box in PDF user space: [x0, y0, x1, y1]. */
export type PdfBox = [number, number, number, number];

export function normalizeRotation(angle: number): Rotation {
  const r = (((Math.round(angle / 90) * 90) % 360) + 360) % 360;
  return r as Rotation;
}

/** Width/height of a box once displayed with the given rotation. */
export function displaySize(box: PdfBox, rotation: Rotation): { width: number; height: number } {
  const w = box[2] - box[0];
  const h = box[3] - box[1];
  return rotation % 180 === 0 ? { width: w, height: h } : { width: h, height: w };
}

/**
 * Display point (top-left origin, y down, in points, page shown with its
 * /Rotate) → PDF user-space point. Matches pdf.js viewport.convertToPdfPoint
 * at scale 1.
 */
export function displayToUser(box: PdfBox, rotation: Rotation, dx: number, dy: number): [number, number] {
  const [x0, y0, x1, y1] = box;
  switch (rotation) {
    case 0:
      return [x0 + dx, y1 - dy];
    case 90:
      return [x0 + dy, y0 + dx];
    case 180:
      return [x1 - dx, y0 + dy];
    case 270:
      return [x1 - dy, y1 - dx];
  }
}

export function userToDisplay(box: PdfBox, rotation: Rotation, ux: number, uy: number): [number, number] {
  const [x0, y0, x1, y1] = box;
  switch (rotation) {
    case 0:
      return [ux - x0, y1 - uy];
    case 90:
      return [uy - y0, ux - x0];
    case 180:
      return [x1 - ux, uy - y0];
    case 270:
      return [y1 - uy, x1 - ux];
  }
}

/** Axis-aligned display rectangle → user-space rectangle (x, y = bottom-left). */
export function displayRectToUser(
  box: PdfBox,
  rotation: Rotation,
  rect: { x: number; y: number; w: number; h: number },
): { x: number; y: number; width: number; height: number } {
  const [ax, ay] = displayToUser(box, rotation, rect.x, rect.y);
  const [bx, by] = displayToUser(box, rotation, rect.x + rect.w, rect.y + rect.h);
  return {
    x: Math.min(ax, bx),
    y: Math.min(ay, by),
    width: Math.abs(bx - ax),
    height: Math.abs(by - ay),
  };
}

/**
 * Screen point → unrotated local point of an element that is CSS-rotated by
 * `rotation` degrees clockwise about its centre. `outer` is the element's
 * on-screen bounding box; `w`/`h` its own (unrotated) size in px.
 */
export function clientToLocal(
  clientX: number,
  clientY: number,
  outer: { left: number; top: number; width: number; height: number },
  rotation: Rotation,
  w: number,
  h: number,
): [number, number] {
  const vx = clientX - (outer.left + outer.width / 2);
  const vy = clientY - (outer.top + outer.height / 2);
  const t = (rotation * Math.PI) / 180;
  const cos = Math.round(Math.cos(t));
  const sin = Math.round(Math.sin(t));
  const x = vx * cos + vy * sin;
  const y = -vx * sin + vy * cos;
  return [x + w / 2, y + h / 2];
}

/** Screen-space drag delta → local delta inside a rotated element. */
export function clientDeltaToLocal(dx: number, dy: number, rotation: Rotation): [number, number] {
  const t = (rotation * Math.PI) / 180;
  const cos = Math.round(Math.cos(t));
  const sin = Math.round(Math.sin(t));
  return [dx * cos + dy * sin, -dx * sin + dy * cos];
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
