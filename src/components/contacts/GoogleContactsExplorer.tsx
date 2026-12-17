import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  Building2,
  Copy,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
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
import { Textarea } from "@/components/ui/textarea";
import { GoogleSignInButton } from "@/components/drive/GoogleSignInButton";
import {
  ContactsApiError,
  createContact,
  deleteContact,
  displayNameOf,
  getMeProfile,
  listContacts,
  listDirectoryPeople,
  listOtherContacts,
  primaryEmailOf,
  primaryOrgOf,
  primaryPhoneOf,
  searchContacts,
  updateContact,
  whatsappHrefFromPhone,
  type ContactInput,
  type GooglePerson,
} from "@/lib/google-contacts/api";
import {
  clearWorkspaceAccessToken,
  googleWorkspaceSignIn,
  initWorkspaceAuth,
  logoutWorkspace,
} from "@/lib/google-drive/auth";
import { useLang } from "@/lib/i18n";

type ContactsTab = "contacts" | "other" | "directory";

type PendingContactMutation =
  | { kind: "update"; person: GooglePerson; input: ContactInput }
  | { kind: "delete"; person: GooglePerson };

interface GoogleContactsExplorerProps {
  onConnectionChange?: (connected: boolean, email?: string) => void;
}

const EMPTY_FORM: ContactInput = {
  givenName: "",
  familyName: "",
  email: "",
  phone: "",
  organization: "",
  jobTitle: "",
  address: "",
  notes: "",
};

function initialsFrom(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "C"
  );
}

export function GoogleContactsExplorer({ onConnectionChange }: GoogleContactsExplorerProps) {
  const { lang } = useLang();
  const isArabic = lang === "ar";

  // Auth lifecycle gated behind isCheckingAuth and needsAuth.
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Live People API state
  const [meProfile, setMeProfile] = useState<GooglePerson | null>(null);
  const [tab, setTab] = useState<ContactsTab>("contacts");
  const [people, setPeople] = useState<GooglePerson[]>([]);
  const [totalItems, setTotalItems] = useState<number | undefined>(undefined);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [directoryUnsupported, setDirectoryUnsupported] = useState(false);

  // Search state
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<GooglePerson | null>(null);
  const [form, setForm] = useState<ContactInput>(EMPTY_FORM);
  const [savingCreate, setSavingCreate] = useState(false);

  // Mandatory confirmation dialog for update / delete
  const [pendingMutation, setPendingMutation] = useState<PendingContactMutation | null>(null);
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
        setMeProfile(null);
        setPeople([]);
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
        ? "انتهت صلاحية جلسة Google Contacts. يرجى تسجيل الدخول مجددًا للمتابعة."
        : "Your Google Contacts session expired. Please sign in again to continue.",
    );
    onConnectionChange?.(false);
  }, [isArabic, onConnectionChange]);

  const fetchContacts = useCallback(
    async (
      accessToken: string,
      opts: { append?: boolean; pageToken?: string | undefined } = {},
    ) => {
      if (opts.append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setLoadError(null);
        setDirectoryUnsupported(false);
      }

      try {
        if (!meProfile && !opts.append) {
          void getMeProfile(accessToken)
            .then(setMeProfile)
            .catch(() => {
              // ignore profile enrichment errors if primary connections succeed
            });
        }

        let res;
        if (tab === "contacts") {
          if (activeQuery) {
            res = await searchContacts(accessToken, activeQuery);
          } else {
            res = await listContacts(accessToken, {
              ...(opts.pageToken ? { pageToken: opts.pageToken } : {}),
            });
          }
        } else if (tab === "other") {
          res = await listOtherContacts(accessToken, opts.pageToken);
        } else {
          try {
            res = await listDirectoryPeople(accessToken, activeQuery);
          } catch (dirErr) {
            if (
              dirErr instanceof ContactsApiError &&
              (dirErr.status === 403 || dirErr.status === 400)
            ) {
              setDirectoryUnsupported(true);
              setPeople([]);
              setNextPageToken(undefined);
              return;
            }
            throw dirErr;
          }
        }

        setPeople((prev) => (opts.append ? [...prev, ...res.people] : res.people));
        setNextPageToken(res.nextPageToken);
        if (typeof res.totalItems === "number") {
          setTotalItems(res.totalItems);
        }
      } catch (err) {
        if (err instanceof ContactsApiError && err.isUnauthorized) {
          handleUnauthorized();
          return;
        }
        setLoadError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [activeQuery, handleUnauthorized, meProfile, tab],
  );

  useEffect(() => {
    if (token && !needsAuth) {
      void fetchContacts(token);
    }
  }, [token, needsAuth, fetchContacts]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleWorkspaceSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      onConnectionChange?.(true, result.user.email ?? undefined);
      toast.success(
        isArabic ? "تم ربط جهات اتصال جوجل بنجاح" : "Google Contacts connected successfully",
      );
    } catch (err) {
      console.error("Google Contacts login failed:", err);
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
    setMeProfile(null);
    setPeople([]);
    setNeedsAuth(true);
    onConnectionChange?.(false);
    toast.success(isArabic ? "تم فصل حساب جوجل" : "Disconnected Google account");
  };

  const openCreateModal = () => {
    setEditingPerson(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditModal = (person: GooglePerson) => {
    const n = person.names?.[0];
    const org = person.organizations?.[0];
    setEditingPerson(person);
    setForm({
      givenName: n?.givenName || n?.displayName || "",
      familyName: n?.familyName ?? "",
      email: person.emailAddresses?.[0]?.value ?? "",
      phone: person.phoneNumbers?.[0]?.value ?? "",
      organization: org?.name ?? "",
      jobTitle: org?.title ?? "",
      address: person.addresses?.[0]?.formattedValue ?? "",
      notes: person.biographies?.[0]?.value ?? "",
    });
    setFormOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !form.givenName.trim()) return;

    if (editingPerson) {
      const target = editingPerson;
      const draft = { ...form };
      setFormOpen(false);
      setEditingPerson(null);
      setPendingMutation({ kind: "update", person: target, input: draft });
      return;
    }

    setSavingCreate(true);
    try {
      await createContact(token, form);
      setFormOpen(false);
      setForm(EMPTY_FORM);
      toast.success(
        isArabic ? "تمت إضافة جهة الاتصال إلى جوجل" : "Contact added to Google Contacts",
      );
      await fetchContacts(token);
    } catch (err) {
      if (err instanceof ContactsApiError && err.isUnauthorized) {
        setFormOpen(false);
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setSavingCreate(false);
    }
  };

  const executeConfirmedMutation = async () => {
    if (!token || !pendingMutation) return;
    const action = pendingMutation;
    setMutating(true);
    try {
      if (action.kind === "update") {
        await updateContact(token, action.person.resourceName, action.person.etag, action.input);
        toast.success(
          isArabic
            ? `تم تحديث بيانات «${displayNameOf(action.person)}»`
            : `Updated "${displayNameOf(action.person)}"`,
        );
      } else if (action.kind === "delete") {
        await deleteContact(token, action.person.resourceName);
        toast.success(
          isArabic
            ? `تم حذف «${displayNameOf(action.person)}» من جهات اتصال جوجل`
            : `Deleted "${displayNameOf(action.person)}" from Google Contacts`,
        );
      }
      setPendingMutation(null);
      await fetchContacts(token);
    } catch (err) {
      if (err instanceof ContactsApiError && err.isUnauthorized) {
        setPendingMutation(null);
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setMutating(false);
    }
  };

  const visiblePeople = useMemo(() => {
    if (tab !== "other" || !activeQuery) return people;
    const q = activeQuery.toLowerCase();
    return people.filter((p) =>
      [displayNameOf(p), primaryEmailOf(p), primaryPhoneOf(p)].join(" ").toLowerCase().includes(q),
    );
  }, [activeQuery, people, tab]);

  const confirmDialogData = useMemo(() => {
    if (!pendingMutation) return null;
    const name = displayNameOf(pendingMutation.person);
    if (pendingMutation.kind === "update") {
      return {
        title: isArabic ? "تأكيد تحديث جهة الاتصال" : "Confirm Contact Update",
        description: isArabic
          ? `سيتم تعديل بيانات «${name}» في حساب Google Contacts الخاص بك.`
          : `Update details for "${name}" in your Google Contacts?`,
        confirmLabel: isArabic ? "حفظ التعديلات" : "Save Changes",
        destructive: false,
      };
    }
    return {
      title: isArabic ? "حذف جهة الاتصال نهائيًا؟" : "Permanently Delete Contact?",
      description: isArabic
        ? `تحذير: سيتم حذف «${name}» نهائيًا من Google Contacts ولا يمكن التراجع عن هذا الإجراء.`
        : `Warning: "${name}" will be permanently deleted from Google Contacts. This action cannot be undone.`,
      confirmLabel: isArabic ? "حذف نهائي" : "Delete Contact",
      destructive: true,
    };
  }, [isArabic, pendingMutation]);

  if (isCheckingAuth) {
    return (
      <section className="rounded-2xl border border-border bg-card p-10 text-center">
        <Loader2 className="mx-auto size-7 animate-spin text-primary" aria-hidden="true" />
        <p className="mt-3 text-sm text-muted-foreground">
          {isArabic
            ? "جارٍ التحقق من حالة ربط Google Contacts..."
            : "Checking Google Contacts session..."}
        </p>
      </section>
    );
  }

  if (needsAuth) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-10">
        <div className="mx-auto max-w-2xl text-center space-y-5">
          <div className="mx-auto grid size-14 place-items-center rounded-xl bg-primary/10 text-primary">
            <Users className="size-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-primary">
              {isArabic ? "Google Contacts · العزب ارت" : "Google Contacts · ALAZAB ART"}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-foreground">
              {isArabic
                ? "ربط جهات اتصال جوجل ودليل العملاء"
                : "Connect Google Contacts & Directory"}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {isArabic
                ? "سجّل الدخول بحساب جوجل لاستعراض جهات اتصال مشروعاتك، البحث الفوري بالاسم أو الرقم، إضافة وتحديث بيانات العملاء والمقاولين بإذنك المباشر، والتواصل السريع عبر الهاتف والبريد وواتساب."
                : "Sign in with Google to browse your project contacts, search names or numbers, create and update client and contractor cards with explicit confirmation, and reach them via phone, email, or WhatsApp."}
            </p>
          </div>

          <div className="grid gap-3 text-start sm:grid-cols-3 pt-2">
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "دليل موحد ومباشر" : "Live Contacts & Directory"}
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {isArabic
                  ? "الوصول إلى جهات الاتصال، جهات الاتصال الأخرى، ودليل Google Workspace."
                  : "Browse saved contacts, Other Contacts, and your organization directory."}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "تواصل هندسي سريع" : "Quick Client Reach"}
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {isArabic
                  ? "نسخ سريع للبريد والأرقام وفتح محادثة واتساب بضغطة واحدة."
                  : "One-click copy for emails/phones and instant WhatsApp launch."}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "تعديل وحذف مؤكّد" : "Confirmed Changes"}
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {isArabic
                  ? "تبقى صلاحية الوصول في الذاكرة فقط مع نافذة تأكيد قبل أي تعديل أو حذف."
                  : "Access tokens stay in memory only, with confirmation before any edit or deletion."}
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
                ? "لا يتم حفظ رمز الوصول في التخزين الدائم للمتصفح."
                : "OAuth access tokens are never saved to browser localStorage."}
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card overflow-hidden">
      {/* Connected Account Header */}
      <div className="border-b border-border bg-background/50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Users className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-foreground truncate">
                {isArabic ? "جهات اتصال Google المتصلة" : "Connected Google Contacts"}
              </h2>
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {isArabic ? "● متصل" : "● Connected"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground truncate" dir="ltr">
              {(meProfile ? displayNameOf(meProfile) : user?.displayName) || "Google Account"} ·{" "}
              {(meProfile ? primaryEmailOf(meProfile) : user?.email) || ""}
              {typeof totalItems === "number" && tab === "contacts"
                ? ` · ${totalItems} ${isArabic ? "جهة اتصال" : "contacts"}`
                : ""}
            </p>
          </div>
        </div>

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

      {/* Search, Tabs, & Actions Toolbar */}
      <div className="border-b border-border p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActiveQuery(searchInput.trim());
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={
                  isArabic
                    ? "ابحث بالاسم أو الهاتف أو البريد..."
                    : "Search name, phone, or email..."
                }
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
                ["contacts", isArabic ? "جهات الاتصال" : "Contacts"],
                ["other", isArabic ? "جهات أخرى" : "Other Contacts"],
                ["directory", isArabic ? "دليل المؤسسة" : "Directory"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setNextPageToken(undefined);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  tab === key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" size="sm" onClick={openCreateModal} className="gap-1.5">
            <UserPlus className="size-3.5" aria-hidden="true" />
            <span>{isArabic ? "جهة اتصال جديدة" : "New Contact"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => token && void fetchContacts(token)}
            disabled={loading}
            aria-label={isArabic ? "تحديث" : "Refresh"}
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Body */}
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
                onClick={() => token && void fetchContacts(token)}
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

        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-xl border border-border/60 bg-secondary/40"
              />
            ))}
          </div>
        ) : directoryUnsupported && tab === "directory" ? (
          <div className="py-12 text-center space-y-2">
            <Building2 className="mx-auto size-9 text-muted-foreground/70" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">
              {isArabic
                ? "دليل المؤسسة متاح فقط لحسابات Google Workspace"
                : "Organization Directory is available for Google Workspace accounts"}
            </p>
            <p className="text-xs text-muted-foreground">
              {isArabic
                ? "حسابك الحالي شخصي أو لا يتيح قراءة دليل النطاق. يمكنك تصفح «جهات الاتصال» و«جهات أخرى» بشكل طبيعي."
                : "Your current Google account does not expose a Workspace domain directory. Use Contacts or Other Contacts instead."}
            </p>
          </div>
        ) : visiblePeople.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Users className="mx-auto size-9 text-muted-foreground/70" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">
              {activeQuery
                ? isArabic
                  ? `لا توجد جهات اتصال مطابقة لـ «${activeQuery}»`
                  : `No contacts matched "${activeQuery}"`
                : isArabic
                  ? "لا توجد جهات اتصال في هذه القائمة"
                  : "No contacts found in this view"}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visiblePeople.map((person) => {
              const name = displayNameOf(person);
              const email = primaryEmailOf(person);
              const phone = primaryPhoneOf(person);
              const org = primaryOrgOf(person);
              const address = person.addresses?.[0]?.formattedValue ?? "";
              const photoUrl = person.photos?.find((p) => p.url && !p.default)?.url;
              const waHref = phone ? whatsappHrefFromPhone(phone) : null;
              const canEdit = tab === "contacts";

              return (
                <article
                  key={person.resourceName}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-background/55 p-4 transition-colors hover:border-primary/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        {photoUrl ? (
                          <img
                            src={photoUrl}
                            alt={name}
                            referrerPolicy="no-referrer"
                            className="size-10 shrink-0 rounded-lg object-cover border border-border"
                          />
                        ) : (
                          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                            {initialsFrom(name)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-foreground" dir="auto">
                            {name}
                          </h3>
                          {(org.title || org.name) && (
                            <p className="truncate text-xs text-muted-foreground" dir="auto">
                              {[org.title, org.name].filter(Boolean).join(" · ")}
                            </p>
                          )}
                        </div>
                      </div>

                      {canEdit && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            onClick={() => openEditModal(person)}
                            title={isArabic ? "تعديل" : "Edit"}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-destructive hover:text-destructive"
                            onClick={() => setPendingMutation({ kind: "delete", person })}
                            title={isArabic ? "حذف" : "Delete"}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs text-muted-foreground">
                      {email && (
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={`mailto:${email}`}
                            className="flex items-center gap-1.5 truncate text-foreground hover:text-primary"
                            dir="ltr"
                          >
                            <Mail className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span className="truncate">{email}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(email);
                              toast.success(isArabic ? "تم نسخ البريد" : "Email copied");
                            }}
                            aria-label={isArabic ? "نسخ البريد" : "Copy email"}
                            className="shrink-0 rounded p-1 hover:bg-secondary hover:text-foreground"
                          >
                            <Copy className="size-3" aria-hidden="true" />
                          </button>
                        </div>
                      )}

                      {phone && (
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={`tel:${phone}`}
                            className="flex items-center gap-1.5 truncate font-mono tabular-nums text-foreground hover:text-primary"
                            dir="ltr"
                          >
                            <Phone className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span className="truncate">{phone}</span>
                          </a>
                          <div className="flex items-center gap-1 shrink-0">
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="WhatsApp"
                                title={isArabic ? "محادثة واتساب" : "Open in WhatsApp"}
                                className="rounded p-1 text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                              >
                                <MessageCircle className="size-3.5" aria-hidden="true" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(phone);
                                toast.success(isArabic ? "تم نسخ الرقم" : "Phone copied");
                              }}
                              aria-label={isArabic ? "نسخ الرقم" : "Copy phone"}
                              className="rounded p-1 hover:bg-secondary hover:text-foreground"
                            >
                              <Copy className="size-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}

                      {address && (
                        <div className="flex items-start gap-1.5">
                          <MapPin
                            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="line-clamp-1" dir="auto">
                            {address}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {nextPageToken && !loading && !activeQuery && (
          <div className="mt-5 text-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingMore}
              onClick={() =>
                token && void fetchContacts(token, { append: true, pageToken: nextPageToken })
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

      {/* Create / Edit Contact Dialog */}
      <Dialog
        open={formOpen}
        onOpenChange={(o) => {
          if (!o) {
            setFormOpen(false);
            setEditingPerson(null);
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingPerson
                ? isArabic
                  ? "تعديل جهة الاتصال"
                  : "Edit Contact"
                : isArabic
                  ? "إضافة جهة اتصال جديدة إلى Google"
                  : "Add New Google Contact"}
            </DialogTitle>
            <DialogDescription>
              {editingPerson
                ? isArabic
                  ? "حدّث الحقول المطلوبة ثم انتقل لتأكيد حفظ التغييرات في Google Contacts."
                  : "Update the contact details, then confirm saving changes to Google Contacts."
                : isArabic
                  ? "سيتم حفظ جهة الاتصال مباشرة في دفتر عناوين Google الخاص بك."
                  : "This contact will be saved directly to your Google Contacts address book."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="gc-given">{isArabic ? "الاسم الأول *" : "First name *"}</Label>
                <Input
                  id="gc-given"
                  required
                  value={form.givenName}
                  onChange={(e) => setForm((f) => ({ ...f, givenName: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gc-family">{isArabic ? "اسم العائلة" : "Last name"}</Label>
                <Input
                  id="gc-family"
                  value={form.familyName ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, familyName: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="gc-phone">{isArabic ? "رقم الهاتف" : "Phone number"}</Label>
                <Input
                  id="gc-phone"
                  dir="ltr"
                  value={form.phone ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+201004006620"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gc-email">{isArabic ? "البريد الإلكتروني" : "Email"}</Label>
                <Input
                  id="gc-email"
                  type="email"
                  dir="ltr"
                  value={form.email ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="gc-org">
                  {isArabic ? "الشركة / الجهة" : "Company / Organization"}
                </Label>
                <Input
                  id="gc-org"
                  value={form.organization ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, organization: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="gc-title">{isArabic ? "المسمى الوظيفي" : "Job title"}</Label>
                <Input
                  id="gc-title"
                  value={form.jobTitle ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, jobTitle: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="gc-address">{isArabic ? "العنوان" : "Address"}</Label>
              <Input
                id="gc-address"
                value={form.address ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="gc-notes">{isArabic ? "ملاحظات" : "Notes"}</Label>
              <Textarea
                id="gc-notes"
                rows={2}
                value={form.notes ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                {isArabic ? "إلغاء" : "Cancel"}
              </Button>
              <Button type="submit" disabled={savingCreate || !form.givenName.trim()}>
                {savingCreate && (
                  <Loader2 className="me-1.5 size-4 animate-spin" aria-hidden="true" />
                )}
                {editingPerson
                  ? isArabic
                    ? "متابعة للتأكيد"
                    : "Continue to Confirm"
                  : isArabic
                    ? "حفظ جهة الاتصال"
                    : "Save Contact"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Explicit Confirmation Dialog for Contact Updates & Deletions */}
      {confirmDialogData && (
        <ConfirmDialog
          open={Boolean(pendingMutation)}
          onOpenChange={(o) => {
            if (!o && !mutating) setPendingMutation(null);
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
