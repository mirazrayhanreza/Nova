import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'full'
            ? 'w-full inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 transition-colors whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="nova-glass w-full max-w-md rounded-2xl border border-white/15 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-cyan-300">
                <Smartphone className="w-5 h-5" />
                <h3 id="pwa-install-guide-title" className="font-display text-base font-semibold text-slate-100">
                  Install NOVA as an App
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
                <li>Open NOVA directly in Safari (outside embedded frames).</li>
                <li>Tap the <strong>Share</strong> icon in Safari’s toolbar.</li>
                <li>Select <strong>Add to Home Screen</strong> and tap <strong>Add</strong>.</li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
                <p>
                  Open NOVA in its own browser tab (using the Shared App URL) to install it as a standalone Android or Desktop app:
                </p>
                <ul className="space-y-1.5 list-disc list-inside text-slate-300">
                  <li><strong>Android (Chrome):</strong> Tap the browser menu (⋮) → <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li><strong>Windows / Mac (Chrome or Edge):</strong> Click the <strong>Install</strong> icon in the address bar or browser menu → <strong>Install NOVA</strong>.</li>
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-10 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-slate-950 font-semibold text-xs hover:opacity-95"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-950/90 backdrop-blur-md px-3.5 py-2 text-xs font-medium text-amber-200 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300" />
      <span>Offline Mode — Local voice lock, notes & cached workspace active</span>
    </div>
  );
}
