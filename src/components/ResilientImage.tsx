import { useState } from 'react';
import { Terminal } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
  fallbackSubtitle?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  fallbackSubtitle,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#121815] border border-[#233029] text-[#9FB0A6] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-11 h-11 rounded-lg bg-[#0B0F0D] border border-[#233029] flex items-center justify-center mb-3 text-emerald-400">
          <Terminal className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-[#EEF4F0]">{fallbackTitle}</p>
        {fallbackSubtitle && (
          <p className="text-xs text-[#9FB0A6] mt-1">{fallbackSubtitle}</p>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
