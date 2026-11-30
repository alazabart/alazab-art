import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Brand } from "@/components/sign/Brand";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

type Mode = "signin" | "signup" | "forgot";

const TITLES: Record<Mode, string> = { signin: "تسجيل الدخول", signup: "إنشاء حساب موظف", forgot: "استعادة كلمة المرور" };

export default function Auth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (!loading && user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? "/"} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("كلمة المرور يجب ألا تقل عن 8 أحرف");
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password, options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) setNotice("أرسلنا رابط تأكيد إلى بريدك. افتحه لتفعيل الحساب ثم سجّل الدخول.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setNotice("إن كان البريد مسجلاً فستصلك رسالة لإعادة تعيين كلمة المرور.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      toast.error(
        /invalid login credentials/i.test(msg) ? "البريد أو كلمة المرور غير صحيحة"
        : /email not confirmed/i.test(msg) ? "لم يتم تأكيد البريد بعد. افتح رابط التأكيد المرسل إليك."
        : /already registered/i.test(msg) ? "هذا البريد مسجل بالفعل"
        : msg || "حدث خطأ، حاول مرة أخرى",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="paper-grid flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 shadow-lg">
        <Brand className="mb-8" />
        <h1 className="text-xl font-bold">{TITLES[mode]}</h1>
        <p className="mt-1 text-sm text-muted-foreground">منصة التوقيع الإلكتروني واعتماد المستندات.</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">البريد الإلكتروني</Label>
            <Input id="email" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">كلمة المرور</Label>
              <Input id="password" type="password" dir="ltr" required autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          )}
          {notice && <p role="status" className="rounded-md border border-success/30 bg-success/10 p-3 text-sm text-success">{notice}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "لحظة…" : mode === "signin" ? "دخول" : mode === "signup" ? "إنشاء الحساب" : "إرسال رابط الاستعادة"}
          </Button>
        </form>

        <div className="mt-6 flex flex-wrap justify-between gap-2 text-sm">
          {mode !== "signin" && <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => { setMode("signin"); setNotice(null); }}>لدي حساب</button>}
          {mode !== "signup" && <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => { setMode("signup"); setNotice(null); }}>إنشاء حساب جديد</button>}
          {mode !== "forgot" && <button type="button" className="text-muted-foreground underline-offset-4 hover:underline" onClick={() => { setMode("forgot"); setNotice(null); }}>نسيت كلمة المرور</button>}
        </div>
        <p className="mt-6 border-t pt-4 text-xs text-muted-foreground">
          إنشاء المستندات متاح فقط للموظفين الذين أضافهم مدير النظام. الأطراف الخارجية توقّع عبر الرابط المرسل إليها دون حساب.
        </p>
      </div>
    </div>
  );
}
