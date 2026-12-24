import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ChevronRight,
  Download,
  ExternalLink,
  File,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  LogOut,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DRIVE_FOLDER_MIME,
  DriveApiError,
  createDriveFolder,
  deleteDriveFilePermanently,
  describeMimeType,
  downloadDriveFile,
  formatDriveBytes,
  isSafeExternalUrl,
  listDriveFiles,
  renameDriveFile,
  trashDriveFile,
  uploadFileToDrive,
} from '../../utils/googleDriveApi';
import type { DriveFileItem } from '../../utils/googleDriveApi';
import {
  clearDriveAccessToken,
  initDriveAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
} from '../../utils/googleDriveAuth';
import { DriveConfirmModal } from './DriveConfirmModal';

type DriveCategory = 'all' | 'folders' | 'docs' | 'sheets' | 'pdfs' | 'images';

interface FolderCrumb {
  id: string;
  name: string;
}

type PendingAction =
  | { kind: 'trash'; file: DriveFileItem }
  | { kind: 'restore'; file: DriveFileItem }
  | { kind: 'delete'; file: DriveFileItem }
  | { kind: 'rename'; file: DriveFileItem; nextName: string };

const CATEGORY_OPTIONS: Array<{ id: DriveCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'folders', label: 'Folders' },
  { id: 'docs', label: 'Docs & Text' },
  { id: 'sheets', label: 'Sheets & CSV' },
  { id: 'pdfs', label: 'PDFs' },
  { id: 'images', label: 'Images' },
];

const WORKSPACE_BACKUP_PREFIXES = ['draco_', 'rocks_computers_'];

function buildWorkspaceBackupBlob(): { blob: Blob; filename: string } {
  const data: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (WORKSPACE_BACKUP_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        const val = localStorage.getItem(key);
        if (val !== null) data[key] = val;
      }
    }
  } catch {
    // Keep empty snapshot if storage unavailable
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const payload = {
    app: 'DRACO10101 · Rocks Computers Workspace',
    exportedAt: new Date().toISOString(),
    keys: Object.keys(data).length,
    storage: data,
  };
  return {
    blob: new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    }),
    filename: `draco-rocks-backup-${stamp}.json`,
  };
}

function FileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType === DRIVE_FOLDER_MIME) {
    return <Folder className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />;
  }
  if (mimeType.startsWith('image/')) {
    return <ImageIcon className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />;
  }
  if (mimeType === 'application/pdf' || mimeType.includes('document') || mimeType.includes('text/')) {
    return <FileText className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />;
  }
  return <File className="w-4 h-4 text-[#9FB0A6] shrink-0" aria-hidden="true" />;
}

export function GoogleDriveView() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [breadcrumbs, setBreadcrumbs] = useState<FolderCrumb[]>([
    { id: 'root', name: 'My Drive' },
  ]);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [category, setCategory] = useState<DriveCategory>('all');
  const [showTrashed, setShowTrashed] = useState(false);

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingFile, setRenamingFile] = useState<DriveFileItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentFolder = breadcrumbs[breadcrumbs.length - 1] ?? {
    id: 'root',
    name: 'My Drive',
  };

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setFiles([]);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof DriveApiError && err.unauthorized) {
      clearDriveAccessToken();
      setAccessToken(null);
      setNeedsAuth(true);
      setAuthNotice('Your Google Drive session expired. Sign in again to continue.');
      return;
    }
    const msg =
      err instanceof Error ? err.message : 'Unexpected Google Drive error.';
    setErrorMsg(msg);
  }, []);

  const flashStatus = useCallback((msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((prev) => (prev === msg ? null : prev)), 3500);
  }, []);

  const fetchFiles = useCallback(
    async (opts?: { append?: boolean; pageToken?: string }) => {
      if (!accessToken) return;
      const append = Boolean(opts?.append);
      if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await listDriveFiles(accessToken, {
          folderId: currentFolder.id,
          search: activeSearch,
          category,
          showTrashed,
          pageToken: opts?.pageToken,
        });
        setFiles((prev) => (append ? [...prev, ...res.files] : res.files));
        setNextPageToken(res.nextPageToken);
      } catch (err) {
        handleApiError(err);
      } finally {
        if (append) setLoadingMore(false);
        else setLoading(false);
      }
    },
    [accessToken, activeSearch, category, currentFolder.id, handleApiError, showTrashed]
  );

  useEffect(() => {
    if (!needsAuth && accessToken) {
      void fetchFiles();
    }
  }, [needsAuth, accessToken, fetchFiles]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setErrorMsg(null);
    try {
      const result = await signInWithGoogleDrive();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
    } catch {
      setAuthNotice(
        'Sign-in was cancelled or blocked. Allow pop-ups for this site and try again.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleDrive();
    setUser(null);
    setAccessToken(null);
    setFiles([]);
    setBreadcrumbs([{ id: 'root', name: 'My Drive' }]);
    setActiveSearch('');
    setSearchInput('');
    setNeedsAuth(true);
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleOpenFolder = (file: DriveFileItem) => {
    if (showTrashed || file.mimeType !== DRIVE_FOLDER_MIME) return;
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => [...prev, { id: file.id, name: file.name }]);
  };

  const handleJumpCrumb = (index: number) => {
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !newFolderName.trim()) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const created = await createDriveFolder(
        accessToken,
        newFolderName.trim(),
        currentFolder.id
      );
      setNewFolderName('');
      setNewFolderOpen(false);
      flashStatus(`Created folder "${created.name}".`);
      await fetchFiles();
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleUploadSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected || !accessToken) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadFileToDrive(
        accessToken,
        selected,
        selected.name,
        selected.type || 'application/octet-stream',
        currentFolder.id
      );
      flashStatus(`Uploaded "${uploaded.name}" to ${currentFolder.name}.`);
      await fetchFiles();
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveWorkspaceBackup = async () => {
    if (!accessToken) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const { blob, filename } = buildWorkspaceBackupBlob();
      const uploaded = await uploadFileToDrive(
        accessToken,
        blob,
        filename,
        'application/json',
        currentFolder.id
      );
      flashStatus(`Saved workspace backup "${uploaded.name}".`);
      await fetchFiles();
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownload = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setErrorMsg(null);
    try {
      await downloadDriveFile(accessToken, file);
      flashStatus(`Downloaded "${file.name}".`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleStartRename = (file: DriveFileItem) => {
    setRenamingFile(file);
    setRenameValue(file.name);
  };

  const handleSubmitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingFile) return;
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === renamingFile.name) {
      setRenamingFile(null);
      return;
    }
    setPendingAction({ kind: 'rename', file: renamingFile, nextName: trimmed });
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction || !accessToken) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      if (pendingAction.kind === 'trash') {
        await trashDriveFile(accessToken, pendingAction.file.id, true);
        flashStatus(`Moved "${pendingAction.file.name}" to Trash.`);
      } else if (pendingAction.kind === 'restore') {
        await trashDriveFile(accessToken, pendingAction.file.id, false);
        flashStatus(`Restored "${pendingAction.file.name}".`);
      } else if (pendingAction.kind === 'delete') {
        await deleteDriveFilePermanently(accessToken, pendingAction.file.id);
        flashStatus(`Permanently deleted "${pendingAction.file.name}".`);
      } else if (pendingAction.kind === 'rename') {
        await renameDriveFile(
          accessToken,
          pendingAction.file.id,
          pendingAction.nextName
        );
        setRenamingFile(null);
        flashStatus(`Renamed to "${pendingAction.nextName}".`);
      }
      setPendingAction(null);
      await fetchFiles();
    } catch (err) {
      handleApiError(err);
      setPendingAction(null);
    } finally {
      setBusyAction(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div
        className="bg-[#121815] border border-[#233029] rounded-2xl p-10 min-h-[360px] flex items-center justify-center text-sm text-[#9FB0A6]"
        role="status"
      >
        Checking Google Drive session...
      </div>
    );
  }

  if (needsAuth) {
    return (
      <section className="bg-[#121815] border border-[#233029] rounded-2xl p-8 sm:p-12 max-w-2xl mx-auto text-center space-y-6">
        <div className="w-12 h-12 rounded-xl bg-[#18201B] border border-emerald-500/30 flex items-center justify-center mx-auto">
          <HardDrive className="w-6 h-6 text-emerald-400" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-[#EEF4F0]">
            Connect Google Drive
          </h1>
          <p className="text-sm text-[#9FB0A6] leading-relaxed max-w-lg mx-auto">
            Sign in with your Google account to browse, search, upload, download, rename, organize folders, and save workspace JSON backups directly to your Google Drive.
          </p>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void handleLogin()}
            disabled={isLoggingIn}
            className="inline-flex items-center gap-3 px-5 py-2.5 bg-white hover:bg-[#F1F3F4] text-[#1F1F1F] border border-[#747775] rounded-full text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
          >
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="w-4 h-4 shrink-0"
              aria-hidden="true"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
              <path fill="none" d="M0 0h48v48H0z" />
            </svg>
            <span>{isLoggingIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        </div>

        {authNotice && (
          <p className="text-xs text-amber-300 bg-[#0B0F0D] border border-[#233029] rounded-lg px-4 py-2.5 max-w-md mx-auto">
            {authNotice}
          </p>
        )}

        <p className="text-xs text-[#6E8377]">
          Access lasts only for your active browser session in memory.
        </p>
      </section>
    );
  }

  let modalProps: {
    title: string;
    description: string;
    confirmLabel: string;
    destructive: boolean;
  } | null = null;

  if (pendingAction?.kind === 'trash') {
    modalProps = {
      title: 'Move file to Trash?',
      description: `Move "${pendingAction.file.name}" to your Google Drive Trash? You can restore it later from the Trash view.`,
      confirmLabel: 'Move to Trash',
      destructive: true,
    };
  } else if (pendingAction?.kind === 'restore') {
    modalProps = {
      title: 'Restore from Trash?',
      description: `Restore "${pendingAction.file.name}" back to Google Drive?`,
      confirmLabel: 'Restore',
      destructive: false,
    };
  } else if (pendingAction?.kind === 'delete') {
    modalProps = {
      title: 'Permanently delete?',
      description: `Permanently delete "${pendingAction.file.name}" from Google Drive? This action cannot be undone.`,
      confirmLabel: 'Delete Permanently',
      destructive: true,
    };
  } else if (pendingAction?.kind === 'rename') {
    modalProps = {
      title: 'Rename item in Google Drive?',
      description: `Rename "${pendingAction.file.name}" to "${pendingAction.nextName}"?`,
      confirmLabel: 'Confirm Rename',
      destructive: false,
    };
  }

  return (
    <div className="space-y-5">
      <section className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <h1 className="font-display text-2xl font-bold text-[#EEF4F0]">
              Google Drive
            </h1>
            <p className="text-xs text-[#9FB0A6] truncate">
              Connected as{' '}
              <span className="text-[#EEF4F0] font-medium">
                {user?.displayName || user?.email || 'Google Account'}
              </span>
              {user?.email && user?.displayName ? ` (${user.email})` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => void handleUploadSelected(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => void handleSaveWorkspaceBackup()}
              disabled={busyAction || showTrashed}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              Save Backup
            </button>
            <button
              type="button"
              onClick={() => setNewFolderOpen((v) => !v)}
              disabled={busyAction || showTrashed}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              New Folder
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busyAction || showTrashed}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload File
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#9FB0A6] hover:text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Disconnect
            </button>
          </div>
        </div>

        {newFolderOpen && (
          <form
            onSubmit={(e) => void handleCreateFolder(e)}
            className="flex flex-col sm:flex-row gap-2 bg-[#0B0F0D] border border-[#233029] rounded-lg p-3"
          >
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              maxLength={120}
              placeholder={`New folder inside "${currentFolder.name}"`}
              className="flex-1 px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#121815] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={busyAction || !newFolderName.trim()}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewFolderOpen(false);
                  setNewFolderName('');
                }}
                className="px-3 py-2 text-xs text-[#9FB0A6] hover:text-[#EEF4F0] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <form onSubmit={handleSearchSubmit} className="flex gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#6E8377] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Drive by file name..."
                className="w-full pl-9 pr-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                    category === opt.id
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-[#0B0F0D] text-[#C4D3CA] border-[#233029] hover:border-emerald-500/40'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowTrashed((v) => !v);
                setActiveSearch('');
                setSearchInput('');
              }}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                showTrashed
                  ? 'bg-rose-600 text-white border-rose-500'
                  : 'bg-[#0B0F0D] text-[#C4D3CA] border-[#233029] hover:border-emerald-500/40'
              }`}
            >
              {showTrashed ? 'Viewing Trash' : 'Trash'}
            </button>
            <button
              type="button"
              onClick={() => void fetchFiles()}
              disabled={loading}
              aria-label="Refresh Drive files"
              className="p-2 text-[#C4D3CA] hover:text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] rounded-lg cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {!showTrashed && !activeSearch && (
          <nav aria-label="Drive folder breadcrumbs" className="flex items-center gap-1 text-xs flex-wrap">
            {breadcrumbs.map((crumb, idx) => (
              <span key={crumb.id} className="inline-flex items-center gap-1">
                {idx > 0 && (
                  <ChevronRight className="w-3.5 h-3.5 text-[#6E8377]" aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => handleJumpCrumb(idx)}
                  className={`px-1.5 py-0.5 rounded hover:bg-[#18201B] cursor-pointer ${
                    idx === breadcrumbs.length - 1
                      ? 'text-[#EEF4F0] font-semibold'
                      : 'text-[#9FB0A6]'
                  }`}
                >
                  {crumb.name}
                </button>
              </span>
            ))}
          </nav>
        )}

        {activeSearch && (
          <div className="flex items-center justify-between text-xs text-[#9FB0A6] bg-[#0B0F0D] border border-[#233029] rounded-lg px-3 py-2">
            <span>Showing search results for &ldquo;{activeSearch}&rdquo;</span>
            <button
              type="button"
              onClick={() => {
                setActiveSearch('');
                setSearchInput('');
              }}
              className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              Clear search
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="text-xs text-emerald-400 bg-[#0B0F0D] border border-emerald-500/30 rounded-lg px-3.5 py-2">
            {statusMsg}
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center justify-between gap-3 text-xs text-rose-300 bg-rose-950/30 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => void fetchFiles()}
              className="text-rose-200 underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </section>

      <section className="bg-[#121815] border border-[#233029] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3" role="status" aria-label="Loading Drive files">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-11 rounded-lg bg-[#18201B] animate-pulse"
              />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <HardDrive className="w-7 h-7 text-[#6E8377] mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-[#EEF4F0]">
              {showTrashed
                ? 'Trash is empty'
                : activeSearch
                ? 'No matching files found in Drive'
                : 'This folder is empty'}
            </p>
            <p className="text-xs text-[#9FB0A6]">
              {showTrashed
                ? 'Files moved to Trash will appear here.'
                : 'Upload a file, create a folder, or adjust your search filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#233029]">
            {files.map((file) => {
              const isFolder = file.mimeType === DRIVE_FOLDER_MIME;
              const isRenaming = renamingFile?.id === file.id;
              return (
                <div
                  key={file.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#18201B]/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <FileIcon mimeType={file.mimeType} />
                    {isRenaming ? (
                      <form
                        onSubmit={handleSubmitRename}
                        className="flex items-center gap-2 flex-1 min-w-0"
                      >
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          maxLength={180}
                          autoFocus
                          className="flex-1 min-w-0 px-2.5 py-1 text-sm text-[#EEF4F0] bg-[#0B0F0D] border border-emerald-500 rounded outline-none"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 rounded cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingFile(null)}
                          className="px-2 py-1 text-xs text-[#9FB0A6] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="min-w-0">
                        {isFolder && !showTrashed ? (
                          <button
                            type="button"
                            onClick={() => handleOpenFolder(file)}
                            className="text-sm font-medium text-[#EEF4F0] hover:text-emerald-300 truncate block max-w-full text-left cursor-pointer"
                          >
                            {file.name}
                          </button>
                        ) : (
                          <div className="text-sm font-medium text-[#EEF4F0] truncate">
                            {file.name}
                          </div>
                        )}
                        <div className="text-xs font-mono text-[#6E8377] tabular-nums">
                          {describeMimeType(file.mimeType)} · {formatDriveBytes(file.size)}
                          {file.modifiedTime
                            ? ` · ${file.modifiedTime.slice(0, 10)}`
                            : ''}
                        </div>
                      </div>
                    )}
                  </div>

                  {!isRenaming && (
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {!isFolder && !showTrashed && (
                        <button
                          type="button"
                          onClick={() => void handleDownload(file)}
                          aria-label={`Download ${file.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#C4D3CA] hover:text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] rounded-lg cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          Download
                        </button>
                      )}
                      {isSafeExternalUrl(file.webViewLink) && !showTrashed && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${file.name} in Drive`}
                          className="p-1.5 text-[#9FB0A6] hover:text-emerald-400 bg-[#0B0F0D] border border-[#233029] rounded-lg"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                      {!showTrashed ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartRename(file)}
                            aria-label={`Rename ${file.name}`}
                            className="p-1.5 text-[#9FB0A6] hover:text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] rounded-lg cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingAction({ kind: 'trash', file })}
                            aria-label={`Move ${file.name} to Trash`}
                            className="p-1.5 text-[#9FB0A6] hover:text-rose-400 bg-[#0B0F0D] border border-[#233029] rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setPendingAction({ kind: 'restore', file })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-emerald-400 bg-[#0B0F0D] border border-[#233029] rounded-lg cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingAction({ kind: 'delete', file })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-400 bg-[#0B0F0D] border border-[#233029] rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {nextPageToken && !loading && (
          <div className="p-4 border-t border-[#233029] flex justify-center">
            <button
              type="button"
              onClick={() => void fetchFiles({ append: true, pageToken: nextPageToken })}
              disabled={loadingMore}
              className="px-4 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg cursor-pointer"
            >
              {loadingMore ? 'Loading more...' : 'Load more files'}
            </button>
          </div>
        )}
      </section>

      <DriveConfirmModal
        open={Boolean(pendingAction && modalProps)}
        title={modalProps?.title ?? ''}
        description={modalProps?.description ?? ''}
        confirmLabel={modalProps?.confirmLabel ?? 'Confirm'}
        destructive={modalProps?.destructive ?? false}
        busy={busyAction}
        onConfirm={() => void handleConfirmPendingAction()}
        onCancel={() => {
          if (!busyAction) setPendingAction(null);
        }}
      />
    </div>
  );
}
