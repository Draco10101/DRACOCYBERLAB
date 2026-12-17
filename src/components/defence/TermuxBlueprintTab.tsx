import { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import {
  DEVELOPMENT_PHASES,
  HARDENING_HEADERS_TEMPLATE,
  HARDENING_WEBVIEW_TEMPLATE,
} from '../../data/defenceDefaults';
import {
  copyTextToClipboard,
  downloadTextFile as downloadBlob,
} from '../../utils/browserHelpers';
import readmeRaw from '../../../DRACO10101/autonomous-cyber-lab/README.md?raw';
import appPyRaw from '../../../DRACO10101/autonomous-cyber-lab/app.py?raw';
import dracoCliPyRaw from '../../../DRACO10101/autonomous-cyber-lab/draco_cli.py?raw';
import dracoCliCmdRaw from '../../../DRACO10101/autonomous-cyber-lab/draco-cli.cmd?raw';
import requirementsRaw from '../../../DRACO10101/autonomous-cyber-lab/requirements.txt?raw';
import settingsRaw from '../../../DRACO10101/autonomous-cyber-lab/config/settings.json?raw';
import policyRaw from '../../../DRACO10101/autonomous-cyber-lab/config/security_policy.json?raw';
import headersConfRaw from '../../../DRACO10101/autonomous-cyber-lab/config/security_headers.conf?raw';
import schemaSqlRaw from '../../../DRACO10101/autonomous-cyber-lab/database/schema.sql?raw';
import dbPyRaw from '../../../DRACO10101/autonomous-cyber-lab/database/db.py?raw';
import coordinatorRaw from '../../../DRACO10101/autonomous-cyber-lab/agents/coordinator.py?raw';
import localLlmRaw from '../../../DRACO10101/autonomous-cyber-lab/agents/local_llm.py?raw';
import scopeRaw from '../../../DRACO10101/autonomous-cyber-lab/agents/scope_controller.py?raw';
import assetsRaw from '../../../DRACO10101/autonomous-cyber-lab/agents/asset_inventory.py?raw';
import logsRaw from '../../../DRACO10101/autonomous-cyber-lab/agents/log_analyzer.py?raw';
import vulnRaw from '../../../DRACO10101/autonomous-cyber-lab/agents/vulnerability_intel.py?raw';
import configAuditRaw from '../../../DRACO10101/autonomous-cyber-lab/agents/configuration_audit.py?raw';
import riskRaw from '../../../DRACO10101/autonomous-cyber-lab/agents/risk_analyzer.py?raw';
import reportRaw from '../../../DRACO10101/autonomous-cyber-lab/agents/report_generator.py?raw';
import webViewJavaRaw from '../../../DRACO10101/autonomous-cyber-lab/android/HardenedWebViewConfig.java?raw';
import dracoGuardRaw from '../../../DRACO10101/autonomous-cyber-lab/middleware/draco-guard.js?raw';
import dashHtmlRaw from '../../../DRACO10101/autonomous-cyber-lab/dashboard/index.html?raw';
import dashCssRaw from '../../../DRACO10101/autonomous-cyber-lab/dashboard/styles.css?raw';
import dashJsRaw from '../../../DRACO10101/autonomous-cyber-lab/dashboard/app.js?raw';
import testsRaw from '../../../DRACO10101/autonomous-cyber-lab/tests/test_core.py?raw';

interface SourceFileEntry {
  path: string;
  content: string;
}

const CORE_FILES: SourceFileEntry[] = [
  { path: 'README.md', content: readmeRaw },
  { path: 'app.py', content: appPyRaw },
  { path: 'draco_cli.py', content: dracoCliPyRaw },
  { path: 'draco-cli.cmd', content: dracoCliCmdRaw },
  { path: 'requirements.txt', content: requirementsRaw },
  { path: 'config/settings.json', content: settingsRaw },
  { path: 'config/security_policy.json', content: policyRaw },
  { path: 'config/security_headers.conf', content: headersConfRaw },
  { path: 'database/schema.sql', content: schemaSqlRaw },
  { path: 'database/db.py', content: dbPyRaw },
  { path: 'agents/coordinator.py', content: coordinatorRaw },
  { path: 'agents/local_llm.py', content: localLlmRaw },
  { path: 'agents/scope_controller.py', content: scopeRaw },
  { path: 'agents/asset_inventory.py', content: assetsRaw },
  { path: 'agents/log_analyzer.py', content: logsRaw },
  { path: 'agents/vulnerability_intel.py', content: vulnRaw },
  { path: 'agents/configuration_audit.py', content: configAuditRaw },
  { path: 'agents/risk_analyzer.py', content: riskRaw },
  { path: 'agents/report_generator.py', content: reportRaw },
  { path: 'middleware/draco-guard.js', content: dracoGuardRaw },
  { path: 'android/HardenedWebViewConfig.java', content: webViewJavaRaw },
  { path: 'dashboard/index.html', content: dashHtmlRaw },
  { path: 'dashboard/styles.css', content: dashCssRaw },
  { path: 'dashboard/app.js', content: dashJsRaw },
  { path: 'tests/test_core.py', content: testsRaw },
];

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chunks: string[] = [];
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(chunks.join(''));
}

function buildInstallerScript(): string {
  const manifest: Record<string, string> = {
    'agents/__init__.py': '"""DRACO10101 specialized defensive agents package."""\n',
    'database/__init__.py': '"""DRACO10101 SQLite knowledge base package."""\n',
    'reports/.gitkeep': '',
    'evidence/.gitkeep': '',
  };
  for (const file of CORE_FILES) {
    manifest[file.path] = file.content;
  }
  const b64 = encodeUtf8Base64(JSON.stringify(manifest));
  const wrappedLines = (b64.match(/.{1,76}/g) ?? [''])
    .map((line) => `    "${line}"`)
    .join('\n');

  return `#!/usr/bin/env python3
"""Safe cross-platform installer for DRACO10101/autonomous-cyber-lab (Termux & Windows).
Creates files without overwriting existing files unless --force is supplied.
"""
import argparse
import base64
import json
import os
from pathlib import Path

PAYLOAD_B64 = (
${wrappedLines}
)

FILES = json.loads(base64.b64decode(PAYLOAD_B64).decode("utf-8"))

def main() -> None:
    parser = argparse.ArgumentParser(description="Unpack DRACO10101 Core v1.0 scaffold")
    parser.add_argument("--dest", default="DRACO10101/autonomous-cyber-lab")
    parser.add_argument("--force", action="store_true", help="Overwrite existing files")
    args = parser.parse_args()

    root = Path(args.dest).resolve()
    root.mkdir(parents=True, exist_ok=True)
    for rel, content in FILES.items():
        if Path(rel).is_absolute() or ".." in Path(rel).parts:
            raise ValueError(f"Unsafe relative path: {rel}")
        target = (root / rel).resolve()
        if target == root or os.path.commonpath([str(root), str(target)]) != str(root):
            raise ValueError(f"Path escapes destination: {rel}")
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists() and not args.force:
            print(f"SKIP (exists): {rel}")
            continue
        target.write_text(content, encoding="utf-8")
        print(f"WROTE: {rel}")

    print("\\nDone. Run tests with:")
    print(f'  cd "{root}" && python3 -m unittest discover -s tests -v')

if __name__ == "__main__":
    main()
`;
}


export function TermuxBlueprintTab() {
  const [selectedPath, setSelectedPath] = useState(CORE_FILES[0].path);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedFile =
    CORE_FILES.find((f) => f.path === selectedPath) ?? CORE_FILES[0];

  const handleCopy = async (id: string, text: string) => {
    if (await copyTextToClipboard(text)) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[#233029]">
            <h2 className="text-base font-bold text-[#EEF4F0]">
              Development Phases Roadmap
            </h2>
            <p className="text-xs text-[#9FB0A6] mt-0.5">
              Core v1.0 runs Termux-first with pure Python stdlib + SQLite (no Docker, no AI API, no background daemons) and uses <code className="font-mono">pathlib.Path</code> for Windows portability.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#233029] text-[#9FB0A6]">
                  <th className="py-2 pr-3 font-semibold">Phase</th>
                  <th className="py-2 pr-3 font-semibold">Deliverable</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#233029]">
                {DEVELOPMENT_PHASES.map((row) => (
                  <tr key={row.phase} className="align-top">
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-emerald-400">
                      {String(row.phase).padStart(2, '0')}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[#EEF4F0]">
                      {row.deliverable}
                    </td>
                    <td
                      className={`py-2.5 pr-3 font-mono whitespace-nowrap ${
                        row.status.startsWith('Complete')
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {row.status}
                    </td>
                    <td className="py-2.5 text-[#9FB0A6] leading-relaxed">
                      {row.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[#233029] flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Termux &amp; Windows Setup
              </h2>
              <p className="text-xs text-[#9FB0A6] mt-0.5">
                Start in Android Termux first, then pull the exact same repository onto Windows.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                downloadBlob('setup_draco_core.py', buildInstallerScript())
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Installer</span>
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="font-semibold text-[#EEF4F0] mb-1">
                1. Unpack &amp; run stdlib tests (Termux or Windows)
              </div>
              <pre className="p-3 bg-[#0B0F0D] border border-[#233029] rounded-lg font-mono text-emerald-300 overflow-x-auto">
{`python3 setup_draco_core.py
cd DRACO10101/autonomous-cyber-lab
python3 -m unittest discover -s tests -v`}
              </pre>
            </div>
            <div>
              <div className="font-semibold text-[#EEF4F0] mb-1">
                2. Run offline CLI assessment (zero dependencies)
              </div>
              <pre className="p-3 bg-[#0B0F0D] border border-[#233029] rounded-lg font-mono text-emerald-300 overflow-x-auto">
{`python3 -m agents.coordinator \\
  --target tecra-a9-lab \\
  --mode OFFLINE --export-md`}
              </pre>
            </div>
            <div>
              <div className="font-semibold text-[#EEF4F0] mb-1">
                3. Optional local FastAPI server (127.0.0.1:8000)
              </div>
              <pre className="p-3 bg-[#0B0F0D] border border-[#233029] rounded-lg font-mono text-emerald-300 overflow-x-auto">
{`pip install -r requirements.txt
export DRACO_API_TOKEN="replace-with-random-token"
python3 app.py`}
              </pre>
            </div>
          </div>
        </section>
      </div>

      <section className="bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="pb-3 border-b border-[#233029]">
          <h2 className="text-base font-bold text-[#EEF4F0]">
            Integrated Security Hardening Baselines
          </h2>
          <p className="text-xs text-[#9FB0A6] mt-0.5">
            Applied automatically in the FastAPI backend (<code className="font-mono">app.py</code>) and packaged for Nginx, Android WebView wrappers, and Node.js edge middleware.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#EEF4F0]">
                HTTP Security Headers (CSP + HSTS + Permissions)
              </span>
              <button
                type="button"
                onClick={() => void handleCopy('hdr', HARDENING_HEADERS_TEMPLATE)}
                className="inline-flex items-center gap-1 text-emerald-400 hover:underline cursor-pointer"
              >
                {copiedId === 'hdr' ? (
                  <>
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 bg-[#0B0F0D] border border-[#233029] rounded-lg font-mono text-[11px] text-[#D1DCD5] overflow-x-auto leading-relaxed">
              {HARDENING_HEADERS_TEMPLATE}
            </pre>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#EEF4F0]">
                Android WebView Hardened WebSettings
              </span>
              <button
                type="button"
                onClick={() => void handleCopy('wv', HARDENING_WEBVIEW_TEMPLATE)}
                className="inline-flex items-center gap-1 text-emerald-400 hover:underline cursor-pointer"
              >
                {copiedId === 'wv' ? (
                  <>
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 bg-[#0B0F0D] border border-[#233029] rounded-lg font-mono text-[11px] text-[#D1DCD5] overflow-x-auto leading-relaxed">
              {HARDENING_WEBVIEW_TEMPLATE}
            </pre>
          </div>
        </div>
      </section>

      <section className="bg-[#121815] border border-[#233029] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#233029] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#EEF4F0]">
            <FileCode2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>DRACO10101/autonomous-cyber-lab/ Source Inspector</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy(selectedFile.path, selectedFile.content)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg cursor-pointer"
            >
              {copiedId === selectedFile.path ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy File</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  selectedFile.path.split('/').pop() || 'file.txt',
                  selectedFile.content
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Download</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#233029] max-h-64 lg:max-h-[460px] overflow-y-auto p-2 space-y-0.5">
            {CORE_FILES.map((file) => (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full text-left px-2.5 py-1.5 text-xs font-mono rounded-md truncate cursor-pointer ${
                  selectedFile.path === file.path
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#9FB0A6] hover:bg-[#18201B] hover:text-[#EEF4F0]'
                }`}
              >
                {file.path}
              </button>
            ))}
          </div>
          <pre className="lg:col-span-9 p-4 bg-[#0B0F0D] font-mono text-xs text-[#D1DCD5] overflow-auto max-h-[460px] leading-relaxed">
            {selectedFile.content}
          </pre>
        </div>
      </section>
    </div>
  );
}
