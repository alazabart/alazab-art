// Turns what a party enters into PNG images. Arabic text is drawn by the browser
// (which shapes it correctly) and embedded in the PDF as an image.

export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const UI_FONT = '"IBM Plex Sans Arabic", system-ui, sans-serif';
const INK = "#0d1b33";
const isRtl = (s: string) => /[\u0590-\u08FF]/.test(s);

async function ensureFont(font: string, sample: string) {
  try {
    await document.fonts.load(`40px ${font}`, sample);
  } catch {
    /* fall back to system font */
  }
}

/** Renders one line of text, as large as fits, centred in a box of w×h PDF points. */
export async function textToPng(
  text: string,
  w: number,
  h: number,
  opts: { font?: string; color?: string; weight?: number } = {},
) {
  const font = opts.font ?? UI_FONT;
  await ensureFont(font, text);
  const k = 4;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(8, Math.round(w * k));
  canvas.height = Math.max(8, Math.round(h * k));
  const ctx = canvas.getContext("2d")!;
  ctx.direction = isRtl(text) ? "rtl" : "ltr";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.color ?? INK;
  let size = canvas.height * 0.62;
  const setFont = () => {
    ctx.font = `${opts.weight ?? 500} ${size}px ${font}`;
  };
  setFont();
  while (size > 8 && ctx.measureText(text).width > canvas.width * 0.94) {
    size *= 0.94;
    setFont();
  }
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  return canvas.toDataURL("image/png");
}

export const OFFICIAL_STAMPS = {
  approved: "/assets/aistudio/approval_17710fd7.png",
  rejected: "/assets/aistudio/rejection_9601a882.png",
} as const;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("تعذر قراءة الصورة"));
    img.src = url;
  });
}

/** Converts a local/public image URL to a transparent PNG data URL (max 800px long side). */
export async function imageUrlToPng(url: string, maxSide = 800): Promise<string> {
  const img = await loadImage(url);
  const s = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * s));
  canvas.height = Math.max(1, Math.round(img.height * s));
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

/** Official ALAZAB "APPROVED" stamp composited with the approver's name and date. */
export async function approvalPng(name: string, dateText: string, w: number, h: number) {
  await ensureFont(UI_FONT, "معتمد " + name);
  const k = 4;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * k);
  canvas.height = Math.round(h * k);
  const ctx = canvas.getContext("2d")!;
  const green = "#1b6e45";

  try {
    const stampImg = await loadImage(OFFICIAL_STAMPS.approved);
    const pad = Math.round(canvas.height * 0.05);
    const stampSize = Math.min(canvas.height - pad * 2, Math.round(canvas.width * 0.42));
    const stampX = canvas.width - stampSize - pad;
    const stampY = Math.round((canvas.height - stampSize) / 2);
    ctx.drawImage(stampImg, stampX, stampY, stampSize, stampSize);

    const textAreaW = Math.max(16, stampX - pad * 2);
    const textCenterX = pad + textAreaW / 2;
    ctx.fillStyle = green;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";

    let nameSize = canvas.height * 0.28;
    ctx.font = `700 ${nameSize}px ${UI_FONT}`;
    while (nameSize > 8 && ctx.measureText(name).width > textAreaW * 0.94) {
      nameSize *= 0.92;
      ctx.font = `700 ${nameSize}px ${UI_FONT}`;
    }
    ctx.fillText(name, textCenterX, canvas.height * 0.38);

    let dateSize = canvas.height * 0.2;
    ctx.font = `500 ${dateSize}px ${UI_FONT}`;
    while (dateSize > 8 && ctx.measureText(dateText).width > textAreaW * 0.94) {
      dateSize *= 0.92;
      ctx.font = `500 ${dateSize}px ${UI_FONT}`;
    }
    ctx.fillText(dateText, textCenterX, canvas.height * 0.68);
    return canvas.toDataURL("image/png");
  } catch {
    /* Fall back to vector-drawn badge if stamp image cannot be loaded */
  }

  const pad = canvas.height * 0.06;
  const r = canvas.height * 0.16;
  ctx.strokeStyle = green;
  ctx.lineWidth = canvas.height * 0.05;
  ctx.beginPath();
  ctx.roundRect(pad, pad, canvas.width - pad * 2, canvas.height - pad * 2, r);
  ctx.stroke();
  ctx.fillStyle = green;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.direction = "rtl";
  ctx.font = `700 ${canvas.height * 0.38}px ${UI_FONT}`;
  ctx.fillText("معتمد", canvas.width / 2, canvas.height * 0.36);
  let size = canvas.height * 0.2;
  const line = `${name} — ${dateText}`;
  ctx.font = `500 ${size}px ${UI_FONT}`;
  while (size > 8 && ctx.measureText(line).width > canvas.width * 0.86) {
    size *= 0.94;
    ctx.font = `500 ${size}px ${UI_FONT}`;
  }
  ctx.fillText(line, canvas.width / 2, canvas.height * 0.72);
  return canvas.toDataURL("image/png");
}

/** Crops transparent margins so the mark fills its field. */
export function trimCanvas(src: HTMLCanvasElement, padding = 8): HTMLCanvasElement | null {
  const ctx = src.getContext("2d")!;
  const { width, height } = src;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width,
    minY = height,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(width - 1, maxX + padding);
  maxY = Math.min(height - 1, maxY + padding);
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out
    .getContext("2d")!
    .drawImage(src, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** Typed name rendered as a signature in the chosen handwriting font. */
export async function typedSignaturePng(text: string, font: string) {
  await ensureFont(font, text);
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 300;
  const ctx = canvas.getContext("2d")!;
  ctx.direction = isRtl(text) ? "rtl" : "ltr";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#12284a";
  let size = 150;
  ctx.font = `${size}px ${font}`;
  while (size > 20 && ctx.measureText(text).width > 840) {
    size *= 0.94;
    ctx.font = `${size}px ${font}`;
  }
  ctx.fillText(text, 450, 150);
  return (trimCanvas(canvas) ?? canvas).toDataURL("image/png");
}

/** Any uploaded image → PNG (keeps transparency), at most 800px on its long side. */
export function imageFileToPng(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 800 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * s));
      canvas.height = Math.max(1, Math.round(img.height * s));
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("تعذر قراءة الصورة"));
    };
    img.src = url;
  });
}
