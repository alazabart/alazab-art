import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import type { Size } from "@/lib/sign/coords";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.js", import.meta.url).toString();

interface Props {
  file: string | null;
  zoom?: number;
  /** Drawn on top of each page; positions inside are in screen pixels = PDF points × scale. */
  renderOverlay?: (page: number, scale: number, size: Size) => ReactNode;
  onLoaded?: (sizes: Size[]) => void;
}

export default function PdfPages({ file, zoom = 1, renderOverlay, onLoaded }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [wrapWidth, setWrapWidth] = useState(0);
  const [sizes, setSizes] = useState<Size[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWrapWidth(el.clientWidth));
    ro.observe(el);
    setWrapWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const widest = useMemo(() => sizes.reduce((m, s) => Math.max(m, s.width), 0), [sizes]);
  const fit = widest && wrapWidth ? Math.min(1.6, wrapWidth / widest) : 1;
  const scale = fit * zoom;

  if (!file) return null;

  return (
    <div ref={wrapRef} className="w-full overflow-x-auto" dir="ltr" data-testid="pdf-pages">
      <Document
        file={file}
        loading={<p className="py-16 text-center text-sm text-muted-foreground" dir="rtl">جارٍ تحميل المستند…</p>}
        error={<p className="py-16 text-center text-sm text-destructive" dir="rtl">تعذر عرض المستند.</p>}
        onLoadError={() => setError(true)}
        onLoadSuccess={async (pdf) => {
          const out: Size[] = [];
          for (let i = 1; i <= pdf.numPages; i++) {
            const vp = (await pdf.getPage(i)).getViewport({ scale: 1 });
            out.push({ width: vp.width, height: vp.height });
          }
          setSizes(out);
          onLoaded?.(out);
        }}
      >
        {!error && sizes.map((size, i) => (
          <div
            key={i}
            data-page={i + 1}
            className="relative mx-auto mb-6 border border-border bg-white shadow-md"
            style={{ width: size.width * scale, height: size.height * scale }}
          >
            <Page pageNumber={i + 1} scale={scale} renderAnnotationLayer={false} renderTextLayer={false} loading={null} />
            <div className="absolute inset-0">{renderOverlay?.(i + 1, scale, size)}</div>
            <span className="absolute -bottom-5 left-0 text-[11px] text-muted-foreground">{i + 1} / {sizes.length}</span>
          </div>
        ))}
      </Document>
    </div>
  );
}
