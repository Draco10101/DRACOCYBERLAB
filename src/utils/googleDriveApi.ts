export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  createdTime?: string;
  webViewLink?: string;
  trashed?: boolean;
  parents?: string[];
  owners?: Array<{ displayName?: string; emailAddress?: string }>;
}

export interface DriveListResult {
  files: DriveFileItem[];
  nextPageToken?: string;
}

export class DriveApiError extends Error {
  status: number;
  unauthorized: boolean;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
    this.unauthorized = status === 401;
  }
}

const GOOGLE_EXPORT_MAP: Record<
  string,
  { exportMime: string; extension: string; label: string }
> = {
  'application/vnd.google-apps.document': {
    exportMime: 'application/pdf',
    extension: '.pdf',
    label: 'Google Doc',
  },
  'application/vnd.google-apps.spreadsheet': {
    exportMime: 'text/csv',
    extension: '.csv',
    label: 'Google Sheet',
  },
  'application/vnd.google-apps.presentation': {
    exportMime: 'application/pdf',
    extension: '.pdf',
    label: 'Google Slides',
  },
};

export function describeMimeType(mimeType: string): string {
  if (mimeType === DRIVE_FOLDER_MIME) return 'Folder';
  if (GOOGLE_EXPORT_MAP[mimeType]) return GOOGLE_EXPORT_MAP[mimeType].label;
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType.startsWith('image/')) return 'Image';
  if (mimeType.startsWith('video/')) return 'Video';
  if (mimeType.startsWith('audio/')) return 'Audio';
  if (mimeType.includes('json')) return 'JSON';
  if (mimeType.includes('text/')) return 'Text';
  if (mimeType.includes('zip') || mimeType.includes('compressed')) return 'Archive';
  return 'File';
}

export function formatDriveBytes(sizeStr?: string): string {
  if (!sizeStr) return '—';
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function isSafeExternalUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    let message = `Google Drive request failed (${res.status}).`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        message = errJson.error.message;
      }
    } catch {
      // Keep default status message
    }
    throw new DriveApiError(res.status, message);
  }
  return res;
}

function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function listDriveFiles(
  accessToken: string,
  options: {
    folderId?: string;
    search?: string;
    category?: 'all' | 'folders' | 'docs' | 'sheets' | 'pdfs' | 'images';
    showTrashed?: boolean;
    pageToken?: string;
  }
): Promise<DriveListResult> {
  const clauses: string[] = [];
  const showTrashed = Boolean(options.showTrashed);
  clauses.push(`trashed = ${showTrashed ? 'true' : 'false'}`);

  const trimmedSearch = (options.search ?? '').trim();
  if (trimmedSearch) {
    clauses.push(`name contains '${escapeDriveQuery(trimmedSearch)}'`);
  } else if (!showTrashed) {
    const parentId = options.folderId || 'root';
    clauses.push(`'${escapeDriveQuery(parentId)}' in parents`);
  }

  switch (options.category) {
    case 'folders':
      clauses.push(`mimeType = '${DRIVE_FOLDER_MIME}'`);
      break;
    case 'docs':
      clauses.push(
        `(mimeType = 'application/vnd.google-apps.document' or mimeType contains 'text/')`
      );
      break;
    case 'sheets':
      clauses.push(
        `(mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'text/csv')`
      );
      break;
    case 'pdfs':
      clauses.push(`mimeType = 'application/pdf'`);
      break;
    case 'images':
      clauses.push(`mimeType contains 'image/'`);
      break;
    default:
      break;
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: '30',
    orderBy: 'folder,modifiedTime desc',
    fields:
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,createdTime,webViewLink,trashed,parents,owners(displayName,emailAddress))',
  });
  if (options.pageToken) {
    params.set('pageToken', options.pageToken);
  }

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  const data = (await res.json()) as DriveListResult;
  return {
    files: Array.isArray(data.files) ? data.files : [],
    nextPageToken: data.nextPageToken,
  };
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId = 'root'
): Promise<DriveFileItem> {
  const res = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,webViewLink,parents',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(),
        mimeType: DRIVE_FOLDER_MIME,
        parents: [parentId],
      }),
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function uploadFileToDrive(
  accessToken: string,
  file: Blob,
  fileName: string,
  mimeType: string,
  parentId = 'root'
): Promise<DriveFileItem> {
  const metadata = {
    name: fileName,
    parents: [parentId],
  };
  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', new Blob([file], { type: mimeType || 'application/octet-stream' }));

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents',
    accessToken,
    {
      method: 'POST',
      body: form,
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function downloadDriveFile(
  accessToken: string,
  file: DriveFileItem
): Promise<void> {
  const exportMeta = GOOGLE_EXPORT_MAP[file.mimeType];
  let url: string;
  let filename = file.name;

  if (exportMeta) {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}/export?mimeType=${encodeURIComponent(exportMeta.exportMime)}`;
    if (!filename.toLowerCase().endsWith(exportMeta.extension)) {
      filename = `${filename}${exportMeta.extension}`;
    }
  } else {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}?alt=media`;
  }

  const res = await driveFetch(url, accessToken);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?fields=id,name,mimeType,modifiedTime,webViewLink`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function trashDriveFile(
  accessToken: string,
  fileId: string,
  trashed: boolean
): Promise<DriveFileItem> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?fields=id,name,trashed`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed }),
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFilePermanently(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}
