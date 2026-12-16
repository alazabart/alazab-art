import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileSearch, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Brand } from "@/components/sign/Brand";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { OFFICIAL_STAMPS, sha256Hex } from "@/lib/sign/render";
import { verifyPublicDocumentFn } from "@/lib/sign/sign.functions";
import { ROLE_LABEL, STATUS_LABEL, fmtDateTime } from "@/lib/sign/types";

export function SignVerifyPage({ code }: { code?: string | undefined }) {
  const navigate = useNavigate();
  const [input, setInput] = useState(code ?? "");
  const [fileHash, setFileHash] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");

  const byCode = useQuery({
    queryKey: ["sign-verify", code],
    enabled: Boolean(code),
    queryFn: () => verifyPublicDocumentFn({ data: { code: code! } }),
    retry: false,
  });

  const byFile = useQuery({
    queryKey: ["sign-verify-file", fileHash],
    enabled: Boolean(fileHash) && !code,
    queryFn: () => verifyPublicDocumentFn({ data: { sha256: fileHash! } }),
    retry: false,
  });

  const result = code ? byCode.data : byFile.data;
  const loading = byCode.isFetching || byFile.isFetching;
  const failed = byCode.error || byFile.error;
  const issued = result?.found && (result.status === "completed" || result.status === "archived");
  const fileMatches = fileHash && result?.final_sha256 ? fileHash === result.final_sha256 : null;

  const onFile = async (f?: File) => {
    if (!f) return;
    setFileName(f.name);
    setFileHash(await sha256Hex(await f.arrayBuffer()));
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link to="/" aria-label="العزب ارت — ALAZAB ART">
            <Brand />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild>
              <Link to="/files/sign">لوحة التوقيعات</Link>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold">التحقق من مستند</h1>
          <p className="text-sm text-muted-foreground">
            أدخل رمز التحقق المطبوع على المستند، أو ارفع ملف PDF لمطابقة بصمته بالنسخة المسجلة.
          </p>
        </div>

        <div className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const c = input.trim().toUpperCase();
              if (c) void navigate({ to: "/verify/$code", params: { code: c } });
            }}
          >
            <Label htmlFor="code">رمز التحقق</Label>
            <div className="flex gap-2">
              <Input
                id="code"
                dir="ltr"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="A1B2C3D4E5F6"
                maxLength={40}
              />
              <Button type="submit">تحقق</Button>
            </div>
          </form>
          <div className="space-y-2">
            <Label htmlFor="file">ملف PDF</Label>
            <Input
              id="file"
              type="file"
              accept="application/pdf"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
            {fileHash && (
              <p className="break-all font-mono text-[11px] text-muted-foreground" dir="ltr">
                {fileHash}
              </p>
            )}
          </div>
        </div>

        {loading && <p className="text-center text-sm text-muted-foreground">جارٍ التحقق…</p>}
        {failed && !loading && (
          <p className="text-center text-sm text-destructive">تعذر إتمام التحقق، حاول مرة أخرى.</p>
        )}

        {!loading && result && !result.found && (
          <div
            role="status"
            className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-5"
          >
            <ShieldX className="h-6 w-6 shrink-0 text-destructive" />
            <div>
              <p className="font-semibold text-destructive">
                {code ? "لا يوجد مستند بهذا الرمز" : "هذا الملف لا يطابق أي نسخة نهائية مسجلة"}
              </p>
              {!code && (
                <p className="mt-1 text-sm">
                  قد يكون الملف عُدّل بعد التوقيع، أو ليس النسخة النهائية الصادرة من AZ-SIGN (
                  {fileName}).
                </p>
              )}
            </div>
          </div>
        )}

        {!loading && result?.found && (
          <div className="space-y-4">
            {result.status === "revoked" ? (
              <div
                role="status"
                className="flex items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/10 p-5"
              >
                <div className="flex gap-3">
                  <ShieldX className="h-6 w-6 shrink-0 text-destructive" />
                  <div>
                    <p className="font-semibold text-destructive">هذا المستند مُبطل</p>
                    {result.revoked_reason && (
                      <p className="mt-1 text-sm">السبب: {result.revoked_reason}</p>
                    )}
                  </div>
                </div>
                <img
                  src={OFFICIAL_STAMPS.rejected}
                  alt="مُبطل — REJECTION"
                  className="h-16 w-16 shrink-0 -rotate-6 object-contain"
                />
              </div>
            ) : issued ? (
              <div
                role="status"
                className="flex items-center justify-between gap-4 rounded-xl border border-success/30 bg-success/10 p-5"
              >
                <div className="flex gap-3">
                  <ShieldCheck className="h-6 w-6 shrink-0 text-success" />
                  <div>
                    <p className="font-semibold text-success">
                      مستند صادر من AZ-SIGN ومكتمل التوقيع
                    </p>
                    <p className="mt-1 text-sm">اكتمل في {fmtDateTime(result.completed_at)}</p>
                  </div>
                </div>
                <img
                  src={OFFICIAL_STAMPS.approved}
                  alt="معتمد — APPROVED"
                  className="h-16 w-16 shrink-0 -rotate-6 object-contain"
                />
              </div>
            ) : (
              <div
                role="status"
                className="flex items-center justify-between gap-4 rounded-xl border border-warning/40 bg-warning/10 p-5"
              >
                <div className="flex gap-3">
                  <ShieldAlert className="h-6 w-6 shrink-0 text-warning" />
                  <p className="font-semibold text-warning">
                    المستند مسجل لكنه غير مكتمل ({STATUS_LABEL[result.status!]})
                  </p>
                </div>
                {result.status === "declined" && (
                  <img
                    src={OFFICIAL_STAMPS.rejected}
                    alt="مرفوض — REJECTION"
                    className="h-16 w-16 shrink-0 -rotate-6 object-contain"
                  />
                )}
              </div>
            )}

            {fileMatches !== null && (
              <div
                role="status"
                className={`flex gap-3 rounded-xl border p-5 ${fileMatches ? "border-success/30 bg-success/10" : "border-destructive/30 bg-destructive/10"}`}
              >
                <FileSearch
                  className={`h-6 w-6 shrink-0 ${fileMatches ? "text-success" : "text-destructive"}`}
                />
                <p className={`font-semibold ${fileMatches ? "text-success" : "text-destructive"}`}>
                  {fileMatches
                    ? "الملف المرفوع مطابق تماماً للنسخة النهائية المسجلة"
                    : "الملف المرفوع لا يطابق النسخة النهائية المسجلة — قد يكون عُدّل"}
                </p>
              </div>
            )}

            <div className="rounded-xl border bg-card p-5 text-sm">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">رقم المستند</dt>
                  <dd dir="ltr" className="text-start font-medium">
                    {result.doc_no}
                  </dd>
                </div>
                {result.title && (
                  <div>
                    <dt className="text-xs text-muted-foreground">العنوان</dt>
                    <dd dir="auto" className="font-medium">
                      {result.title}
                    </dd>
                  </div>
                )}
                {result.final_sha256 && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted-foreground">
                      بصمة النسخة النهائية (SHA-256)
                    </dt>
                    <dd className="break-all font-mono text-xs" dir="ltr">
                      {result.final_sha256}
                    </dd>
                  </div>
                )}
              </dl>
              {Boolean(result.signers?.length) && (
                <>
                  <h2 className="mb-2 mt-5 font-semibold">الموقّعون</h2>
                  <ul className="divide-y rounded-md border">
                    {result.signers!.map((p, i) => (
                      <li key={i} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                        <span dir="auto">
                          {p.name}{" "}
                          <span className="text-xs text-muted-foreground">
                            · {ROLE_LABEL[p.role]}
                          </span>
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {fmtDateTime(p.signed_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="mt-4 text-xs text-muted-foreground">
                التحقق هنا يؤكد أن المستند صادر من AZ-SIGN وأن محتواه لم يتغير. التوقيعات إلكترونية
                مرئية وليست توقيعاً رقمياً بشهادة X.509.
              </p>
            </div>
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}

export default SignVerifyPage;
