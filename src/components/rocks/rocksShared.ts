import type { RocksPriority, RocksSource } from '../../types/rocks';

export function priorityTextClass(priority: RocksPriority): string {
  switch (priority) {
    case 'Critical':
      return 'text-rose-400';
    case 'High':
      return 'text-amber-400';
    case 'Medium':
      return 'text-emerald-400';
    default:
      return 'text-[#9FB0A6]';
  }
}

export function sourceLabel(source: RocksSource): { text: string; className: string } {
  if (source === 'gemini') {
    return { text: 'Gemini (Online)', className: 'text-emerald-400' };
  }
  return { text: 'Local offline fallback', className: 'text-amber-400' };
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.className = 'fixed -top-96 left-0 opacity-0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadJsonFile(filename: string, payload: unknown): void {
  downloadTextFile(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
}
