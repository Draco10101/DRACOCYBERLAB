import { FormEvent, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Lock,
  Plus,
  Shield,
  Terminal,
  Trash2,
} from 'lucide-react';
import {
  EvidenceRecord,
  EvidenceSourceType,
  EvidenceStatus,
} from '../../types/dashboard';
import {
  computeFileSha256,
  decryptVaultData,
  encryptVaultData,
  EncryptedVaultPayload,
  isWebCryptoAvailable,
  sanitizeHttpUrl,
} from '../../utils/localVaultCrypto';

const VAULT_STORAGE_KEY = 'draco_evidence_vault_v1';

const SOURCE_TYPES: EvidenceSourceType[] = [
  'Public Social Post',
  'CCTV Export',
  'Messaging Forward',
  'Web Page',
  'Other',
];

const STATUS_OPTIONS: EvidenceStatus[] = ['Draft', 'Hashed', 'Submitted'];

function loadStoredVault(): EncryptedVaultPayload | null {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EncryptedVaultPayload;
    if (
      parsed &&
      parsed.version === 1 &&
      typeof parsed.saltB64 === 'string' &&
      typeof parsed.ivB64 === 'string' &&
      typeof parsed.cipherB64 === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function formatUtcTimestamp(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

export function EvidenceLogTool() {
  const cryptoReady = isWebCryptoAvailable();
  const [vaultPayload, setVaultPayload] = useState<EncryptedVaultPayload | null>(
    () => loadStoredVault(),
  );

  // Decrypted session state remains strictly in React memory until locked
  const [sessionPassphrase, setSessionPassphrase] = useState<string | null>(null);
  const [records, setRecords] = useState<EvidenceRecord[]>([]);

  // Terminal login & setup inputs
  const [passInput, setPassInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [terminalCmd, setTerminalCmd] = useState('');
  const [terminalLog, setTerminalLog] = useState<string[]>([
    'DRACO10101 Private Evidence Terminal ready.',
    'Type "help" for terminal commands or use the passphrase prompt below.',
  ]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Minimal evidence form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [caseRef, setCaseRef] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceType, setSourceType] =
    useState<EvidenceSourceType>('Public Social Post');
  const [frameTimestamp, setFrameTimestamp] = useState('');
  const [sha256, setSha256] = useState('');
  const [fileName, setFileName] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [hashingFile, setHashingFile] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isUnlocked = sessionPassphrase !== null;

  // Clear sensitive memory on unmount
  useEffect(() => {
    return () => {
      setSessionPassphrase(null);
      setRecords([]);
    };
  }, []);

  const persistVault = async (
    nextRecords: EvidenceRecord[],
    passphrase: string,
    saltB64?: string,
  ) => {
    const encrypted = await encryptVaultData(passphrase, nextRecords, saltB64);
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(encrypted));
    setVaultPayload(encrypted);
  };

  const appendLog = (line: string) => {
    setTerminalLog((prev) => [...prev.slice(-7), line]);
  };

  const handleInitializeVault = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!cryptoReady) {
      setAuthError('Web Crypto is unavailable. Open this app via HTTPS or localhost.');
      return;
    }
    if (passInput.length < 8) {
      setAuthError('Passphrase must be at least 8 characters.');
      return;
    }
    if (passInput !== confirmInput) {
      setAuthError('Passphrases do not match.');
      return;
    }

    setAuthBusy(true);
    try {
      const initialRecords: EvidenceRecord[] = [];
      await persistVault(initialRecords, passInput);
      setSessionPassphrase(passInput);
      setRecords(initialRecords);
      setPassInput('');
      setConfirmInput('');
      appendLog('Encrypted local vault initialized and unlocked.');
    } catch {
      setAuthError('Unable to initialize encrypted vault.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUnlockVault = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!vaultPayload) return;

    if (!passInput) {
      setAuthError('Enter your operator passphrase.');
      return;
    }

    setAuthBusy(true);
    try {
      const decrypted = await decryptVaultData<EvidenceRecord[]>(
        passInput,
        vaultPayload,
      );
      setSessionPassphrase(passInput);
      setRecords(Array.isArray(decrypted) ? decrypted : []);
      setPassInput('');
      appendLog('Session unlocked in local memory.');
    } catch {
      setAuthError('Incorrect passphrase.');
      appendLog('Unlock failed: invalid passphrase.');
      setPassInput('');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleTerminalCommand = (e: FormEvent) => {
    e.preventDefault();
    const cmd = terminalCmd.trim().toLowerCase();
    if (!cmd) return;
    setTerminalCmd('');
    appendLog(`operator@draco-lab:~$ ${cmd}`);

    if (cmd === 'help') {
      appendLog('Commands: status, help, clear, reset-vault');
      return;
    }
    if (cmd === 'status') {
      appendLog(
        vaultPayload
          ? `Vault present · encrypted AES-GCM · last saved ${vaultPayload.updatedAt.slice(0, 19)} UTC`
          : 'No vault initialized yet. Set a passphrase below.',
      );
      return;
    }
    if (cmd === 'clear') {
      setTerminalLog([]);
      return;
    }
    if (cmd === 'reset-vault') {
      setConfirmReset(true);
      appendLog('Confirm vault wipe below to erase stored entries and reset passphrase.');
      return;
    }
    appendLog(`Unknown command "${cmd}". Type "help".`);
  };

  const handleLock = () => {
    setSessionPassphrase(null);
    setRecords([]);
    setShowAddForm(false);
    setFormError(null);
    setAuthError(null);
    appendLog('Session locked. Memory cleared.');
  };

  const handleResetVault = () => {
    localStorage.removeItem(VAULT_STORAGE_KEY);
    setVaultPayload(null);
    setSessionPassphrase(null);
    setRecords([]);
    setPassInput('');
    setConfirmInput('');
    setConfirmReset(false);
    setAuthError(null);
    setTerminalLog([
      'DRACO10101 Private Evidence Terminal ready.',
      'Previous local vault erased. Initialize a new passphrase below.',
    ]);
  };

  const handleFileHash = async (file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    setHashingFile(true);
    try {
      const digest = await computeFileSha256(file);
      setSha256(digest);
      setFileName(file.name);
    } catch {
      setFormError('Could not compute SHA-256 digest for the selected file.');
    } finally {
      setHashingFile(false);
    }
  };

  const handleAddRecord = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!sessionPassphrase || !vaultPayload) return;

    const trimmedRef = caseRef.trim();
    if (!trimmedRef) {
      setFormError('Case reference ID is required.');
      return;
    }

    const sanitizedUrl = sanitizeHttpUrl(sourceUrl);
    if (sanitizedUrl === null) {
      setFormError('Source URL must be a valid http:// or https:// address.');
      return;
    }

    const nextEntry: EvidenceRecord = {
      id: `ev-${Date.now()}`,
      caseRef: trimmedRef,
      sourceUrl: sanitizedUrl,
      sourceType,
      sha256: sha256.trim(),
      fileName: fileName.trim(),
      frameTimestamp: frameTimestamp.trim() || 'Full clip / still',
      recordedAt: formatUtcTimestamp(),
      notes: notes.trim() || 'Logged locally for manual police referral.',
      status: sha256.trim() ? 'Hashed' : 'Draft',
    };

    const nextRecords = [nextEntry, ...records];
    await persistVault(nextRecords, sessionPassphrase, vaultPayload.saltB64);
    setRecords(nextRecords);
    setCaseRef('');
    setSourceUrl('');
    setFrameTimestamp('');
    setSha256('');
    setFileName('');
    setNotes('');
    setShowAddForm(false);
  };

  const handleUpdateStatus = async (id: string, status: EvidenceStatus) => {
    if (!sessionPassphrase || !vaultPayload) return;
    const nextRecords = records.map((item) =>
      item.id === id ? { ...item, status } : item,
    );
    await persistVault(nextRecords, sessionPassphrase, vaultPayload.saltB64);
    setRecords(nextRecords);
  };

  const handleDeleteRecord = async (id: string) => {
    if (!sessionPassphrase || !vaultPayload) return;
    const nextRecords = records.filter((item) => item.id !== id);
    await persistVault(nextRecords, sessionPassphrase, vaultPayload.saltB64);
    setRecords(nextRecords);
  };

  const formatReferralText = (entry: EvidenceRecord) =>
    [
      `CASE REF: ${entry.caseRef}`,
      `RECORDED: ${entry.recordedAt}`,
      `SOURCE TYPE: ${entry.sourceType}`,
      `SOURCE URL: ${entry.sourceUrl || 'Local file / offline source'}`,
      `MEDIA FILE: ${entry.fileName || 'N/A'}`,
      `FRAME / CLIP TIMESTAMP: ${entry.frameTimestamp}`,
      `SHA-256 DIGEST: ${entry.sha256 || 'Not hashed'}`,
      `STATUS: ${entry.status}`,
      `CHAIN-OF-CUSTODY NOTES: ${entry.notes}`,
    ].join('\n');

  const handleCopyReferral = async (entry: EvidenceRecord) => {
    try {
      await navigator.clipboard.writeText(formatReferralText(entry));
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleExportReport = () => {
    const report = [
      'DRACO10101 MEDIA EVIDENCE & CHAIN-OF-CUSTODY REPORT',
      `Exported: ${formatUtcTimestamp()}`,
      `Total Entries: ${records.length}`,
      'Prepared for manual submission to official law-enforcement reporting channels.',
      '',
      ...records.map(
        (entry, index) => `--- Entry ${index + 1} ---\n${formatReferralText(entry)}\n`,
      ),
    ].join('\n');

    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `draco-evidence-report-${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isUnlocked) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="pb-4 border-b border-[#233029] flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
              <Terminal className="w-4 h-4" aria-hidden="true" />
              <span>Private Operator Terminal</span>
            </div>
            <h2 className="text-xl font-bold text-[#EEF4F0] tracking-tight mt-1">
              Media Evidence & Chain-of-Custody Lock
            </h2>
            <p className="text-xs text-[#9FB0A6] mt-1 leading-relaxed">
              Local AES-GCM encrypted browser vault for logging reported URLs, frame timestamps, and file SHA-256 hashes for official police referrals. No biometric capture or automated person searches.
            </p>
          </div>
        </div>

        <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#233029] bg-[#121815] flex items-center justify-between text-xs font-mono text-[#9FB0A6]">
            <span>draco-lab · local-vault-tty</span>
            <span>{vaultPayload ? 'LOCKED' : 'UNINITIALIZED'}</span>
          </div>

          <div className="p-4 space-y-3 font-mono text-xs">
            <div className="space-y-1 text-[#C4D3CA] min-h-[72px]">
              {terminalLog.map((line, idx) => (
                <div key={`${idx}-${line.slice(0, 12)}`} className="leading-relaxed">
                  {line}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleTerminalCommand}
              className="flex items-center gap-2 pt-2 border-t border-[#233029]"
            >
              <span className="text-emerald-400 shrink-0">operator@draco-lab:~$</span>
              <input
                type="text"
                value={terminalCmd}
                onChange={(e) => setTerminalCmd(e.target.value)}
                placeholder="help | status | clear | reset-vault"
                aria-label="Terminal utility command"
                className="flex-1 bg-transparent text-[#EEF4F0] placeholder:text-[#6E8377] focus:outline-none"
              />
            </form>
          </div>
        </div>

        {!vaultPayload ? (
          <form
            onSubmit={handleInitializeVault}
            className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-[#EEF4F0]">
                Initialize Local Operator Passphrase
              </h3>
              <p className="text-xs text-[#9FB0A6] mt-0.5">
                Choose a passphrase (minimum 8 characters) to encrypt evidence records locally on this device.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="vault-init-pass"
                  className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
                >
                  Passphrase
                </label>
                <input
                  id="vault-init-pass"
                  type="password"
                  required
                  minLength={8}
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="vault-init-confirm"
                  className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
                >
                  Confirm Passphrase
                </label>
                <input
                  id="vault-init-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Re-enter passphrase"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {authError && (
              <p role="alert" className="text-xs text-amber-300">
                {authError}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={authBusy}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {authBusy ? 'Initializing...' : 'Initialize Terminal'}
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={handleUnlockVault}
            className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#EEF4F0]">
                  Unlock Evidence Terminal
                </h3>
                <p className="text-xs text-[#9FB0A6] mt-0.5">
                  Enter your local passphrase to decrypt stored case-referral logs into session memory.
                </p>
              </div>
              <Lock className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            </div>

            <div>
              <label
                htmlFor="vault-unlock-pass"
                className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
              >
                Operator Passphrase
              </label>
              <input
                id="vault-unlock-pass"
                type="password"
                required
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                autoComplete="current-password"
                placeholder="Enter passphrase"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            {authError && (
              <p role="alert" className="text-xs text-amber-300">
                {authError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setConfirmReset((v) => !v)}
                className="text-xs text-[#9FB0A6] hover:text-amber-300 underline underline-offset-4 cursor-pointer"
              >
                Forgot passphrase?
              </button>

              <button
                type="submit"
                disabled={authBusy}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {authBusy ? 'Decrypting...' : 'Unlock'}
              </button>
            </div>

            {confirmReset && (
              <div className="pt-3 border-t border-[#233029] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-amber-300">
                  Resetting the vault permanently erases encrypted entries on this device.
                </p>
                <button
                  type="button"
                  onClick={handleResetVault}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-500 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Erase & Reset Vault
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[#233029] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <Shield className="w-4 h-4" aria-hidden="true" />
            <span>Unlocked Session · Local Encrypted Vault</span>
          </div>
          <h2 className="text-xl font-bold text-[#EEF4F0] tracking-tight mt-1">
            Media Evidence & Chain-of-Custody Log
          </h2>
          <p className="text-xs text-[#9FB0A6] mt-1">
            Document public URLs, local SHA-256 digests, and timestamps for manual submission through official police reporting channels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showAddForm ? 'Close Form' : 'Log Entry'}</span>
          </button>

          {records.length > 0 && (
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Download Report</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleLock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#D1DCD5] bg-[#0B0F0D] border border-[#233029] hover:border-amber-500/50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Lock</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddRecord}
          className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="ev-case-ref"
                className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
              >
                Case Reference ID
              </label>
              <input
                id="ev-case-ref"
                type="text"
                required
                value={caseRef}
                onChange={(e) => setCaseRef(e.target.value)}
                placeholder="e.g., CASE-2026-014"
                className="w-full px-3.5 py-2 text-sm font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="ev-source-type"
                className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
              >
                Source Type
              </label>
              <select
                id="ev-source-type"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as EvidenceSourceType)}
                className="w-full px-3.5 py-2 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              >
                {SOURCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ev-frame-ts"
                className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
              >
                Clip / Frame Timestamp
              </label>
              <input
                id="ev-frame-ts"
                type="text"
                value={frameTimestamp}
                onChange={(e) => setFrameTimestamp(e.target.value)}
                placeholder="e.g., 00:01:42 - 00:01:55"
                className="w-full px-3.5 py-2 text-sm font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="ev-source-url"
                className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
              >
                Source URL (http/https only, optional)
              </label>
              <input
                id="ev-source-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://example.org/post/123"
                className="w-full px-3.5 py-2 text-sm font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="ev-file-input"
                className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
              >
                Compute Local File SHA-256 (stays offline)
              </label>
              <label
                htmlFor="ev-file-input"
                className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs font-medium bg-[#121815] text-[#D1DCD5] border border-[#233029] hover:border-emerald-500/40 rounded-lg cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <FileCheck2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {hashingFile
                      ? 'Computing SHA-256...'
                      : fileName || 'Select media file to hash locally'}
                  </span>
                </span>
                <input
                  id="ev-file-input"
                  type="file"
                  className="sr-only"
                  onChange={(e) => handleFileHash(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="ev-sha256"
              className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
            >
              SHA-256 Digest
            </label>
            <input
              id="ev-sha256"
              type="text"
              value={sha256}
              onChange={(e) => setSha256(e.target.value)}
              placeholder="Auto-populated from file selection or paste known SHA-256"
              className="w-full px-3.5 py-2 text-xs font-mono bg-[#121815] text-emerald-300 border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label
              htmlFor="ev-notes"
              className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
            >
              Chain-of-Custody Notes
            </label>
            <textarea
              id="ev-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Where and when the item was observed, original filename, and police reference channel"
              className="w-full px-3.5 py-2 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs text-amber-300">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-medium text-[#9FB0A6] hover:text-[#EEF4F0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Save Encrypted Entry
            </button>
          </div>
        </form>
      )}

      {records.length === 0 ? (
        <div className="bg-[#0B0F0D] border border-dashed border-[#233029] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-[#EEF4F0]">
            No evidence entries logged yet.
          </p>
          <p className="text-xs text-[#9FB0A6] max-w-md mx-auto">
            Record source URLs, frame timestamps, and SHA-256 digests locally in this encrypted vault before submitting them through official police reporting channels.
          </p>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Log First Entry
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#233029] bg-[#0B0F0D] border border-[#233029] rounded-xl">
          {records.map((entry) => (
            <div key={entry.id} className="p-4 sm:p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9FB0A6]">
                <span className="font-mono">
                  <strong className="text-[#EEF4F0]">{entry.caseRef}</strong> · {entry.sourceType} · {entry.frameTimestamp}
                </span>
                <span className="font-mono tabular-nums">{entry.recordedAt}</span>
              </div>

              {entry.sourceUrl && (
                <a
                  href={entry.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400 hover:underline break-all"
                >
                  <span>{entry.sourceUrl}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              )}

              {entry.sha256 && (
                <div className="text-xs font-mono text-[#D1DCD5] break-all">
                  <span className="text-[#9FB0A6]">SHA-256: </span>
                  {entry.sha256}
                  {entry.fileName ? ` (${entry.fileName})` : ''}
                </div>
              )}

              <p className="text-xs text-[#C4D3CA] leading-relaxed">{entry.notes}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <select
                  aria-label={`Referral status for ${entry.caseRef}`}
                  value={entry.status}
                  onChange={(e) =>
                    handleUpdateStatus(entry.id, e.target.value as EvidenceStatus)
                  }
                  className="text-xs font-semibold bg-[#121815] text-emerald-300 border border-[#233029] rounded-md px-2.5 py-1.5 focus:outline-none focus:border-emerald-500"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyReferral(entry)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-md cursor-pointer"
                  >
                    {copiedId === entry.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy Referral</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecord(entry.id)}
                    aria-label={`Delete ${entry.caseRef}`}
                    className="p-1.5 text-[#6E8377] hover:text-red-400 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
