import { describe, expect, it } from "vitest";
import { clampRect, pdfToScreen, screenToPdf } from "./coords";
import { displaySize, fitInside, placeRect, toUser, userRect } from "./geometry";

const A4 = { x: 0, y: 0, width: 595, height: 842 };

describe("field coordinates", () => {
  it("stores the same PDF position whatever the zoom level", () => {
    const at100 = screenToPdf({ x: 100, y: 200, width: 160, height: 50 }, 1);
    const at150 = screenToPdf({ x: 150, y: 300, width: 240, height: 75 }, 1.5);
    const onPhone = screenToPdf({ x: 55, y: 110, width: 88, height: 27.5 }, 0.55);
    expect(at150).toEqual(at100);
    expect(onPhone).toEqual(at100);
    expect(pdfToScreen(at100, 2)).toEqual({ x: 200, y: 400, width: 320, height: 100 });
  });

  it("keeps a field inside the page", () => {
    expect(clampRect({ x: 500, y: 830, width: 160, height: 50 }, A4)).toEqual({
      x: 435,
      y: 792,
      width: 160,
      height: 50,
    });
    expect(clampRect({ x: -20, y: -5, width: 2, height: 2 }, A4)).toEqual({
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    });
  });

  it("flips the vertical axis for an upright page", () => {
    expect(placeRect({ x: 100, y: 50, width: 120, height: 40 }, A4, 0)).toEqual({
      x: 100,
      y: 752,
      width: 120,
      height: 40,
      rotate: 0,
    });
  });

  it("accounts for a page whose box does not start at zero", () => {
    const box = { x: 10, y: 20, width: 595, height: 842 };
    expect(placeRect({ x: 100, y: 50, width: 120, height: 40 }, box, 0)).toMatchObject({
      x: 110,
      y: 772,
    });
  });

  it("places fields correctly on rotated pages", () => {
    expect(displaySize(A4, 90)).toEqual({ width: 842, height: 595 });
    expect(placeRect({ x: 100, y: 50, width: 120, height: 40 }, A4, 90)).toEqual({
      x: 90,
      y: 100,
      width: 120,
      height: 40,
      rotate: 90,
    });
    expect(placeRect({ x: 100, y: 50, width: 120, height: 40 }, A4, 180)).toEqual({
      x: 495,
      y: 90,
      width: 120,
      height: 40,
      rotate: 180,
    });
    expect(placeRect({ x: 100, y: 50, width: 120, height: 40 }, A4, 270)).toEqual({
      x: 505,
      y: 742,
      width: 120,
      height: 40,
      rotate: 270,
    });
    // displayed top-left corner of a 90° page is the PDF's own bottom-left corner
    expect(toUser(0, 0, A4, 90)).toEqual({ x: 0, y: 0 });
    expect(userRect({ x: 100, y: 50, width: 120, height: 40 }, A4, 90)).toEqual({
      x: 50,
      y: 100,
      width: 40,
      height: 120,
    });
  });

  it("fits an image inside its field without stretching", () => {
    expect(fitInside({ x: 0, y: 0, width: 200, height: 50 }, 100, 100)).toEqual({
      x: 75,
      y: 0,
      width: 50,
      height: 50,
    });
  });
});
