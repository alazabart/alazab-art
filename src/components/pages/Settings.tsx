import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Trash2,
  Edit2,
  RotateCcw,
  Save,
  X,
  ExternalLink,
  Shield,
  Database,
  Globe,
  Copy,
  CheckCircle2,
  Smartphone,
} from "lucide-react";
import { loadCatalog, saveService, deleteService } from "@/lib/catalog";
import { STARTER_CATALOG, type ServiceItem, type ServiceCategory } from "@/data/catalog";
import { useLang } from "@/lib/i18n";
import ServiceIcon, { ICON_OPTIONS } from "@/components/ServiceIcon";
import { ThemeSegmentedControl, ThemeToggle } from "@/components/ThemeToggle";
import { AlazabTriangleMark } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PWAInstallButton } from "@/components/pwa/PWAInstallButton";
import { usePWAInstall } from "@/hooks/usePWAInstall";

const EMPTY_FORM: Omit<ServiceItem, "id"> = {
  name: "",
  nameEn: "",
  url: "",
  icon: "globe",
  description: "",
  descriptionEn: "",
  category: "public",
};

export default function Settings() {
  const { t, lang, setLang, dir } = useLang();
  const { isInstalled, isInstallable, isIOS } = usePWAInstall();
  // Shared directory from the database; loaded after mount so server and first render match.
  const [items, setItems] = useState<ServiceItem[]>(STARTER_CATALOG);
  useEffect(() => {
    void loadCatalog().then(setItems);
  }, []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<ServiceItem, "id">>(EMPTY_FORM);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const DirArrow = dir === "rtl" ? ArrowRight : ArrowLeft;

  const notify = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(null), 3000);
  };

  const startAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setIsFormOpen(true);
  };

  const startEdit = (item: ServiceItem) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      nameEn: item.nameEn || "",
      url: item.url,
      icon: item.icon || "globe",
      description: item.description || "",
      descriptionEn: item.descriptionEn || "",
      category: item.category,
    });
    setIsFormOpen(true);
  };

  const failText = (reason: "signin" | "error") =>
    reason === "signin"
      ? lang === "ar"
        ? "سجّل الدخول بحساب موظف لحفظ التعديلات."
        : "Sign in with a staff account to save changes."
      : lang === "ar"
        ? "تعذر الحفظ. تحقق من الرابط وحاول مرة أخرى."
        : "Could not save. Check the link and try again.";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.url.trim()) return;
    const res = await saveService(form, editingId ?? undefined);
    if (!res.ok) return notify(failText(res.reason));
    setItems(await loadCatalog());
    setIsFormOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    notify(t.saved);
  };

  const handleDelete = (id: string) => {
    setPendingDeleteId(id);
  };

  const confirmDeleteService = async () => {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    setPendingDeleteId(null);
    const res = await deleteService(id);
    if (!res.ok) return notify(failText(res.reason));
    setItems(await loadCatalog());
    notify(t.saved);
  };

  // Reloads the shared directory (others may have edited it).
  const handleReset = async () => {
    setItems(await loadCatalog());
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-20 glass border-b border-foreground/10">
        <div className="section-container flex items-center justify-between h-16 gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-border hover:border-primary/60 hover:text-primary transition-colors text-sm font-semibold"
            >
              <DirArrow className="w-4 h-4" />
              <span>{t.backHome}</span>
            </Link>
            <div className="h-5 w-px bg-border hidden sm:block" />
            <div className="hidden sm:flex items-center gap-2">
              <AlazabTriangleMark className="size-6 shrink-0" />
              <h1 className="font-display font-bold text-lg">
                {lang === "ar" ? "العزب ارت" : "ALAZAB ART"} · {t.settingsTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle className="w-10 h-10 rounded-lg" />
            <button
              onClick={() => setLang(lang === "ar" ? "en" : "ar")}
              className="h-10 px-3 rounded-lg border border-border text-sm font-semibold hover:border-primary/60 hover:text-primary transition-colors"
            >
              {lang === "ar" ? "EN" : "ع"}
            </button>
            <button
              onClick={startAdd}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary-dark transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addService}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="section-container flex-1 py-8 max-w-4xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
          <div>
            <h2 className="text-2xl font-display font-bold">{t.settingsTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t.settingsSub}</p>
          </div>
          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-destructive transition-colors self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.reset}</span>
          </button>
        </div>

        {msg && (
          <div className="mt-4 p-3 rounded-lg bg-primary-muted text-primary border border-primary/30 text-sm font-medium animate-fade-in">
            {msg}
          </div>
        )}

        {/* Appearance / Day & Night Mode */}
        <section className="mt-6 rounded-xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              {lang === "ar"
                ? "مظهر المنصة (الوضع النهاري والليلي)"
                : "Appearance (Day & Night Mode)"}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {lang === "ar"
                ? "اختر الوضع النهاري المعماري أو الوضع الليلي أو المطابقة التلقائية لإعدادات جهازك."
                : "Choose the architectural Day Mode, Night Mode, or automatically match your device."}
            </p>
          </div>
          <ThemeSegmentedControl />
        </section>

        {/* Mobile App (PWA) Installation */}
        <section className="mt-4 rounded-xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Smartphone className="size-4 text-primary" aria-hidden="true" />
              <span>
                {lang === "ar" ? "تثبيت التطبيق على الهاتف (PWA)" : "Mobile App Installation (PWA)"}
              </span>
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isInstalled
                ? lang === "ar"
                  ? "أنت تستخدم الآن النسخة المثبّتة من العزب ارت بوضع التطبيق المستقل."
                  : "You are running the installed standalone ALAZAB ART app."
                : isInstallable || isIOS
                  ? lang === "ar"
                    ? "ثبّت منصة العزب ارت على الشاشة الرئيسية لفتح سريع بدون شريط المتصفح."
                    : "Install ALAZAB ART on your Home Screen for fast standalone access."
                  : lang === "ar"
                    ? "يمكنك تثبيت المنصة مباشرة من قائمة المتصفح (تثبيت التطبيق / Add to Home Screen)."
                    : "Install directly from your browser menu (Install App / Add to Home Screen)."}
            </p>
          </div>
          <div className="shrink-0">
            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                {lang === "ar" ? "مثبّت على الجهاز" : "Installed"}
              </span>
            ) : (
              <PWAInstallButton variant="outline" />
            )}
          </div>
        </section>

        {/* Modal / Form Drawer */}
        {isFormOpen && (
          <div className="my-6 p-6 rounded-xl border border-primary/40 bg-card shadow-lg animate-scale-in">
            <div className="flex items-center justify-between pb-4 border-b border-border mb-5">
              <h3 className="font-display font-bold text-lg">
                {editingId ? t.editService : t.addService}
              </h3>
              <button
                onClick={() => setIsFormOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">
                    {t.fieldNameAr} *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="مثال: الموقع الرسمي للعزب"
                    className="w-full h-10 px-3 rounded-lg bg-secondary/70 border border-border text-sm outline-none focus:ring-2 focus:ring-primary/60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">
                    {t.fieldNameEn}
                  </label>
                  <input
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    placeholder="e.g. Alazab Official Site"
                    className="w-full h-10 px-3 rounded-lg bg-secondary/70 border border-border text-sm outline-none focus:ring-2 focus:ring-primary/60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-muted-foreground">
                  {t.fieldUrl} *
                </label>
                <input
                  required
                  type="url"
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  placeholder="https://..."
                  className="w-full h-10 px-3 rounded-lg bg-secondary/70 border border-border text-sm outline-none focus:ring-2 focus:ring-primary/60"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">
                    {t.fieldDescAr}
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full p-3 rounded-lg bg-secondary/70 border border-border text-sm outline-none focus:ring-2 focus:ring-primary/60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">
                    {t.fieldDescEn}
                  </label>
                  <textarea
                    rows={2}
                    value={form.descriptionEn}
                    onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                    className="w-full p-3 rounded-lg bg-secondary/70 border border-border text-sm outline-none focus:ring-2 focus:ring-primary/60"
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-muted-foreground">
                  {t.fieldCategory}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: "public", label: t.catPublic, icon: Globe },
                      { id: "private", label: t.catPrivate, icon: Shield },
                      { id: "frappe", label: t.catFrappe, icon: Database },
                    ] as const
                  ).map((cat) => {
                    const Icon = cat.icon;
                    const active = form.category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setForm({ ...form, category: cat.id as ServiceCategory })}
                        className={`p-3 rounded-lg border text-start flex items-center gap-2.5 transition-colors ${
                          active
                            ? "border-primary bg-primary-muted text-primary"
                            : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-semibold">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Icon selector */}
              <div>
                <label className="block text-xs font-semibold mb-2 text-muted-foreground">
                  {t.fieldIcon}
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {ICON_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = form.icon === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setForm({ ...form, icon: opt.id })}
                        title={lang === "ar" ? opt.labelAr : opt.labelEn}
                        className={`h-11 rounded-lg border grid place-items-center transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow"
                            : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground hover:border-primary/50"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 h-10 rounded-lg border border-border text-sm font-semibold hover:bg-secondary/60 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary-dark transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{t.save}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Catalog List */}
        <div className="mt-6 space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground">{t.currentServices}</h3>
          <div className="divide-y divide-border border border-border rounded-xl bg-card overflow-hidden">
            {items.map((it) => (
              <div
                key={it.id}
                className="p-4 flex items-center justify-between gap-4 hover:bg-secondary/30 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="grid place-items-center w-10 h-10 rounded-lg bg-secondary border border-border shrink-0">
                    <ServiceIcon icon={it.icon} className="w-5 h-5 text-primary" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm truncate">
                        {lang === "en" && it.nameEn ? it.nameEn : it.name}
                      </p>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-secondary border border-border text-muted-foreground shrink-0">
                        {it.category}
                      </span>
                    </div>
                    <a
                      href={it.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary/80 hover:underline truncate block"
                    >
                      {it.url}
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => startEdit(it)}
                    className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                    title={t.edit}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(it.id)}
                    className="p-2 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                    title={t.remove}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Go-Live & Official Domain Readiness (alazab.art) */}
        <section className="mt-10 rounded-xl border border-border bg-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
            <div>
              <h3 className="text-base font-display font-bold flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary" />
                {lang === "ar"
                  ? "إعدادات الإطلاق والنطاق الرسمي (alazab.art)"
                  : "Go-Live & Official Domain Readiness (alazab.art)"}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                {lang === "ar"
                  ? "قائمة مرجعية لربط النطاق الرسمي alazab.art وتفعيل Webhooks دفترة وواتساب وتحصين قاعدة البيانات."
                  : "Checklist for binding alazab.art DNS, configuring Daftra/WhatsApp webhooks, and applying DB hardening."}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
              https://alazab.art
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-border bg-background/60 p-3.5 space-y-2">
              <div className="font-bold text-foreground">
                {lang === "ar" ? "1. سجلات DNS لنطاق alazab.art" : "1. DNS Records for alazab.art"}
              </div>
              <div className="font-mono text-[11px] space-y-1 text-muted-foreground" dir="ltr">
                <div>A @ → Hosting Provider IP</div>
                <div>CNAME www → alazab.art</div>
                <div>SSL TLS → Automatic HTTPS (Let's Encrypt)</div>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background/60 p-3.5 space-y-2">
              <div className="font-bold text-foreground">
                {lang === "ar"
                  ? "2. رابط Webhook دفترة (alazab-co · hooks.alazab.com)"
                  : "2. Daftra Webhook Endpoint (alazab-co)"}
              </div>
              <div className="flex items-center gap-1.5">
                <code
                  className="flex-1 truncate rounded bg-secondary px-2 py-1.5 font-mono text-[11px]"
                  dir="ltr"
                >
                  https://hooks.alazab.com/webhooks/daftra?token=&lt;DAFTRA_WEBHOOK_SECRET&gt;
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(
                      "https://hooks.alazab.com/webhooks/daftra?token=<DAFTRA_WEBHOOK_SECRET>",
                    );
                    notify(lang === "ar" ? "تم نسخ رابط Webhook" : "Webhook URL copied");
                  }}
                  className="h-8 w-8 grid place-items-center rounded border border-border hover:border-primary"
                  title={lang === "ar" ? "نسخ الرابط" : "Copy URL"}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-background/60 p-3.5 text-xs space-y-1">
            <div className="font-bold text-foreground">
              {lang === "ar"
                ? "3. تحصين قاعدة البيانات وفهارس الأداء"
                : "3. Database Security & Performance Hardening"}
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {lang === "ar"
                ? "لتنفيذ سحب صلاحيات RPC العامة وإضافة فهارس المفاتيح الأجنبية في Supabase SQL Editor، استخدم السكربت الجاهز في الملف:"
                : "To apply REVOKE EXECUTE hardening on helper functions and add foreign-key indexes in Supabase SQL Editor, run:"}{" "}
              <code className="font-mono text-primary" dir="ltr">
                docs/security-and-performance-hardening.sql
              </code>
            </p>
          </div>
        </section>
      </main>

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        onOpenChange={(o) => !o && setPendingDeleteId(null)}
        title={lang === "ar" ? "حذف الخدمة" : "Delete Service"}
        description={t.removeConfirm}
        confirmLabel={lang === "ar" ? "حذف" : "Delete"}
        cancelLabel={lang === "ar" ? "إلغاء" : "Cancel"}
        onConfirm={confirmDeleteService}
      />
      <PublicFooter />
    </div>
  );
}
