import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  ExternalLink,
  FilePlus2,
  FileText,
  Loader2,
  LogOut,
  PencilLine,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { GoogleSignInButton } from "@/components/drive/GoogleSignInButton";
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
import { Textarea } from "@/components/ui/textarea";
import {
  appendTextToGoogleDocument,
  createGoogleDocument,
  DocsApiError,
  extractDocumentBlocks,
  extractDocumentPlainText,
  getGoogleDocument,
  googleDocWebUrl,
  listGoogleDocs,
  replaceGoogleDocumentText,
  trashGoogleDocument,
  type DriveDocSummary,
  type GoogleDocument,
} from "@/lib/google-docs/api";
import {
  clearWorkspaceAccessToken,
  googleWorkspaceSignIn,
  initWorkspaceAuth,
  logoutWorkspace,
} from "@/lib/google-drive/auth";
import { useLang } from "@/lib/i18n";

type DocViewMode = "preview" | "append" | "edit";

type PendingDocMutation =
  | { kind: "append"; doc: GoogleDocument; text: string }
  | { kind: "replace"; doc: GoogleDocument; newText: string }
  | { kind: "trash"; doc: DriveDocSummary };

interface GoogleDocsExplorerProps {
  onConnectionChange?: (connected: boolean, email?: string) => void;
}

export function GoogleDocsExplorer({ onConnectionChange }: GoogleDocsExplorerProps) {
  const { lang } = useLang();
  const isArabic = lang === "ar";
  const locale = isArabic ? "ar-EG" : "en-US";

  // Auth lifecycle gated behind isCheckingAuth and needsAuth.
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Documents list & active document state
  const [docs, setDocs] = useState<DriveDocSummary[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");

  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<GoogleDocument | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  // Editor / Append state
  const [viewMode, setViewMode] = useState<DocViewMode>("preview");
  const [appendText, setAppendText] = useState("");
  const [editDraftText, setEditDraftText] = useState("");

  // Create New Google Doc dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState("");
  const [newDocBody, setNewDocBody] = useState("");
  const [creatingDoc, setCreatingDoc] = useState(false);

  // Mandatory explicit confirmation dialog for updating / trashing documents
  const [pendingMutation, setPendingMutation] = useState<PendingDocMutation | null>(null);
  const [mutating, setMutating] = useState(false);

  useEffect(() => {
    const unsubscribe = initWorkspaceAuth(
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
        setDocs([]);
        setActiveDoc(null);
        setSelectedDocId(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
        onConnectionChange?.(false);
      },
    );
    return unsubscribe;
  }, [onConnectionChange]);

  const handleUnauthorized = useCallback(() => {
    clearWorkspaceAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(
      isArabic
        ? "انتهت صلاحية جلسة Google Docs. يرجى تسجيل الدخول مجددًا للمتابعة."
        : "Your Google Docs session expired. Please sign in again to continue.",
    );
    onConnectionChange?.(false);
  }, [isArabic, onConnectionChange]);

  const openDocument = useCallback(
    async (accessToken: string, documentId: string) => {
      setSelectedDocId(documentId);
      setLoadingDoc(true);
      setDocError(null);
      try {
        const fetched = await getGoogleDocument(accessToken, documentId);
        setActiveDoc(fetched);
        setEditDraftText(extractDocumentPlainText(fetched));
        setAppendText("");
      } catch (err) {
        if (err instanceof DocsApiError && err.isUnauthorized) {
          handleUnauthorized();
          return;
        }
        setDocError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingDoc(false);
      }
    },
    [handleUnauthorized],
  );

  const fetchDocList = useCallback(
    async (
      accessToken: string,
      opts: { append?: boolean; pageToken?: string; autoSelectId?: string } = {},
    ) => {
      if (opts.append) {
        setLoadingMore(true);
      } else {
        setLoadingList(true);
        setListError(null);
      }

      try {
        const res = await listGoogleDocs(accessToken, {
          ...(activeQuery ? { query: activeQuery } : {}),
          ...(opts.pageToken ? { pageToken: opts.pageToken } : {}),
        });
        setDocs((prev) => (opts.append ? [...prev, ...res.docs] : res.docs));
        setNextPageToken(res.nextPageToken);

        if (!opts.append) {
          const targetId =
            opts.autoSelectId ??
            (selectedDocId && res.docs.some((d) => d.id === selectedDocId)
              ? selectedDocId
              : (res.docs[0]?.id ?? null));
          if (targetId) {
            await openDocument(accessToken, targetId);
          } else {
            setSelectedDocId(null);
            setActiveDoc(null);
          }
        }
      } catch (err) {
        if (err instanceof DocsApiError && err.isUnauthorized) {
          handleUnauthorized();
          return;
        }
        setListError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingList(false);
        setLoadingMore(false);
      }
    },
    [activeQuery, handleUnauthorized, openDocument, selectedDocId],
  );

  useEffect(() => {
    if (token && !needsAuth) {
      void fetchDocList(token);
    }
    // Intentionally re-run when connection or search query changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, needsAuth, activeQuery]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleWorkspaceSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      onConnectionChange?.(true, result.user.email ?? undefined);
      toast.success(isArabic ? "تم ربط مستندات جوجل بنجاح" : "Google Docs connected successfully");
    } catch (err) {
      console.error("Google Docs login failed:", err);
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
    await logoutWorkspace();
    setUser(null);
    setToken(null);
    setDocs([]);
    setActiveDoc(null);
    setSelectedDocId(null);
    setNeedsAuth(true);
    onConnectionChange?.(false);
    toast.success(isArabic ? "تم فصل حساب جوجل" : "Disconnected Google account");
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newDocTitle.trim()) return;
    setCreatingDoc(true);
    try {
      const created = await createGoogleDocument(token, newDocTitle, newDocBody);
      setCreateOpen(false);
      setNewDocTitle("");
      setNewDocBody("");
      setViewMode("preview");
      toast.success(
        isArabic
          ? `تم إنشاء المستند «${created.title}» في Google Docs`
          : `Created Google Doc "${created.title}"`,
      );
      await fetchDocList(token, { autoSelectId: created.documentId });
    } catch (err) {
      if (err instanceof DocsApiError && err.isUnauthorized) {
        setCreateOpen(false);
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setCreatingDoc(false);
    }
  };

  const executeConfirmedMutation = async () => {
    if (!token || !pendingMutation) return;
    const action = pendingMutation;
    setMutating(true);
    try {
      if (action.kind === "append") {
        const updated = await appendTextToGoogleDocument(
          token,
          action.doc.documentId,
          action.text,
          action.doc.revisionId,
        );
        setActiveDoc(updated);
        setEditDraftText(extractDocumentPlainText(updated));
        setAppendText("");
        setViewMode("preview");
        toast.success(
          isArabic
            ? `تمت إضافة النص إلى «${action.doc.title}»`
            : `Appended text to "${action.doc.title}"`,
        );
      } else if (action.kind === "replace") {
        const updated = await replaceGoogleDocumentText(token, action.doc, action.newText);
        setActiveDoc(updated);
        setEditDraftText(extractDocumentPlainText(updated));
        setViewMode("preview");
        toast.success(
          isArabic
            ? `تم تحديث محتوى «${action.doc.title}»`
            : `Updated content of "${action.doc.title}"`,
        );
      } else if (action.kind === "trash") {
        await trashGoogleDocument(token, action.doc.id);
        toast.success(
          isArabic
            ? `تم نقل «${action.doc.name}» إلى سلة المحذوفات`
            : `Moved "${action.doc.name}" to Trash`,
        );
        setPendingMutation(null);
        await fetchDocList(token);
        return;
      }
      setPendingMutation(null);
    } catch (err) {
      if (err instanceof DocsApiError && err.isUnauthorized) {
        setPendingMutation(null);
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setMutating(false);
    }
  };

  const previewBlocks = useMemo(() => extractDocumentBlocks(activeDoc), [activeDoc]);
  const selectedSummary = useMemo(
    () => docs.find((d) => d.id === selectedDocId) ?? null,
    [docs, selectedDocId],
  );

  const confirmDialogData = useMemo(() => {
    if (!pendingMutation) return null;
    if (pendingMutation.kind === "append") {
      return {
        title: isArabic ? "تأكيد إضافة نص إلى المستند" : "Confirm Appending to Document",
        description: isArabic
          ? `سيتم إضافة النص الجديد إلى نهاية مستند Google Docs «${pendingMutation.doc.title}».`
          : `Append the entered text to the end of Google Doc "${pendingMutation.doc.title}"?`,
        confirmLabel: isArabic ? "إضافة وحفظ" : "Append Text",
        destructive: false,
      };
    }
    if (pendingMutation.kind === "replace") {
      return {
        title: isArabic ? "تأكيد تحديث نص المستند" : "Confirm Updating Document Text",
        description: isArabic
          ? `تحذير: سيتم استبدال المحتوى النصي في مستند «${pendingMutation.doc.title}» بالنص المحرر حاليًا.`
          : `Update the body text of "${pendingMutation.doc.title}" with your edited content?`,
        confirmLabel: isArabic ? "حفظ التعديلات" : "Save Document",
        destructive: false,
      };
    }
    return {
      title: isArabic ? "نقل المستند إلى سلة المحذوفات؟" : "Move Google Doc to Trash?",
      description: isArabic
        ? `سيتم نقل المستند «${pendingMutation.doc.name}» إلى سلة محذوفات Google Drive.`
        : `Move "${pendingMutation.doc.name}" to Google Drive Trash?`,
      confirmLabel: isArabic ? "نقل إلى المهملات" : "Move to Trash",
      destructive: true,
    };
  }, [isArabic, pendingMutation]);

  if (isCheckingAuth) {
    return (
      <section className="rounded-2xl border border-border bg-card p-10 text-center">
        <Loader2 className="mx-auto size-7 animate-spin text-primary" aria-hidden="true" />
        <p className="mt-3 text-sm text-muted-foreground">
          {isArabic ? "جارٍ التحقق من حالة ربط Google Docs..." : "Checking Google Docs session..."}
        </p>
      </section>
    );
  }

  if (needsAuth) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-10">
        <div className="mx-auto max-w-2xl space-y-5 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-xl bg-primary/10 text-primary">
            <FileText className="size-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-primary">
              {isArabic ? "Google Docs · العزب ارت" : "Google Docs · ALAZAB ART"}
            </p>
            <h2 className="text-xl font-bold text-foreground sm:text-2xl">
              {isArabic
                ? "ربط مستندات Google للمراجعة والتحرير المباشر"
                : "Connect Google Docs for Live Document Editing"}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {isArabic
                ? "سجّل الدخول بحساب جوجل لاستعراض مستندات العقود والمحاضر والمواصفات الفنية على Google Docs، إنشاء مستندات جديدة، وقراءة أو تحرير النصوص مباشرة مع تأكيد صريح قبل أي تعديل أو حذف."
                : "Sign in with Google to browse your project specifications, minutes, and contracts in Google Docs, create new documents, and preview or edit document text with explicit confirmation before every update."}
            </p>
          </div>

          <div className="grid gap-3 pt-2 text-start sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "تصفح وبحث فوري" : "Live Docs Library"}
              </div>
              <p className="leading-relaxed text-muted-foreground">
                {isArabic
                  ? "جلب مستندات Google Docs بالبحث الفوري وعرض العناوين والفقرات والجداول."
                  : "Browse and search Google Docs directly with clean heading and table previews."}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "إنشاء وإضافة نصوص" : "Create & BatchUpdate"}
              </div>
              <p className="leading-relaxed text-muted-foreground">
                {isArabic
                  ? "إنشاء مستندات جديدة أو إضافة فقرات وتحرير النص مع حماية المراجعات."
                  : "Create new Google Docs or edit existing text safely using revision checks."}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "حماية وتأكيد التعديلات" : "Confirmed Edits Only"}
              </div>
              <p className="leading-relaxed text-muted-foreground">
                {isArabic
                  ? "لا يتم تعديل أو حذف أي مستند قبل موافقتك الواضحة داخل نافذة التأكيد."
                  : "No existing document is overwritten or trashed without explicit confirmation."}
              </p>
            </div>
          </div>

          {authNotice && (
            <div
              role="alert"
              className="mx-auto flex max-w-lg items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-start text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{authNotice}</span>
            </div>
          )}

          <div className="flex flex-col items-center gap-2 pt-2">
            <GoogleSignInButton
              onClick={() => void handleLogin()}
              loading={isLoggingIn}
              label={isArabic ? "تسجيل الدخول بحساب جوجل" : "Sign in with Google"}
            />
            <span className="text-[11px] text-muted-foreground">
              {isArabic
                ? "لا يتم حفظ رمز الوصول في التخزين الدائم للمتصفح."
                : "OAuth access tokens stay strictly in memory."}
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      {/* Connected Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-background/50 p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <FileText className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-foreground">
              {isArabic ? "مستندات Google المتصلة" : "Connected Google Docs"}
            </h2>
            <p className="truncate text-xs text-muted-foreground" dir="ltr">
              {user?.displayName || "Google Account"} · {user?.email || ""} ·{" "}
              <span className="font-mono tabular-nums">
                {docs.length} {isArabic ? "مستند" : "docs"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => setCreateOpen(true)}
            className="gap-1.5 whitespace-nowrap"
          >
            <FilePlus2 className="size-3.5" aria-hidden="true" />
            <span>{isArabic ? "مستند Google جديد" : "New Google Doc"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => token && void fetchDocList(token)}
            disabled={loadingList}
            className="gap-1.5 whitespace-nowrap"
          >
            <RefreshCw
              className={`size-3.5 ${loadingList ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{isArabic ? "تحديث" : "Refresh"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleLogout()}
            className="gap-1.5 whitespace-nowrap"
          >
            <LogOut className="size-3.5" aria-hidden="true" />
            <span>{isArabic ? "فصل الحساب" : "Disconnect"}</span>
          </Button>
        </div>
      </div>

      {/* Split Workspace: Documents List + Document Reader / Editor */}
      <div className="grid lg:grid-cols-12">
        {/* Left/Start Rail: Google Docs List */}
        <aside className="flex flex-col border-b border-border bg-background/30 p-4 lg:col-span-4 lg:border-b-0 lg:border-e">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActiveQuery(searchInput.trim());
            }}
            className="mb-3 flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={isArabic ? "ابحث في المستندات..." : "Search Google Docs..."}
                className="h-9 ps-9 text-xs"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm" className="h-9 whitespace-nowrap">
              {isArabic ? "بحث" : "Search"}
            </Button>
          </form>

          {activeQuery && (
            <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="truncate">
                {isArabic ? `النتائج لـ «${activeQuery}»` : `Results for "${activeQuery}"`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setActiveQuery("");
                }}
                className="font-semibold text-primary hover:underline"
              >
                {isArabic ? "مسح" : "Clear"}
              </button>
            </div>
          )}

          {listError && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive space-y-2"
            >
              <p>{listError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => token && void fetchDocList(token)}
              >
                {isArabic ? "إعادة المحاولة" : "Retry"}
              </Button>
            </div>
          )}

          {loadingList ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-xl border border-border/60 bg-secondary/40"
                />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center space-y-2">
              <FileText className="mx-auto size-8 text-muted-foreground/70" aria-hidden="true" />
              <p className="text-xs font-medium text-foreground">
                {activeQuery
                  ? isArabic
                    ? `لا توجد مستندات مطابقة لـ «${activeQuery}»`
                    : `No Google Docs matched "${activeQuery}"`
                  : isArabic
                    ? "لا توجد مستندات Google Docs في حسابك"
                    : "No Google Docs found in your account"}
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() => setCreateOpen(true)}
                className="gap-1.5"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>{isArabic ? "إنشاء مستند" : "Create Doc"}</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-1.5 overflow-y-auto max-h-[540px] pe-1">
              {docs.map((doc) => {
                const isSelected = doc.id === selectedDocId;
                const modified = doc.modifiedTime
                  ? new Intl.DateTimeFormat(locale, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    }).format(new Date(doc.modifiedTime))
                  : "";

                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      if (token) void openDocument(token, doc.id);
                    }}
                    className={`w-full rounded-xl border p-3 text-start transition-colors ${
                      isSelected
                        ? "border-primary/45 bg-primary/10"
                        : "border-border/70 bg-background/60 hover:border-primary/30 hover:bg-secondary/40"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <FileText
                        className={`mt-0.5 size-4 shrink-0 ${
                          isSelected ? "text-primary" : "text-muted-foreground"
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="truncate text-sm font-semibold text-foreground" dir="auto">
                          {doc.name}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground tabular-nums">
                          {modified}
                          {doc.owners?.[0]?.displayName ? ` · ${doc.owners[0].displayName}` : ""}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}

              {nextPageToken && (
                <div className="pt-2 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loadingMore}
                    onClick={() =>
                      token && void fetchDocList(token, { append: true, pageToken: nextPageToken })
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
          )}
        </aside>

        {/* Right/Main Workspace: Document Viewer & Editor */}
        <div className="p-4 sm:p-6 lg:col-span-8">
          {loadingDoc ? (
            <div className="space-y-4 py-6">
              <div className="h-7 w-1/2 animate-pulse rounded-lg bg-secondary/50" />
              <div className="h-4 w-1/3 animate-pulse rounded bg-secondary/40" />
              <div className="h-64 animate-pulse rounded-xl border border-border/60 bg-secondary/30" />
            </div>
          ) : docError ? (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-xs text-destructive space-y-3"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{docError}</span>
              </div>
              <div className="flex items-center gap-2">
                {selectedDocId && token && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void openDocument(token, selectedDocId)}
                  >
                    {isArabic ? "إعادة التحميل" : "Retry"}
                  </Button>
                )}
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
          ) : !activeDoc ? (
            <div className="py-16 text-center space-y-2">
              <FileText className="mx-auto size-10 text-muted-foreground/70" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">
                {isArabic ? "اختر مستندًا لعرضه أو تحريره" : "Select a document to preview or edit"}
              </p>
              <p className="text-xs text-muted-foreground">
                {isArabic
                  ? "أو أنشئ مستند Google Docs جديدًا مباشرة من الزر أعلى الصفحة."
                  : "Or create a brand-new Google Doc directly from the toolbar above."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Document Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div className="min-w-0 space-y-1">
                  <h3 className="text-lg font-bold text-foreground break-words" dir="auto">
                    {activeDoc.title}
                  </h3>
                  <p className="text-xs text-muted-foreground font-mono tabular-nums" dir="ltr">
                    ID: {activeDoc.documentId.slice(0, 16)}…
                    {activeDoc.revisionId ? ` · Rev: ${activeDoc.revisionId.slice(0, 10)}…` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={selectedSummary?.webViewLink || googleDocWebUrl(activeDoc.documentId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary whitespace-nowrap"
                  >
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                    <span>{isArabic ? "فتح في Google Docs" : "Open in Google Docs"}</span>
                  </a>
                  {selectedSummary && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 text-xs text-destructive hover:text-destructive whitespace-nowrap"
                      onClick={() => setPendingMutation({ kind: "trash", doc: selectedSummary })}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      <span>{isArabic ? "نقل للمهملات" : "Trash"}</span>
                    </Button>
                  )}
                </div>
              </div>

              {/* Segmented Mode Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
                  {(
                    [
                      ["preview", isArabic ? "معاينة المستند" : "Document Preview"],
                      ["append", isArabic ? "إضافة فقرة" : "Append Section"],
                      ["edit", isArabic ? "تحرير النص" : "Edit Plain Text"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setViewMode(mode);
                        if (mode === "edit") {
                          setEditDraftText(extractDocumentPlainText(activeDoc));
                        }
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        viewMode === mode
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Preview Surface */}
              {viewMode === "preview" && (
                <article className="min-h-[340px] rounded-xl border border-border bg-background p-6 space-y-4">
                  {previewBlocks.length === 0 ? (
                    <p className="text-sm text-muted-foreground italic">
                      {isArabic
                        ? "هذا المستند فارغ حاليًا. انتقل إلى تبويب «إضافة فقرة» لكتابة أول نص."
                        : "This Google Doc is currently empty. Switch to Append Section to add text."}
                    </p>
                  ) : (
                    previewBlocks.map((block, idx) => {
                      if (block.kind === "heading") {
                        if (block.level === 1) {
                          return (
                            <h4
                              key={idx}
                              className="text-xl font-bold text-foreground border-b border-border/60 pb-2"
                              dir="auto"
                            >
                              {block.text}
                            </h4>
                          );
                        }
                        return (
                          <h5
                            key={idx}
                            className="text-base font-semibold text-foreground pt-2"
                            dir="auto"
                          >
                            {block.text}
                          </h5>
                        );
                      }

                      if (block.kind === "table") {
                        return (
                          <div
                            key={idx}
                            className="overflow-x-auto rounded-lg border border-border"
                          >
                            <table className="w-full border-collapse text-xs">
                              <tbody>
                                {block.rows.map((row, rIdx) => (
                                  <tr key={rIdx} className="border-b border-border last:border-b-0">
                                    {row.map((cell, cIdx) => (
                                      <td
                                        key={cIdx}
                                        className="border-e border-border last:border-e-0 px-3 py-2 text-foreground"
                                        dir="auto"
                                      >
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      }

                      return (
                        <p
                          key={idx}
                          className={`text-sm leading-7 text-foreground/90 ${
                            block.isBullet
                              ? "ps-4 relative before:content-['•'] before:absolute before:start-0 before:text-primary"
                              : ""
                          }`}
                          dir="auto"
                        >
                          {block.text}
                        </p>
                      );
                    })
                  )}
                </article>
              )}

              {/* Append Mode */}
              {viewMode === "append" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!appendText.trim()) return;
                    setPendingMutation({
                      kind: "append",
                      doc: activeDoc,
                      text: appendText,
                    });
                  }}
                  className="space-y-3 rounded-xl border border-border bg-background/50 p-5"
                >
                  <Label
                    htmlFor="gdoc-append"
                    className="flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <PencilLine className="size-3.5 text-primary" aria-hidden="true" />
                    <span>
                      {isArabic
                        ? "نص للإضافة إلى نهاية المستند"
                        : "Text to append to the end of the document"}
                    </span>
                  </Label>
                  <Textarea
                    id="gdoc-append"
                    rows={8}
                    value={appendText}
                    onChange={(e) => setAppendText(e.target.value)}
                    placeholder={
                      isArabic
                        ? "اكتب الملاحظات الفنية أو بند المحضر الجديد..."
                        : "Write the new section or meeting note..."
                    }
                    dir="auto"
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setViewMode("preview")}>
                      {isArabic ? "إلغاء" : "Cancel"}
                    </Button>
                    <Button type="submit" disabled={!appendText.trim()} className="gap-1.5">
                      <Save className="size-3.5" aria-hidden="true" />
                      <span>{isArabic ? "متابعة للتأكيد" : "Continue to Confirm"}</span>
                    </Button>
                  </div>
                </form>
              )}

              {/* Edit Plain Text Mode */}
              {viewMode === "edit" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setPendingMutation({
                      kind: "replace",
                      doc: activeDoc,
                      newText: editDraftText,
                    });
                  }}
                  className="space-y-3 rounded-xl border border-border bg-background/50 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="gdoc-edit" className="text-xs font-semibold">
                      {isArabic ? "محرر النص الكامل للمستند" : "Full Document Text Editor"}
                    </Label>
                    <span className="text-[11px] text-muted-foreground">
                      {isArabic
                        ? "سيطلب النظام تأكيدًا صريحًا قبل حفظ التعديلات."
                        : "Explicit confirmation is required before saving changes."}
                    </span>
                  </div>
                  <Textarea
                    id="gdoc-edit"
                    rows={14}
                    value={editDraftText}
                    onChange={(e) => setEditDraftText(e.target.value)}
                    className="font-sans leading-7"
                    dir="auto"
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setViewMode("preview")}>
                      {isArabic ? "إلغاء" : "Cancel"}
                    </Button>
                    <Button type="submit" className="gap-1.5">
                      <Save className="size-3.5" aria-hidden="true" />
                      <span>{isArabic ? "حفظ بعد التأكيد" : "Review & Save"}</span>
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create New Google Doc Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!open && !creatingDoc) setCreateOpen(false);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isArabic ? "إنشاء مستند Google Docs جديد" : "Create New Google Doc"}
            </DialogTitle>
            <DialogDescription>
              {isArabic
                ? "سيتم إنشاء مستند جديد مباشرة في حساب Google Docs الخاص بك."
                : "Create a new document directly inside your Google Drive & Docs account."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreateDoc(e)} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="gdoc-new-title">
                {isArabic ? "عنوان المستند *" : "Document title *"}
              </Label>
              <Input
                id="gdoc-new-title"
                required
                value={newDocTitle}
                onChange={(e) => setNewDocTitle(e.target.value)}
                placeholder={
                  isArabic ? "مثال: محضر استلام أعمال التشطيبات" : "e.g., Finishing Works Handover"
                }
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="gdoc-new-body">
                {isArabic ? "المحتوى الابتدائي (اختياري)" : "Initial text (optional)"}
              </Label>
              <Textarea
                id="gdoc-new-body"
                rows={5}
                value={newDocBody}
                onChange={(e) => setNewDocBody(e.target.value)}
                placeholder={
                  isArabic
                    ? "أدخل نصًا تمهيديًا أو اتركه فارغًا..."
                    : "Enter opening text or leave blank..."
                }
                dir="auto"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                {isArabic ? "إلغاء" : "Cancel"}
              </Button>
              <Button type="submit" disabled={creatingDoc || !newDocTitle.trim()}>
                {creatingDoc && (
                  <Loader2 className="me-1.5 size-4 animate-spin" aria-hidden="true" />
                )}
                {isArabic ? "إنشاء المستند" : "Create Document"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mandatory Explicit Confirmation Dialog before Document Updates / Trash */}
      {confirmDialogData && (
        <ConfirmDialog
          open={Boolean(pendingMutation)}
          onOpenChange={(open) => {
            if (!open && !mutating) setPendingMutation(null);
          }}
          title={confirmDialogData.title}
          description={confirmDialogData.description}
          confirmLabel={
            mutating
              ? isArabic
                ? "جارٍ التنفيذ..."
                : "Processing..."
              : confirmDialogData.confirmLabel
          }
          cancelLabel={isArabic ? "إلغاء" : "Cancel"}
          destructive={confirmDialogData.destructive}
          onConfirm={executeConfirmedMutation}
        />
      )}
    </section>
  );
}
