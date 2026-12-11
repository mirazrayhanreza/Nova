import { useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, ShieldCheck, Trash2, Volume2, X } from 'lucide-react';
import {
  NovaModelId,
  NovaSettings,
  OwnerVoiceProfile,
  SpeechLanguage,
  VoiceLockStrictness,
} from '../types/nova';
import { verifyGeminiApiKey } from '../services/geminiService';
import { PWAInstallButton } from './PWAInstallControls';

interface SettingsModalProps {
  isOpen: boolean;
  settings: NovaSettings;
  voices: SpeechSynthesisVoice[];
  ownerVoiceProfile: OwnerVoiceProfile | null;
  onClose: () => void;
  onSaveSettings: (next: NovaSettings) => void;
  onTestVoice: (previewSettings: NovaSettings) => void;
  onStartReenroll: () => void;
  onClearVoiceProfile: () => void;
}

const MODELS: Array<{ id: NovaModelId; label: string; detail: string }> = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Default)',
    detail: 'Fast, balanced voice chat and code generation',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    detail: 'Advanced reasoning for complex Kotlin & React architecture',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    detail: 'Ultra-low latency quick answers',
  },
];

export function SettingsModal({
  isOpen,
  settings,
  voices,
  ownerVoiceProfile,
  onClose,
  onSaveSettings,
  onTestVoice,
  onStartReenroll,
  onClearVoiceProfile,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<NovaSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isOpen) return null;

  const handleVerifyKey = async () => {
    if (!draft.apiKey.trim()) {
      setVerifyMsg({ ok: false, text: 'Enter a Gemini API key first.' });
      return;
    }
    setVerifying(true);
    setVerifyMsg(null);
    try {
      const ok = await verifyGeminiApiKey(draft.apiKey, draft.model);
      setVerifyMsg(
        ok
          ? { ok: true, text: 'Connection verified. Gemini is ready.' }
          : { ok: false, text: 'Unexpected empty response from Gemini.' }
      );
    } catch (err) {
      setVerifyMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Verification failed.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="nova-glass w-full max-w-xl rounded-2xl border border-white/15 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 id="settings-modal-title" className="font-display text-lg font-semibold text-slate-100">
              NOVA Settings
            </h2>
            <p className="text-xs text-slate-400">
              Gemini API Key (localStorage) · Female Voice Synthesis · Speech Input
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-6 overflow-y-auto">
          {/* Gemini API Key */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-cyan-300" />
                <span>Gemini API Key</span>
              </label>
              {draft.apiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft({ ...draft, apiKey: '' });
                    setVerifyMsg(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-300"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear Key</span>
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={draft.apiKey}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  placeholder="AIza..."
                  autoComplete="off"
                  className="w-full h-10 pl-3.5 pr-10 rounded-xl bg-slate-950/90 border border-white/10 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-400/60"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="button"
                onClick={handleVerifyKey}
                disabled={verifying}
                className="px-3.5 h-10 rounded-xl border border-white/15 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-400/50 disabled:opacity-50 whitespace-nowrap"
              >
                {verifying ? 'Testing...' : 'Verify'}
              </button>
            </div>

            {verifyMsg && (
              <p className={`text-xs ${verifyMsg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>
                {verifyMsg.text}
              </p>
            )}

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Stored exclusively in your browser’s localStorage for direct client-side Gemini requests. Ideal for personal desktop or mobile wrappers; do not distribute builds with personal keys embedded.
            </p>
          </div>

          {/* Model Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-200">
              Gemini Model
            </label>
            <div className="grid grid-cols-1 gap-2">
              {MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, model: m.id })}
                  className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
                    draft.model === m.id
                      ? 'bg-cyan-500/15 border-cyan-400/50'
                      : 'bg-slate-950/60 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-100">{m.label}</span>
                    {draft.model === m.id && <Check className="w-3.5 h-3.5 text-cyan-300" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{m.detail}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Voice Language & Female Voice Selection */}
          <div className="space-y-4 pt-3 border-t border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Conversation Language
                </label>
                <select
                  value={draft.speechLang}
                  onChange={(e) =>
                    setDraft({ ...draft, speechLang: e.target.value as SpeechLanguage })
                  }
                  className="w-full h-10 px-3 rounded-xl bg-slate-950/90 border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-cyan-400/60"
                >
                  <option value="en-US">English (US)</option>
                  <option value="bn-BD">Bengali (Bangladesh)</option>
                  <option value="bn-IN">Bengali (India)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Female Voice Profile
                </label>
                <select
                  value={draft.voiceURI}
                  onChange={(e) => setDraft({ ...draft, voiceURI: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-950/90 border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-cyan-400/60"
                >
                  <option value="">Auto-Select Best Female Voice</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Voice Pitch</span>
                  <span className="font-mono tabular-nums text-cyan-300">
                    {draft.pitch.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.05}
                  value={draft.pitch}
                  onChange={(e) => setDraft({ ...draft, pitch: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Speaking Rate</span>
                  <span className="font-mono tabular-nums text-violet-300">
                    {draft.rate.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  value={draft.rate}
                  onChange={(e) => setDraft({ ...draft, rate: parseFloat(e.target.value) })}
                  className="w-full accent-violet-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.handsFreeMode}
                  onChange={(e) => setDraft({ ...draft, handsFreeMode: e.target.checked })}
                  className="rounded border-white/20 bg-slate-900 accent-cyan-400"
                />
                <span>Hands-free auto-listen after NOVA finishes speaking</span>
              </label>

              <button
                type="button"
                onClick={() => onTestVoice(draft)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900 text-xs font-medium text-cyan-200 hover:border-cyan-400/50"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Test Voice</span>
              </button>
            </div>
          </div>

          {/* Owner Voice Lock */}
          <div className="space-y-3 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Owner Voice Lock</span>
              </div>
              {ownerVoiceProfile ? (
                <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
                  {ownerVoiceProfile.ownerName} · {ownerVoiceProfile.avgPitchHz} Hz
                </span>
              ) : (
                <span className="text-[11px] text-amber-300">Not enrolled</span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.voiceLockEnabled}
                  onChange={(e) => setDraft({ ...draft, voiceLockEnabled: e.target.checked })}
                  className="rounded border-white/20 bg-slate-900 accent-cyan-400"
                />
                <span>Allow only enrolled owner’s voice</span>
              </label>

              <div>
                <select
                  value={draft.voiceLockStrictness}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      voiceLockStrictness: e.target.value as VoiceLockStrictness,
                    })
                  }
                  disabled={!draft.voiceLockEnabled}
                  className="w-full h-9 px-3 rounded-xl bg-slate-950/90 border border-white/10 text-xs text-slate-100 disabled:opacity-45 focus:outline-none focus:border-cyan-400/60"
                >
                  <option value="relaxed">Strictness: Relaxed (72%+)</option>
                  <option value="balanced">Strictness: Balanced (80%+)</option>
                  <option value="strict">Strictness: Strict (86%+)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartReenroll();
                }}
                className="px-3 py-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
              >
                {ownerVoiceProfile ? 'Re-enroll Voiceprint' : 'Enroll My Voice Now'}
              </button>

              {ownerVoiceProfile && (
                <button
                  type="button"
                  onClick={onClearVoiceProfile}
                  className="px-3 py-1.5 rounded-lg border border-white/10 text-xs font-medium text-slate-400 hover:text-red-300"
                >
                  Remove Voiceprint
                </button>
              )}
            </div>
          </div>

          {/* App Installation */}
          <div className="space-y-2.5 pt-3 border-t border-white/10">
            <p className="text-xs font-semibold text-slate-200">
              Install App (Android, iOS & Desktop)
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Install NOVA as a standalone app with offline caching and home-screen launch.
            </p>
            <PWAInstallButton variant="full" />
          </div>

          <div className="pt-4 border-t border-white/10 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-white/10 text-xs font-medium text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-slate-950 text-xs font-semibold hover:opacity-95"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
