import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDropzone } from "react-dropzone";
import { useQueryClient } from "@tanstack/react-query";
import { PDFDocument } from "pdf-lib";
import { FileText, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { sha256Hex } from "@/lib/sign/render";
import { cn } from "@/lib/utils";

const MAX_BYTES = 25 * 1024 * 1024;

export default function NewDocument() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    multiple: false,
    maxSize: MAX_BYTES,
    onDropAccepted: ([f]) => {
      setFile(f);
      if (!title) setTitle(f.name.replace(/\.pdf$/i, ""));
    },
    onDropRejected: () => toast.error("الملف يجب أن يكون PDF بحجم لا يتجاوز 25 ميجابايت"),
  });

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !user) return;
    if (!title.trim()) return toast.error("اكتب عنوان المستند");
    setBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      let pageCount: number;
      try {
        pageCount = (await PDFDocument.load(bytes)).getPageCount();
      } catch {
        throw new Error("تعذر قراءة الملف. تأكد أنه PDF سليم وغير محمي بكلمة مرور.");
      }
      const id = crypto.randomUUID();
      const path = `${user.id}/${id}/original.pdf`;
      const up = await supabase.storage.from("sign-documents").upload(path, file, { contentType: "application/pdf", upsert: false });
      if (up.error) throw new Error("تعذر رفع الملف: " + up.error.message);
      const { error } = await supabase.from("sign_documents").insert({
        id, title: title.trim(), owner_id: user.id, doc_no: "", verify_code: "",
        original_path: path, original_sha256: await sha256Hex(bytes), original_name: file.name,
        page_count: pageCount, source: "upload", last_actor: profile?.full_name || user.email,
      });
      if (error) throw new Error(error.message);
      qc.invalidateQueries({ queryKey: ["sign-documents"] });
      navigate(`/documents/${id}/edit`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر إنشاء المستند");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">مستند جديد</h1>
        <p className="text-sm text-muted-foreground">ارفع ملف PDF، ثم حدد الأطراف ومواضع التوقيع في الخطوة التالية.</p>
      </div>
      <form onSubmit={create} className="space-y-5 rounded-lg border bg-card p-6">
        <div
          {...getRootProps()}
          className={cn("flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-10 text-center transition-colors", isDragActive ? "border-accent bg-accent/10" : "border-input hover:border-primary/50")}
        >
          <input {...getInputProps()} aria-label="ملف PDF" />
          {file ? (
            <>
              <FileText className="h-10 w-10 text-primary" />
              <p className="font-medium" dir="auto">{file.name}</p>
              <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} ميجابايت · اضغط لاختيار ملف آخر</p>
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
          <Label htmlFor="title">عنوان المستند</Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="مثال: عقد توريد – مشروع الواحة" />
        </div>
        <Button type="submit" disabled={!file || busy} className="w-full">{busy ? "جارٍ الرفع…" : "متابعة إلى إعداد الحقول"}</Button>
      </form>
    </div>
  );
}
