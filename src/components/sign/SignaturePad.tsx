import { useRef, useState } from "react";
import { BadgeCheck, Eraser, Loader2, PenLine, Stamp, Type, Upload, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  OFFICIAL_STAMPS,
  imageFileToPng,
  imageUrlToPng,
  trimCanvas,
  typedSignaturePng,
} from "@/lib/sign/render";
import { cn } from "@/lib/utils";

const FONTS = [
  { name: "رقعة", css: '"Aref Ruqaa", serif' },
  { name: "كوفي", css: '"Reem Kufi", sans-serif' },
  { name: "لاتيني", css: '"Dancing Script", cursive' },
];

const OFFICIAL_STAMP_OPTIONS = [
  {
    id: "approved" as const,
    label: "ختم الاعتماد",
    sublabel: "APPROVED · 577219804",
    src: OFFICIAL_STAMPS.approved,
  },
  {
    id: "rejected" as const,
    label: "ختم الرفض",
    sublabel: "REJECTION · 577219804",
    src: OFFICIAL_STAMPS.rejected,
  },
];

interface Props {
  kind: "signature" | "initials" | "stamp";
  defaultName?: string;
  saved?: string | null;
  companyStamp?: string | null;
  onDone: (png: string) => void;
}

/** Produces a visual mark (PNG). It is not a certificate-based digital signature. */
export default function SignaturePad({
  kind,
  defaultName = "",
  saved,
  companyStamp,
  onDone,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const [typed, setTyped] = useState(defaultName);
  const [font, setFont] = useState(FONTS[0]!.css);
  const [uploaded, setUploaded] = useState<string | null>(null);
  const [selectedOfficial, setSelectedOfficial] = useState<"approved" | "rejected">("approved");
  const [applyingOfficial, setApplyingOfficial] = useState(false);
  const isStamp = kind === "stamp";
  const initialTab = isStamp ? (companyStamp ? "company" : "official") : saved ? "saved" : "draw";

  const applyOfficialStamp = async (id: "approved" | "rejected" = selectedOfficial) => {
    setApplyingOfficial(true);
    try {
      const png = await imageUrlToPng(OFFICIAL_STAMPS[id]);
      onDone(png);
    } catch {
      toast.error("تعذر تجهيز الختم الرسمي");
    } finally {
      setApplyingOfficial(false);
    }
  };

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * c.width) / r.width,
      y: ((e.clientY - r.top) * c.height) / r.height,
    };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !last.current) return;
    const p = point(e);
    const ctx = canvasRef.current!.getContext("2d")!;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#12284a";
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
    setHasInk(true);
  };
  const up = () => {
    drawing.current = false;
    last.current = null;
  };
  const clear = () => {
    const c = canvasRef.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setHasInk(false);
  };

  const useDrawn = () => {
    const trimmed = trimCanvas(canvasRef.current!);
    if (!trimmed) {
      toast.error("ارسم توقيعك أولاً");
      return;
    }
    onDone(trimmed.toDataURL("image/png"));
  };
  const useTyped = async () => {
    if (!typed.trim()) {
      toast.error("اكتب الاسم أولاً");
      return;
    }
    onDone(await typedSignaturePng(typed.trim(), font));
  };
  const onFile = async (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      toast.error("ارفع صورة PNG أو JPG");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error("حجم الصورة أكبر من 4 ميجابايت");
      return;
    }
    try {
      setUploaded(await imageFileToPng(file));
    } catch {
      toast.error("تعذر قراءة الصورة");
    }
  };

  return (
    <Tabs defaultValue={initialTab} className="w-full">
      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
        {!isStamp && saved && (
          <TabsTrigger value="saved">
            <UserCheck className="ms-0 me-1 h-4 w-4" />
            المحفوظ
          </TabsTrigger>
        )}
        {isStamp && companyStamp && (
          <TabsTrigger value="company">
            <Stamp className="me-1 h-4 w-4" />
            ختم الشركة
          </TabsTrigger>
        )}
        {isStamp && (
          <TabsTrigger value="official">
            <BadgeCheck className="me-1 h-4 w-4" />
            أختام العزب
          </TabsTrigger>
        )}
        {!isStamp && (
          <TabsTrigger value="draw">
            <PenLine className="me-1 h-4 w-4" />
            رسم
          </TabsTrigger>
        )}
        {!isStamp && (
          <TabsTrigger value="type">
            <Type className="me-1 h-4 w-4" />
            كتابة
          </TabsTrigger>
        )}
        <TabsTrigger value="upload">
          <Upload className="me-1 h-4 w-4" />
          رفع صورة
        </TabsTrigger>
      </TabsList>

      {!isStamp && saved && (
        <TabsContent value="saved" className="space-y-3">
          <div className="flex h-40 items-center justify-center rounded-md border bg-card p-3">
            <img
              src={saved}
              alt="التوقيع المحفوظ"
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <Button className="w-full" onClick={() => onDone(saved)}>
            استخدام التوقيع المحفوظ
          </Button>
        </TabsContent>
      )}

      {isStamp && companyStamp && (
        <TabsContent value="company" className="space-y-3">
          <div className="flex h-44 items-center justify-center rounded-md border bg-card p-3">
            <img
              src={companyStamp}
              alt="ختم الشركة المعتمد"
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <Button className="w-full" onClick={() => onDone(companyStamp)}>
            استخدام ختم الشركة المعتمد
          </Button>
        </TabsContent>
      )}

      {isStamp && (
        <TabsContent value="official" className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {OFFICIAL_STAMP_OPTIONS.map((opt) => {
              const active = selectedOfficial === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedOfficial(opt.id)}
                  onDoubleClick={() => void applyOfficialStamp(opt.id)}
                  aria-pressed={active}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-lg border bg-card p-3 text-center transition-colors",
                    active
                      ? "border-primary ring-2 ring-primary/30"
                      : "border-border hover:border-primary/50",
                  )}
                >
                  <img src={opt.src} alt={opt.label} className="h-28 w-28 object-contain" />
                  <div>
                    <div className="text-sm font-semibold">{opt.label}</div>
                    <div className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                      {opt.sublabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <Button
            className="w-full"
            disabled={applyingOfficial}
            onClick={() => void applyOfficialStamp(selectedOfficial)}
          >
            {applyingOfficial && <Loader2 className="me-1 h-4 w-4 animate-spin" />}
            اعتماد {selectedOfficial === "approved" ? "ختم الاعتماد الرسمي" : "ختم الرفض الرسمي"}
          </Button>
        </TabsContent>
      )}

      {!isStamp && (
        <TabsContent value="draw" className="space-y-3">
          <canvas
            ref={canvasRef}
            width={900}
            height={320}
            aria-label="لوحة رسم التوقيع"
            className="h-44 w-full touch-none rounded-md border border-dashed border-input bg-card"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          />
          <div className="flex gap-2">
            <Button variant="outline" onClick={clear} disabled={!hasInk}>
              <Eraser className="me-1 h-4 w-4" />
              مسح
            </Button>
            <Button className="flex-1" onClick={useDrawn} disabled={!hasInk}>
              اعتماد الرسم
            </Button>
          </div>
        </TabsContent>
      )}

      {!isStamp && (
        <TabsContent value="type" className="space-y-3">
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="اكتب اسمك"
            maxLength={60}
            aria-label="الاسم"
          />
          <div className="grid grid-cols-3 gap-2">
            {FONTS.map((f) => (
              <button
                key={f.css}
                type="button"
                onClick={() => setFont(f.css)}
                className={cn(
                  "flex h-20 items-center justify-center overflow-hidden rounded-md border bg-card px-2 text-2xl",
                  font === f.css ? "border-accent ring-2 ring-accent/40" : "border-border",
                )}
                style={{ fontFamily: f.css }}
                aria-label={`خط ${f.name}`}
                aria-pressed={font === f.css}
              >
                <span className="truncate">{typed || f.name}</span>
              </button>
            ))}
          </div>
          <Button className="w-full" onClick={useTyped}>
            اعتماد الاسم كتوقيع
          </Button>
        </TabsContent>
      )}

      <TabsContent value="upload" className="space-y-3">
        <label className="flex h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-input bg-card p-3 text-sm text-muted-foreground">
          {uploaded ? (
            <img
              src={uploaded}
              alt="الصورة المرفوعة"
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <>
              <Upload className="h-6 w-6" />
              <span>{isStamp ? "ارفع صورة الختم" : "ارفع صورة التوقيع"} (PNG بخلفية شفافة)</span>
            </>
          )}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
        <Button
          className="w-full"
          disabled={!uploaded}
          onClick={() => uploaded && onDone(uploaded)}
        >
          اعتماد الصورة
        </Button>
      </TabsContent>
    </Tabs>
  );
}
