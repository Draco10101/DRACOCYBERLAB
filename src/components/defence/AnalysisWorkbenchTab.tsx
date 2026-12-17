import { useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Plus,
  Search,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFENCE_MODES,
  SAMPLE_CONFIGS,
  SAMPLE_LOGS,
} from '../../data/defenceDefaults';
import {
  AdvisoryEntry,
  AssetRecord,
  DefenceMode,
  FindingSeverity,
  ScopeRule,
  SoftwarePackage,
} from '../../types/defence';
import {
  MAX_INPUT_BYTES,
  isSafeHttpUrl,
  simulateDracoGuardCheck,
} from '../../utils/defenceEngine';

type ModuleTab = 'scope-assets' | 'logs' | 'vuln' | 'config' | 'guard';

interface AnalysisWorkbenchTabProps {
  scopeRules: ScopeRule[];
  onAddScope: (rule: ScopeRule) => void;
  onToggleScope: (id: string) => void;
  onDeleteScope: (id: string) => void;
  assets: AssetRecord[];
  onAddAsset: (asset: AssetRecord) => void;
  onDeleteAsset: (id: string) => void;
  advisories: AdvisoryEntry[];
  onAddAdvisory: (advisory: AdvisoryEntry) => void;
  logText: string;
  onLogTextChange: (value: string) => void;
  configText: string;
  onConfigTextChange: (value: string) => void;
  onRunAssessment: () => void;
  selectedTarget: string;
  onSelectTarget: (target: string) => void;
}

const SEVERITY_TEXT: Record<FindingSeverity, string> = {
  Critical: 'text-red-400 font-semibold',
  High: 'text-amber-300 font-semibold',
  Medium: 'text-amber-200',
  Low: 'text-[#9FB0A6]',
  Info: 'text-[#6E8377]',
};

export function AnalysisWorkbenchTab({
  scopeRules,
  onAddScope,
  onToggleScope,
  onDeleteScope,
  assets,
  onAddAsset,
  onDeleteAsset,
  advisories,
  onAddAdvisory,
  logText,
  onLogTextChange,
  configText,
  onConfigTextChange,
  onRunAssessment,
  selectedTarget,
  onSelectTarget,
}: AnalysisWorkbenchTabProps) {
  const [subTab, setSubTab] = useState<ModuleTab>('scope-assets');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const logFileRef = useRef<HTMLInputElement>(null);
  const cfgFileRef = useRef<HTMLInputElement>(null);

  // Scope form
  const [scopeTarget, setScopeTarget] = useState('');
  const [scopeCidr, setScopeCidr] = useState('127.0.0.1/32');
  const [scopeAuthRef, setScopeAuthRef] = useState('');
  const [scopeExpires, setScopeExpires] = useState('2027-12-31');
  const [scopeModes, setScopeModes] = useState<DefenceMode[]>(['OFFLINE']);
  const [scopeNotes, setScopeNotes] = useState('');

  // Asset form
  const [assetHost, setAssetHost] = useState('');
  const [assetOs, setAssetOs] = useState('');
  const [assetEnv, setAssetEnv] = useState('Local Lab');
  const [assetPackagesText, setAssetPackagesText] = useState(
    'OpenSSH=9.6.0, nginx=1.24.0'
  );

  // Advisory filter & form
  const [advSearch, setAdvSearch] = useState('');
  const [advCve, setAdvCve] = useState('');
  const [advProduct, setAdvProduct] = useState('');
  const [advLt, setAdvLt] = useState('');
  const [advSeverity, setAdvSeverity] =
    useState<Exclude<FindingSeverity, 'Info'>>('Medium');
  const [advTitle, setAdvTitle] = useState('');
  const [advFix, setAdvFix] = useState('');

  // Draco Guard tester
  const [guardPath, setGuardPath] = useState('/.env');
  const [guardUa, setGuardUa] = useState('Mozilla/5.0');
  const [guardIp, setGuardIp] = useState('203.0.113.10');
  const [guardForwarded, setGuardForwarded] = useState('');
  const [guardTrustProxy, setGuardTrustProxy] = useState(false);
  const [guardReqs, setGuardReqs] = useState(1);
  const [guardUnique, setGuardUnique] = useState(1);

  const guardPreview = useMemo(
    () =>
      simulateDracoGuardCheck({
        path: guardPath,
        userAgent: guardUa,
        remoteIp: guardIp,
        forwardedIp: guardForwarded,
        trustProxy: guardTrustProxy,
        recentRequests: guardReqs,
        recentUniquePaths: guardUnique,
      }),
    [
      guardPath,
      guardUa,
      guardIp,
      guardForwarded,
      guardTrustProxy,
      guardReqs,
      guardUnique,
    ]
  );

  const filteredAdvisories = useMemo(() => {
    const q = advSearch.trim().toLowerCase();
    if (!q) return advisories;
    return advisories.filter(
      (a) =>
        a.cve.toLowerCase().includes(q) ||
        a.product.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q)
    );
  }, [advisories, advSearch]);

  const handleTextFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (content: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_INPUT_BYTES) {
      setUploadNotice(
        `File "${file.name}" exceeds the 512 KB offline safety cap. Trim the file first.`
      );
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onLoaded(String(reader.result ?? ''));
      setUploadNotice(`Loaded ${file.name} (${file.size.toLocaleString()} bytes) locally.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toggleScopeMode = (mode: DefenceMode) => {
    setScopeModes((prev) =>
      prev.includes(mode)
        ? prev.length > 1
          ? prev.filter((m) => m !== mode)
          : prev
        : [...prev, mode]
    );
  };

  const submitScope = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scopeTarget.trim() || !scopeAuthRef.trim()) return;
    onAddScope({
      id: `scope-${Date.now().toString(16)}`,
      target: scopeTarget.trim(),
      cidrOrHost: scopeCidr.trim() || '127.0.0.1/32',
      authorizationRef: scopeAuthRef.trim(),
      allowedModes: scopeModes,
      expiresAt: scopeExpires,
      active: true,
      notes: scopeNotes.trim(),
    });
    setScopeTarget('');
    setScopeAuthRef('');
    setScopeNotes('');
  };

  const submitAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetHost.trim() || !assetOs.trim()) return;
    const packages: SoftwarePackage[] = assetPackagesText
      .split(',')
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((chunk) => {
        const [name, version] = chunk.split(/==|=/);
        return { name: (name ?? '').trim(), version: (version ?? '').trim() };
      })
      .filter((p) => p.name && p.version);
    onAddAsset({
      id: `ast-${Date.now().toString(16)}`,
      hostname: assetHost.trim(),
      osName: assetOs.trim(),
      environment: assetEnv.trim() || 'Local Lab',
      packages,
      notes: '',
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setAssetHost('');
    setAssetOs('');
    setAssetPackagesText('');
  };

  const submitAdvisory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!advCve.trim() || !advProduct.trim() || !advLt.trim() || !advTitle.trim()) {
      return;
    }
    onAddAdvisory({
      cve: advCve.trim().toUpperCase(),
      product: advProduct.trim().toLowerCase(),
      affectedLt: advLt.trim(),
      severity: advSeverity,
      cvss:
        advSeverity === 'Critical'
          ? 9.0
          : advSeverity === 'High'
            ? 7.5
            : advSeverity === 'Medium'
              ? 5.5
              : 3.1,
      title: advTitle.trim(),
      remediation:
        advFix.trim() || `Upgrade ${advProduct.trim()} to ${advLt.trim()} or newer.`,
    });
    setAdvCve('');
    setAdvProduct('');
    setAdvLt('');
    setAdvTitle('');
    setAdvFix('');
  };

  const tabs: Array<{ id: ModuleTab; label: string }> = [
    { id: 'scope-assets', label: 'Scope & Assets' },
    { id: 'logs', label: 'Log Analysis' },
    { id: 'vuln', label: 'Vulnerability Intel' },
    { id: 'config', label: 'Config Audit' },
    { id: 'guard', label: 'Draco Guard Rules' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 p-1 bg-[#121815] border border-[#233029] rounded-lg overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Analysis modules"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={subTab === tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onRunAssessment}
          className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Run Assessment on {selectedTarget || 'Target'}
        </button>
      </div>

      {uploadNotice && (
        <div className="text-xs text-emerald-300" role="status">
          {uploadNotice}
        </div>
      )}

      {subTab === 'scope-assets' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-5">
            <div className="pb-3 border-b border-[#233029]">
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Scope & Permission Controller
              </h2>
              <p className="text-xs text-[#9FB0A6] mt-1">
                Every assessment requires an active rule, documented authorisation reference, unexpired date, and matching mode.
              </p>
            </div>

            <div className="divide-y divide-[#233029]">
              {scopeRules.map((rule) => (
                <div key={rule.id} className="py-3 first:pt-0 space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectTarget(rule.target)}
                        className="text-sm font-semibold text-[#EEF4F0] hover:text-emerald-400 text-left cursor-pointer"
                      >
                        {rule.target}
                      </button>
                      <div className="text-xs font-mono text-[#9FB0A6] tabular-nums mt-0.5">
                        {rule.authorizationRef} · {rule.cidrOrHost} · Expires {rule.expiresAt}
                      </div>
                      <div className="text-xs text-[#6E8377] mt-0.5">
                        Modes: {rule.allowedModes.join(', ')} ·{' '}
                        <span className={rule.active ? 'text-emerald-400' : 'text-red-400'}>
                          {rule.active ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleScope(rule.id)}
                        className="text-xs text-[#C4D3CA] hover:text-white underline underline-offset-4 whitespace-nowrap cursor-pointer"
                      >
                        {rule.active ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteScope(rule.id)}
                        aria-label={`Remove scope rule for ${rule.target}`}
                        className="p-1 text-[#6E8377] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={submitScope}
              className="pt-4 border-t border-[#233029] space-y-3"
            >
              <div className="text-xs font-semibold text-[#EEF4F0]">
                Add Approved Scope Rule
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={scopeTarget}
                  onChange={(e) => setScopeTarget(e.target.value)}
                  placeholder="Target hostname"
                  aria-label="Target hostname"
                  className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  required
                  value={scopeAuthRef}
                  onChange={(e) => setScopeAuthRef(e.target.value)}
                  placeholder="Authorisation ref (e.g. AUTH-2026-004)"
                  aria-label="Authorisation reference"
                  className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  value={scopeCidr}
                  onChange={(e) => setScopeCidr(e.target.value)}
                  placeholder="CIDR or host"
                  aria-label="CIDR or host"
                  className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="date"
                  required
                  value={scopeExpires}
                  onChange={(e) => setScopeExpires(e.target.value)}
                  aria-label="Authorisation expiry date"
                  className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {DEFENCE_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleScopeMode(m.id)}
                    className={`px-2.5 py-1 text-[11px] font-mono rounded-md border whitespace-nowrap cursor-pointer ${
                      scopeModes.includes(m.id)
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-[#0B0F0D] text-[#9FB0A6] border-[#233029]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={scopeNotes}
                onChange={(e) => setScopeNotes(e.target.value)}
                placeholder="Permission scope notes (optional)"
                aria-label="Permission scope notes"
                className="w-full px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Target</span>
              </button>
            </form>
          </section>

          <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-5">
            <div className="pb-3 border-b border-[#233029]">
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Asset Inventory Agent
              </h2>
              <p className="text-xs text-[#9FB0A6] mt-1">
                Passive record of approved hosts and software versions checked by Vulnerability Intelligence.
              </p>
            </div>

            <div className="divide-y divide-[#233029]">
              {assets.map((asset) => (
                <div key={asset.id} className="py-3 first:pt-0 space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-[#EEF4F0]">
                        {asset.hostname}
                      </div>
                      <div className="text-xs text-[#9FB0A6]">
                        {asset.osName} · {asset.environment} · Updated {asset.updatedAt}
                      </div>
                      <div className="text-xs font-mono text-emerald-300/90 mt-1">
                        {asset.packages.map((p) => `${p.name} ${p.version}`).join(' · ') ||
                          'No packages listed'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteAsset(asset.id)}
                      aria-label={`Remove asset ${asset.hostname}`}
                      className="p-1 text-[#6E8377] hover:text-red-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={submitAsset}
              className="pt-4 border-t border-[#233029] space-y-3"
            >
              <div className="text-xs font-semibold text-[#EEF4F0]">
                Record Approved Asset
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={assetHost}
                  onChange={(e) => setAssetHost(e.target.value)}
                  placeholder="Hostname (matches scope target)"
                  aria-label="Asset hostname"
                  className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  required
                  value={assetOs}
                  onChange={(e) => setAssetOs(e.target.value)}
                  placeholder="Operating system"
                  aria-label="Operating system"
                  className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
                />
              </div>
              <input
                type="text"
                value={assetEnv}
                onChange={(e) => setAssetEnv(e.target.value)}
                placeholder="Environment (e.g. Isolated Lab)"
                aria-label="Asset environment"
                className="w-full px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={assetPackagesText}
                onChange={(e) => setAssetPackagesText(e.target.value)}
                placeholder="Packages: OpenSSH=9.6.0, curl=8.1.0, nginx=1.24.0"
                aria-label="Installed software packages"
                className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Asset</span>
              </button>
            </form>
          </section>
        </div>
      )}

      {subTab === 'logs' && (
        <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#233029]">
            <div>
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Log Analysis Agent
              </h2>
              <p className="text-xs text-[#9FB0A6] mt-0.5">
                Inspects SSH auth logs, Nginx access logs, Windows events, and Draco Guard JSON events locally (max 512 KB / 10,000 lines).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {Object.entries(SAMPLE_LOGS).map(([key, sample]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onLogTextChange(sample.text)}
                  className="px-3 py-1.5 text-xs text-[#C4D3CA] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Load {sample.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => logFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Upload File</span>
              </button>
              <input
                ref={logFileRef}
                type="file"
                accept=".log,.txt,.json,.csv"
                onChange={(e) => handleTextFileUpload(e, onLogTextChange)}
                className="hidden"
              />
            </div>
          </div>

          <textarea
            rows={12}
            value={logText}
            onChange={(e) => onLogTextChange(e.target.value)}
            placeholder="Paste local log lines here, or choose a sample log above..."
            aria-label="Supplied log text for analysis"
            spellCheck={false}
            className="w-full p-4 font-mono text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] leading-relaxed focus:outline-none focus:border-emerald-500"
          />

          <div className="flex items-center justify-between text-xs text-[#9FB0A6]">
            <span className="font-mono tabular-nums">
              {logText ? logText.split(/\r?\n/).length : 0} lines queued for next run
            </span>
            {logText && (
              <button
                type="button"
                onClick={() => onLogTextChange('')}
                className="hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Clear Log
              </button>
            )}
          </div>
        </section>
      )}

      {subTab === 'vuln' && (
        <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#233029]">
            <div>
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Vulnerability Intelligence Catalog (Offline)
              </h2>
              <p className="text-xs text-[#9FB0A6] mt-0.5">
                Matched deterministically against installed software versions from Asset Inventory using numeric version comparison.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-[#6E8377] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={advSearch}
                onChange={(e) => setAdvSearch(e.target.value)}
                placeholder="Filter CVE or product..."
                aria-label="Filter vulnerability advisories"
                className="w-full h-9 pl-8 pr-3 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#233029] text-[#9FB0A6]">
                  <th className="py-2 pr-4 font-semibold">Advisory</th>
                  <th className="py-2 pr-4 font-semibold">Product</th>
                  <th className="py-2 pr-4 font-semibold">Affected</th>
                  <th className="py-2 pr-4 font-semibold">Severity</th>
                  <th className="py-2 font-semibold">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#233029]">
                {filteredAdvisories.map((adv) => (
                  <tr key={adv.cve} className="align-top">
                    <td className="py-2.5 pr-4 font-mono whitespace-nowrap text-[#EEF4F0]">
                      {isSafeHttpUrl(adv.referenceUrl) ? (
                        <a
                          href={adv.referenceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-400 hover:underline"
                        >
                          <span>{adv.cve}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : (
                        adv.cve
                      )}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#C4D3CA]">
                      {adv.product}
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#9FB0A6] whitespace-nowrap">
                      {adv.affectedGte ? `${adv.affectedGte} – ` : ''}
                      &lt; {adv.affectedLt}
                    </td>
                    <td className={`py-2.5 pr-4 whitespace-nowrap ${SEVERITY_TEXT[adv.severity]}`}>
                      {adv.severity} · {adv.cvss.toFixed(1)}
                    </td>
                    <td className="py-2.5 text-[#C4D3CA] leading-relaxed">
                      {adv.title}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={submitAdvisory}
            className="pt-4 border-t border-[#233029] space-y-3"
          >
            <div className="text-xs font-semibold text-[#EEF4F0]">
              Add Local Advisory Entry
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={advCve}
                onChange={(e) => setAdvCve(e.target.value)}
                placeholder="CVE-2026-0001"
                aria-label="Advisory ID"
                className="px-3 py-2 text-xs font-mono bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                required
                value={advProduct}
                onChange={(e) => setAdvProduct(e.target.value)}
                placeholder="Product (e.g. nginx)"
                aria-label="Affected product"
                className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                required
                value={advLt}
                onChange={(e) => setAdvLt(e.target.value)}
                placeholder="Fixed in (e.g. 1.26.0)"
                aria-label="Fixed version"
                className="px-3 py-2 text-xs font-mono bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
              <select
                value={advSeverity}
                onChange={(e) =>
                  setAdvSeverity(e.target.value as Exclude<FindingSeverity, 'Info'>)
                }
                aria-label="Advisory severity"
                className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={advTitle}
                onChange={(e) => setAdvTitle(e.target.value)}
                placeholder="Short advisory summary"
                aria-label="Advisory summary"
                className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={advFix}
                onChange={(e) => setAdvFix(e.target.value)}
                placeholder="Recommended remediation"
                aria-label="Remediation step"
                className="px-3 py-2 text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save Advisory</span>
            </button>
          </form>
        </section>
      )}

      {subTab === 'config' && (
        <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#233029]">
            <div>
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Configuration Audit Agent
              </h2>
              <p className="text-xs text-[#9FB0A6] mt-0.5">
                Checks SSH, Nginx, CSP headers, Android WebView WebSettings, and key-value configs. Detected credential values are redacted before saving.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {Object.entries(SAMPLE_CONFIGS).map(([key, sample]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onConfigTextChange(sample.text)}
                  className="px-3 py-1.5 text-xs text-[#C4D3CA] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => cfgFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Upload File</span>
              </button>
              <input
                ref={cfgFileRef}
                type="file"
                accept=".conf,.cfg,.txt,.ini,.java,.kt,.json,.env"
                onChange={(e) => handleTextFileUpload(e, onConfigTextChange)}
                className="hidden"
              />
            </div>
          </div>

          <textarea
            rows={12}
            value={configText}
            onChange={(e) => onConfigTextChange(e.target.value)}
            placeholder="Paste sshd_config, nginx.conf, CSP headers, or Android WebSettings snippet..."
            aria-label="Supplied configuration text for audit"
            spellCheck={false}
            className="w-full p-4 font-mono text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] leading-relaxed focus:outline-none focus:border-emerald-500"
          />

          <div className="flex items-center justify-between text-xs text-[#9FB0A6]">
            <span>Hardcoded values matching API_KEY / SECRET / TOKEN / PASSWORD are masked automatically.</span>
            {configText && (
              <button
                type="button"
                onClick={() => onConfigTextChange('')}
                className="hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Clear Config
              </button>
            )}
          </div>
        </section>
      )}

      {subTab === 'guard' && (
        <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-5">
          <div className="pb-3 border-b border-[#233029]">
            <h2 className="text-base font-bold text-[#EEF4F0] flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Draco Guard Edge Rule Tester</span>
            </h2>
            <p className="text-xs text-[#9FB0A6] mt-1">
              Test how <code className="font-mono text-emerald-300">middleware/draco-guard.js</code> and FastAPI <code className="font-mono text-emerald-300">DracoGuard</code> evaluate incoming requests (60s window · 45 req max · 15 unique paths max · encoded path normalization · proxy-spoofing protection).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[#9FB0A6]">Request Path</span>
              <input
                type="text"
                value={guardPath}
                onChange={(e) => setGuardPath(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#9FB0A6]">User-Agent</span>
              <input
                type="text"
                value={guardUa}
                onChange={(e) => setGuardUa(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#9FB0A6]">Socket Remote IP</span>
              <input
                type="text"
                value={guardIp}
                onChange={(e) => setGuardIp(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#9FB0A6]">cf-connecting-ip Header</span>
              <input
                type="text"
                value={guardForwarded}
                onChange={(e) => setGuardForwarded(e.target.value)}
                placeholder="Optional proxy header"
                className="w-full px-3 py-2 font-mono bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#9FB0A6]">Prior Requests in 60s</span>
              <input
                type="number"
                min={0}
                max={200}
                value={guardReqs}
                onChange={(e) => setGuardReqs(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 font-mono tabular-nums bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#9FB0A6]">Prior Unique Paths in 60s</span>
              <input
                type="number"
                min={0}
                max={100}
                value={guardUnique}
                onChange={(e) => setGuardUnique(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 font-mono tabular-nums bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0]"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#C4D3CA] cursor-pointer">
            <input
              type="checkbox"
              checked={guardTrustProxy}
              onChange={(e) => setGuardTrustProxy(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>
              Trust proxy header (<code className="font-mono">trustProxy: true</code> — enable only behind Cloudflare or a verified reverse proxy)
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: 'Encoded /.env', path: '/%2eenv', ua: 'Mozilla/5.0', r: 1, u: 1 },
              { label: 'Scanner UA', path: '/', ua: 'nuclei/3.2', r: 1, u: 1 },
              { label: 'Burst 46/min', path: '/api/health', ua: 'Mozilla/5.0', r: 45, u: 2 },
              { label: 'Normal Request', path: '/api/health', ua: 'Mozilla/5.0', r: 2, u: 2 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setGuardPath(preset.path);
                  setGuardUa(preset.ua);
                  setGuardReqs(preset.r);
                  setGuardUnique(preset.u);
                }}
                className="px-3 py-1.5 text-xs bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg text-[#C4D3CA] whitespace-nowrap cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-[#233029] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="font-mono">
              <span
                className={
                  guardPreview.statusCode === 200
                    ? 'text-emerald-400 font-semibold'
                    : 'text-red-400 font-semibold'
                }
              >
                HTTP {guardPreview.statusCode} · {guardPreview.rule}
              </span>
              <span className="text-[#9FB0A6]">
                {' '}
                · Normalised path: {guardPreview.normalizedPath} · Keyed IP:{' '}
                {guardPreview.effectiveIp}
              </span>
            </div>
            <span className="text-[#C4D3CA]">{guardPreview.detail}</span>
          </div>
        </section>
      )}
    </div>
  );
}
