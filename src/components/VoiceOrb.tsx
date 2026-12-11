import { useEffect, useRef } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import { VoiceState } from '../types/nova';

interface VoiceOrbProps {
  state: VoiceState;
  audioLevel: number;
  onToggleListen: () => void;
  onStopSpeaking: () => void;
}

export function VoiceOrb({ state, audioLevel, onToggleListen, onStopSpeaking }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const levelRef = useRef(audioLevel);

  stateRef.current = state;
  levelRef.current = audioLevel;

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

      // Thinking orbital arc
      if (currentState === 'thinking') {
        ctx.beginPath();
        ctx.arc(cx, cy, 100, phase * 1.4, phase * 1.4 + Math.PI * 0.65);
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Audio frequency bars around outer perimeter when listening or speaking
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

  const stateLabel =
    state === 'listening'
      ? 'Listening'
      : state === 'thinking'
      ? 'Processing'
      : state === 'speaking'
      ? 'Speaking'
      : 'Ready';

  const actionHint =
    state === 'listening'
      ? 'Tap to stop listening'
      : state === 'speaking'
      ? 'Tap to interrupt'
      : state === 'thinking'
      ? 'Generating response'
      : 'Tap orb to speak';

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
              ? 'bg-slate-900/80 border-violet-400/40 cursor-wait'
              : 'bg-slate-900/85 border-white/15 hover:border-cyan-400/60 hover:bg-cyan-950/40 hover:scale-[1.03]'
          }`}
        >
          {state === 'listening' ? (
            <Mic className="w-7 h-7 text-cyan-300 transition-transform group-hover:scale-110" />
          ) : state === 'speaking' ? (
            <Volume2 className="w-7 h-7 text-violet-300 transition-transform group-hover:scale-110" />
          ) : state === 'thinking' ? (
            <div className="w-6 h-6 rounded-full border-2 border-violet-300 border-t-transparent animate-spin" />
          ) : (
            <MicOff className="w-6 h-6 text-slate-300 group-hover:text-cyan-300 transition-colors" />
          )}
          <span className="mt-1.5 text-xs font-medium tracking-wide text-slate-200">
            {stateLabel}
          </span>
        </button>
      </div>

      <p className="text-xs text-slate-400 mt-1">{actionHint}</p>
    </div>
  );
}
