import type { Rect, Size } from "./coords";

export interface PdfBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlacedRect extends Rect {
  rotate: 0 | 90 | 180 | 270;
}

const round = (n: number) => Math.round(n * 100) / 100;

export function normalizeRotation(angle: number): 0 | 90 | 180 | 270 {
  const norm = ((Math.round(angle) % 360) + 360) % 360;
  if (norm === 90 || norm === 180 || norm === 270) return norm;
  return 0;
}

/** Displayed page dimensions in PDF points after applying page rotation. */
export function displaySize(box: PdfBox, rotation: number): Size {
  const rot = normalizeRotation(rotation);
  if (rot === 90 || rot === 270) {
    return { width: box.height, height: box.width };
  }
  return { width: box.width, height: box.height };
}

/** Converts a single point from displayed top-left coordinates to PDF user-space coordinates. */
export function toUser(
  dx: number,
  dy: number,
  box: PdfBox,
  rotation: number,
): { x: number; y: number } {
  const rot = normalizeRotation(rotation);
  if (rot === 90) {
    return { x: round(box.x + dy), y: round(box.y + dx) };
  }
  if (rot === 180) {
    return { x: round(box.x + box.width - dx), y: round(box.y + dy) };
  }
  if (rot === 270) {
    return { x: round(box.x + box.width - dy), y: round(box.y + box.height - dx) };
  }
  return { x: round(box.x + dx), y: round(box.y + box.height - dy) };
}

/** Returns the axis-aligned bounding box of a displayed rect in PDF user space. */
export function userRect(rect: Rect, box: PdfBox, rotation: number): Rect {
  const p1 = toUser(rect.x, rect.y, box, rotation);
  const p2 = toUser(rect.x + rect.width, rect.y + rect.height, box, rotation);
  const minX = Math.min(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxX = Math.max(p1.x, p2.x);
  const maxY = Math.max(p1.y, p2.y);
  return {
    x: round(minX),
    y: round(minY),
    width: round(maxX - minX),
    height: round(maxY - minY),
  };
}

/**
 * Computes the origin (x, y), dimensions, and counter-clockwise rotation angle
 * needed by pdf-lib's drawImage / drawText so a displayed rect lands in the exact
 * visual spot on both upright and rotated pages.
 */
export function placeRect(rect: Rect, box: PdfBox, rotation: number): PlacedRect {
  const rot = normalizeRotation(rotation);
  // Displayed bottom-left corner of the rect becomes the local origin (0, 0) for pdf-lib drawing.
  const origin = toUser(rect.x, rect.y + rect.height, box, rot);
  return {
    x: origin.x,
    y: origin.y,
    width: round(rect.width),
    height: round(rect.height),
    rotate: rot,
  };
}

/** Fits an image of size imgW × imgH inside a target rect while preserving aspect ratio. */
export function fitInside(rect: Rect, imgW: number, imgH: number): Rect {
  if (imgW <= 0 || imgH <= 0) return { ...rect };
  const scale = Math.min(rect.width / imgW, rect.height / imgH);
  const width = round(imgW * scale);
  const height = round(imgH * scale);
  return {
    x: round(rect.x + (rect.width - width) / 2),
    y: round(rect.y + (rect.height - height) / 2),
    width,
    height,
  };
}
