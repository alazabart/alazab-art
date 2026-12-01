import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { Size } from "@/lib/sign/coords";

interface Props {
  file: string | null;
  zoom?: number;
  /** Drawn on top of each page; positions inside are in screen pixels = PDF points × scale. */
  renderOverlay?: (page: number, scale: number, size: Size) => ReactNode;
  onLoaded?: (sizes: Size[]) => void;
}

function PdfCanvasPage({
  pdf,
  pageNumber,
  scale,
}: {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let activeTask: { cancel: () => void; promise: Promise<void> } | null = null;

    async function render() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const page: PDFPageProxy = await pdf.getPage(pageNumber);
      if (cancelled) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: scale * dpr });
      const cssViewport = page.getViewport({ scale });

      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      canvas.style.width = `${cssViewport.width}px`;
      canvas.style.height = `${cssViewport.height}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const task = page.render({ canvas, canvasContext: ctx, viewport });
      activeTask = task;
      try {
        await task.promise;
      } catch (err) {
        if (!cancelled && (err as { name?: string })?.name !== "RenderingCancelledException") {
          console.error(`[az-sign] PDF page ${pageNumber} render failed:`, err);
        }
      }
    }

    void render();
    return () => {
      cancelled = true;
      activeTask?.cancel();
    };
  }, [pdf, pageNumber, scale]);

  return <canvas ref={canvasRef} className="block" />;
}

export default function PdfPages({ file, zoom = 1, renderOverlay, onLoaded }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  const [wrapWidth, setWrapWidth] = useState(0);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [sizes, setSizes] = useState<Size[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWrapWidth(el.clientWidth));
    ro.observe(el);
    setWrapWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!file) {
      setPdfDoc(null);
      setSizes([]);
      setError(false);
      return;
    }

    let cancelled = false;
    let activeLoadingTask: { destroy: () => Promise<void> } | null = null;

    async function load() {
      setLoading(true);
      setError(false);
      try {
        const [pdfjs, workerMod] = await Promise.all([
          import("pdfjs-dist"),
          import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
        ]);
        pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;

        let source: { url: string } | { data: Uint8Array } = { url: file! };
        if (file!.startsWith("data:application/pdf;base64,")) {
          const b64 = file!.slice("data:application/pdf;base64,".length);
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          source = { data: bytes };
        }

        const loadingTask = pdfjs.getDocument(source);
        activeLoadingTask = loadingTask;
        const doc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }

        const out: Size[] = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const vp = page.getViewport({ scale: 1 });
          out.push({ width: vp.width, height: vp.height });
        }

        if (cancelled) return;
        setPdfDoc(doc);
        setSizes(out);
        onLoadedRef.current?.(out);
      } catch (err) {
        if (!cancelled) {
          console.error("[az-sign] PDF load failed:", err);
          setError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
      if (activeLoadingTask) {
        void activeLoadingTask.destroy();
      }
    };
  }, [file]);

  const widest = useMemo(() => sizes.reduce((m, s) => Math.max(m, s.width), 0), [sizes]);
  const fit = widest && wrapWidth ? Math.min(1.6, wrapWidth / widest) : 1;
  const scale = fit * zoom;

  if (!file) return null;

  return (
    <div ref={wrapRef} className="w-full overflow-x-auto" dir="ltr" data-testid="pdf-pages">
      {loading && (
        <p className="py-16 text-center text-sm text-muted-foreground" dir="rtl">
          جارٍ تحميل المستند…
        </p>
      )}
      {error && !loading && (
        <p className="py-16 text-center text-sm text-destructive" dir="rtl">
          تعذر عرض المستند.
        </p>
      )}
      {!loading &&
        !error &&
        pdfDoc &&
        sizes.map((size, i) => (
          <div
            key={i}
            data-page={i + 1}
            className="relative mx-auto mb-7 border border-border bg-white shadow-md"
            style={{ width: size.width * scale, height: size.height * scale }}
          >
            <PdfCanvasPage pdf={pdfDoc} pageNumber={i + 1} scale={scale} />
            <div className="absolute inset-0">{renderOverlay?.(i + 1, scale, size)}</div>
            <span className="absolute -bottom-5 left-0 text-[11px] text-muted-foreground">
              {i + 1} / {sizes.length}
            </span>
          </div>
        ))}
    </div>
  );
}
