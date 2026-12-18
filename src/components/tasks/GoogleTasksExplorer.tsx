import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckSquare,
  FolderPlus,
  ListTodo,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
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
  clearWorkspaceAccessToken,
  googleWorkspaceSignIn,
  initWorkspaceAuth,
  logoutWorkspace,
} from "@/lib/google-drive/auth";
import {
  clearCompletedTasks,
  createTask,
  createTaskList,
  deleteTask,
  deleteTaskList,
  formatTaskDueDate,
  isTaskOverdue,
  listTaskLists,
  listTasks,
  renameTaskList,
  TasksApiError,
  toDateInputValue,
  updateTask,
  type GoogleTask,
  type GoogleTaskList,
} from "@/lib/google-tasks/api";
import { useLang } from "@/lib/i18n";

type TaskFilter = "all" | "active" | "completed";

type PendingTaskMutation =
  | {
      kind: "toggle-task";
      list: GoogleTaskList;
      task: GoogleTask;
      nextStatus: "completed" | "needsAction";
    }
  | { kind: "update-task"; list: GoogleTaskList; task: GoogleTask; draft: TaskFormState }
  | { kind: "delete-task"; list: GoogleTaskList; task: GoogleTask }
  | { kind: "clear-completed"; list: GoogleTaskList; count: number }
  | { kind: "rename-list"; list: GoogleTaskList; newTitle: string }
  | { kind: "delete-list"; list: GoogleTaskList };

interface TaskFormState {
  title: string;
  notes: string;
  dueDate: string;
}

const EMPTY_TASK_FORM: TaskFormState = {
  title: "",
  notes: "",
  dueDate: "",
};

interface GoogleTasksExplorerProps {
  onConnectionChange?: (connected: boolean, email?: string) => void;
}

export function GoogleTasksExplorer({ onConnectionChange }: GoogleTasksExplorerProps) {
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

  // Task lists and items state
  const [lists, setLists] = useState<GoogleTaskList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<GoogleTask[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // New / Rename List dialog
  const [listDialogOpen, setListDialogOpen] = useState(false);
  const [editingList, setEditingList] = useState<GoogleTaskList | null>(null);
  const [listTitleInput, setListTitleInput] = useState("");
  const [savingList, setSavingList] = useState(false);

  // New / Edit Task dialog
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<GoogleTask | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormState>(EMPTY_TASK_FORM);
  const [savingTaskCreate, setSavingTaskCreate] = useState(false);

  // Explicit confirmation dialog for every update / clear / delete mutation
  const [pendingMutation, setPendingMutation] = useState<PendingTaskMutation | null>(null);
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
        setLists([]);
        setTasks([]);
        setSelectedListId(null);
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
        ? "انتهت صلاحية جلسة Google Tasks. يرجى تسجيل الدخول مجددًا للمتابعة."
        : "Your Google Tasks session expired. Please sign in again to continue.",
    );
    onConnectionChange?.(false);
  }, [isArabic, onConnectionChange]);

  const loadTasksForList = useCallback(
    async (accessToken: string, listId: string) => {
      setLoadingTasks(true);
      setLoadError(null);
      try {
        const items = await listTasks(accessToken, listId, {
          showCompleted: true,
          showHidden: true,
        });
        setTasks(items);
      } catch (err) {
        if (err instanceof TasksApiError && err.isUnauthorized) {
          handleUnauthorized();
          return;
        }
        setLoadError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingTasks(false);
      }
    },
    [handleUnauthorized],
  );

  const loadAllLists = useCallback(
    async (accessToken: string, preferredListId?: string) => {
      setLoadingLists(true);
      setLoadError(null);
      try {
        const fetched = await listTaskLists(accessToken);
        setLists(fetched);
        const nextId =
          preferredListId && fetched.some((l) => l.id === preferredListId)
            ? preferredListId
            : (fetched[0]?.id ?? null);
        setSelectedListId(nextId);
        if (nextId) {
          await loadTasksForList(accessToken, nextId);
        } else {
          setTasks([]);
        }
      } catch (err) {
        if (err instanceof TasksApiError && err.isUnauthorized) {
          handleUnauthorized();
          return;
        }
        setLoadError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingLists(false);
      }
    },
    [handleUnauthorized, loadTasksForList],
  );

  useEffect(() => {
    if (token && !needsAuth) {
      void loadAllLists(token);
    }
  }, [token, needsAuth, loadAllLists]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleWorkspaceSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      onConnectionChange?.(true, result.user.email ?? undefined);
      toast.success(isArabic ? "تم ربط مهام جوجل بنجاح" : "Google Tasks connected successfully");
    } catch (err) {
      console.error("Google Tasks login failed:", err);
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
    setLists([]);
    setTasks([]);
    setSelectedListId(null);
    setNeedsAuth(true);
    onConnectionChange?.(false);
    toast.success(isArabic ? "تم فصل حساب جوجل" : "Disconnected Google account");
  };

  const selectedList = useMemo(
    () => lists.find((l) => l.id === selectedListId) ?? null,
    [lists, selectedListId],
  );

  const counts = useMemo(() => {
    const completed = tasks.filter((t) => t.status === "completed").length;
    const active = tasks.length - completed;
    return { total: tasks.length, active, completed };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filter === "active" && t.status === "completed") return false;
      if (filter === "completed" && t.status !== "completed") return false;
      if (!q) return true;
      return `${t.title} ${t.notes ?? ""}`.toLowerCase().includes(q);
    });
  }, [filter, searchQuery, tasks]);

  const openCreateListDialog = () => {
    setEditingList(null);
    setListTitleInput("");
    setListDialogOpen(true);
  };

  const openRenameListDialog = (list: GoogleTaskList) => {
    setEditingList(list);
    setListTitleInput(list.title);
    setListDialogOpen(true);
  };

  const handleListFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = listTitleInput.trim();
    if (!token || !trimmed) return;

    if (editingList) {
      const target = editingList;
      setListDialogOpen(false);
      setEditingList(null);
      setPendingMutation({ kind: "rename-list", list: target, newTitle: trimmed });
      return;
    }

    setSavingList(true);
    try {
      const created = await createTaskList(token, trimmed);
      setListDialogOpen(false);
      setListTitleInput("");
      toast.success(
        isArabic ? `تم إنشاء قائمة «${created.title}»` : `Created task list "${created.title}"`,
      );
      await loadAllLists(token, created.id);
    } catch (err) {
      if (err instanceof TasksApiError && err.isUnauthorized) {
        setListDialogOpen(false);
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setSavingList(false);
    }
  };

  const openCreateTaskDialog = () => {
    setEditingTask(null);
    setTaskForm(EMPTY_TASK_FORM);
    setTaskDialogOpen(true);
  };

  const openEditTaskDialog = (task: GoogleTask) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      notes: task.notes ?? "",
      dueDate: toDateInputValue(task.due),
    });
    setTaskDialogOpen(true);
  };

  const handleTaskFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedList || !taskForm.title.trim()) return;

    if (editingTask) {
      const targetTask = editingTask;
      const draft = { ...taskForm, title: taskForm.title.trim() };
      setTaskDialogOpen(false);
      setEditingTask(null);
      setPendingMutation({
        kind: "update-task",
        list: selectedList,
        task: targetTask,
        draft,
      });
      return;
    }

    setSavingTaskCreate(true);
    try {
      await createTask(token, selectedList.id, taskForm);
      setTaskDialogOpen(false);
      setTaskForm(EMPTY_TASK_FORM);
      toast.success(isArabic ? "تمت إضافة المهمة إلى Google Tasks" : "Task added to Google Tasks");
      await loadTasksForList(token, selectedList.id);
    } catch (err) {
      if (err instanceof TasksApiError && err.isUnauthorized) {
        setTaskDialogOpen(false);
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setSavingTaskCreate(false);
    }
  };

  const executeConfirmedMutation = async () => {
    if (!token || !pendingMutation) return;
    const action = pendingMutation;
    setMutating(true);
    try {
      if (action.kind === "toggle-task") {
        await updateTask(token, action.list.id, action.task.id, { status: action.nextStatus });
        toast.success(
          action.nextStatus === "completed"
            ? isArabic
              ? `تم إكمال «${action.task.title}»`
              : `Completed "${action.task.title}"`
            : isArabic
              ? `تمت إعادة فتح «${action.task.title}»`
              : `Reopened "${action.task.title}"`,
        );
        await loadTasksForList(token, action.list.id);
      } else if (action.kind === "update-task") {
        await updateTask(token, action.list.id, action.task.id, {
          title: action.draft.title,
          notes: action.draft.notes,
          dueDate: action.draft.dueDate || null,
        });
        toast.success(
          isArabic ? `تم تحديث المهمة «${action.draft.title}»` : `Updated "${action.draft.title}"`,
        );
        await loadTasksForList(token, action.list.id);
      } else if (action.kind === "delete-task") {
        await deleteTask(token, action.list.id, action.task.id);
        toast.success(
          isArabic
            ? `تم حذف «${action.task.title}» من Google Tasks`
            : `Deleted "${action.task.title}"`,
        );
        await loadTasksForList(token, action.list.id);
      } else if (action.kind === "clear-completed") {
        await clearCompletedTasks(token, action.list.id);
        toast.success(isArabic ? "تم مسح المهام المكتملة" : "Cleared completed tasks");
        await loadTasksForList(token, action.list.id);
      } else if (action.kind === "rename-list") {
        await renameTaskList(token, action.list.id, action.newTitle);
        toast.success(
          isArabic
            ? `تم تغيير اسم القائمة إلى «${action.newTitle}»`
            : `Renamed list to "${action.newTitle}"`,
        );
        await loadAllLists(token, action.list.id);
      } else if (action.kind === "delete-list") {
        await deleteTaskList(token, action.list.id);
        toast.success(
          isArabic
            ? `تم حذف القائمة «${action.list.title}»`
            : `Deleted list "${action.list.title}"`,
        );
        await loadAllLists(token);
      }
      setPendingMutation(null);
    } catch (err) {
      if (err instanceof TasksApiError && err.isUnauthorized) {
        setPendingMutation(null);
        handleUnauthorized();
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setMutating(false);
    }
  };

  const confirmDialogData = useMemo(() => {
    if (!pendingMutation) return null;
    switch (pendingMutation.kind) {
      case "toggle-task":
        return pendingMutation.nextStatus === "completed"
          ? {
              title: isArabic ? "تأكيد إكمال المهمة" : "Mark Task as Completed",
              description: isArabic
                ? `هل تريد تحديد المهمة «${pendingMutation.task.title}» كمكتملة في Google Tasks؟`
                : `Mark "${pendingMutation.task.title}" as completed in Google Tasks?`,
              confirmLabel: isArabic ? "تحديد كمكتملة" : "Complete Task",
              destructive: false,
            }
          : {
              title: isArabic ? "إعادة فتح المهمة" : "Reopen Task",
              description: isArabic
                ? `إعادة المهمة «${pendingMutation.task.title}» إلى حالة قيد التنفيذ؟`
                : `Reopen "${pendingMutation.task.title}" as an active task in Google Tasks?`,
              confirmLabel: isArabic ? "إعادة الفتح" : "Reopen Task",
              destructive: false,
            };
      case "update-task":
        return {
          title: isArabic ? "تأكيد تحديث المهمة" : "Confirm Task Update",
          description: isArabic
            ? `سيتم حفظ التعديلات على «${pendingMutation.task.title}» في قائمة «${pendingMutation.list.title}».`
            : `Save changes to "${pendingMutation.task.title}" in list "${pendingMutation.list.title}"?`,
          confirmLabel: isArabic ? "حفظ التعديلات" : "Save Changes",
          destructive: false,
        };
      case "delete-task":
        return {
          title: isArabic ? "حذف المهمة نهائيًا؟" : "Delete Task Permanently?",
          description: isArabic
            ? `تحذير: سيتم حذف المهمة «${pendingMutation.task.title}» نهائيًا من Google Tasks ولا يمكن التراجع.`
            : `Warning: "${pendingMutation.task.title}" will be permanently deleted from Google Tasks.`,
          confirmLabel: isArabic ? "حذف المهمة" : "Delete Task",
          destructive: true,
        };
      case "clear-completed":
        return {
          title: isArabic ? "إزالة المهام المكتملة؟" : "Clear Completed Tasks?",
          description: isArabic
            ? `سيتم إخفاء ومسح ${pendingMutation.count} مهام مكتملة من قائمة «${pendingMutation.list.title}».`
            : `Clear ${pendingMutation.count} completed task(s) from "${pendingMutation.list.title}"?`,
          confirmLabel: isArabic ? "مسح المكتمل" : "Clear Completed",
          destructive: true,
        };
      case "rename-list":
        return {
          title: isArabic ? "تأكيد تغيير اسم القائمة" : "Confirm List Rename",
          description: isArabic
            ? `تغيير اسم القائمة من «${pendingMutation.list.title}» إلى «${pendingMutation.newTitle}»؟`
            : `Rename list "${pendingMutation.list.title}" to "${pendingMutation.newTitle}"?`,
          confirmLabel: isArabic ? "تغيير الاسم" : "Rename List",
          destructive: false,
        };
      case "delete-list":
        return {
          title: isArabic ? "حذف قائمة المهام؟" : "Delete Task List?",
          description: isArabic
            ? `تحذير: سيتم حذف القائمة «${pendingMutation.list.title}» وجميع مهامها نهائيًا من Google Tasks.`
            : `Warning: "${pendingMutation.list.title}" and all of its tasks will be permanently deleted.`,
          confirmLabel: isArabic ? "حذف القائمة" : "Delete List",
          destructive: true,
        };
    }
  }, [isArabic, pendingMutation]);

  if (isCheckingAuth) {
    return (
      <section className="rounded-2xl border border-border bg-card p-10 text-center">
        <Loader2 className="mx-auto size-7 animate-spin text-primary" aria-hidden="true" />
        <p className="mt-3 text-sm text-muted-foreground">
          {isArabic ? "جارٍ التحقق من حالة ربط Google Tasks..." : "Checking Google Tasks session..."}
        </p>
      </section>
    );
  }

  if (needsAuth) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-10">
        <div className="mx-auto max-w-2xl space-y-5 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-xl bg-primary/10 text-primary">
            <CheckSquare className="size-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-primary">
              {isArabic ? "Google Tasks · العزب ارت" : "Google Tasks · ALAZAB ART"}
            </p>
            <h2 className="text-xl font-bold text-foreground sm:text-2xl">
              {isArabic
                ? "ربط مهام Google لمتابعة تنفيذ المشروعات"
                : "Connect Google Tasks for Project Execution"}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {isArabic
                ? "سجّل الدخول بحساب جوجل لاستعراض قوائم المهام الخاصة بك، إنشاء مهام جديدة بمواعيد استحقاق، ومتابعة إنجاز البنود الهندسية والإدارية مع تأكيد صريح قبل أي تعديل أو حذف."
                : "Sign in with Google to access your task lists, create new action items with due dates, filter active or overdue deliverables, and confirm any update or deletion explicitly."}
            </p>
          </div>

          <div className="grid gap-3 pt-2 text-start sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "قوائم مهام متزامنة" : "Live Task Lists"}
              </div>
              <p className="leading-relaxed text-muted-foreground">
                {isArabic
                  ? "إنشاء وتنظيم قوائم مهام مستقلة لكل مشروع أو فريق عمل."
                  : "Organize separate lists for each construction site or internal team."}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "مواعيد الاستحقاق" : "Deadlines & Due Tracking"}
              </div>
              <p className="leading-relaxed text-muted-foreground">
                {isArabic
                  ? "تحديد تواريخ الاستحقاق وتنبيه واضح للبنود المتأخرة."
                  : "Set due dates and immediately spot overdue deliverables."}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/60 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {isArabic ? "تأكيد قبل التعديل" : "Confirmed Changes"}
              </div>
              <p className="leading-relaxed text-muted-foreground">
                {isArabic
                  ? "نافذة تأكيد واضحة قبل إكمال أو تعديل أو حذف أي مهمة."
                  : "Explicit confirmation dialog before modifying, completing, or deleting items."}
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
                : "OAuth access tokens stay in memory only and are never saved to localStorage."}
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      {/* Connected Account Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-background/50 p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <CheckSquare className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-foreground">
              {isArabic ? "مهام Google المتصلة" : "Connected Google Tasks"}
            </h2>
            <p className="truncate text-xs text-muted-foreground" dir="ltr">
              {user?.displayName || "Google Account"} · {user?.email || ""} ·{" "}
              <span className="font-mono tabular-nums">
                {lists.length} {isArabic ? "قائمة" : "lists"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => token && void loadAllLists(token, selectedListId ?? undefined)}
            disabled={loadingLists || loadingTasks}
            className="gap-1.5 whitespace-nowrap"
          >
            <RefreshCw
              className={`size-3.5 ${loadingLists || loadingTasks ? "animate-spin" : ""}`}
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

      {loadError && (
        <div
          role="alert"
          className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive"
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
              onClick={() => token && void loadAllLists(token, selectedListId ?? undefined)}
            >
              {isArabic ? "إعادة المحاولة" : "Retry"}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => void handleLogin()}>
              {isArabic ? "إعادة المصادقة" : "Re-authenticate"}
            </Button>
          </div>
        </div>
      )}

      {/* Split Workspace: Task Lists Rail + Active Task List */}
      <div className="grid lg:grid-cols-12">
        {/* Left/Start Sidebar: Task Lists */}
        <aside className="border-b border-border bg-background/30 p-4 lg:col-span-4 lg:border-b-0 lg:border-e">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground">
              {isArabic ? "قوائم المهام" : "Task Lists"}
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openCreateListDialog}
              className="h-7 gap-1 px-2.5 text-xs whitespace-nowrap"
            >
              <FolderPlus className="size-3.5" aria-hidden="true" />
              <span>{isArabic ? "قائمة جديدة" : "New List"}</span>
            </Button>
          </div>

          {loadingLists ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-10 animate-pulse rounded-lg border border-border/60 bg-secondary/40"
                />
              ))}
            </div>
          ) : lists.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              {isArabic ? "لا توجد قوائم مهام بعد." : "No task lists found yet."}
            </div>
          ) : (
            <div className="space-y-1">
              {lists.map((list) => {
                const isSelected = list.id === selectedListId;
                return (
                  <div
                    key={list.id}
                    className={`group flex items-center justify-between gap-1 rounded-lg border px-3 py-2 text-sm transition-colors ${
                      isSelected
                        ? "border-primary/40 bg-primary/10 font-semibold text-primary"
                        : "border-transparent text-foreground hover:bg-secondary/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedListId(list.id);
                        if (token) void loadTasksForList(token, list.id);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-start"
                    >
                      <ListTodo className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{list.title}</span>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-80 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => openRenameListDialog(list)}
                        title={isArabic ? "إعادة تسمية" : "Rename list"}
                        aria-label={isArabic ? "إعادة تسمية" : "Rename list"}
                        className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground"
                      >
                        <Pencil className="size-3" aria-hidden="true" />
                      </button>
                      {lists.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setPendingMutation({ kind: "delete-list", list })}
                          title={isArabic ? "حذف القائمة" : "Delete list"}
                          aria-label={isArabic ? "حذف القائمة" : "Delete list"}
                          className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Content: Tasks inside selected list */}
        <div className="p-4 sm:p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="min-w-0">
              <h3 className="truncate text-lg font-bold text-foreground">
                {selectedList?.title || (isArabic ? "المهام" : "Tasks")}
              </h3>
              <p className="text-xs text-muted-foreground tabular-nums">
                {counts.active} {isArabic ? "قيد التنفيذ" : "active"} · {counts.completed}{" "}
                {isArabic ? "مكتملة" : "completed"} · {counts.total} {isArabic ? "إجمالي" : "total"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedList && counts.completed > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPendingMutation({
                      kind: "clear-completed",
                      list: selectedList,
                      count: counts.completed,
                    })
                  }
                  className="text-xs whitespace-nowrap"
                >
                  {isArabic ? "مسح المكتمل" : "Clear Completed"}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={!selectedList}
                onClick={openCreateTaskDialog}
                className="gap-1.5 whitespace-nowrap"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>{isArabic ? "مهمة جديدة" : "New Task"}</span>
              </Button>
            </div>
          </div>

          {/* Search & Segmented Filter */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isArabic ? "ابحث في المهام..." : "Filter tasks..."}
                className="h-9 ps-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
              {(
                [
                  ["all", isArabic ? "الكل" : "All"],
                  ["active", isArabic ? "قيد التنفيذ" : "Active"],
                  ["completed", isArabic ? "المكتملة" : "Completed"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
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

          {/* Tasks Grid / Rows */}
          {loadingTasks ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-xl border border-border/60 bg-secondary/40"
                />
              ))}
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-12 text-center space-y-3">
              <CheckSquare className="mx-auto size-9 text-muted-foreground/70" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  {searchQuery.trim()
                    ? isArabic
                      ? `لا توجد مهام مطابقة لـ «${searchQuery.trim()}»`
                      : `No tasks matched "${searchQuery.trim()}"`
                    : isArabic
                      ? "لا توجد مهام في هذا العرض"
                      : "No tasks in this view"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isArabic
                    ? "أضف مهمة جديدة لتظهر هنا وتتم مزامنتها مباشرة مع Google Tasks."
                    : "Create a task to sync it directly with your Google Tasks list."}
                </p>
              </div>
              {selectedList && !searchQuery.trim() && (
                <Button type="button" size="sm" onClick={openCreateTaskDialog} className="gap-1.5">
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>{isArabic ? "إضافة أول مهمة" : "Add First Task"}</span>
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-background/40">
              {filteredTasks.map((task) => {
                const completed = task.status === "completed";
                const overdue = isTaskOverdue(task);
                const formattedDue = formatTaskDueDate(task.due, locale);

                return (
                  <li
                    key={task.id}
                    className="flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-secondary/35"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          selectedList &&
                          setPendingMutation({
                            kind: "toggle-task",
                            list: selectedList,
                            task,
                            nextStatus: completed ? "needsAction" : "completed",
                          })
                        }
                        aria-label={
                          completed
                            ? isArabic
                              ? `إعادة فتح ${task.title}`
                              : `Reopen ${task.title}`
                            : isArabic
                              ? `إكمال ${task.title}`
                              : `Complete ${task.title}`
                        }
                        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded border transition-colors ${
                          completed
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-border bg-background hover:border-primary"
                        }`}
                      >
                        {completed && <Check className="size-3.5" aria-hidden="true" />}
                      </button>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div
                          className={`text-sm font-medium break-words ${
                            completed ? "line-through text-muted-foreground" : "text-foreground"
                          }`}
                          dir="auto"
                        >
                          {task.title}
                        </div>

                        {task.notes && (
                          <p className="text-xs leading-relaxed text-muted-foreground" dir="auto">
                            {task.notes}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                          <span>
                            {completed
                              ? isArabic
                                ? "مكتملة"
                                : "Completed"
                              : isArabic
                                ? "قيد التنفيذ"
                                : "Active"}
                          </span>
                          {formattedDue && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`inline-flex items-center gap-1 ${
                                  overdue ? "font-semibold text-destructive" : ""
                                }`}
                              >
                                <CalendarClock className="size-3" aria-hidden="true" />
                                <span>{formattedDue}</span>
                                {overdue && <span>{isArabic ? "(متأخر)" : "(Overdue)"}</span>}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => openEditTaskDialog(task)}
                        title={isArabic ? "تعديل المهمة" : "Edit task"}
                        aria-label={isArabic ? "تعديل المهمة" : "Edit task"}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive hover:text-destructive"
                        onClick={() =>
                          selectedList &&
                          setPendingMutation({ kind: "delete-task", list: selectedList, task })
                        }
                        title={isArabic ? "حذف المهمة" : "Delete task"}
                        aria-label={isArabic ? "حذف المهمة" : "Delete task"}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Create / Rename Task List Dialog */}
      <Dialog
        open={listDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            setListDialogOpen(false);
            setEditingList(null);
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingList
                ? isArabic
                  ? "تغيير اسم قائمة المهام"
                  : "Rename Task List"
                : isArabic
                  ? "إنشاء قائمة مهام جديدة"
                  : "New Task List"}
            </DialogTitle>
            <DialogDescription>
              {editingList
                ? isArabic
                  ? "أدخل الاسم الجديد ثم تأكد من التعديل قبل حفظه في Google Tasks."
                  : "Enter the new list name, then confirm renaming in Google Tasks."
                : isArabic
                  ? "سيتم إنشاء القائمة مباشرة في حساب Google Tasks الخاص بك."
                  : "This list will be created directly inside your Google Tasks account."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleListFormSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="gt-list-title">{isArabic ? "اسم القائمة *" : "List title *"}</Label>
              <Input
                id="gt-list-title"
                required
                value={listTitleInput}
                onChange={(e) => setListTitleInput(e.target.value)}
                placeholder={isArabic ? "مثال: متابعة أعمال التشطيبات" : "e.g., Site Follow-ups"}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setListDialogOpen(false)}>
                {isArabic ? "إلغاء" : "Cancel"}
              </Button>
              <Button type="submit" disabled={savingList || !listTitleInput.trim()}>
                {savingList && (
                  <Loader2 className="me-1.5 size-4 animate-spin" aria-hidden="true" />
                )}
                {editingList
                  ? isArabic
                    ? "متابعة للتأكيد"
                    : "Continue to Confirm"
                  : isArabic
                    ? "إنشاء القائمة"
                    : "Create List"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Task Dialog */}
      <Dialog
        open={taskDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            setTaskDialogOpen(false);
            setEditingTask(null);
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingTask
                ? isArabic
                  ? "تعديل المهمة"
                  : "Edit Task"
                : isArabic
                  ? "إضافة مهمة جديدة"
                  : "Add New Task"}
            </DialogTitle>
            <DialogDescription>
              {editingTask
                ? isArabic
                  ? "حدّث تفاصيل المهمة ثم انتقل للتأكيد قبل الحفظ."
                  : "Update the task fields, then confirm saving changes to Google Tasks."
                : isArabic
                  ? "أدخل عنوان المهمة وتفاصيلها وموعد الاستحقاق الاختياري."
                  : "Enter the task title, optional notes, and due date."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleTaskFormSubmit(e)} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="gt-task-title">{isArabic ? "عنوان المهمة *" : "Task title *"}</Label>
              <Input
                id="gt-task-title"
                required
                value={taskForm.title}
                onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
                placeholder={
                  isArabic
                    ? "مثال: مراجعة مخططات الواجهة قبل الاعتماد"
                    : "e.g., Review facade shop drawings"
                }
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="gt-task-due">{isArabic ? "تاريخ الاستحقاق" : "Due date"}</Label>
              <Input
                id="gt-task-due"
                type="date"
                dir="ltr"
                value={taskForm.dueDate}
                onChange={(e) => setTaskForm((f) => ({ ...f, dueDate: e.target.value }))}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="gt-task-notes">{isArabic ? "ملاحظات" : "Notes"}</Label>
              <Textarea
                id="gt-task-notes"
                rows={3}
                value={taskForm.notes}
                onChange={(e) => setTaskForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTaskDialogOpen(false)}>
                {isArabic ? "إلغاء" : "Cancel"}
              </Button>
              <Button type="submit" disabled={savingTaskCreate || !taskForm.title.trim()}>
                {savingTaskCreate && (
                  <Loader2 className="me-1.5 size-4 animate-spin" aria-hidden="true" />
                )}
                {editingTask
                  ? isArabic
                    ? "متابعة للتأكيد"
                    : "Continue to Confirm"
                  : isArabic
                    ? "إضافة المهمة"
                    : "Add Task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mandatory Explicit Confirmation Dialog for Updates / Completions / Deletions */}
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
