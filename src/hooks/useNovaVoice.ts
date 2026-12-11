import { useCallback, useEffect, useRef, useState } from 'react';
import {
  NovaMood,
  OwnerVoiceProfile,
  SpeechLanguage,
  VoiceLockStrictness,
  VoiceState,
  VoiceVerificationResult,
} from '../types/nova';
import {
  AcousticFrame,
  buildVoiceprintProfile,
  extractAcousticFrame,
  verifyAgainstVoiceprint,
} from '../utils/voiceprint';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function scoreFemaleVoice(voice: SpeechSynthesisVoice, targetLang: SpeechLanguage): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  const targetPrefix = targetLang.split('-')[0].toLowerCase();

  let score = 0;
  if (lang === targetLang.toLowerCase()) score += 50;
  else if (lang.startsWith(targetPrefix)) score += 30;

  const femaleSignals = [
    'female',
    'natural',
    'neural',
    'aria',
    'jenny',
    'samantha',
    'victoria',
    'karen',
    'zira',
    'hazel',
    'susan',
    'libby',
    'sonia',
    'ava',
    'allison',
    'emma',
    'olivia',
    'nabanita',
    'tanisha',
    'google us english',
    'google uk english female',
    'google বাংলা',
  ];

  for (const sig of femaleSignals) {
    if (name.includes(sig)) score += 20;
  }

  const maleSignals = ['david', 'mark', 'george', 'daniel', 'rishi', 'pradeep', 'male', 'guy', 'ryan'];
  for (const sig of maleSignals) {
    if (name.includes(sig)) score -= 25;
  }

  if (voice.localService) score += 2;
  return score;
}

interface UseNovaVoiceOptions {
  speechLang: SpeechLanguage;
  voiceURI: string;
  pitch: number;
  rate: number;
  handsFreeMode: boolean;
  voiceLockEnabled: boolean;
  voiceLockStrictness: VoiceLockStrictness;
  ownerVoiceProfile: OwnerVoiceProfile | null;
  onFinalTranscript: (transcript: string, verification?: VoiceVerificationResult) => void;
  onVoiceRejected?: (result: VoiceVerificationResult, attemptedTranscript: string) => void;
  onStateChange?: (state: VoiceState) => void;
}

export function useNovaVoice({
  speechLang,
  voiceURI,
  pitch,
  rate,
  handsFreeMode,
  voiceLockEnabled,
  voiceLockStrictness,
  ownerVoiceProfile,
  onFinalTranscript,
  onVoiceRejected,
  onStateChange,
}: UseNovaVoiceOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [lastVerification, setLastVerification] = useState<VoiceVerificationResult | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const finalBufferRef = useRef('');
  const capturedFramesRef = useRef<AcousticFrame[]>([]);
  const isListeningRef = useRef(false);

  const handsFreeRef = useRef(handsFreeMode);
  const voiceLockEnabledRef = useRef(voiceLockEnabled);
  const strictnessRef = useRef(voiceLockStrictness);
  const ownerProfileRef = useRef(ownerVoiceProfile);
  const onFinalRef = useRef(onFinalTranscript);
  const onRejectedRef = useRef(onVoiceRejected);
  const speechSessionRef = useRef(0);

  handsFreeRef.current = handsFreeMode;
  voiceLockEnabledRef.current = voiceLockEnabled;
  strictnessRef.current = voiceLockStrictness;
  ownerProfileRef.current = ownerVoiceProfile;
  onFinalRef.current = onFinalTranscript;
  onRejectedRef.current = onVoiceRejected;

  const speechRecognitionSupported = typeof window !== 'undefined' && getSpeechRecognitionCtor() !== null;
  const speechSynthesisSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!speechSynthesisSupported) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      const sorted = [...available].sort(
        (a, b) => scoreFemaleVoice(b, speechLang) - scoreFemaleVoice(a, speechLang)
      );
      setVoices(sorted);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [speechLang, speechSynthesisSupported]);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.25;
      source.connect(analyser);

      const freqBuffer = new Uint8Array(analyser.frequencyBinCount);
      const timeBuffer = new Float32Array(analyser.fftSize);
      capturedFramesRef.current = [];

      const tick = () => {
        if (!isListeningRef.current) return;
        const { frame, level } = extractAcousticFrame(
          analyser,
          ctx.sampleRate,
          freqBuffer,
          timeBuffer
        );
        setAudioLevel(level);
        if (frame && capturedFramesRef.current.length < 300) {
          capturedFramesRef.current.push(frame);
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Fallback: mic stream busy or blocked for Web Audio analyser
    }
  }, []);

  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    stopAudioMeter();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
  }, [stopAudioMeter]);

  const startListening = useCallback(() => {
    setVoiceError(null);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError('Speech recognition is not supported in this browser. Try Chrome, Edge, or Android WebView.');
      return;
    }

    if (voiceLockEnabledRef.current && !ownerProfileRef.current) {
      setVoiceError('Voice Lock is active, but no owner voiceprint is enrolled yet. Enroll your voice first.');
      return;
    }

    if (speechSynthesisSupported && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
    }

    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = speechLang;
    finalBufferRef.current = '';
    capturedFramesRef.current = [];

    recognition.onstart = () => {
      isListeningRef.current = true;
      setIsListening(true);
      setInterimTranscript('');
      onStateChange?.('listening');
      startAudioMeter();
    };

    recognition.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript || '';
        if (result.isFinal) {
          finalChunk += text;
        } else {
          interim += text;
        }
      }
      if (finalChunk) {
        finalBufferRef.current += (finalBufferRef.current ? ' ' : '') + finalChunk.trim();
      }
      setInterimTranscript(interim || finalBufferRef.current);
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setVoiceError('Microphone access was denied. Enable mic permission in your browser settings.');
      } else if (event.error === 'audio-capture') {
        setVoiceError('No active microphone detected or mic is busy with another app.');
      } else if (event.error === 'no-speech') {
        setVoiceError('No speech detected. Tap the orb and speak clearly.');
      } else if (event.error !== 'aborted') {
        setVoiceError(`Voice input error: ${event.error}`);
      }
      isListeningRef.current = false;
      setIsListening(false);
      stopAudioMeter();
    };

    recognition.onend = () => {
      const captured = finalBufferRef.current.trim();
      const framesSnapshot = [...capturedFramesRef.current];
      isListeningRef.current = false;
      setIsListening(false);
      setInterimTranscript('');
      stopAudioMeter();
      recognitionRef.current = null;

      if (!captured) {
        onStateChange?.('idle');
        return;
      }

      // Enforce Owner Voiceprint Lock before executing any voice command
      if (voiceLockEnabledRef.current) {
        const enrolled = ownerProfileRef.current;
        if (!enrolled) {
          const rejected: VoiceVerificationResult = {
            matched: false,
            score: 0,
            frameCount: framesSnapshot.length,
            reason: 'No enrolled owner voiceprint found. Enroll your voice first.',
          };
          setLastVerification(rejected);
          setVoiceError(rejected.reason);
          onRejectedRef.current?.(rejected, captured);
          onStateChange?.('idle');
          return;
        }

        const verification = verifyAgainstVoiceprint(
          enrolled,
          framesSnapshot,
          strictnessRef.current
        );
        setLastVerification(verification);

        if (!verification.matched) {
          setVoiceError(verification.reason);
          onRejectedRef.current?.(verification, captured);
          onStateChange?.('idle');
          return;
        }

        onFinalRef.current(captured, verification);
        return;
      }

      onFinalRef.current(captured);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setVoiceError('Could not start microphone listener. Please try again.');
    }
  }, [speechLang, speechSynthesisSupported, onStateChange, startAudioMeter, stopAudioMeter]);

  const stopSpeaking = useCallback(() => {
    if (!speechSynthesisSupported) return;
    speechSessionRef.current += 1;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setAudioLevel(0);
    onStateChange?.('idle');
  }, [speechSynthesisSupported, onStateChange]);

  const speak = useCallback(
    (text: string, allowAutoListen = true, mood: NovaMood = 'warm') => {
      if (!speechSynthesisSupported || !text.trim()) return;
      const sessionId = ++speechSessionRef.current;
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const selectedVoice =
        voices.find((v) => v.voiceURI === voiceURI) ||
        voices[0] ||
        null;

      const moodOffset =
        mood === 'amused'
          ? { pitch: 0.06, rate: 0.05 }
          : mood === 'excited'
          ? { pitch: 0.08, rate: 0.07 }
          : mood === 'thoughtful'
          ? { pitch: -0.04, rate: -0.05 }
          : mood === 'sassy'
          ? { pitch: 0.04, rate: 0.04 }
          : mood === 'curious'
          ? { pitch: 0.05, rate: 0.01 }
          : { pitch: 0.02, rate: 0 };

      const clamp = (val: number, min: number, max: number) =>
        Math.min(max, Math.max(min, val));

      // Split into natural spoken phrases/sentences for human cadence
      const rawSegments = text
        .split(/(?<=[.!?।])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const segments = rawSegments.length > 0 ? rawSegments : [text.trim()];

      let speakPulseTimer: number | null = null;
      const stopPulse = () => {
        if (speakPulseTimer !== null) {
          clearInterval(speakPulseTimer);
          speakPulseTimer = null;
        }
      };

      const finishAll = () => {
        stopPulse();
        setIsSpeaking(false);
        setAudioLevel(0);
        if (speechSessionRef.current !== sessionId) return;
        if (allowAutoListen && handsFreeRef.current) {
          setTimeout(() => {
            if (speechSessionRef.current === sessionId) {
              startListening();
            }
          }, 350);
        } else {
          onStateChange?.('idle');
        }
      };

      const speakSegment = (idx: number) => {
        if (speechSessionRef.current !== sessionId) return;
        if (idx >= segments.length) {
          finishAll();
          return;
        }

        const seg = segments[idx];
        const isQuestion = seg.endsWith('?');
        const isExclaim = seg.endsWith('!');

        const utterance = new SpeechSynthesisUtterance(seg);
        utterance.lang = speechLang;
        utterance.pitch = clamp(
          pitch + moodOffset.pitch + (isQuestion ? 0.05 : isExclaim ? 0.03 : 0),
          0.65,
          1.45
        );
        utterance.rate = clamp(rate + moodOffset.rate, 0.7, 1.55);

        if (selectedVoice) {
          utterance.voice = selectedVoice;
        }

        utterance.onstart = () => {
          if (speechSessionRef.current !== sessionId) return;
          setIsSpeaking(true);
          onStateChange?.('speaking');
          stopPulse();
          speakPulseTimer = window.setInterval(() => {
            setAudioLevel(0.28 + Math.random() * 0.56);
          }, 100);
        };

        utterance.onboundary = () => {
          setAudioLevel(0.5 + Math.random() * 0.48);
        };

        utterance.onend = () => {
          stopPulse();
          if (speechSessionRef.current !== sessionId) return;
          if (idx + 1 < segments.length) {
            setAudioLevel(0.08);
            setTimeout(() => speakSegment(idx + 1), 95);
          } else {
            finishAll();
          }
        };

        utterance.onerror = () => {
          stopPulse();
          setIsSpeaking(false);
          setAudioLevel(0);
          onStateChange?.('idle');
        };

        window.speechSynthesis.speak(utterance);
      };

      speakSegment(0);
    },
    [speechSynthesisSupported, speechLang, pitch, rate, voices, voiceURI, onStateChange, startListening]
  );

  // Capture a clean 4-second voice enrollment sample via Web Audio API
  const captureVoiceSample = useCallback(
    async (options: {
      durationMs?: number;
      onProgress?: (pct: number, level: number, voicedCount: number) => void;
    }): Promise<AcousticFrame[]> => {
      const durationMs = options.durationMs ?? 4000;
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access is not available in this browser.');
      }

      stopListening();
      if (speechSynthesisSupported && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.25;
      source.connect(analyser);

      const freqBuffer = new Uint8Array(analyser.frequencyBinCount);
      const timeBuffer = new Float32Array(analyser.fftSize);
      const frames: AcousticFrame[] = [];
      const startTime = performance.now();

      return new Promise<AcousticFrame[]>((resolve) => {
        const step = () => {
          const elapsed = performance.now() - startTime;
          const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
          const { frame, level } = extractAcousticFrame(
            analyser,
            ctx.sampleRate,
            freqBuffer,
            timeBuffer
          );
          if (frame) frames.push(frame);
          options.onProgress?.(pct, level, frames.length);

          if (elapsed < durationMs) {
            requestAnimationFrame(step);
          } else {
            stream.getTracks().forEach((t) => t.stop());
            if (ctx.state !== 'closed') ctx.close().catch(() => {});
            resolve(frames);
          }
        };
        requestAnimationFrame(step);
      });
    },
    [stopListening, speechSynthesisSupported]
  );

  const enrollOwnerVoice = useCallback(
    async (params: {
      ownerName: string;
      durationMs?: number;
      onProgress?: (pct: number, level: number, voicedCount: number) => void;
    }): Promise<OwnerVoiceProfile> => {
      const frames = await captureVoiceSample({
        durationMs: params.durationMs ?? 4000,
        onProgress: params.onProgress,
      });
      const profile = buildVoiceprintProfile(frames, params.ownerName);
      if (!profile) {
        throw new Error(
          'Not enough voice detected. Please speak clearly for 3–4 seconds near your microphone.'
        );
      }
      return profile;
    },
    [captureVoiceSample]
  );

  const testVoiceVerification = useCallback(
    async (params: {
      enrolled: OwnerVoiceProfile;
      strictness: VoiceLockStrictness;
      onProgress?: (pct: number, level: number, voicedCount: number) => void;
    }): Promise<VoiceVerificationResult> => {
      const frames = await captureVoiceSample({
        durationMs: 3000,
        onProgress: params.onProgress,
      });
      const res = verifyAgainstVoiceprint(params.enrolled, frames, params.strictness);
      setLastVerification(res);
      return res;
    },
    [captureVoiceSample]
  );

  useEffect(() => {
    return () => {
      stopListening();
      if (speechSynthesisSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopListening, speechSynthesisSupported]);

  return {
    isListening,
    isSpeaking,
    interimTranscript,
    audioLevel,
    voices,
    voiceError,
    setVoiceError,
    lastVerification,
    speechRecognitionSupported,
    speechSynthesisSupported,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    enrollOwnerVoice,
    testVoiceVerification,
  };
}
