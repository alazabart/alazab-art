// Field positions are kept in PDF points relative to the original page,
// never in screen pixels, so they stay exact at any zoom or screen size.
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Size {
  width: number;
  height: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

export function screenToPdf(px: Rect, scale: number): Rect {
  return {
    x: round(px.x / scale),
    y: round(px.y / scale),
    width: round(px.width / scale),
    height: round(px.height / scale),
  };
}

export function pdfToScreen(rect: Rect, scale: number): Rect {
  return {
    x: rect.x * scale,
    y: rect.y * scale,
    width: rect.width * scale,
    height: rect.height * scale,
  };
}

export const MIN_FIELD_SIZE = 10;

/** Keeps a field fully inside its page. */
export function clampRect(rect: Rect, page: Size): Rect {
  const width = Math.min(Math.max(rect.width, MIN_FIELD_SIZE), page.width);
  const height = Math.min(Math.max(rect.height, MIN_FIELD_SIZE), page.height);
  const x = Math.min(Math.max(rect.x, 0), page.width - width);
  const y = Math.min(Math.max(rect.y, 0), page.height - height);
  return { x: round(x), y: round(y), width: round(width), height: round(height) };
}
