import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  File,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleSignInButton } from "@/components/drive/GoogleSignInButton";
import {
  createDriveFolder,
  deleteDriveFile,
  downloadDriveFile,
  DriveApiError,
  formatDriveBytes,
  getDriveAbout,
  isDriveFolder,
  listDriveFiles,
  renameDriveFile,
  setDriveFileStarred,
  trashDriveFile,
  uploadDriveFile,
  type DriveAbout,
  type DriveFile,
  type ListDriveFilesOptions,
} from "@/lib/google-drive/api";
import {
  clearDriveAccessToken,
  googleDriveSignIn,
  initDriveAuth,
  logoutDrive,
} from "@/lib/google-drive/auth";
import { useLang } from "@/lib/i18n";

interface FolderCrumb {
  id: string;
  name: string;
}

type DriveFilter = NonNullable<ListDriveFilesOptions["filter"]>;

type PendingMutation =
  | { kind: "trash"; file: DriveFile }
  | { kind: "restore"; file: DriveFile }
  | { kind: "delete"; file: DriveFile }
  | { kind: "star"; file: DriveFile; nextStarred: boolean }
  | { kind: "rename"; file: DriveFile; nextName: string };

interface GoogleDriveExplorerProps {
  onConnectionChange?: (connected: boolean, email?: string) => void;
}

function fileIconFor(mimeType: string) {
  if (mimeType === "application/vnd.google-apps.folder") {
    return { Icon: Folder, tone: "text-amber-500" };
  }
  if (mimeType.startsWith("image/")) {
    return { Icon: ImageIcon, tone: "text-emerald-600 dark:text-emerald-400" };
  }
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel") || mimeType.includes("csv")) {
    return { Icon: FileSpreadsheet, tone: "text-green-600 dark:text-green-400" };
  }
  if (mimeType.includes("pdf") || mimeType.includes("document") || mimeType.includes("word")) {
    return { Icon: FileText, tone: "text-blue-600 dark:text-blue-400" };
  }
  return { Icon: File, tone: "text-muted-foreground" };
}

export function GoogleDriveExplorer({ onConnectionChange }: GoogleDriveExplorerProps) {
  const { lang, dir } = useLang();
  const isArabic = lang === "ar";
  const CrumbArrow = dir === "rtl" ? ChevronLeft : ChevronRight;

  // Auth lifecycle (per workspace-integration skill: gated via isCheckingAuth & needsAuth).
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Live Drive state
  const [about, setAbout] = useState<DriveAbout | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Navigation & View state
  const [filter, setFilter] = useState<DriveFilter>("all");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [breadcrumbs, setBreadcrumbs] = useState<FolderCrumb[]>([{ id: "root", name: "My Drive" }]);

  // Action states
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);

  const [renameDraftFile, setRenameDraftFile] = useState<DriveFile | null>(null);
  const [renameDraftValue, setRenameDraftValue] = useState("");
  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentFolderId = breadcrumbs[breadcrumbs.length - 1]?.id ?? "root";

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        onConnectionChange?.(true, signedInUser.email ?? undefined);
      },
      () => {
        setUser(null);
        setToken(null);
        setAbout(null);
        setFiles([]);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
        onConnectionChange?.(false);
      },
    );
    return unsubscribe;
  }, [onConnectionChange]);

  const handleUnauthorized = useCallback(() => {
    clearDriveAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(
      isArabic
        ? "انتهت صلاحية جلسة Google Drive. يرجى تسجيل الدخول مجددًا للمتابعة."
        : "Your Google Drive session expired. Please sign in again to continue.",
    );
    onConnectionChange?.(false);
  }, [isArabic, onConnectionChange]);

  const fetchDriveData = useCallback(
    async (
      accessToken: string,
      opts: { append?: boolean; pageToken?: string | undefined } = {},
    ) => {
      if (opts.append) {
        setLoadingMore(true);
      } else {
        setLoadingFiles(true);
        setLoadError(null);
      }

      try {
        const [aboutData, listData] = await Promise.all([
          !about ? getDriveAbout(accessToken) : Promise.resolve(about),
          listDriveFiles(accessToken, {
            folderId: currentFolderId,
            filter,
            query: activeQuery,
            ...(opts.pageToken ? { pageToken: opts.pageToken } : {}),
          }),
        ]);

        if (aboutData) setAbout(aboutData);
        setFiles((prev) => (opts.append ? [...prev, ...listData.files] : listData.files));
        setNextPageToken(listData.nextPageToken);
      } catch (err) {
        if (err instanceof DriveApiError && err.isUnauthorized) {
          handleUnauthorized();
          return;
        }
        const msg = err instanceof Error ? err.message : String(err);
        setLoadError(msg);
      } finally {
        setLoadingFiles(false);
        setLoadingMore(false);
      }
    },
    [about, activeQuery, currentFolderId, filter, handleUnauthorized],
  );

  useEffect(() => {
    if (token && !needsAuth) {
      void fetchDriveData(token);
    }
  }, [token, needsAuth, fetchDriveData]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleDriveSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      setBreadcrumbs([{ id: "root", name: isArabic ? "ملفاتي" : "My Drive" }]);
      onConnectionChange?.(true, result.user.email ?? undefined);
      toast.success(
        isArabic ? "تم ربط حساب Google Drive بنجاح" : "Google Drive connected successfully",
      );
    } catch (err) {
      console.error("Google Drive login failed:", err);
      setAuthNotice(
        isArabic
          ? "تم إلغاء تسجيل الدخول أو حظر النافذة المنبثقة. اسمح بالنوافذ المنبثقة وحاول مرة أخرى."
          : "Sign-in was cancelled or blocked. Please allow pop-ups and try again.",
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutDrive();
    setUser(null);
    setToken(null);
    setAbout(null);
    setFiles([]);
    setNeedsAuth(true);
    onConnectionChange?.(false);
    toast.success(isArabic ? "تم فصل حساب Google Drive" : "Disconnected Google Drive");
  };

  const openFolder = (folder: DriveFile) => {
    setFilter("all");
    setActiveQuery("");
    setSearchInput("");
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const jumpToCrumb = (idx: number) => {
    setFilter("all");
    setActiveQuery("");
    setSearchInput("");
    setBreadcrumbs((prev) => prev.slice(0, idx + 1));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(searchInput.trim());
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      await createDriveFolder(token, newFolderName.trim(), currentFolderId);
      setNewFolderName("");
      setNewFolderOpen(false);
      toast.success(isArabic ? "تم إنشاء المجلد بنجاح" : "Folder created");
      await fetchDriveData(token);
    } catch (err) {
      if (err instanceof DriveApiError && err.isUnauthorized) {
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleUploadSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!token || selected.length === 0) return;

    setUploading(true);
    try {
      for (const file of selected) {
        await uploadDriveFile(token, file, currentFolderId);
      }
      toast.success(
        isArabic
          ? `تم رفع ${selected.length} ملف إلى Google Drive`
          : `Uploaded ${selected.length} file(s) to Google Drive`,
      );
      await fetchDriveData(token);
    } catch (err) {
      if (err instanceof DriveApiError && err.isUnauthorized) {
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (file: DriveFile) => {
    if (!token) return;
    setDownloadingId(file.id);
    try {
      await downloadDriveFile(token, file);
    } catch (err) {
      if (err instanceof DriveApiError && err.isUnauthorized) {
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const executeConfirmedMutation = async () => {
    if (!token || !pendingMutation) return;
    const action = pendingMutation;
    setMutating(true);
    try {
      if (action.kind === "trash") {
        await trashDriveFile(token, action.file.id, true);
        toast.success(
          isArabic
            ? `تم نقل «${action.file.name}» إلى سلة المهملات`
            : `Moved "${action.file.name}" to trash`,
        );
      } else if (action.kind === "restore") {
        await trashDriveFile(token, action.file.id, false);
        toast.success(
          isArabic ? `تمت استعادة «${action.file.name}»` : `Restored "${action.file.name}"`,
        );
      } else if (action.kind === "delete") {
        await deleteDriveFile(token, action.file.id);
        toast.success(
          isArabic
            ? `تم حذف «${action.file.name}» نهائيًا`
            : `Permanently deleted "${action.file.name}"`,
        );
      } else if (action.kind === "star") {
        await setDriveFileStarred(token, action.file.id, action.nextStarred);
        toast.success(
          action.nextStarred
            ? isArabic
              ? `تمت إضافة «${action.file.name}» للمميزة`
              : `Starred "${action.file.name}"`
            : isArabic
              ? `تمت إزالة «${action.file.name}» من المميزة`
              : `Unstarred "${action.file.name}"`,
        );
      } else if (action.kind === "rename") {
        await renameDriveFile(token, action.file.id, action.nextName);
        toast.success(
          isArabic ? `تم تغيير الاسم إلى «${action.nextName}»` : `Renamed to "${action.nextName}"`,
        );
      }
      setPendingMutation(null);
      await fetchDriveData(token);
    } catch (err) {
      if (err instanceof DriveApiError && err.isUnauthorized) {
        setPendingMutation(null);
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setMutating(false);
    }
  };

  const confirmDialogContent = useMemo(() => {
    if (!pendingMutation) return null;
    switch (pendingMutation.kind) {
      case "trash":
        return {
          title: isArabic ? "نقل إلى سلة المهملات؟" : "Move file to Trash?",
          description: isArabic
            ? `سيتم نقل «${pendingMutation.file.name}» إلى سلة المهملات في Google Drive. يمكنك استعادته لاحقًا.`
            : `Move "${pendingMutation.file.name}" to your Google Drive Trash? You can restore it later.`,
          confirmLabel: isArabic ? "نقل للسلة" : "Move to Trash",
          destructive: true,
        };
      case "restore":
        return {
          title: isArabic ? "استعادة من سلة المهملات؟" : "Restore from Trash?",
          description: isArabic
            ? `هل تريد استعادة «${pendingMutation.file.name}» إلى ملفات Google Drive؟`
            : `Restore "${pendingMutation.file.name}" back to Google Drive?`,
          confirmLabel: isArabic ? "استعادة" : "Restore",
          destructive: false,
        };
      case "delete":
        return {
          title: isArabic ? "حذف نهائي من Google Drive؟" : "Permanently delete from Google Drive?",
          description: isArabic
            ? `تحذير: سيتم حذف «${pendingMutation.file.name}» نهائيًا من Google Drive ولا يمكن التراجع عن هذا الإجراء.`
            : `Warning: "${pendingMutation.file.name}" will be permanently deleted from Google Drive. This action cannot be undone.`,
          confirmLabel: isArabic ? "حذف نهائي" : "Delete Forever",
          destructive: true,
        };
      case "star":
        return {
          title: pendingMutation.nextStarred
            ? isArabic
              ? "إضافة إلى المميزة بنجمة؟"
              : "Add to Starred?"
            : isArabic
              ? "إزالة من المميزة بنجمة؟"
              : "Remove from Starred?",
          description: isArabic
            ? `تحديث حالة النجمة للملف «${pendingMutation.file.name}» في Google Drive؟`
            : `Update starred status for "${pendingMutation.file.name}" in Google Drive?`,
          confirmLabel: isArabic ? "تأكيد" : "Confirm",
          destructive: false,
        };
      case "rename":
        return {
          title: isArabic ? "تأكيد إعادة التسمية" : "Confirm Rename",
          description: isArabic
            ? `سيتم تغيير اسم «${pendingMutation.file.name}» في Google Drive إلى «${pendingMutation.nextName}».`
            : `Rename "${pendingMutation.file.name}" in Google Drive to "${pendingMutation.nextName}"?`,
          confirmLabel: isArabic ? "حفظ الاسم الجديد" : "Save Name",
          destructive: false,
        };
    }
  }, [isArabic, pendingMutation]);

  const quotaUsage = Number(about?.storageQuota?.usage ?? 0);
  const quotaLimit = Number(about?.storageQuota?.limit ?? 0);
  const quotaPct = quotaLimit > 0 ? Math.min(100, Math.round((quotaUsage / quotaLimit) * 100)) : 0;

  if (isCheckingAuth) {
    return (
      <section className="rounded-2xl border border-border bg-card p-10 text-center">
        <Loader2 className="mx-auto size-7 animate-spin text-primary" aria-hidden="true" />
        <p className="mt-3 text-sm text-muted-foreground">
          {isArabic ? "جارٍ التحقق من حالة ربط Google Drive..." : "Checking Google Drive session..."}
        </p>
      </section>
    );
  }

  if (needsAuth) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-10">
        <div className="mx-auto max-w-2xl text-center space-y-5">
          <div className="mx-auto grid size-14 place-items-center rounded-xl bg-primary/10 text-primary">
            <HardDrive className="size-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-primary">
              {isArabic ? "Google Drive · العزب ارت" : "Google Drive · ALAZAB ART"}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-foreground">
              {isArabic
                ? "ربط مساحة Google Drive بإذنك المباشر"
                : "Connect Your Google Drive Workspace"}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {isArabic
                ? "قم بتسجيل الدخول بحساب جوجل لتصفح مجلدات ومخططات مشروعاتك، البحث الفوري في Google Drive، رفع الملفات، إنشاء المجلدات، وتنزيل المستندات مباشرة من داخل منصة العزب ارت."
                : "Sign in with Google to browse project folders, search drawings and PDFs, upload deliverables, create folders, and download files directly inside ALAZAB ART."}
            </p>
          </div>

          <div className="grid gap-3 text-start sm:grid-cols-3 pt-2">
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "تصفح وبحث مباشر" : "Live Browse & Search"}
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {isArabic
                  ? "استعراض المجلدات المتداخلة، المميزة بنجمة، والبحث بالاسم."
                  : "Navigate nested folders, starred files, and instant filename search."}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "رفع وتنزيل وتصدير" : "Upload & Export"}
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {isArabic
                  ? "رفع المخططات والملفات الجديدة، وتصدير مستندات Google Docs بصيغة PDF."
                  : "Upload deliverables to any folder and export Docs/Sheets directly."}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "تحكم آمن ومؤكّد" : "Confirmed Operations"}
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {isArabic
                  ? "تبقى صلاحية الوصول في الذاكرة فقط، مع تأكيد صريح قبل أي تعديل أو حذف."
                  : "Access tokens stay in memory only, with explicit confirmation before edits or deletes."}
              </p>
            </div>
          </div>

          {authNotice && (
            <div
              role="alert"
              className="mx-auto flex max-w-lg items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-start text-xs text-destructive"
            >
              <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{authNotice}</span>
            </div>
          )}

          <div className="pt-2 flex flex-col items-center gap-2">
            <GoogleSignInButton
              onClick={() => void handleLogin()}
              loading={isLoggingIn}
              label={isArabic ? "تسجيل الدخول بحساب جوجل" : "Sign in with Google"}
            />
            <span className="text-[11px] text-muted-foreground">
              {isArabic
                ? "لا يتم تخزين كلمة مرورك أو رمز الوصول في ذاكرة المتصفح الدائمة."
                : "Your password and OAuth token are never saved to browser localStorage."}
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card overflow-hidden">
      {/* Connected Account & Quota Header */}
      <div className="border-b border-border bg-background/50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <HardDrive className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-foreground truncate">
                {isArabic ? "متصفح Google Drive المتصل" : "Connected Google Drive"}
              </h2>
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {isArabic ? "● متصل" : "● Connected"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground truncate" dir="ltr">
              {about?.user?.displayName || user?.displayName || "Google Account"} ·{" "}
              {about?.user?.emailAddress || user?.email || ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {quotaLimit > 0 && (
            <div className="min-w-[170px] space-y-1">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{isArabic ? "المساحة المستخدمة" : "Storage used"}</span>
                <span dir="ltr" className="font-mono">
                  {formatDriveBytes(quotaUsage)} / {formatDriveBytes(quotaLimit)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-sm bg-secondary">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleLogout()}
            className="gap-1.5"
          >
            <LogOut className="size-3.5" aria-hidden="true" />
            <span>{isArabic ? "فصل الحساب" : "Disconnect"}</span>
          </Button>
        </div>
      </div>

      {/* Toolbar: Search, Filters, Upload & New Folder */}
      <div className="border-b border-border p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={isArabic ? "ابحث في ملفات Drive..." : "Search Drive files..."}
                className="h-9 w-56 sm:w-64 ps-9"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm" className="h-9">
              {isArabic ? "بحث" : "Search"}
            </Button>
            {activeQuery && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9"
                onClick={() => {
                  setSearchInput("");
                  setActiveQuery("");
                }}
              >
                {isArabic ? "مسح" : "Clear"}
              </Button>
            )}
          </form>

          <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
            {(
              [
                ["all", isArabic ? "الكل" : "All"],
                ["folders", isArabic ? "المجلدات" : "Folders"],
                ["starred", isArabic ? "المميزة" : "Starred"],
                ["trash", isArabic ? "المهملات" : "Trash"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  filter === key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={(e) => void handleUploadSelected(e)}
            className="hidden"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || filter === "trash"}
            className="gap-1.5"
          >
            {uploading ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-3.5" aria-hidden="true" />
            )}
            <span>{isArabic ? "رفع ملف" : "Upload File"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setNewFolderOpen(true)}
            disabled={filter === "trash"}
            className="gap-1.5"
          >
            <FolderPlus className="size-3.5" aria-hidden="true" />
            <span>{isArabic ? "مجلد جديد" : "New Folder"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => token && void fetchDriveData(token)}
            disabled={loadingFiles}
            aria-label={isArabic ? "تحديث" : "Refresh"}
          >
            <RefreshCw
              className={`size-3.5 ${loadingFiles ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </Button>
          <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label={isArabic ? "عرض قائمة" : "List view"}
              className={`grid size-7 place-items-center rounded-md ${
                viewMode === "list"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="size-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label={isArabic ? "عرض شبكة" : "Grid view"}
              className={`grid size-7 place-items-center rounded-md ${
                viewMode === "grid"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Folder Breadcrumbs */}
      {!activeQuery && filter !== "trash" && filter !== "starred" && (
        <nav
          aria-label={isArabic ? "مسار المجلد" : "Folder path"}
          className="flex flex-wrap items-center gap-1 border-b border-border bg-background/30 px-4 py-2.5 text-xs"
        >
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <span key={crumb.id} className="inline-flex items-center gap-1">
                {idx > 0 && (
                  <CrumbArrow className="size-3.5 text-muted-foreground" aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => jumpToCrumb(idx)}
                  disabled={isLast}
                  className={`rounded px-1.5 py-0.5 transition-colors ${
                    isLast
                      ? "font-semibold text-foreground cursor-default"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  {crumb.name}
                </button>
              </span>
            );
          })}
        </nav>
      )}

      {/* Body: Loading Skeleton, Error, Empty, or Files */}
      <div className="p-4">
        {loadError && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              <span>{loadError}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => token && void fetchDriveData(token)}
              >
                {isArabic ? "إعادة المحاولة" : "Retry"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleLogin()}
              >
                {isArabic ? "إعادة المصادقة" : "Re-authenticate"}
              </Button>
            </div>
          </div>
        )}

        {loadingFiles ? (
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-12 w-full animate-pulse rounded-lg border border-border/60 bg-secondary/40"
              />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Folder className="mx-auto size-9 text-muted-foreground/70" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">
              {activeQuery
                ? isArabic
                  ? `لا توجد ملفات مطابقة لـ «${activeQuery}»`
                  : `No files matched "${activeQuery}"`
                : filter === "trash"
                  ? isArabic
                    ? "سلة المهملات فارغة"
                    : "Trash is empty"
                  : isArabic
                    ? "هذا المجلد فارغ حاليًا"
                    : "This folder is currently empty"}
            </p>
            <p className="text-xs text-muted-foreground">
              {isArabic
                ? "يمكنك رفع ملفات جديدة أو إنشاء مجلد من شريط الأدوات أعلاه."
                : "Upload new files or create a folder from the toolbar above."}
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {files.map((file) => {
              const folder = isDriveFolder(file);
              const { Icon, tone } = fileIconFor(file.mimeType);
              return (
                <div
                  key={file.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-background/60 p-4 transition-colors hover:border-primary/40"
                >
                  <div className="flex items-start gap-3">
                    <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary/70">
                      <Icon className={`size-5 ${tone}`} aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      {folder && !file.trashed ? (
                        <button
                          type="button"
                          onClick={() => openFolder(file)}
                          className="text-start text-sm font-semibold text-foreground hover:text-primary line-clamp-2 break-all"
                        >
                          {file.name}
                        </button>
                      ) : (
                        <div className="text-sm font-semibold text-foreground line-clamp-2 break-all">
                          {file.name}
                        </div>
                      )}
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {folder ? (isArabic ? "مجلد" : "Folder") : formatDriveBytes(file.size)}{" "}
                        {file.modifiedTime
                          ? `· ${new Date(file.modifiedTime).toLocaleDateString(
                              isArabic ? "ar-EG" : "en-US",
                            )}`
                          : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1 border-t border-border/60 pt-2.5">
                    {file.webViewLink && (
                      <Button asChild variant="ghost" size="icon" className="size-7">
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={isArabic ? "فتح في Drive" : "Open in Drive"}
                        >
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </a>
                      </Button>
                    )}
                    {!folder && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        disabled={downloadingId === file.id}
                        onClick={() => void handleDownload(file)}
                        title={isArabic ? "تنزيل" : "Download"}
                      >
                        {downloadingId === file.id ? (
                          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="size-3.5" aria-hidden="true" />
                        )}
                      </Button>
                    )}
                    {!file.trashed ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() =>
                            setPendingMutation({
                              kind: "star",
                              file,
                              nextStarred: !file.starred,
                            })
                          }
                          title={
                            file.starred
                              ? isArabic
                                ? "إزالة النجمة"
                                : "Unstar"
                              : isArabic
                                ? "تمييز"
                                : "Star"
                          }
                        >
                          <Star
                            className={`size-3.5 ${file.starred ? "fill-amber-400 text-amber-400" : ""}`}
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() => {
                            setRenameDraftFile(file);
                            setRenameDraftValue(file.name);
                          }}
                          title={isArabic ? "إعادة تسمية" : "Rename"}
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-destructive hover:text-destructive"
                          onClick={() => setPendingMutation({ kind: "trash", file })}
                          title={isArabic ? "نقل للسلة" : "Move to trash"}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() => setPendingMutation({ kind: "restore", file })}
                          title={isArabic ? "استعادة" : "Restore"}
                        >
                          <RotateCcw className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-destructive hover:text-destructive"
                          onClick={() => setPendingMutation({ kind: "delete", file })}
                          title={isArabic ? "حذف نهائي" : "Delete permanently"}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
            {files.map((file) => {
              const folder = isDriveFolder(file);
              const { Icon, tone } = fileIconFor(file.mimeType);
              return (
                <div
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-3 bg-background/40 px-4 py-3 transition-colors hover:bg-secondary/35"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Icon className={`size-5 shrink-0 ${tone}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      {folder && !file.trashed ? (
                        <button
                          type="button"
                          onClick={() => openFolder(file)}
                          className="block max-w-full truncate text-start text-sm font-medium text-foreground hover:text-primary"
                        >
                          {file.name}
                        </button>
                      ) : (
                        <div className="truncate text-sm font-medium text-foreground">
                          {file.name}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span>
                          {folder ? (isArabic ? "مجلد" : "Folder") : formatDriveBytes(file.size)}
                        </span>
                        {file.modifiedTime && (
                          <span>
                            ·{" "}
                            {new Date(file.modifiedTime).toLocaleDateString(
                              isArabic ? "ar-EG" : "en-US",
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {file.webViewLink && (
                      <Button asChild variant="ghost" size="icon" className="size-8">
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={isArabic ? "فتح في Google Drive" : "Open in Google Drive"}
                        >
                          <ExternalLink className="size-4" aria-hidden="true" />
                        </a>
                      </Button>
                    )}
                    {!folder && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        disabled={downloadingId === file.id}
                        onClick={() => void handleDownload(file)}
                        title={isArabic ? "تنزيل" : "Download"}
                      >
                        {downloadingId === file.id ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="size-4" aria-hidden="true" />
                        )}
                      </Button>
                    )}
                    {!file.trashed ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() =>
                            setPendingMutation({
                              kind: "star",
                              file,
                              nextStarred: !file.starred,
                            })
                          }
                          title={
                            file.starred
                              ? isArabic
                                ? "إزالة النجمة"
                                : "Unstar"
                              : isArabic
                                ? "تمييز"
                                : "Star"
                          }
                        >
                          <Star
                            className={`size-4 ${file.starred ? "fill-amber-400 text-amber-400" : ""}`}
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => {
                            setRenameDraftFile(file);
                            setRenameDraftValue(file.name);
                          }}
                          title={isArabic ? "إعادة تسمية" : "Rename"}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:text-destructive"
                          onClick={() => setPendingMutation({ kind: "trash", file })}
                          title={isArabic ? "نقل للسلة" : "Move to Trash"}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => setPendingMutation({ kind: "restore", file })}
                          title={isArabic ? "استعادة" : "Restore"}
                        >
                          <RotateCcw className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:text-destructive"
                          onClick={() => setPendingMutation({ kind: "delete", file })}
                          title={isArabic ? "حذف نهائي" : "Delete permanently"}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {nextPageToken && !loadingFiles && (
          <div className="mt-4 text-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingMore}
              onClick={() =>
                token && void fetchDriveData(token, { append: true, pageToken: nextPageToken })
              }
            >
              {loadingMore && (
                <Loader2 className="me-1.5 size-3.5 animate-spin" aria-hidden="true" />
              )}
              {isArabic ? "تحميل المزيد" : "Load more"}
            </Button>
          </div>
        )}
      </div>

      {/* New Folder Dialog */}
      <Dialog open={newFolderOpen} onOpenChange={setNewFolderOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {isArabic ? "إنشاء مجلد جديد في Drive" : "Create New Drive Folder"}
            </DialogTitle>
            <DialogDescription>
              {isArabic
                ? "سيتم إنشاء المجلد داخل المسار المفتوح حاليًا في حساب Google Drive الخاص بك."
                : "The folder will be created inside the currently opened folder in your Google Drive."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreateFolder(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="drive-new-folder">{isArabic ? "اسم المجلد" : "Folder name"}</Label>
              <Input
                id="drive-new-folder"
                required
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={isArabic ? "مثال: مخططات المشروع 2026" : "e.g., Project Drawings 2026"}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewFolderOpen(false)}>
                {isArabic ? "إلغاء" : "Cancel"}
              </Button>
              <Button type="submit" disabled={creatingFolder || !newFolderName.trim()}>
                {creatingFolder && (
                  <Loader2 className="me-1.5 size-4 animate-spin" aria-hidden="true" />
                )}
                {isArabic ? "إنشاء المجلد" : "Create Folder"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Draft Input Dialog (leads into explicit confirmation modal) */}
      <Dialog
        open={Boolean(renameDraftFile)}
        onOpenChange={(o) => {
          if (!o) setRenameDraftFile(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{isArabic ? "إعادة تسمية العنصر" : "Rename Item"}</DialogTitle>
            <DialogDescription>
              {isArabic
                ? "أدخل الاسم الجديد ثم أكّد التعديل لحفظه في Google Drive."
                : "Enter the new name, then confirm to save changes in Google Drive."}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!renameDraftFile) return;
              const nextName = renameDraftValue.trim();
              if (!nextName || nextName === renameDraftFile.name) {
                setRenameDraftFile(null);
                return;
              }
              const target = renameDraftFile;
              setRenameDraftFile(null);
              setPendingMutation({ kind: "rename", file: target, nextName });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="drive-rename-input">{isArabic ? "الاسم الجديد" : "New name"}</Label>
              <Input
                id="drive-rename-input"
                required
                autoFocus
                value={renameDraftValue}
                onChange={(e) => setRenameDraftValue(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameDraftFile(null)}>
                {isArabic ? "إلغاء" : "Cancel"}
              </Button>
              <Button type="submit" disabled={!renameDraftValue.trim()}>
                {isArabic ? "متابعة للتأكيد" : "Continue"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Explicit Confirmation Dialog for all update/modify/delete Drive operations */}
      {confirmDialogContent && (
        <ConfirmDialog
          open={Boolean(pendingMutation)}
          onOpenChange={(o) => {
            if (!o && !mutating) setPendingMutation(null);
          }}
          title={confirmDialogContent.title}
          description={confirmDialogContent.description}
          confirmLabel={
            mutating
              ? isArabic
                ? "جارٍ التنفيذ..."
                : "Processing..."
              : confirmDialogContent.confirmLabel
          }
          cancelLabel={isArabic ? "إلغاء" : "Cancel"}
          destructive={confirmDialogContent.destructive}
          onConfirm={executeConfirmedMutation}
        />
      )}
    </section>
  );
}
