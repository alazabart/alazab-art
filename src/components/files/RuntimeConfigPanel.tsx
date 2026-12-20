import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Cloud,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useLang, useTx } from "@/lib/i18n";
import {
  BOOTSTRAP_LOCAL_KEYS,
  RUNTIME_ENV_GROUPS,
  type RuntimeConfigSnapshot,
  type RuntimeEnvEntryStatus,
  type RuntimeEnvKey,
} from "@/lib/config/env-schema";
import {
  deleteRuntimeConfigKeyFn,
  getRuntimeConfigStatusFn,
  importRuntimeConfigEnvFn,
  refreshRuntimeConfigFn,
  saveRuntimeConfigValuesFn,
} from "@/lib/config/env.functions";
import { formatDateTime } from "@/lib/files/constants";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const QUERY_KEY = ["files", "admin", "runtime-config"] as const;

export function RuntimeConfigPanel({ isAdmin }: { isAdmin: boolean }) {
  const tx = useTx();
  const { lang } = useLang();
  const qc = useQueryClient();

  const [drafts, setDrafts] = useState<Partial<Record<RuntimeEnvKey, string>>>({});
  const [revealed, setRevealed] = useState<Partial<Record<RuntimeEnvKey, boolean>>>({});
  const [savingKey, setSavingKey] = useState<RuntimeEnvKey | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<RuntimeEnvEntryStatus | null>(null);
  const [filterQuery, setFilterQuery] = useState("");

  const {
    data: snapshot,
    isLoading,
    isError,
    error,
  } = useQuery<RuntimeConfigSnapshot>({
    queryKey: QUERY_KEY,
    queryFn: () => getRuntimeConfigStatusFn(),
    enabled: isAdmin,
  });

  const stats = useMemo(() => {
    const entries = snapshot?.entries ?? [];
    const total = entries.length;
    const fromSupabase = entries.filter((e) => e.source === "supabase").length;
    const fromEnv = entries.filter((e) => e.source === "env").length;
    const missing = entries.filter((e) => e.source === "none").length;
    return { total, fromSupabase, fromEnv, missing };
  }, [snapshot]);

  const dirtyEntries = useMemo(
    () =>
      Object.entries(drafts).filter(
        ([, val]) => typeof val === "string" && val.trim().length > 0,
      ) as Array<[RuntimeEnvKey, string]>,
    [drafts],
  );

  const applySnapshot = (next: RuntimeConfigSnapshot) => {
    qc.setQueryData(QUERY_KEY, next);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const next = await refreshRuntimeConfigFn();
      applySnapshot(next);
      toast.success(
        tx("تم تحديث ذاكرة المتغيرات من Supabase.", "Runtime variables reloaded from Supabase."),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("تعذّر التحديث.", "Refresh failed."));
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveOne = async (key: RuntimeEnvKey) => {
    const value = drafts[key]?.trim();
    if (!value) return;
    setSavingKey(key);
    try {
      const next = await saveRuntimeConfigValuesFn({ data: { values: { [key]: value } } });
      applySnapshot(next);
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      toast.success(tx(`تم حفظ ${key} مشفّراً في Supabase.`, `Saved ${key} encrypted in Supabase.`));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("تعذّر الحفظ.", "Save failed."));
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveAll = async () => {
    if (dirtyEntries.length === 0) return;
    setSavingAll(true);
    try {
      const values: Record<string, string> = {};
      for (const [key, val] of dirtyEntries) {
        values[key] = val.trim();
      }
      const next = await saveRuntimeConfigValuesFn({ data: { values } });
      applySnapshot(next);
      setDrafts({});
      toast.success(
        tx(
          `تم حفظ ${dirtyEntries.length} متغير في Supabase.`,
          `Saved ${dirtyEntries.length} variable(s) in Supabase.`,
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("تعذّر الحفظ.", "Save failed."));
    } finally {
      setSavingAll(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const key = pendingDelete.key;
    setPendingDelete(null);
    setSavingKey(key);
    try {
      const next = await deleteRuntimeConfigKeyFn({ data: { key } });
      applySnapshot(next);
      toast.success(tx(`تم حذف ${key} من Supabase.`, `Removed ${key} from Supabase.`));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("تعذّر الحذف.", "Delete failed."));
    } finally {
      setSavingKey(null);
    }
  };

  const handleImport = async () => {
    if (!importText.trim()) return;
    setImporting(true);
    try {
      const result = await importRuntimeConfigEnvFn({ data: { content: importText } });
      applySnapshot(result.snapshot);
      setImportText("");
      setShowImport(false);
      const skippedCount = result.skippedBootstrap.length + result.skippedUnknown.length;
      toast.success(
        tx(
          `تم استيراد ${result.importedKeys.length} متغير إلى Supabase` +
            (skippedCount > 0 ? ` (تم تجاهل ${skippedCount} مفتاح محلي/غير معروف).` : "."),
          `Imported ${result.importedKeys.length} variable(s) into Supabase` +
            (skippedCount > 0 ? ` (skipped ${skippedCount} local/unknown keys).` : "."),
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tx("تعذّر الاستيراد.", "Import failed."));
    } finally {
      setImporting(false);
    }
  };

  if (!isAdmin) {
    return (
      <section className="rounded-xl border border-border bg-card p-6 text-center space-y-2">
        <KeyRound className="size-8 mx-auto text-muted-foreground" aria-hidden="true" />
        <h2 className="text-base font-bold text-foreground">
          {tx("صلاحية مدير النظام مطلوبة", "Administrator Access Required")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {tx(
            "إدارة متغيرات البيئة المخزّنة في Supabase متاحة فقط لأصحاب صلاحية Admin.",
            "Managing Supabase-stored runtime variables is restricted to Admin accounts.",
          )}
        </p>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        {tx("جارٍ تحميل حالة المتغيرات من Supabase...", "Loading variables from Supabase...")}
      </section>
    );
  }

  if (isError || !snapshot) {
    return (
      <section className="rounded-xl border border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive space-y-2">
        <p className="font-semibold">
          {tx("تعذّر قراءة المتغيرات من Supabase.", "Could not load variables from Supabase.")}
        </p>
        <p className="text-xs opacity-90">{error instanceof Error ? error.message : ""}</p>
      </section>
    );
  }

  const q = filterQuery.trim().toLowerCase();

  return (
    <div className="space-y-6">
      {/* Architecture banner */}
      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Cloud className="size-5 text-primary" aria-hidden="true" />
              <h2 className="text-base font-bold text-foreground">
                {tx("إدارة متغيرات البيئة عبر Supabase", "Supabase Runtime Environment Manager")}
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground max-w-2xl">
              {tx(
                "يحتوي ملف .env المحلي على السيرفر على اتصال Supabase فقط. تُخزَّن جميع مفاتيح الخدمات الأخرى مشفّرة (AES-256-GCM) داخل مخزن Supabase الخاص ولا تُرسل القيم السرية للمتصفح.",
                "The local server .env only stores the Supabase connection. All other service variables are stored encrypted (AES-256-GCM) in private Supabase Storage and secrets are never returned to the browser.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowImport((v) => !v)}
            >
              <Upload className="size-3.5" aria-hidden="true" />
              {tx("استيراد من .env", "Import .env")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => void handleRefresh()}
            >
              <RefreshCw
                className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {tx("تحديث الذاكرة", "Reload Cache")}
            </Button>
            {dirtyEntries.length > 0 && (
              <Button
                type="button"
                size="sm"
                disabled={savingAll}
                onClick={() => void handleSaveAll()}
              >
                <Save className="size-3.5" aria-hidden="true" />
                {tx(`حفظ الكل (${dirtyEntries.length})`, `Save All (${dirtyEntries.length})`)}
              </Button>
            )}
          </div>
        </div>

        {/* Metrics row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/70">
          <div className="rounded-lg bg-secondary/40 px-3 py-2.5">
            <div className="text-[11px] text-muted-foreground">
              {tx("مُدارة في Supabase", "In Supabase")}
            </div>
            <div className="text-lg font-bold tabular-nums text-foreground">
              {stats.fromSupabase}
            </div>
          </div>
          <div className="rounded-lg bg-secondary/40 px-3 py-2.5">
            <div className="text-[11px] text-muted-foreground">
              {tx("احتياطي .env محلي", "Local .env Fallback")}
            </div>
            <div className="text-lg font-bold tabular-nums text-foreground">{stats.fromEnv}</div>
          </div>
          <div className="rounded-lg bg-secondary/40 px-3 py-2.5">
            <div className="text-[11px] text-muted-foreground">{tx("غير مُعدّ", "Unset")}</div>
            <div className="text-lg font-bold tabular-nums text-foreground">{stats.missing}</div>
          </div>
          <div className="rounded-lg bg-secondary/40 px-3 py-2.5">
            <div className="text-[11px] text-muted-foreground">
              {tx("آخر تحديث", "Last Updated")}
            </div>
            <div className="text-xs font-semibold text-foreground truncate" dir="ltr">
              {snapshot.updatedAt ? formatDateTime(snapshot.updatedAt, lang) : "—"}
            </div>
          </div>
        </div>

        {snapshot.decryptionError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
            {tx(
              "تعذّر فك تشفير الملف المخزّن في Supabase (ربما تغيّر SUPABASE_SERVICE_ROLE_KEY). أعد حفظ المتغيرات أو استوردها من جديد.",
              "Could not decrypt the stored Supabase config (SUPABASE_SERVICE_ROLE_KEY may have changed). Re-save or re-import your variables.",
            )}
          </div>
        )}

        {/* Local bootstrap keys summary */}
        <div className="rounded-lg border border-border/80 bg-background/60 px-3.5 py-2.5 text-xs text-muted-foreground flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Database className="size-4 text-primary shrink-0" aria-hidden="true" />
            <span>
              {tx(
                "المفاتيح الوحيدة المطلوبة داخل ملف .env المحلي:",
                "Only keys needed inside local .env:",
              )}
            </span>
          </div>
          <code className="font-mono text-[11px] text-foreground break-all" dir="ltr">
            {BOOTSTRAP_LOCAL_KEYS.filter((k) => k !== "NODE_ENV").join(", ")}
          </code>
        </div>
      </section>

      {/* Bulk .env import box */}
      {showImport && (
        <section className="rounded-xl border border-primary/40 bg-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">
              {tx("استيراد سريع من ملف .env", "Quick Bulk Import from .env")}
            </h3>
            <span className="text-[11px] text-muted-foreground">
              {tx(
                "يتم تجاهل مفاتيح اتصال Supabase المحلية تلقائياً.",
                "Local Supabase bootstrap keys are automatically skipped.",
              )}
            </span>
          </div>
          <textarea
            dir="ltr"
            rows={7}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={"GEMINI_API_KEY=...\nDAFTRA_API_KEY=...\nNEXTCLOUD_PASSWORD=..."}
            className="w-full rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowImport(false)}>
              {tx("إلغاء", "Cancel")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={importing || !importText.trim()}
              onClick={() => void handleImport()}
            >
              <Upload className="size-3.5" aria-hidden="true" />
              {importing
                ? tx("جارٍ الاستيراد...", "Importing...")
                : tx("تشفير وحفظ في Supabase", "Encrypt & Save to Supabase")}
            </Button>
          </div>
        </section>
      )}

      {/* Search bar */}
      <div className="flex items-center gap-3">
        <input
          type="search"
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          placeholder={tx("ابحث باسم المتغير أو الوصف...", "Filter by variable key or label...")}
          className="h-9 w-full max-w-sm rounded-lg border border-border bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
          {tx(
            "Edge Functions تقرأ أسرارها مباشرة من لوحة Supabase → Edge Functions → Secrets.",
            "Edge Functions read their secrets directly from Supabase → Edge Functions → Secrets.",
          )}
        </span>
      </div>

      {/* Grouped variable cards */}
      <div className="space-y-5">
        {RUNTIME_ENV_GROUPS.map((group) => {
          const items = snapshot.entries.filter((entry) => {
            if (entry.group !== group.id) return false;
            if (!q) return true;
            return `${entry.key} ${entry.labelAr} ${entry.labelEn} ${entry.descriptionAr}`
              .toLowerCase()
              .includes(q);
          });
          if (items.length === 0) return null;

          return (
            <section
              key={group.id}
              className="rounded-xl border border-border bg-card overflow-hidden"
            >
              <header className="border-b border-border bg-secondary/30 px-5 py-3.5">
                <h3 className="text-sm font-bold text-foreground">
                  {tx(group.titleAr, group.titleEn)}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {tx(group.descriptionAr, group.descriptionEn)}
                </p>
              </header>
              <div className="divide-y divide-border/70">
                {items.map((entry) => {
                  const draft = drafts[entry.key] ?? "";
                  const isRevealed = Boolean(revealed[entry.key]);
                  const isBusy = savingKey === entry.key;

                  return (
                    <div
                      key={entry.key}
                      className="px-5 py-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="space-y-1 min-w-0 lg:w-5/12">
                        <div className="flex flex-wrap items-center gap-2">
                          <code
                            className="font-mono text-xs font-semibold text-foreground"
                            dir="ltr"
                          >
                            {entry.key}
                          </code>
                          {entry.source === "supabase" ? (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="size-3" aria-hidden="true" />
                              Supabase
                            </span>
                          ) : entry.source === "env" ? (
                            <span className="inline-flex items-center rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                              {tx("محلي (.env)", "Local .env")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {tx("غير مُعدّ", "Unset")}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-medium text-foreground">
                          {tx(entry.labelAr, entry.labelEn)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {tx(entry.descriptionAr, entry.descriptionEn)}
                        </div>
                        {entry.configured && entry.displayValue && (
                          <div className="text-[11px] text-muted-foreground font-mono" dir="ltr">
                            {tx("الحالي: ", "Current: ")}
                            {entry.displayValue}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 lg:w-6/12">
                        <div className="relative flex-1">
                          <input
                            type={entry.secret && !isRevealed ? "password" : "text"}
                            dir="ltr"
                            autoComplete="off"
                            value={draft}
                            onChange={(e) =>
                              setDrafts((prev) => ({ ...prev, [entry.key]: e.target.value }))
                            }
                            placeholder={
                              entry.configured
                                ? tx("أدخل قيمة جديدة للتحديث...", "Enter new value to update...")
                                : entry.placeholder ||
                                  entry.defaultValue ||
                                  tx("أدخل القيمة...", "Enter value...")
                            }
                            className="h-9 w-full rounded-lg border border-border bg-background px-3 pe-9 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                          {entry.secret && (
                            <button
                              type="button"
                              aria-label={
                                isRevealed
                                  ? tx("إخفاء القيمة", "Hide value")
                                  : tx("إظهار القيمة", "Show value")
                              }
                              onClick={() =>
                                setRevealed((prev) => ({ ...prev, [entry.key]: !isRevealed }))
                              }
                              className="absolute inset-y-0 end-2.5 flex items-center text-muted-foreground hover:text-foreground"
                            >
                              {isRevealed ? (
                                <EyeOff className="size-3.5" aria-hidden="true" />
                              ) : (
                                <Eye className="size-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy || !draft.trim()}
                          onClick={() => void handleSaveOne(entry.key)}
                        >
                          <Save className="size-3.5" aria-hidden="true" />
                          {tx("حفظ", "Save")}
                        </Button>
                        {entry.source === "supabase" && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            aria-label={tx(`حذف ${entry.key}`, `Delete ${entry.key}`)}
                            onClick={() => setPendingDelete(entry)}
                          >
                            <Trash2 className="size-3.5 text-destructive" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={tx("حذف المتغير من Supabase", "Remove Variable from Supabase")}
        description={
          pendingDelete
            ? tx(
                `هل تريد حذف ${pendingDelete.key} من التخزين السحابي؟ إذا كان موجوداً في .env المحلي سيُستخدم كاحتياطي.`,
                `Remove ${pendingDelete.key} from Supabase? If present in local .env it will fall back to that value.`,
              )
            : ""
        }
        confirmLabel={tx("حذف", "Delete")}
        cancelLabel={tx("إلغاء", "Cancel")}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
