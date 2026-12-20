import { useEffect, useState } from "react";
import { Link, getRouteApi, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Loader2, MailCheck, ShieldCheck } from "lucide-react";
import authAtelierImg from "@/assets/images/alazab_auth_atelier_1796055165243.jpg";
import { supabase } from "@/integrations/supabase/client";
import { useLang, useTx } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Field, inputCls } from "@/components/files/ui";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AlazabIconMark, AlazabWordmark } from "@/components/brand/AlazabBrand";

const Route = getRouteApi("/auth");

type Mode = "signin" | "signup" | "forgot";

function safeRedirect(target: string | undefined): string {
  if (!target) return "/files";
  try {
    const url = new URL(target, window.location.origin);
    if (url.origin !== window.location.origin) return "/files";
    return url.pathname + url.search;
  } catch {
    return "/files";
  }
}

export default function AuthPage() {
  const tx = useTx();
  const { lang, setLang, dir } = useLang();
  const router = useRouter();
  const search = Route.useSearch();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const Back = dir === "rtl" ? ArrowRight : ArrowLeft;

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) router.history.replace(safeRedirect(search.redirect));
    });
  }, [router, search.redirect]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await router.invalidate();
        router.history.replace(safeRedirect(search.redirect));
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/files`,
            data: { full_name: fullName, company },
          },
        });
        if (error) throw error;
        if (data.session) {
          await router.invalidate();
          router.history.replace("/files");
        } else {
          setSentTo(email);
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSentTo(email);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(
        msg.includes("Invalid login")
          ? tx("البريد أو كلمة المرور غير صحيحة", "Wrong email or password")
          : msg.includes("Email not confirmed")
            ? tx(
                "يرجى تأكيد بريدك الإلكتروني أولًا من الرسالة المرسلة إليك",
                "Please confirm your email first",
              )
            : msg,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background text-foreground">
      {/* Architectural Workspace Showcase Column */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#030957] p-10 text-white">
        {!imgFailed ? (
          <img
            src={authAtelierImg}
            alt={tx("استوديو العزب للتصميم الهندسي", "Alazab architectural design studio")}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        ) : null}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#030957]/95 via-[#030957]/70 to-[#030957]/45"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            aria-label={tx("العزب ارت — الصفحة الرئيسية", "ALAZAB ART — Home")}
            className="flex items-center gap-3 transition-opacity hover:opacity-90"
          >
            <AlazabWordmark surface="dark" className="h-9 w-auto" />
            <span className="h-6 w-px bg-white/20" aria-hidden="true" />
            <AlazabIconMark surface="dark" className="size-7 shrink-0" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-white/80 hover:text-white"
          >
            <Back className="size-3.5" aria-hidden="true" />
            <span>{tx("المتصفح العام", "Public Browser")}</span>
          </Link>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#FFB900]">
              {tx("المسار الثاني · مساحة العمل الموثّقة", "Track 02 · Authenticated Workspace")}
            </p>
            <h2 className="text-3xl font-bold leading-snug text-balance">
              {tx(
                "كل أدوات الهندسة والإدارة والتوقيع في واجهة عمل واحدة",
                "Every engineering, management, and signing tool in one workspace",
              )}
            </h2>
          </div>

          <ul className="space-y-3 border-t border-white/15 pt-5 text-sm text-white/85">
            <li>
              <span className="font-mono text-xs text-[#FFB900] me-2">01.</span>
              {tx(
                "مركز المستندات بـ 25 قالبًا جاهزًا وتصدير PDF / DOCX / XLSX",
                "Document Center with 25 templates and PDF / DOCX / XLSX export",
              )}
            </li>
            <li>
              <span className="font-mono text-xs text-[#FFB900] me-2">02.</span>
              {tx(
                "التوقيع الإلكتروني AZ-SIGN مع رمز QR وبصمة SHA-256",
                "AZ-SIGN e-signature with QR verification & SHA-256 integrity",
              )}
            </li>
            <li>
              <span className="font-mono text-xs text-[#FFB900] me-2">03.</span>
              {tx(
                "المشروعات، الاعتمادات، فواتير دفترة، واتساب، ووكلاء الذكاء الاصطناعي",
                "Projects, approvals, Daftra invoices, WhatsApp inbox & AI agents",
              )}
            </li>
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-white/70">
          <span>
            {tx(
              "العزب ارت — شركة العزب للمقاولات والتصميم الهندسي",
              "ALAZAB ART — Alazab Engineering & Contracting",
            )}
          </span>
          <Link
            to="/verify"
            className="inline-flex items-center gap-1.5 text-white hover:underline"
          >
            <ShieldCheck className="size-3.5 text-[#FFB900]" aria-hidden="true" />
            <span>{tx("التحقق من مستند", "Verify Document")}</span>
          </Link>
        </div>
      </div>

      {/* Form Column */}
      <div className="flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <Back className="size-3.5" aria-hidden="true" />
            <span>{tx("العودة إلى المتصفح العام", "Back to Public Browser")}</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle size="sm" className="rounded-lg" />
            <button
              type="button"
              onClick={() => setLang(lang === "ar" ? "en" : "ar")}
              className="h-8 px-3 rounded-lg border border-border text-xs font-semibold hover:border-primary/60 hover:text-primary"
            >
              {lang === "ar" ? "EN" : "ع"}
            </button>
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-10">
          <div className="mb-6 flex items-center lg:hidden">
            <AlazabWordmark surface="auto" className="h-8 w-auto" />
          </div>
          <div className="mb-7">
            <h1 className="text-2xl font-bold tracking-tight">
              {mode === "signin"
                ? tx("تسجيل الدخول إلى مساحة العمل", "Sign in to Workspace")
                : mode === "signup"
                  ? tx("إنشاء حساب جديد", "Create your account")
                  : tx("استعادة كلمة المرور", "Reset your password")}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {tx(
                "مخصص لفريق عمل العزب ارت والعملاء المصرّح لهم.",
                "For ALAZAB ART staff and authorized client accounts.",
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 sm:p-7">
            {sentTo ? (
              <div className="py-4 text-center">
                <MailCheck className="mx-auto size-10 text-primary" aria-hidden="true" />
                <p className="mt-3 font-semibold">
                  {tx("تحقق من بريدك الإلكتروني", "Check your email")}
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {mode === "forgot"
                    ? tx(
                        `أرسلنا رابط تعيين كلمة المرور إلى ${sentTo}`,
                        `We sent a reset link to ${sentTo}`,
                      )
                    : tx(
                        `أرسلنا رابط تأكيد الحساب إلى ${sentTo}. بعد التأكيد سجّل الدخول.`,
                        `We sent a confirmation link to ${sentTo}. Confirm, then sign in.`,
                      )}
                </p>
                <Button
                  variant="outline"
                  className="mt-5"
                  onClick={() => {
                    setSentTo(null);
                    setMode("signin");
                  }}
                >
                  {tx("العودة لتسجيل الدخول", "Back to sign in")}
                </Button>
              </div>
            ) : (
              <>
                {mode !== "forgot" && (
                  <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-secondary/70 p-1">
                    {(["signin", "signup"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMode(m)}
                        className={`h-9 rounded-md text-sm font-medium transition-colors ${
                          mode === m
                            ? "bg-card text-foreground shadow-xs font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {m === "signin"
                          ? tx("تسجيل الدخول", "Sign in")
                          : tx("حساب جديد", "Create account")}
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={submit} className="space-y-4">
                  {mode === "signup" && (
                    <>
                      <Field label={tx("الاسم الكامل", "Full name")}>
                        <input
                          required
                          className={inputCls}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                        />
                      </Field>
                      <Field label={tx("الشركة / الجهة (للعملاء)", "Company (for clients)")}>
                        <input
                          className={inputCls}
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                        />
                      </Field>
                    </>
                  )}
                  <Field label={tx("البريد الإلكتروني", "Email")}>
                    <input
                      required
                      type="email"
                      dir="ltr"
                      autoComplete="email"
                      className={inputCls}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>
                  {mode !== "forgot" && (
                    <Field label={tx("كلمة المرور", "Password")}>
                      <input
                        required
                        type="password"
                        dir="ltr"
                        minLength={8}
                        autoComplete={mode === "signup" ? "new-password" : "current-password"}
                        className={inputCls}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </Field>
                  )}
                  <Button type="submit" className="h-10 w-full font-semibold" disabled={busy}>
                    {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
                    {mode === "signin"
                      ? tx("دخول مساحة العمل", "Sign in to Workspace")
                      : mode === "signup"
                        ? tx("إنشاء الحساب", "Create account")
                        : tx("إرسال رابط التعيين", "Send reset link")}
                  </Button>
                </form>

                <div className="mt-4 text-center text-xs">
                  {mode === "forgot" ? (
                    <button
                      type="button"
                      className="text-primary hover:underline"
                      onClick={() => setMode("signin")}
                    >
                      {tx("العودة لتسجيل الدخول", "Back to sign in")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-primary"
                      onClick={() => setMode("forgot")}
                    >
                      {tx("نسيت كلمة المرور؟", "Forgot password?")}
                    </button>
                  )}
                </div>

                {mode === "signup" && (
                  <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
                    {tx(
                      "بعد إنشاء الحساب يحدد مدير النظام صلاحياتك ويربطك بمشروعاتك.",
                      "After sign-up, an administrator sets your access and assigns your projects.",
                    )}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
          <span>
            {tx("العزب ارت · بوابة الدخول الآمنة", "ALAZAB ART · Secure Workspace Gateway")}
          </span>
          <nav
            aria-label={tx("الصفحات القانونية", "Legal pages")}
            className="flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <Link to="/privacy" className="hover:text-foreground transition-colors">
              {tx("الخصوصية", "Privacy")}
            </Link>
            <Link to="/terms" className="hover:text-foreground transition-colors">
              {tx("الشروط", "Terms")}
            </Link>
            <Link to="/cookies" className="hover:text-foreground transition-colors">
              {tx("الكوكيز", "Cookies")}
            </Link>
            <Link to="/legal" className="hover:text-foreground transition-colors">
              {tx("الإشعار القانوني", "Legal")}
            </Link>
          </nav>
        </div>
      </div>
    </div>
  );
}
