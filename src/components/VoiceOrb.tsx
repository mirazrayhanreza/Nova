import { useEffect, useRef, useState } from 'react';
import { NovaMood, VoiceState } from '../types/nova';

interface VoiceOrbProps {
  state: VoiceState;
  mood: NovaMood;
  audioLevel: number;
  onToggleListen: () => void;
  onStopSpeaking: () => void;
}

const MOOD_CAPTION: Record<NovaMood, string> = {
  warm: 'Attentive & warm',
  amused: 'Smiling & amused',
  curious: 'Curious & listening',
  thoughtful: 'Thinking it over',
  excited: 'Energized',
  sassy: 'Playful & sharp',
};

export function VoiceOrb({
  state,
  mood,
  audioLevel,
  onToggleListen,
  onStopSpeaking,
}: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const levelRef = useRef(audioLevel);

  stateRef.current = state;
  levelRef.current = audioLevel;

  // Natural human blinking & subtle eye gaze micro-movements
  const [isBlinking, setIsBlinking] = useState(false);
  const [gazeOffset, setGazeOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let blinkTimer: number;
    let openTimer: number;

    const scheduleBlink = () => {
      const nextDelay = 2400 + Math.random() * 2600;
      blinkTimer = window.setTimeout(() => {
        setIsBlinking(true);
        openTimer = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 140);
      }, nextDelay);
    };

    scheduleBlink();
    return () => {
      clearTimeout(blinkTimer);
      clearTimeout(openTimer);
    };
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    if (state === 'thinking') {
      setGazeOffset({ x: 3.5, y: -3.2 });
      return;
    }
    if (state === 'listening') {
      setGazeOffset({ x: 0, y: -1 });
      return;
    }

    const gazeTimer = window.setInterval(() => {
      setGazeOffset({
        x: (Math.random() - 0.5) * 3.2,
        y: (Math.random() - 0.5) * 2.2,
      });
    }, 2200);

    return () => clearInterval(gazeTimer);
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frameId = 0;
    let phase = 0;
    let smoothedLevel = 0;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = 280;
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const currentState = stateRef.current;
      smoothedLevel += (levelRef.current - smoothedLevel) * 0.22;

      const speed =
        prefersReduced ? 0.005 :
        currentState === 'listening' ? 0.055 :
        currentState === 'speaking' ? 0.065 :
        currentState === 'thinking' ? 0.045 : 0.016;
      phase += speed;

      // Ambient outer glow halo
      const haloRadius = 96 + smoothedLevel * 32;
      const halo = ctx.createRadialGradient(cx, cy, 24, cx, cy, haloRadius);
      if (currentState === 'thinking') {
        halo.addColorStop(0, 'rgba(139, 92, 246, 0.34)');
        halo.addColorStop(0.55, 'rgba(34, 211, 238, 0.14)');
        halo.addColorStop(1, 'rgba(6, 9, 19, 0)');
      } else if (currentState === 'speaking') {
        halo.addColorStop(0, 'rgba(34, 211, 238, 0.4)');
        halo.addColorStop(0.5, 'rgba(167, 139, 250, 0.22)');
        halo.addColorStop(1, 'rgba(6, 9, 19, 0)');
      } else if (currentState === 'listening') {
        halo.addColorStop(0, 'rgba(6, 182, 212, 0.42)');
        halo.addColorStop(0.6, 'rgba(34, 211, 238, 0.15)');
        halo.addColorStop(1, 'rgba(6, 9, 19, 0)');
      } else {
        halo.addColorStop(0, 'rgba(34, 211, 238, 0.18)');
        halo.addColorStop(0.6, 'rgba(139, 92, 246, 0.08)');
        halo.addColorStop(1, 'rgba(6, 9, 19, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // Draw 3 harmonic wave rings
      const ringConfigs = [
        { baseR: 68, amp: currentState === 'idle' ? 2.5 : 8 + smoothedLevel * 18, freq: 5, color: 'rgba(34, 211, 238, 0.72)', width: 1.8, offset: 0 },
        { baseR: 77, amp: currentState === 'idle' ? 2 : 7 + smoothedLevel * 22, freq: 7, color: 'rgba(167, 139, 250, 0.55)', width: 1.4, offset: 1.8 },
        { baseR: 86, amp: currentState === 'idle' ? 1.5 : 5 + smoothedLevel * 14, freq: 3, color: 'rgba(56, 189, 248, 0.35)', width: 1.1, offset: 3.4 },
      ];

      for (const ring of ringConfigs) {
        ctx.beginPath();
        const points = 96;
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2;
          const wave =
            Math.sin(angle * ring.freq + phase * 2 + ring.offset) *
            Math.cos(angle * 2 - phase + ring.offset) *
            ring.amp;
          const r = ring.baseR + wave;
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.width;
        ctx.stroke();
      }

      if (currentState === 'thinking') {
        ctx.beginPath();
        ctx.arc(cx, cy, 100, phase * 1.4, phase * 1.4 + Math.PI * 0.65);
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      if (currentState === 'listening' || currentState === 'speaking') {
        const barCount = 36;
        for (let i = 0; i < barCount; i++) {
          const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
          const barEnergy =
            (0.25 + 0.75 * Math.abs(Math.sin(phase * 3 + i * 0.65))) *
            (0.35 + smoothedLevel * 1.4);
          const innerR = 94;
          const outerR = innerR + 4 + barEnergy * 14;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
          ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.75)' : 'rgba(167, 139, 250, 0.65)';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, []);

  const handleClick = () => {
    if (state === 'speaking') {
      onStopSpeaking();
    } else {
      onToggleListen();
    }
  };

  const effectiveMood: NovaMood =
    state === 'thinking'
      ? 'thoughtful'
      : state === 'listening'
      ? 'curious'
      : mood;

  const stateLabel =
    state === 'listening'
      ? 'Listening'
      : state === 'thinking'
      ? 'Thinking'
      : state === 'speaking'
      ? MOOD_CAPTION[effectiveMood]
      : 'Ready, Sir';

  const actionHint =
    state === 'listening'
      ? 'Tap to stop listening'
      : state === 'speaking'
      ? 'Tap to interrupt'
      : state === 'thinking'
      ? 'Forming a reply...'
      : `${MOOD_CAPTION[effectiveMood]} · Tap face to speak`;

  // Mouth animation geometry driven by live audioLevel & mood
  const mouthOpen =
    state === 'speaking'
      ? 3 + Math.min(11, audioLevel * 18)
      : state === 'listening'
      ? 1.5 + Math.min(4, audioLevel * 6)
      : 0;

  const smileCurve =
    effectiveMood === 'amused' || effectiveMood === 'excited'
      ? 9
      : effectiveMood === 'sassy'
      ? 5
      : effectiveMood === 'thoughtful'
      ? 1
      : 6;

  const eyeColor =
    state === 'speaking'
      ? '#c4b5fd'
      : state === 'listening'
      ? '#67e8f9'
      : '#38bdf8';

  const headTilt =
    state === 'listening'
      ? -3 - audioLevel * 3
      : effectiveMood === 'sassy'
      ? 4
      : effectiveMood === 'thoughtful'
      ? -4
      : effectiveMood === 'amused'
      ? 2
      : 0;

  return (
    <div className="flex flex-col items-center justify-center select-none">
      <div className="relative flex items-center justify-center w-[280px] h-[280px]">
        <canvas
          ref={canvasRef}
          className="w-[280px] h-[280px] pointer-events-none"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={handleClick}
          disabled={state === 'thinking'}
          aria-label={actionHint}
          className={`group absolute flex flex-col items-center justify-center w-28 h-28 rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060913] ${
            state === 'listening'
              ? 'bg-cyan-500/20 border-cyan-400/70 shadow-[0_0_40px_rgba(34,211,238,0.35)] scale-105'
              : state === 'speaking'
              ? 'bg-violet-500/20 border-violet-400/70 shadow-[0_0_40px_rgba(139,92,246,0.35)]'
              : state === 'thinking'
              ? 'bg-slate-900/85 border-violet-400/45 cursor-wait'
              : 'bg-slate-900/85 border-white/15 hover:border-cyan-400/60 hover:bg-cyan-950/40 hover:scale-[1.03]'
          }`}
        >
          {/* Expressive Holographic Face SVG */}
          <svg
            viewBox="0 0 100 72"
            className="w-20 h-14 overflow-visible transition-transform duration-300"
            style={{ transform: `rotate(${headTilt}deg)` }}
            aria-hidden="true"
          >
            {/* Eyebrows for human expression */}
            <path
              d={
                effectiveMood === 'sassy'
                  ? 'M 22 18 Q 30 14 38 18'
                  : effectiveMood === 'thoughtful'
                  ? 'M 22 19 Q 30 16 38 19'
                  : effectiveMood === 'amused' || effectiveMood === 'excited'
                  ? 'M 22 16 Q 30 12 38 16'
                  : 'M 22 18 Q 30 16 38 18'
              }
              stroke={eyeColor}
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
              opacity="0.7"
            />
            <path
              d={
                effectiveMood === 'sassy'
                  ? 'M 62 14 Q 70 9 78 16'
                  : effectiveMood === 'thoughtful'
                  ? 'M 62 16 Q 70 12 78 16'
                  : effectiveMood === 'amused' || effectiveMood === 'excited'
                  ? 'M 62 16 Q 70 12 78 16'
                  : 'M 62 18 Q 70 16 78 18'
              }
              stroke={eyeColor}
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
              opacity="0.7"
            />

            {/* Left & Right Eyes with blinking, happy squint, and gaze */}
            <g
              className="transition-transform duration-300"
              style={{ transform: `translate(${gazeOffset.x}px, ${gazeOffset.y}px)` }}
            >
              {isBlinking ? (
                <>
                  <path d="M 22 31 Q 30 33 38 31" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" fill="none" />
                  <path d="M 62 31 Q 70 33 78 31" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" fill="none" />
                </>
              ) : effectiveMood === 'amused' && state === 'speaking' ? (
                <>
                  {/* Happy laughing crescent eyes */}
                  <path d="M 22 33 Q 30 23 38 33" stroke={eyeColor} strokeWidth="3.2" strokeLinecap="round" fill="none" />
                  <path d="M 62 33 Q 70 23 78 33" stroke={eyeColor} strokeWidth="3.2" strokeLinecap="round" fill="none" />
                </>
              ) : effectiveMood === 'sassy' ? (
                <>
                  {/* Left eye normal, right eye sly squint */}
                  <ellipse cx="30" cy="30" rx="6.5" ry="7.5" fill={eyeColor} />
                  <circle cx="32" cy="28" r="2.2" fill="#060913" opacity="0.65" />
                  <path d="M 62 31 Q 70 26 78 31" stroke={eyeColor} strokeWidth="3.2" strokeLinecap="round" fill="none" />
                </>
              ) : (
                <>
                  <ellipse
                    cx="30"
                    cy="30"
                    rx={effectiveMood === 'curious' ? 7 : 6.4}
                    ry={effectiveMood === 'curious' ? 8.5 : effectiveMood === 'thoughtful' ? 6 : 7.5}
                    fill={eyeColor}
                  />
                  <ellipse
                    cx="70"
                    cy="30"
                    rx={effectiveMood === 'curious' ? 7 : 6.4}
                    ry={effectiveMood === 'curious' ? 8.5 : effectiveMood === 'thoughtful' ? 6 : 7.5}
                    fill={eyeColor}
                  />
                  {/* Subtle iris catchlight */}
                  <circle cx="32" cy="27.5" r="2" fill="#ffffff" opacity="0.85" />
                  <circle cx="72" cy="27.5" r="2" fill="#ffffff" opacity="0.85" />
                </>
              )}
            </g>

            {/* Expressive Mouth (smiling curve when idle, lip-sync aperture when speaking) */}
            {state === 'speaking' && mouthOpen > 2 ? (
              <path
                d={`M 36 50 Q 50 ${50 + smileCurve + mouthOpen} 64 50 Q 50 ${50 - mouthOpen * 0.45} 36 50 Z`}
                fill="rgba(34, 211, 238, 0.25)"
                stroke={eyeColor}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d={
                  effectiveMood === 'sassy'
                    ? 'M 38 51 Q 53 56 64 47'
                    : `M 37 49 Q 50 ${49 + smileCurve} 63 49`
                }
                stroke={eyeColor}
                strokeWidth="2.6"
                strokeLinecap="round"
                fill="none"
              />
            )}
          </svg>

          <span className="mt-0.5 text-[11px] font-medium tracking-wide text-slate-200 truncate max-w-[96px]">
            {stateLabel}
          </span>
        </button>
      </div>

      <p className="text-xs text-slate-400 mt-1">{actionHint}</p>
    </div>
  );
}
