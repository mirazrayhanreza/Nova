export type WorkspaceTab = 'voice' | 'code' | 'deck' | 'bridge';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type NovaMood = 'warm' | 'amused' | 'curious' | 'thoughtful' | 'excited' | 'sassy';

export type CodeStack = 'html' | 'react' | 'kotlin' | 'xml' | 'compose';

export type NovaModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-4-neon'
  | 'gemini-3.5-flash-lite';

export type SpeechLanguage = 'en-US' | 'bn-BD' | 'bn-IN';

export type VoiceLockStrictness = 'relaxed' | 'balanced' | 'strict';

export interface OwnerVoiceProfile {
  ownerName: string;
  bandProfile: number[];
  avgPitchHz: number;
  centroidHz: number;
  sampleCount: number;
  enrolledAt: number;
}

export interface VoiceVerificationResult {
  matched: boolean;
  score: number;
  frameCount: number;
  reason: string;
}

export interface NovaSettings {
  apiKey: string;
  model: NovaModelId;
  speechLang: SpeechLanguage;
  voiceURI: string;
  pitch: number;
  rate: number;
  handsFreeMode: boolean;
  autoSpeakResponses: boolean;
  voiceLockEnabled: boolean;
  voiceLockStrictness: VoiceLockStrictness;
}

export interface CodeArtifact {
  id: string;
  title: string;
  stack: CodeStack;
  code: string;
  filename: string;
  createdAt: number;
}

export interface SmartActionLink {
  label: string;
  url: string;
  platform: 'google' | 'youtube' | 'android' | 'github' | 'web';
  query?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spokenText?: string;
  timestamp: number;
  actionLink?: SmartActionLink;
  artifacts?: CodeArtifact[];
  error?: boolean;
}

export interface VoiceNote {
  id: string;
  title: string;
  content: string;
  createdAt: number;
}

export interface ClipboardItem {
  id: string;
  text: string;
  label: string;
  pinned: boolean;
  createdAt: number;
}

export interface BridgeCommand {
  id: string;
  title: string;
  description: string;
  platform: 'adb' | 'powershell' | 'cmd';
  category: string;
  template: string;
}
