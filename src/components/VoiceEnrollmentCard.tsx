import { useState } from 'react';
import { CheckCircle2, Mic, RefreshCw, ShieldCheck, ShieldAlert } from 'lucide-react';
import {
  OwnerVoiceProfile,
  SpeechLanguage,
  VoiceLockStrictness,
  VoiceVerificationResult,
} from '../types/nova';

interface VoiceEnrollmentCardProps {
  existingProfile: OwnerVoiceProfile | null;
  speechLang: SpeechLanguage;
  strictness: VoiceLockStrictness;
  onEnroll: (params: {
    ownerName: string;
    durationMs?: number;
    onProgress?: (pct: number, level: number, voicedCount: number) => void;
  }) => Promise<OwnerVoiceProfile>;
  onTestMatch: (params: {
    enrolled: OwnerVoiceProfile;
    strictness: VoiceLockStrictness;
    onProgress?: (pct: number, level: number, voicedCount: number) => void;
  }) => Promise<VoiceVerificationResult>;
  onSaveProfile: (profile: OwnerVoiceProfile) => void;
  onSkipToTextOnly?: () => void;
}

export function VoiceEnrollmentCard({
  existingProfile,
  speechLang,
  strictness,
  onEnroll,
  onTestMatch,
  onSaveProfile,
  onSkipToTextOnly,
}: VoiceEnrollmentCardProps) {
  const [ownerName, setOwnerName] = useState(existingProfile?.ownerName || 'Owner');
  const [recording, setRecording] = useState(false);
  const [testing, setTesting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [liveLevel, setLiveLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<VoiceVerificationResult | null>(null);

  const samplePhrase = speechLang.startsWith('bn')
    ? '“হ্যালো নোভা, আমার ভয়েস সেভ করো। শুধু আমার ভয়েস ছাড়া অন্য কারো কথায় কাজ করবে না।”'
    : '“Hey NOVA, register my voiceprint. Respond only to my voice and reject anyone else.”';

  const handleStartEnroll = async () => {
    setError(null);
    setTestResult(null);
    setRecording(true);
    setProgress(0);
    try {
      const profile = await onEnroll({
        ownerName,
        durationMs: 4000,
        onProgress: (pct, lvl) => {
          setProgress(pct);
          setLiveLevel(lvl);
        },
      });
      onSaveProfile(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Voice capture failed.');
    } finally {
      setRecording(false);
      setLiveLevel(0);
    }
  };

  const handleRunTest = async () => {
    if (!existingProfile) return;
    setError(null);
    setTestResult(null);
    setTesting(true);
    setProgress(0);
    try {
      const result = await onTestMatch({
        enrolled: existingProfile,
        strictness,
        onProgress: (pct, lvl) => {
          setProgress(pct);
          setLiveLevel(lvl);
        },
      });
      setTestResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification test failed.');
    } finally {
      setTesting(false);
      setLiveLevel(0);
    }
  };

  return (
    <div className="w-full flex flex-col justify-between space-y-5">
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-cyan-300">
          <ShieldCheck className="w-5 h-5" />
          <span className="text-xs font-semibold tracking-wide">
            Owner Voiceprint Setup
          </span>
        </div>
        <h2 className="font-display text-xl font-semibold text-slate-100">
          {existingProfile
            ? 'Owner Voiceprint Enrolled'
            : 'Enroll Your Voice to Unlock NOVA'}
        </h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          NOVA verifies the speaker’s vocal pitch and spectral timbre before running any voice command. Unrecognized voices are blocked automatically.
        </p>
      </div>

      {/* Owner Name */}
      <div>
        <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
          Owner Label
        </label>
        <input
          type="text"
          value={ownerName}
          onChange={(e) => setOwnerName(e.target.value)}
          disabled={recording || testing}
          placeholder="Your name"
          className="w-full h-10 px-3.5 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-cyan-400/60"
        />
      </div>

      {/* Read-Aloud Prompt */}
      <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4 space-y-3">
        <p className="text-[11px] font-medium text-slate-400">
          Tap Record and read aloud naturally for 4 seconds:
        </p>
        <p className="text-sm text-cyan-200 leading-relaxed font-medium">
          {samplePhrase}
        </p>

        {/* Live 16-bar acoustic level visualizer */}
        <div className="flex items-end justify-center gap-1.5 h-10 pt-2">
          {Array.from({ length: 16 }).map((_, idx) => {
            const active = recording || testing;
            const waveOffset = Math.sin(idx * 0.75 + progress * 0.25) * 0.4 + 0.6;
            const heightPct = active
              ? Math.max(15, Math.min(100, Math.round(liveLevel * 100 * waveOffset)))
              : 14;
            return (
              <div
                key={idx}
                style={{ height: `${heightPct}%` }}
                className={`w-1.5 rounded-full transition-all duration-75 ${
                  active
                    ? idx % 2 === 0
                      ? 'bg-cyan-400'
                      : 'bg-violet-400'
                    : 'bg-slate-700/70'
                }`}
              />
            );
          })}
        </div>

        {(recording || testing) && (
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${progress}%` }}
                className="h-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-all duration-75"
              />
            </div>
            <p className="text-[11px] text-center text-cyan-300 tabular-nums">
              {recording ? `Capturing voiceprint... ${progress}%` : `Testing speaker match... ${progress}%`}
            </p>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-amber-300 bg-amber-950/30 border border-amber-400/30 rounded-xl px-3.5 py-2.5">
          {error}
        </p>
      )}

      {existingProfile && !recording && (
        <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{existingProfile.ownerName} voiceprint active</span>
          </span>
          <span className="font-mono text-[11px] text-emerald-300/80 tabular-nums">
            {existingProfile.avgPitchHz} Hz · {existingProfile.sampleCount} frames
          </span>
        </div>
      )}

      {testResult && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center gap-2 ${
            testResult.matched
              ? 'border-cyan-400/30 bg-cyan-950/25 text-cyan-200'
              : 'border-red-400/30 bg-red-950/25 text-red-200'
          }`}
        >
          {testResult.matched ? (
            <ShieldCheck className="w-4 h-4 text-cyan-300 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-red-300 shrink-0" />
          )}
          <span>{testResult.reason}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleStartEnroll}
          disabled={recording || testing}
          className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-slate-950 font-semibold text-xs hover:opacity-95 disabled:opacity-50 transition-opacity whitespace-nowrap"
        >
          {existingProfile ? <RefreshCw className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          <span>
            {recording
              ? 'Recording...'
              : existingProfile
              ? 'Re-enroll My Voice'
              : 'Record My Voice (4s)'}
          </span>
        </button>

        {existingProfile && (
          <button
            type="button"
            onClick={handleRunTest}
            disabled={recording || testing}
            className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-white/15 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-400/50 disabled:opacity-50 whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4 text-cyan-300" />
            <span>{testing ? 'Testing...' : 'Test Match'}</span>
          </button>
        )}
      </div>

      {!existingProfile && onSkipToTextOnly && (
        <button
          type="button"
          onClick={onSkipToTextOnly}
          className="text-[11px] text-slate-400 hover:text-slate-200 underline self-center"
        >
          Use text chat for now (voice commands remain locked)
        </button>
      )}
    </div>
  );
}
