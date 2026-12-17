import { useEffect, useState } from 'react';
import { Download, RefreshCw, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;
  if (!isInstallable && !isIOS) return null;

  return (
    <div className="relative">
      {isInstallable ? (
        <button
          type="button"
          onClick={() => void promptInstall()}
          className={`inline-flex items-center justify-center gap-1.5 font-medium text-emerald-300 bg-[#121815] border border-emerald-500/40 hover:bg-emerald-950/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 py-2 text-xs' : 'w-full px-3 py-2 text-xs'
          }`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowIOSGuide((v) => !v)}
          className={`inline-flex items-center justify-center gap-1.5 font-medium text-[#EEF4F0] bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 py-2 text-xs' : 'w-full px-3 py-2 text-xs'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-label="Install app on iOS"
          className="fixed bottom-4 right-4 z-50 max-w-xs bg-[#121815] border border-emerald-500/40 rounded-xl p-4 shadow-2xl space-y-2 text-xs text-[#C4D3CA]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#EEF4F0]">Install on iOS Safari</span>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              aria-label="Close install instructions"
              className="p-1 text-[#9FB0A6] hover:text-[#EEF4F0] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="leading-relaxed">
            Tap <Share className="w-3.5 h-3.5 inline text-emerald-400 mx-0.5" aria-hidden="true" />{' '}
            Share in Safari, then choose <strong className="text-[#EEF4F0]">Add to Home Screen</strong> for full offline access.
          </p>
        </div>
      )}
    </div>
  );
}

export function OfflineBannerAndUpdater() {
  const isOnline = useOnlineStatus();
  const [updateReady, setUpdateReady] = useState(false);
  const [updateFn, setUpdateFn] = useState<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const updateSW = registerSW({
      onNeedRefresh() {
        setUpdateReady(true);
        setUpdateFn(() => updateSW);
      },
      onOfflineReady() {
        // Offline cache populated silently without intrusive status clutter
      },
    });
  }, []);

  if (isOnline && !updateReady) return null;

  return (
    <div className="bg-[#121815] border-b border-[#233029] px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
      {!isOnline ? (
        <div className="flex items-center gap-2 text-amber-300">
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            Offline mode active · Cached dashboard, tools, and LocalStorage remain available
          </span>
        </div>
      ) : (
        <div />
      )}

      {updateReady && updateFn && (
        <button
          type="button"
          onClick={() => void updateFn(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1 font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-md cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          <span>Update Ready · Reload</span>
        </button>
      )}
    </div>
  );
}
