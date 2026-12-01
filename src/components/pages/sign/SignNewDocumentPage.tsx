import { useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { PDFDocument } from "pdf-lib";
import { ArrowRight, FileText, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createSignDocumentFn } from "@/lib/sign/sign.functions";
import { cn } from "@/lib/utils";

const MAX_BYTES = 25 * 1024 * 1024;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === "string" ? reader.result : "";
      const comma = res.indexOf(",");
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error("تعذر قراءة الملف"));
    reader.readAsDataURL(file);
  });
}

export function SignNewDocumentPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const acceptFile = (candidate?: File | null) => {
    if (!candidate) return;
    const isPdf =
      candidate.type === "application/pdf" || candidate.name.toLowerCase().endsWith(".pdf");
    if (!isPdf || candidate.size > MAX_BYTES) {
      toast.error("الملف يجب أن يكون PDF بحجم لا يتجاوز 25 ميجابايت");
      return;
    }
    setFile(candidate);
    if (!title.trim()) {
      setTitle(candidate.name.replace(/\.pdf$/i, ""));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    if (!title.trim()) {
      toast.error("اكتب عنوان المستند");
      return;
    }
    setBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      try {
        await PDFDocument.load(bytes);
      } catch {
        throw new Error("تعذر قراءة الملف. تأكد أنه PDF سليم وغير محمي بكلمة مرور.");
      }

      const pdfBase64 = await fileToBase64(file);
      const created = await createSignDocumentFn({
        data: {
          title: title.trim(),
          originalName: file.name,
          pdfBase64,
        },
      });

      await qc.invalidateQueries({ queryKey: ["sign-documents"] });
      toast.success(`تم إنشاء المستند (${created.doc_no})`);
      void navigate({ to: "/files/sign/$docId/edit", params: { docId: created.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر إنشاء المستند");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">مستند توقيع جديد</h1>
          <p className="text-sm text-muted-foreground">
            ارفع ملف PDF، ثم حدد الأطراف ومواضع التوقيع والختم في الخطوة التالية.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to="/files/sign">
            <ArrowRight className="me-1 h-4 w-4" />
            العودة
          </Link>
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border bg-card p-6">
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            acceptFile(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-10 text-center transition-colors",
            dragging
              ? "border-accent bg-accent/10"
              : "border-input hover:border-primary/50 hover:bg-muted/30",
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            aria-label="ملف PDF"
            onChange={(e) => acceptFile(e.target.files?.[0])}
          />
          {file ? (
            <>
              <FileText className="h-10 w-10 text-primary" />
              <p className="font-medium" dir="auto">
                {file.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {(file.size / 1024 / 1024).toFixed(2)} ميجابايت · اضغط لاختيار ملف آخر
              </p>
            </>
          ) : (
            <>
              <UploadCloud className="h-10 w-10 text-muted-foreground" />
              <p className="font-medium">اسحب ملف PDF هنا أو اضغط للاختيار</p>
              <p className="text-xs text-muted-foreground">حتى 25 ميجابايت</p>
            </>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sign-doc-title">عنوان المستند</Label>
          <Input
            id="sign-doc-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            placeholder="مثال: عقد توريد – مشروع الواحة"
          />
        </div>

        <Button type="submit" disabled={!file || busy} className="w-full">
          {busy ? "جارٍ الرفع والتحقق من PDF…" : "متابعة إلى إعداد الحقول"}
        </Button>
      </form>
    </div>
  );
}

export default SignNewDocumentPage;
