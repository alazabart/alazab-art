const DRIVE_API = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
export const DRIVE_FOLDER_MIME = "application/vnd.google-apps.folder";

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  webContentLink?: string;
  iconLink?: string;
  thumbnailLink?: string;
  starred?: boolean;
  trashed?: boolean;
  parents?: string[];
}

export interface DriveAbout {
  user?: {
    displayName?: string;
    emailAddress?: string;
    photoLink?: string;
  };
  storageQuota?: {
    limit?: string;
    usage?: string;
    usageInDrive?: string;
    usageInDriveTrash?: string;
  };
}

export interface DriveListResponse {
  files: DriveFile[];
  nextPageToken?: string;
}

export class DriveApiError extends Error {
  readonly status: number;
  readonly isUnauthorized: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = "DriveApiError";
    this.status = status;
    this.isUnauthorized = status === 401;
  }
}

async function parseDriveError(res: Response): Promise<DriveApiError> {
  let msg = `Google Drive request failed (${res.status})`;
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body?.error?.message) msg = body.error.message;
  } catch {
    // ignore non-JSON error responses
  }
  return new DriveApiError(msg, res.status);
}

async function driveJson<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw await parseDriveError(res);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export function isDriveFolder(file: Pick<DriveFile, "mimeType">): boolean {
  return file.mimeType === DRIVE_FOLDER_MIME;
}

export function formatDriveBytes(bytesInput: string | number | undefined): string {
  const bytes = typeof bytesInput === "string" ? Number(bytesInput) : (bytesInput ?? 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 || unit === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unit] ?? "B"}`;
}

export function escapeDriveQueryValue(input: string): string {
  return input.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export async function getDriveAbout(accessToken: string): Promise<DriveAbout> {
  const params = new URLSearchParams({
    fields: "user(displayName,emailAddress,photoLink),storageQuota(limit,usage,usageInDrive)",
  });
  return driveJson<DriveAbout>(`${DRIVE_API}/about?${params.toString()}`, accessToken);
}

export interface ListDriveFilesOptions {
  folderId?: string;
  query?: string;
  filter?: "all" | "folders" | "starred" | "trash";
  pageToken?: string;
  pageSize?: number;
}

export async function listDriveFiles(
  accessToken: string,
  options: ListDriveFilesOptions = {},
): Promise<DriveListResponse> {
  const clauses: string[] = [];
  const filter = options.filter ?? "all";
  const trimmedQuery = options.query?.trim() ?? "";

  if (filter === "trash") {
    clauses.push("trashed = true");
  } else {
    clauses.push("trashed = false");
  }

  if (filter === "starred") {
    clauses.push("starred = true");
  } else if (filter === "folders") {
    clauses.push(`mimeType = '${DRIVE_FOLDER_MIME}'`);
  }

  if (trimmedQuery) {
    clauses.push(`name contains '${escapeDriveQueryValue(trimmedQuery)}'`);
  } else if (filter !== "trash" && filter !== "starred") {
    const parentId = options.folderId || "root";
    clauses.push(`'${escapeDriveQueryValue(parentId)}' in parents`);
  }

  const params = new URLSearchParams({
    q: clauses.join(" and "),
    pageSize: String(options.pageSize ?? 50),
    orderBy: "folder,modifiedTime desc",
    fields:
      "nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,webContentLink,iconLink,thumbnailLink,starred,trashed,parents)",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  });

  if (options.pageToken) {
    params.set("pageToken", options.pageToken);
  }

  return driveJson<DriveListResponse>(`${DRIVE_API}/files?${params.toString()}`, accessToken);
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string,
): Promise<DriveFile> {
  const metadata: { name: string; mimeType: string; parents?: string[] } = {
    name: name.trim(),
    mimeType: DRIVE_FOLDER_MIME,
  };
  if (parentId && parentId !== "root") {
    metadata.parents = [parentId];
  }

  return driveJson<DriveFile>(
    `${DRIVE_API}/files?fields=id,name,mimeType,modifiedTime,webViewLink,parents&supportsAllDrives=true`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(metadata),
    },
  );
}

export async function uploadDriveFile(
  accessToken: string,
  file: File,
  parentId?: string,
): Promise<DriveFile> {
  const metadata: { name: string; parents?: string[] } = { name: file.name };
  if (parentId && parentId !== "root") {
    metadata.parents = [parentId];
  }

  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.append("file", file);

  const res = await fetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents&supportsAllDrives=true`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    },
  );
  if (!res.ok) {
    throw await parseDriveError(res);
  }
  return (await res.json()) as DriveFile;
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string,
): Promise<DriveFile> {
  return driveJson<DriveFile>(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink&supportsAllDrives=true`,
    accessToken,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim() }),
    },
  );
}

export async function setDriveFileStarred(
  accessToken: string,
  fileId: string,
  starred: boolean,
): Promise<DriveFile> {
  return driveJson<DriveFile>(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id,name,starred&supportsAllDrives=true`,
    accessToken,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ starred }),
    },
  );
}

export async function trashDriveFile(
  accessToken: string,
  fileId: string,
  trashed = true,
): Promise<DriveFile> {
  return driveJson<DriveFile>(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id,name,trashed&supportsAllDrives=true`,
    accessToken,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trashed }),
    },
  );
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  await driveJson<void>(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    accessToken,
    { method: "DELETE" },
  );
}

const GOOGLE_DOC_EXPORT_MAP: Record<string, { mimeType: string; ext: string }> = {
  "application/vnd.google-apps.document": { mimeType: "application/pdf", ext: ".pdf" },
  "application/vnd.google-apps.spreadsheet": {
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ext: ".xlsx",
  },
  "application/vnd.google-apps.presentation": { mimeType: "application/pdf", ext: ".pdf" },
  "application/vnd.google-apps.drawing": { mimeType: "image/png", ext: ".png" },
};

export async function downloadDriveFile(accessToken: string, file: DriveFile): Promise<void> {
  const exportTarget = GOOGLE_DOC_EXPORT_MAP[file.mimeType];
  const url = exportTarget
    ? `${DRIVE_API}/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(exportTarget.mimeType)}`
    : `${DRIVE_API}/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw await parseDriveError(res);
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download =
    exportTarget && !file.name.toLowerCase().endsWith(exportTarget.ext)
      ? `${file.name}${exportTarget.ext}`
      : file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
