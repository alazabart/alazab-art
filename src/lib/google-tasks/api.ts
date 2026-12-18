const TASKS_API_BASE = "https://tasks.googleapis.com/tasks/v1";

export class TasksApiError extends Error {
  status: number;
  isUnauthorized: boolean;
  isForbidden: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = "TasksApiError";
    this.status = status;
    this.isUnauthorized = status === 401;
    this.isForbidden = status === 403;
  }
}

export interface GoogleTaskList {
  kind?: string;
  id: string;
  etag?: string;
  title: string;
  updated?: string;
  selfLink?: string;
}

export type GoogleTaskStatus = "needsAction" | "completed";

export interface GoogleTaskLink {
  type?: string;
  description?: string;
  link?: string;
}

export interface GoogleTask {
  kind?: string;
  id: string;
  etag?: string;
  title: string;
  updated?: string;
  selfLink?: string;
  parent?: string;
  position?: string;
  notes?: string;
  status: GoogleTaskStatus;
  due?: string;
  completed?: string;
  deleted?: boolean;
  hidden?: boolean;
  links?: GoogleTaskLink[];
  webViewLink?: string;
}

export interface CreateTaskInput {
  title: string;
  notes?: string;
  dueDate?: string; // YYYY-MM-DD from <input type="date">
}

export interface UpdateTaskInput {
  title?: string;
  notes?: string;
  status?: GoogleTaskStatus;
  dueDate?: string | null;
}

interface TasksApiErrorPayload {
  error?: {
    message?: string;
    code?: number;
  };
}

async function tasksFetch<T>(
  accessToken: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${TASKS_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Google Tasks API error (${response.status})`;
    try {
      const errBody = (await response.json()) as TasksApiErrorPayload;
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // keep fallback HTTP message
    }
    throw new TasksApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

export function toRfc3339DueDate(dateValue?: string | null): string | undefined {
  if (!dateValue) return undefined;
  const trimmed = dateValue.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T00:00:00.000Z`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

export function toDateInputValue(rfc3339?: string): string {
  if (!rfc3339) return "";
  const match = rfc3339.match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? "";
}

export function formatTaskDueDate(rfc3339: string | undefined, locale: string): string {
  if (!rfc3339) return "";
  const datePart = toDateInputValue(rfc3339);
  const parsed = datePart ? new Date(`${datePart}T12:00:00Z`) : new Date(rfc3339);
  if (Number.isNaN(parsed.getTime())) return rfc3339;
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function isTaskOverdue(task: Pick<GoogleTask, "due" | "status">, now = new Date()): boolean {
  if (task.status === "completed" || !task.due) return false;
  const dueDate = toDateInputValue(task.due);
  if (!dueDate) return false;
  const todayUtc = now.toISOString().slice(0, 10);
  return dueDate < todayUtc;
}

export async function listTaskLists(accessToken: string): Promise<GoogleTaskList[]> {
  const data = await tasksFetch<{ items?: GoogleTaskList[] }>(
    accessToken,
    "/users/@me/lists?maxResults=100",
  );
  return data.items ?? [];
}

export async function createTaskList(accessToken: string, title: string): Promise<GoogleTaskList> {
  return tasksFetch<GoogleTaskList>(accessToken, "/users/@me/lists", {
    method: "POST",
    body: JSON.stringify({ title: title.trim() }),
  });
}

export async function renameTaskList(
  accessToken: string,
  taskListId: string,
  title: string,
): Promise<GoogleTaskList> {
  return tasksFetch<GoogleTaskList>(
    accessToken,
    `/users/@me/lists/${encodeURIComponent(taskListId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ title: title.trim() }),
    },
  );
}

export async function deleteTaskList(accessToken: string, taskListId: string): Promise<void> {
  await tasksFetch<void>(accessToken, `/users/@me/lists/${encodeURIComponent(taskListId)}`, {
    method: "DELETE",
  });
}

export async function listTasks(
  accessToken: string,
  taskListId: string,
  opts: { showCompleted?: boolean; showHidden?: boolean } = {},
): Promise<GoogleTask[]> {
  const params = new URLSearchParams({
    maxResults: "100",
    showCompleted: String(opts.showCompleted ?? true),
    showHidden: String(opts.showHidden ?? true),
  });
  const data = await tasksFetch<{ items?: GoogleTask[] }>(
    accessToken,
    `/lists/${encodeURIComponent(taskListId)}/tasks?${params.toString()}`,
  );
  return (data.items ?? []).filter((t) => !t.deleted);
}

export async function createTask(
  accessToken: string,
  taskListId: string,
  input: CreateTaskInput,
): Promise<GoogleTask> {
  const payload: { title: string; notes?: string; due?: string } = {
    title: input.title.trim(),
  };
  if (input.notes?.trim()) {
    payload.notes = input.notes.trim();
  }
  const due = toRfc3339DueDate(input.dueDate);
  if (due) {
    payload.due = due;
  }

  return tasksFetch<GoogleTask>(accessToken, `/lists/${encodeURIComponent(taskListId)}/tasks`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<GoogleTask> {
  const payload: {
    title?: string;
    notes?: string;
    status?: GoogleTaskStatus;
    completed?: null;
    due?: string | null;
  } = {};
  if (input.title !== undefined) {
    payload.title = input.title.trim();
  }
  if (input.notes !== undefined) {
    payload.notes = input.notes;
  }
  if (input.status !== undefined) {
    payload.status = input.status;
    if (input.status === "needsAction") {
      payload.completed = null;
    }
  }
  if (input.dueDate !== undefined) {
    payload.due = input.dueDate ? (toRfc3339DueDate(input.dueDate) ?? null) : null;
  }

  return tasksFetch<GoogleTask>(
    accessToken,
    `/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
): Promise<void> {
  await tasksFetch<void>(
    accessToken,
    `/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: "DELETE",
    },
  );
}

export async function clearCompletedTasks(accessToken: string, taskListId: string): Promise<void> {
  await tasksFetch<void>(accessToken, `/lists/${encodeURIComponent(taskListId)}/clear`, {
    method: "POST",
  });
}
