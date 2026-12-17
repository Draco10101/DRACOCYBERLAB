import { Fragment } from 'react';

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractMatchSnippet(
  text: string,
  query: string,
  maxLength = 120
): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';

  const q = query.trim();
  if (!q) {
    return normalized.length > maxLength
      ? `${normalized.slice(0, maxLength).trimEnd()}...`
      : normalized;
  }

  const idx = normalized.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) {
    return normalized.length > maxLength
      ? `${normalized.slice(0, maxLength).trimEnd()}...`
      : normalized;
  }

  const halfWindow = Math.max(24, Math.floor((maxLength - q.length) / 2));
  const start = Math.max(0, idx - halfWindow);
  const end = Math.min(normalized.length, idx + q.length + halfWindow);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < normalized.length ? '...' : '';

  return `${prefix}${normalized.slice(start, end).trim()}${suffix}`;
}

export function countMatches(text: string, query: string): number {
  const q = query.trim();
  if (!q || !text) return 0;
  const regex = new RegExp(escapeRegExp(q), 'gi');
  return text.match(regex)?.length ?? 0;
}

interface HighlightMatchProps {
  text: string;
  query: string;
  markClassName?: string;
}

export function HighlightMatch({
  text,
  query,
  markClassName = 'bg-emerald-500/25 text-emerald-200 rounded-xs px-0.5',
}: HighlightMatchProps) {
  const q = query.trim();
  if (!q || !text) {
    return <>{text}</>;
  }

  const splitRegex = new RegExp(`(${escapeRegExp(q)})`, 'gi');
  const parts = text.split(splitRegex);
  const lowerQuery = q.toLowerCase();

  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === lowerQuery ? (
          <mark key={index} className={markClassName}>
            {part}
          </mark>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        )
      )}
    </>
  );
}
