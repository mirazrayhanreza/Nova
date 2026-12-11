import { useEffect, useRef, useState } from 'react';
import {
  Code2,
  ExternalLink,
  Languages,
  Lock,
  Mic,
  Repeat,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ChatMessage,
  CodeArtifact,
  NovaMood,
  OwnerVoiceProfile,
  SpeechLanguage,
  VoiceLockStrictness,
  VoiceState,
  VoiceVerificationResult,
} from '../types/nova';
import { VoiceEnrollmentCard } from './VoiceEnrollmentCard';
import { VoiceOrb } from './VoiceOrb';
import { PWAInstallButton } from './PWAInstallControls';

interface VoiceHubProps {
  messages: ChatMessage[];
  voiceState: VoiceState;
  novaMood: NovaMood;
  audioLevel: number;
  interimTranscript: string;
  voiceError: string | null;
  speechLang: SpeechLanguage;
  handsFreeMode: boolean;
  autoSpeakResponses: boolean;
  hasApiKey: boolean;
  isGenerating: boolean;
  ownerVoiceProfile: OwnerVoiceProfile | null;
  voiceLockEnabled: boolean;
  voiceLockStrictness: VoiceLockStrictness;
  lastVerification: VoiceVerificationResult | null;
  showEnrollment: boolean;
  onSetShowEnrollment: (show: boolean) => void;
  onEnrollOwnerVoice: (params: {
    ownerName: string;
    durationMs?: number;
    onProgress?: (pct: number, level: number, voicedCount: number) => void;
  }) => Promise<OwnerVoiceProfile>;
  onTestVoiceMatch: (params: {
    enrolled: OwnerVoiceProfile;
    strictness: VoiceLockStrictness;
    onProgress?: (pct: number, level: number, voicedCount: number) => void;
  }) => Promise<VoiceVerificationResult>;
  onSaveVoiceProfile: (profile: OwnerVoiceProfile) => void;
  onToggleListen: () => void;
  onStopSpeaking: () => void;
  onSpeakMessage: (text: string) => void;
  onSendPrompt: (text: string) => void;
  onToggleHandsFree: () => void;
  onToggleAutoSpeak: () => void;
  onChangeSpeechLang: (lang: SpeechLanguage) => void;
  onOpenArtifactInStudio: (artifact: CodeArtifact) => void;
  onClearChat: () => void;
  onOpenSettings: () => void;
}

const STARTER_PROMPTS = [
  'Tell me a witty programming joke, NOVA',
  'Build a modern Tailwind pricing card in HTML',
  'Write a Kotlin Jetpack Compose login screen',
  'Search Android RecyclerView',
];

export function VoiceHub({
  messages,
  voiceState,
  novaMood,
  audioLevel,
  interimTranscript,
  voiceError,
  speechLang,
  handsFreeMode,
  autoSpeakResponses,
  hasApiKey,
  isGenerating,
  ownerVoiceProfile,
  voiceLockEnabled,
  voiceLockStrictness,
  lastVerification,
  showEnrollment,
  onSetShowEnrollment,
  onEnrollOwnerVoice,
  onTestVoiceMatch,
  onSaveVoiceProfile,
  onToggleListen,
  onStopSpeaking,
  onSpeakMessage,
  onSendPrompt,
  onToggleHandsFree,
  onToggleAutoSpeak,
  onChangeSpeechLang,
  onOpenArtifactInStudio,
  onClearChat,
  onOpenSettings,
}: VoiceHubProps) {
  const [inputText, setInputText] = useState('');
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isGenerating]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isGenerating) return;
    onSendPrompt(inputText.trim());
    setInputText('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left / Center Voice Core */}
      <section className="lg:col-span-5 nova-glass rounded-2xl p-6 flex flex-col justify-between min-h-[520px]">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              Voice Core
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {voiceLockEnabled && ownerVoiceProfile
                ? `Owner Lock: ${ownerVoiceProfile.ownerName} · ${voiceLockStrictness}`
                : voiceLockEnabled
                ? 'Owner Lock: Enrollment required'
                : 'Open Voice · Gemini Intelligence'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSetShowEnrollment(!showEnrollment)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showEnrollment
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                  : ownerVoiceProfile
                  ? 'bg-slate-900/70 border-white/10 text-emerald-300 hover:border-cyan-400/50'
                  : 'bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25'
              }`}
              title="Manage owner voiceprint enrollment"
            >
              {ownerVoiceProfile ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>{showEnrollment ? 'Orb' : ownerVoiceProfile ? 'Voiceprint' : 'Enroll'}</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSpeechLang(speechLang === 'en-US' ? 'bn-BD' : 'en-US')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 bg-slate-900/70 text-slate-200 hover:border-cyan-400/50 transition-colors whitespace-nowrap"
              title="Switch speech recognition and synthesis language"
            >
              <Languages className="w-3.5 h-3.5 text-cyan-300" />
              <span>{speechLang === 'en-US' ? 'EN' : 'বাংলা'}</span>
            </button>
          </div>
        </div>

        {showEnrollment ? (
          <div className="my-4 flex-1 flex items-center">
            <VoiceEnrollmentCard
              existingProfile={ownerVoiceProfile}
              speechLang={speechLang}
              strictness={voiceLockStrictness}
              onEnroll={onEnrollOwnerVoice}
              onTestMatch={onTestVoiceMatch}
              onSaveProfile={(profile) => {
                onSaveVoiceProfile(profile);
                onSetShowEnrollment(false);
              }}
              onSkipToTextOnly={() => onSetShowEnrollment(false)}
            />
          </div>
        ) : (
          <>
            {/* Animated Voice Orb Focal Point */}
            <div className="my-4 flex flex-col items-center">
              <VoiceOrb
                state={voiceState}
                mood={novaMood}
                audioLevel={audioLevel}
                onToggleListen={onToggleListen}
                onStopSpeaking={onStopSpeaking}
              />

              {/* Live interim speech transcription or speaker verification notice */}
              <div className="w-full mt-4 min-h-[56px] rounded-xl border border-white/8 bg-slate-950/60 px-4 py-3 flex flex-col items-center justify-center text-center gap-1">
                {interimTranscript ? (
                  <p className="text-sm text-cyan-200 leading-relaxed">
                    “{interimTranscript}”
                  </p>
                ) : voiceError ? (
                  <p className="text-xs text-amber-300 leading-relaxed">{voiceError}</p>
                ) : (
                  <p className="text-xs text-slate-400">
                    {voiceLockEnabled && !ownerVoiceProfile
                      ? 'Voice input is locked until you enroll your own voiceprint.'
                      : handsFreeMode
                      ? 'Hands-free loop is active. NOVA listens only to the enrolled owner.'
                      : 'Tap the orb to speak, or type a command in the conversation panel.'}
                  </p>
                )}

                {lastVerification && !interimTranscript && (
                  <p
                    className={`text-[11px] font-mono tabular-nums ${
                      lastVerification.matched ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {lastVerification.matched
                      ? `Owner verified · ${lastVerification.score}% match`
                      : `Speaker blocked · ${lastVerification.score}% match`}
                  </p>
                )}
              </div>
            </div>

            {/* Voice Mode Controls */}
            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/8">
              <button
                type="button"
                onClick={onToggleHandsFree}
                aria-pressed={handsFreeMode}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                  handsFreeMode
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    : 'bg-slate-900/60 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>Hands-Free: {handsFreeMode ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleAutoSpeak}
                aria-pressed={autoSpeakResponses}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                  autoSpeakResponses
                    ? 'bg-violet-500/15 border-violet-400/50 text-violet-200'
                    : 'bg-slate-900/60 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {autoSpeakResponses ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>Voice Reply: {autoSpeakResponses ? 'On' : 'Muted'}</span>
              </button>
            </div>
          </>
        )}
      </section>

      {/* Right Conversation Stream */}
      <section className="lg:col-span-7 nova-glass rounded-2xl p-6 flex flex-col min-h-[520px] max-h-[78vh]">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/8">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Assistant Stream
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Voice commands · Android & Web code generation · Smart browsing
            </p>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton variant="compact" />
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearChat}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 text-slate-400 hover:text-slate-200 hover:border-white/20 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Non-blocking API key reminder banner */}
        {!hasApiKey && (
          <div className="mt-4 rounded-xl border border-cyan-400/30 bg-cyan-950/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-cyan-100 leading-relaxed">
              Add your Gemini API key in Settings to unlock AI conversations and Android/Web code generation. Smart browsing commands already work locally.
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 transition-colors whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Add Key</span>
            </button>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
              <h3 className="font-display text-base font-medium text-slate-200">
                Ready for voice or text commands
              </h3>
              <p className="text-xs text-slate-400 max-w-md mt-1.5 leading-relaxed">
                Ask NOVA to build Kotlin, Jetpack Compose, XML, HTML, or React code, or trigger smart searches across Google, YouTube, and Android documentation.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-lg">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSendPrompt(prompt)}
                    className="text-left px-3.5 py-2.5 rounded-xl border border-white/10 bg-slate-900/60 hover:border-cyan-400/40 hover:bg-slate-800/70 text-xs text-slate-300 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-cyan-500/15 border border-cyan-400/30 text-slate-100'
                      : msg.error
                      ? 'bg-red-950/35 border border-red-400/30 text-red-200'
                      : 'bg-slate-900/75 border border-white/10 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1.5 text-[11px] text-slate-400">
                    <span className="font-medium text-slate-300">
                      {msg.role === 'user' ? 'You' : 'NOVA'}
                    </span>
                    <span className="tabular-nums">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="whitespace-pre-wrap break-words font-sans text-[13.5px]">
                    {msg.text}
                  </div>

                  {/* Smart Browsing Launch Card */}
                  {msg.actionLink && (
                    <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-slate-300">
                        {msg.actionLink.label}
                      </span>
                      <a
                        href={msg.actionLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30 transition-colors whitespace-nowrap"
                      >
                        <span>Launch</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}

                  {/* Code Artifacts Shortcut */}
                  {msg.artifacts && msg.artifacts.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-2">
                      {msg.artifacts.map((art) => (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => onOpenArtifactInStudio(art)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-xs font-medium text-violet-200 hover:bg-violet-500/30 transition-colors whitespace-nowrap"
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          <span>Open {art.filename} in Code Studio</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Replay Audio for assistant replies */}
                  {msg.role === 'assistant' && !msg.error && (
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onSpeakMessage(msg.spokenText || msg.text)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300 transition-colors"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>Speak again</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={feedEndRef} />
        </div>

        {/* Bottom Text & Mic Prompt Bar */}
        <form onSubmit={handleSubmit} className="pt-3 border-t border-white/8 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleListen}
            aria-label={voiceState === 'listening' ? 'Stop microphone' : 'Start voice input'}
            className={`flex items-center justify-center w-11 h-11 rounded-xl border shrink-0 transition-colors ${
              voiceState === 'listening'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ask NOVA, generate Android/Web code, or say 'Search Android RecyclerView'..."
            className="flex-1 h-11 px-4 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
          />

          <button
            type="submit"
            disabled={!inputText.trim() || isGenerating}
            className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-slate-950 font-semibold text-xs hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
