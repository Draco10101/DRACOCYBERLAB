import { useState, useEffect } from 'react';
import { BookmarkPlus, Trash2 } from 'lucide-react';

interface SavedSubnetNote {
  id: string;
  cidr: string;
  label: string;
}

const SUBNET_NOTES_KEY = 'draco_lab_subnet_notes_v1';

const PRESETS = [
  { label: 'Home / Office LAN (/24)', ip: '192.168.1.10', prefix: 24 },
  { label: 'Local llama-server (/32)', ip: '127.0.0.1', prefix: 32 },
  { label: 'Split Subnet (/25)', ip: '192.168.10.1', prefix: 25 },
  { label: 'Point-to-Point (/30)', ip: '172.16.0.1', prefix: 30 },
];

function parseIpv4(ipStr: string): number | null {
  const parts = ipStr.trim().split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    const oct = Number(p);
    if (oct < 0 || oct > 255) return null;
    num = (num << 8) | oct;
  }
  return num >>> 0;
}

function intToIpv4(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

function intToBinaryOctets(num: number): string {
  return [
    ((num >>> 24) & 255).toString(2).padStart(8, '0'),
    ((num >>> 16) & 255).toString(2).padStart(8, '0'),
    ((num >>> 8) & 255).toString(2).padStart(8, '0'),
    (num & 255).toString(2).padStart(8, '0'),
  ].join('.');
}

function classifyIpScope(num: number): string {
  const o1 = (num >>> 24) & 255;
  const o2 = (num >>> 16) & 255;
  if (o1 === 10) return 'RFC 1918 Private (10.0.0.0/8)';
  if (o1 === 172 && o2 >= 16 && o2 <= 31) return 'RFC 1918 Private (172.16.0.0/12)';
  if (o1 === 192 && o2 === 168) return 'RFC 1918 Private (192.168.0.0/16)';
  if (o1 === 169 && o2 === 254) return 'APIPA Link-Local (DHCP Fallback)';
  if (o1 === 127) return 'Loopback Range';
  return 'Public / Routable IPv4';
}

export function SubnetCalcTool() {
  const [ipInput, setIpInput] = useState('192.168.1.10');
  const [prefix, setPrefix] = useState(24);
  const [noteLabel, setNoteLabel] = useState('');
  const [savedNotes, setSavedNotes] = useState<SavedSubnetNote[]>(() => {
    try {
      const raw = localStorage.getItem(SUBNET_NOTES_KEY);
      return raw ? (JSON.parse(raw) as SavedSubnetNote[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SUBNET_NOTES_KEY, JSON.stringify(savedNotes));
    } catch {
      // Ignore quota errors
    }
  }, [savedNotes]);

  const parsedIp = parseIpv4(ipInput);
  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = parsedIp !== null ? (parsedIp & maskInt) >>> 0 : null;
  const broadcastInt =
    networkInt !== null ? (networkInt | wildcardInt) >>> 0 : null;

  const totalAddresses = Math.pow(2, 32 - prefix);
  const usableHosts =
    prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, totalAddresses - 2);

  const firstUsable =
    networkInt !== null
      ? prefix >= 31
        ? intToIpv4(networkInt)
        : intToIpv4((networkInt + 1) >>> 0)
      : '—';

  const lastUsable =
    broadcastInt !== null
      ? prefix >= 31
        ? intToIpv4(broadcastInt)
        : intToIpv4((broadcastInt - 1) >>> 0)
      : '—';

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (networkInt === null) return;
    const cidr = `${intToIpv4(networkInt)}/${prefix}`;
    const entry: SavedSubnetNote = {
      id: `sub-${Date.now()}`,
      cidr,
      label: noteLabel.trim() || 'Field LAN note',
    };
    setSavedNotes((prev) => [entry, ...prev].slice(0, 8));
    setNoteLabel('');
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[#233029]">
        <h3 className="text-xl font-semibold text-[#EEF4F0] tracking-tight">
          Offline IPv4 Subnet & CIDR Field Calculator
        </h3>
        <p className="text-sm text-[#9FB0A6] mt-1">
          Verify gateway ranges, usable hosts, and DHCP/APIPA conflicts locally without internet access.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setIpInput(preset.ip);
              setPrefix(preset.prefix);
            }}
            className="px-3 py-1.5 text-xs font-medium text-[#D1DCD5] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#0B0F0D] border border-[#233029] rounded-xl p-5">
        <div className="md:col-span-2">
          <label
            htmlFor="ipv4-address-input"
            className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
          >
            IPv4 Address
          </label>
          <input
            id="ipv4-address-input"
            type="text"
            value={ipInput}
            onChange={(e) => setIpInput(e.target.value)}
            placeholder="192.168.1.10"
            className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
          />
          {parsedIp === null && (
            <p className="text-xs text-red-400 mt-1.5 font-medium">
              Enter a valid IPv4 address (four octets from 0 to 255).
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="cidr-prefix-select"
            className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
          >
            CIDR Prefix (/0 – /32)
          </label>
          <select
            id="cidr-prefix-select"
            value={prefix}
            onChange={(e) => setPrefix(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
          >
            {Array.from({ length: 33 }, (_, i) => i).map((bits) => {
              const m = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
              return (
                <option key={bits} value={bits}>
                  /{bits} ({intToIpv4(m)})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {parsedIp !== null && networkInt !== null && broadcastInt !== null && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4">
            <div className="text-xs text-[#9FB0A6]">Network Address</div>
            <div className="text-lg font-mono font-semibold text-emerald-300 tabular-nums mt-1">
              {intToIpv4(networkInt)}/{prefix}
            </div>
            <div className="text-xs font-mono text-[#6E8377] tabular-nums mt-1">
              {intToBinaryOctets(networkInt)}
            </div>
          </div>

          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4">
            <div className="text-xs text-[#9FB0A6]">Usable Host Range</div>
            <div className="text-base font-mono font-semibold text-[#EEF4F0] tabular-nums mt-1">
              {firstUsable} – {lastUsable}
            </div>
            <div className="text-xs text-[#9FB0A6] tabular-nums mt-1">
              {usableHosts.toLocaleString()} usable host{usableHosts === 1 ? '' : 's'}
            </div>
          </div>

          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4">
            <div className="text-xs text-[#9FB0A6]">Broadcast & Wildcard</div>
            <div className="text-base font-mono font-semibold text-[#EEF4F0] tabular-nums mt-1">
              {intToIpv4(broadcastInt)}
            </div>
            <div className="text-xs font-mono text-[#9FB0A6] tabular-nums mt-1">
              Wildcard: {intToIpv4(wildcardInt)}
            </div>
          </div>

          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4 sm:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs text-[#9FB0A6]">Subnet Mask: </span>
              <span className="text-sm font-mono font-semibold text-[#EEF4F0] tabular-nums">
                {intToIpv4(maskInt)}
              </span>
            </div>
            <div className="text-xs font-medium text-[#D1DCD5]">
              Scope: {classifyIpScope(parsedIp)}
            </div>
          </div>
        </div>
      )}

      <div className="border-t border-[#233029] pt-5 space-y-3">
        <form onSubmit={handleSaveNote} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={noteLabel}
            onChange={(e) => setNoteLabel(e.target.value)}
            placeholder="Label this subnet (e.g., Home router LAN)"
            className="flex-1 px-3.5 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={networkInt === null}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
            <span>Save Subnet Note</span>
          </button>
        </form>

        {savedNotes.length > 0 && (
          <div className="divide-y divide-[#233029] border border-[#233029] rounded-xl bg-[#0B0F0D]">
            {savedNotes.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
              >
                <button
                  type="button"
                  onClick={() => {
                    const [ip, p] = item.cidr.split('/');
                    setIpInput(ip);
                    setPrefix(Number(p));
                  }}
                  className="text-left hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  <span className="font-mono font-semibold text-[#EEF4F0] tabular-nums">
                    {item.cidr}
                  </span>
                  <span className="mx-2 text-[#6E8377]">·</span>
                  <span className="text-[#9FB0A6]">{item.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSavedNotes((prev) => prev.filter((n) => n.id !== item.id))
                  }
                  aria-label={`Remove ${item.label}`}
                  className="p-1.5 text-[#6E8377] hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
