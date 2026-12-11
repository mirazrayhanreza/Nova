import { useCallback, useEffect, useRef, useState } from 'react';
import { BridgeMode } from './components/BridgeMode';
import { CodeStudio } from './components/CodeStudio';
import { CommandDeck } from './components/CommandDeck';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { VoiceHub } from './components/VoiceHub';
import { OfflineIndicator } from './components/PWAInstallControls';
import { useNovaVoice } from './hooks/useNovaVoice';
import { generateBridgeCommandWithAI, streamNovaResponse } from './services/geminiService';
import {
  ChatMessage,
  ClipboardItem,
  CodeArtifact,
  CodeStack,
  NovaMood,
  NovaSettings,
  OwnerVoiceProfile,
  SpeechLanguage,
  VoiceNote,
  VoiceState,
  WorkspaceTab,
} from './types/nova';
import {
  buildSpokenSummary,
  extractCodeArtifacts,
  extractMoodAndCleanText,
  parseUserIntent,
} from './utils/intentRouter';

const STORAGE_KEYS = {
  SETTINGS: 'nova_settings_v1',
  NOTES: 'nova_voice_notes_v1',
  CLIPBOARD: 'nova_clipboard_v1',
  VOICEPRINT: 'nova_owner_voiceprint_v1',
};

const DEFAULT_SETTINGS: NovaSettings = {
  apiKey: '',
  model: 'gemini-4-hydrogen',
  speechLang: 'en-US',
  voiceURI: '',
  pitch: 1.05,
  rate: 1.0,
  handsFreeMode: false,
  autoSpeakResponses: true,
  voiceLockEnabled: true,
  voiceLockStrictness: 'balanced',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('voice');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [settings, setSettings] = useState<NovaSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadJson<Partial<NovaSettings>>(STORAGE_KEYS.SETTINGS, {}),
  }));

  const [ownerVoiceProfile, setOwnerVoiceProfile] = useState<OwnerVoiceProfile | null>(() =>
    loadJson<OwnerVoiceProfile | null>(STORAGE_KEYS.VOICEPRINT, null)
  );
  const [showEnrollment, setShowEnrollment] = useState<boolean>(() => {
    const savedProfile = loadJson<OwnerVoiceProfile | null>(STORAGE_KEYS.VOICEPRINT, null);
    const savedSettings = loadJson<Partial<NovaSettings>>(STORAGE_KEYS.SETTINGS, {});
    const lockActive = savedSettings.voiceLockEnabled ?? true;
    return lockActive && !savedProfile;
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [artifacts, setArtifacts] = useState<CodeArtifact[]>([]);
  const [activeArtifactId, setActiveArtifactId] = useState<string | null>(null);
  const [notes, setNotes] = useState<VoiceNote[]>(() =>
    loadJson<VoiceNote[]>(STORAGE_KEYS.NOTES, [])
  );
  const [clipboardItems, setClipboardItems] = useState<ClipboardItem[]>(() =>
    loadJson<ClipboardItem[]>(STORAGE_KEYS.CLIPBOARD, [])
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [novaMood, setNovaMood] = useState<NovaMood>('warm');
  const pendingNoteDictationRef = useRef(false);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  // Persist settings, owner voiceprint, notes, clipboard
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      if (ownerVoiceProfile) {
        localStorage.setItem(STORAGE_KEYS.VOICEPRINT, JSON.stringify(ownerVoiceProfile));
      } else {
        localStorage.removeItem(STORAGE_KEYS.VOICEPRINT);
      }
    } catch {
      // Ignore
    }
  }, [ownerVoiceProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
    } catch {
      // Ignore
    }
  }, [notes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CLIPBOARD, JSON.stringify(clipboardItems));
    } catch {
      // Ignore
    }
  }, [clipboardItems]);

  const addNote = useCallback((title: string, content: string) => {
    setNotes((prev) => [
      {
        id: `note-${Date.now()}`,
        title,
        content,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
  }, []);

  const addClipboardItem = useCallback((text: string, label: string) => {
    setClipboardItems((prev) => {
      const filtered = prev.filter((i) => i.text !== text);
      return [
        {
          id: `clip-${Date.now()}`,
          text,
          label,
          pinned: false,
          createdAt: Date.now(),
        },
        ...filtered,
      ].slice(0, 30);
    });
  }, []);

  const handlePromptRef = useRef<(text: string, preferredStack?: CodeStack) => Promise<void>>(
    async () => {}
  );

  const voice = useNovaVoice({
    speechLang: settings.speechLang,
    voiceURI: settings.voiceURI,
    pitch: settings.pitch,
    rate: settings.rate,
    handsFreeMode: settings.handsFreeMode,
    voiceLockEnabled: settings.voiceLockEnabled,
    voiceLockStrictness: settings.voiceLockStrictness,
    ownerVoiceProfile,
    onFinalTranscript: (transcript) => {
      if (pendingNoteDictationRef.current) {
        pendingNoteDictationRef.current = false;
        addNote('Dictated Voice Note', transcript);
        setNovaMood('amused');
        if (settings.autoSpeakResponses) {
          const noteMsg = settings.speechLang.startsWith('bn')
            ? 'নোট সেভ করে রেখেছি, স্যার! আমার মেমোরি তো আর মানুষের মতো ভুলে যায় না।'
            : 'Saved your voice note, Sir. My memory is sharper than a fresh Kotlin build.';
          voice.speak(noteMsg, false, 'amused');
        }
        return;
      }
      handlePromptRef.current(transcript);
    },
    onVoiceRejected: (result) => {
      pendingNoteDictationRef.current = false;
      setNovaMood('sassy');
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-sec-${Date.now()}`,
          role: 'assistant',
          text: `Voice access denied (${result.score}% match). Nice try, impostor—only Sir’s enrolled voice is permitted.`,
          timestamp: Date.now(),
          error: true,
        },
      ]);
      if (settings.autoSpeakResponses) {
        const msg = settings.speechLang.startsWith('bn')
          ? 'উঁহু, ভয়েস ম্যাচ করেনি! আপনি আমার স্যার নন—অ্যাক্সেস ডিনায়েড!'
          : 'Nice try, impostor. You are definitely not my Sir—voice access denied!';
        voice.speak(msg, false, 'sassy');
      }
    },
  });

  const handlePrompt = useCallback(
    async (rawText: string, preferredStack?: CodeStack) => {
      const prompt = rawText.trim();
      if (!prompt) return;

      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        text: prompt,
        timestamp: Date.now(),
      };

      const intent = parseUserIntent(prompt);

      if (intent.type === 'switch_tab' && intent.targetTab) {
        const mood = intent.mood || 'warm';
        setNovaMood(mood);
        setActiveTab(intent.targetTab);
        setMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: `msg-a-${Date.now()}`,
            role: 'assistant',
            text: intent.spokenAck || 'Switched workspace, Sir.',
            timestamp: Date.now(),
          },
        ]);
        if (settings.autoSpeakResponses && intent.spokenAck) {
          voice.speak(intent.spokenAck, true, mood);
        }
        return;
      }

      if (intent.type === 'open_settings') {
        const mood = intent.mood || 'curious';
        setNovaMood(mood);
        setSettingsOpen(true);
        if (settings.autoSpeakResponses && intent.spokenAck) {
          voice.speak(intent.spokenAck, false, mood);
        }
        return;
      }

      if (intent.type === 'clear_chat') {
        const mood = intent.mood || 'amused';
        setNovaMood(mood);
        setMessages([]);
        if (settings.autoSpeakResponses && intent.spokenAck) {
          voice.speak(intent.spokenAck, false, mood);
        }
        return;
      }

      if (intent.type === 'save_note' && intent.noteContent) {
        const mood = intent.mood || 'amused';
        setNovaMood(mood);
        addNote('Voice Command Note', intent.noteContent);
        setMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: `msg-a-${Date.now()}`,
            role: 'assistant',
            text: `Saved note, Sir: "${intent.noteContent}"`,
            timestamp: Date.now(),
          },
        ]);
        if (settings.autoSpeakResponses && intent.spokenAck) {
          voice.speak(intent.spokenAck, true, mood);
        }
        return;
      }

      if (intent.type === 'browse' && intent.actionLink) {
        const mood = intent.mood || 'excited';
        setNovaMood(mood);
        const replyText = intent.spokenAck || `Prepared link for ${intent.actionLink.label}, Sir.`;
        setMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: `msg-a-${Date.now()}`,
            role: 'assistant',
            text: replyText,
            spokenText: replyText,
            actionLink: intent.actionLink,
            timestamp: Date.now(),
          },
        ]);
        if (settings.autoSpeakResponses) {
          voice.speak(replyText, true, mood);
        }
        return;
      }

      // AI Query via Gemini
      const assistantId = `msg-a-${Date.now() + 1}`;
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: assistantId,
          role: 'assistant',
          text: 'Thinking...',
          timestamp: Date.now(),
        },
      ]);

      setIsGenerating(true);

      try {
        setNovaMood('thoughtful');
        const rawFinalResponse = await streamNovaResponse({
          apiKey: settings.apiKey,
          model: settings.model,
          prompt,
          history: messagesRef.current,
          speechLang: settings.speechLang,
          preferredStack,
          onChunk: (partial) => {
            const { mood, cleanText } = extractMoodAndCleanText(partial);
            setNovaMood(mood);
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, text: cleanText || 'Thinking...' } : m))
            );
          },
        });

        const { mood: finalMood, cleanText: finalResponse } =
          extractMoodAndCleanText(rawFinalResponse);
        setNovaMood(finalMood);

        const extracted = extractCodeArtifacts(finalResponse, prompt);
        const spokenSummary = buildSpokenSummary(finalResponse);

        if (extracted.length > 0) {
          setArtifacts((prev) => [...extracted, ...prev]);
          setActiveArtifactId(extracted[0].id);
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  text: finalResponse,
                  spokenText: spokenSummary,
                  artifacts: extracted.length > 0 ? extracted : undefined,
                }
              : m
          )
        );

        if (settings.autoSpeakResponses && spokenSummary) {
          voice.speak(spokenSummary, true, finalMood);
        }
      } catch (err) {
        const rawErr = err instanceof Error ? err.message : String(err);
        const displayErr =
          rawErr === 'NO_API_KEY'
            ? 'No Gemini API key configured yet. Open Settings to paste your Gemini API key and start chatting.'
            : rawErr;

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: displayErr, error: true } : m
          )
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [settings, addNote, voice]
  );

  handlePromptRef.current = handlePrompt;

  const voiceState: VoiceState = isGenerating
    ? 'thinking'
    : voice.isListening
    ? 'listening'
    : voice.isSpeaking
    ? 'speaking'
    : 'idle';

  const handleToggleListen = () => {
    pendingNoteDictationRef.current = false;
    if (voice.isListening) {
      voice.stopListening();
    } else {
      voice.startListening();
    }
  };

  const handleToggleListenForNote = () => {
    if (voice.isListening) {
      pendingNoteDictationRef.current = false;
      voice.stopListening();
    } else {
      pendingNoteDictationRef.current = true;
      voice.startListening();
    }
  };

  const handleCreateBlankOrTemplate = (stack: CodeStack) => {
    const existing = artifacts.find((a) => a.stack === stack);
    if (existing) {
      setActiveArtifactId(existing.id);
    } else {
      setActiveArtifactId(null);
    }
  };

  const handleTestVoice = (previewSettings: NovaSettings) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const text = previewSettings.speechLang.startsWith('bn')
      ? 'হ্যালো স্যার, আমি নোভা। আপনার কোড আর কৌতুক—দুটোর জন্যই আমি পুরোপুরি রেডি!'
      : 'Hello Sir, NOVA online. My circuits are caffeinated and ready to fix bugs or crack jokes whenever you are!';
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = previewSettings.speechLang;
    utt.pitch = previewSettings.pitch;
    utt.rate = previewSettings.rate;
    const matchedVoice =
      voice.voices.find((v) => v.voiceURI === previewSettings.voiceURI) || voice.voices[0];
    if (matchedVoice) utt.voice = matchedVoice;
    window.speechSynthesis.speak(utt);
  };

  return (
    <div className="min-h-screen nova-backdrop text-slate-100 flex flex-col pb-16 md:pb-0">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setSettingsOpen(true)}
        hasApiKey={Boolean(settings.apiKey.trim())}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'voice' && (
          <VoiceHub
            messages={messages}
            voiceState={voiceState}
            novaMood={novaMood}
            audioLevel={voice.audioLevel}
            interimTranscript={voice.interimTranscript}
            voiceError={voice.voiceError}
            speechLang={settings.speechLang}
            handsFreeMode={settings.handsFreeMode}
            autoSpeakResponses={settings.autoSpeakResponses}
            hasApiKey={Boolean(settings.apiKey.trim())}
            isGenerating={isGenerating}
            ownerVoiceProfile={ownerVoiceProfile}
            voiceLockEnabled={settings.voiceLockEnabled}
            voiceLockStrictness={settings.voiceLockStrictness}
            lastVerification={voice.lastVerification}
            showEnrollment={showEnrollment}
            onSetShowEnrollment={setShowEnrollment}
            onEnrollOwnerVoice={voice.enrollOwnerVoice}
            onTestVoiceMatch={voice.testVoiceVerification}
            onSaveVoiceProfile={(profile) => {
              setOwnerVoiceProfile(profile);
              setSettings((s) => ({ ...s, voiceLockEnabled: true }));
              voice.setVoiceError(null);
            }}
            onToggleListen={handleToggleListen}
            onStopSpeaking={voice.stopSpeaking}
            onSpeakMessage={(text) => voice.speak(text, false)}
            onSendPrompt={(text) => handlePrompt(text)}
            onToggleHandsFree={() =>
              setSettings((s) => ({ ...s, handsFreeMode: !s.handsFreeMode }))
            }
            onToggleAutoSpeak={() =>
              setSettings((s) => ({ ...s, autoSpeakResponses: !s.autoSpeakResponses }))
            }
            onChangeSpeechLang={(lang: SpeechLanguage) =>
              setSettings((s) => ({ ...s, speechLang: lang, voiceURI: '' }))
            }
            onOpenArtifactInStudio={(artifact) => {
              setActiveArtifactId(artifact.id);
              setActiveTab('code');
            }}
            onClearChat={() => setMessages([])}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'code' && (
          <CodeStudio
            artifacts={artifacts}
            activeArtifactId={activeArtifactId}
            voiceState={voiceState}
            isGenerating={isGenerating}
            onSelectArtifact={setActiveArtifactId}
            onUpdateArtifactCode={(id, newCode) =>
              setArtifacts((prev) =>
                prev.map((a) => (a.id === id ? { ...a, code: newCode } : a))
              )
            }
            onCreateBlankOrTemplate={handleCreateBlankOrTemplate}
            onGenerateCodePrompt={(prompt, stack) => handlePrompt(prompt, stack)}
            onToggleListen={handleToggleListen}
          />
        )}

        {activeTab === 'deck' && (
          <CommandDeck
            notes={notes}
            clipboardItems={clipboardItems}
            voiceState={voiceState}
            speechRecognitionSupported={voice.speechRecognitionSupported}
            speechSynthesisSupported={voice.speechSynthesisSupported}
            onAddNote={addNote}
            onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
            onSpeakText={(text) => voice.speak(text, false)}
            onAddClipboardItem={addClipboardItem}
            onTogglePinClipboard={(id) =>
              setClipboardItems((prev) =>
                prev
                  .map((i) => (i.id === id ? { ...i, pinned: !i.pinned } : i))
                  .sort((a, b) => Number(b.pinned) - Number(a.pinned))
              )
            }
            onDeleteClipboardItem={(id) =>
              setClipboardItems((prev) => prev.filter((i) => i.id !== id))
            }
            onQuickCodePrompt={(prompt, stack) => {
              setActiveTab('code');
              handlePrompt(prompt, stack);
            }}
            onToggleListenForNote={handleToggleListenForNote}
          />
        )}

        {activeTab === 'bridge' && (
          <BridgeMode
            hasApiKey={Boolean(settings.apiKey.trim())}
            onGenerateAiCommand={(platform, goal) =>
              generateBridgeCommandWithAI({
                apiKey: settings.apiKey,
                model: settings.model,
                platform,
                goal,
              })
            }
            onSaveToClipboard={addClipboardItem}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      {settingsOpen && (
        <SettingsModal
          key={`${settings.speechLang}-${settings.handsFreeMode}-${settings.voiceLockEnabled}`}
          isOpen={settingsOpen}
          settings={settings}
          voices={voice.voices}
          ownerVoiceProfile={ownerVoiceProfile}
          onClose={() => setSettingsOpen(false)}
          onSaveSettings={setSettings}
          onTestVoice={handleTestVoice}
          onStartReenroll={() => {
            setActiveTab('voice');
            setShowEnrollment(true);
          }}
          onClearVoiceProfile={() => {
            setOwnerVoiceProfile(null);
            setShowEnrollment(true);
          }}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}
