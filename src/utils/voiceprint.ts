import {
  OwnerVoiceProfile,
  VoiceLockStrictness,
  VoiceVerificationResult,
} from '../types/nova';

export interface AcousticFrame {
  bands: number[];
  pitchHz: number | null;
  centroidHz: number;
  rms: number;
}

const BAND_COUNT = 24;
const MIN_FREQ_HZ = 80;
const MAX_FREQ_HZ = 4200;

function computeRms(timeData: Float32Array): number {
  let sumSq = 0;
  for (let i = 0; i < timeData.length; i++) {
    sumSq += timeData[i] * timeData[i];
  }
  return Math.sqrt(sumSq / timeData.length);
}

function estimatePitchHz(timeData: Float32Array, sampleRate: number): number | null {
  const n = timeData.length;
  const minLag = Math.floor(sampleRate / 380); // max ~380 Hz
  const maxLag = Math.floor(sampleRate / 70);  // min ~70 Hz
  if (maxLag >= n / 2) return null;

  let bestLag = -1;
  let bestCorr = 0;
  let zeroLagEnergy = 0;

  for (let i = 0; i < n - maxLag; i++) {
    zeroLagEnergy += timeData[i] * timeData[i];
  }
  if (zeroLagEnergy < 0.001) return null;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    let energyLag = 0;
    for (let i = 0; i < n - maxLag; i++) {
      corr += timeData[i] * timeData[i + lag];
      energyLag += timeData[i + lag] * timeData[i + lag];
    }
    const norm = Math.sqrt(zeroLagEnergy * energyLag);
    const normalizedCorr = norm > 0 ? corr / norm : 0;
    if (normalizedCorr > bestCorr) {
      bestCorr = normalizedCorr;
      bestLag = lag;
    }
  }

  if (bestLag > 0 && bestCorr > 0.42) {
    return sampleRate / bestLag;
  }
  return null;
}

function l2Normalize(vec: number[]): number[] {
  let normSq = 0;
  for (let i = 0; i < vec.length; i++) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq);
  if (norm <= 1e-8) return vec.map(() => 0);
  return vec.map((v) => v / norm);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 1e-8 ? dot / denom : 0;
}

export function extractAcousticFrame(
  analyser: AnalyserNode,
  sampleRate: number,
  freqBuffer: Uint8Array<ArrayBuffer>,
  timeBuffer: Float32Array<ArrayBuffer>
): { frame: AcousticFrame | null; level: number } {
  analyser.getByteFrequencyData(freqBuffer);
  analyser.getFloatTimeDomainData(timeBuffer);

  const rms = computeRms(timeBuffer);
  const level = Math.min(1, rms * 8);

  // Only capture active voiced speech frames (ignore silence / ambient floor)
  if (rms < 0.014) {
    return { frame: null, level };
  }

  const binHz = sampleRate / analyser.fftSize;
  const bands = new Array<number>(BAND_COUNT).fill(0);
  const counts = new Array<number>(BAND_COUNT).fill(0);

  let weightedFreqSum = 0;
  let totalMag = 0;

  const logMin = Math.log(MIN_FREQ_HZ);
  const logMax = Math.log(MAX_FREQ_HZ);

  for (let bin = 1; bin < freqBuffer.length; bin++) {
    const freq = bin * binHz;
    if (freq < MIN_FREQ_HZ || freq > MAX_FREQ_HZ) continue;
    const mag = freqBuffer[bin] / 255;
    weightedFreqSum += freq * mag;
    totalMag += mag;

    const bandRatio = (Math.log(freq) - logMin) / (logMax - logMin);
    const bandIdx = Math.min(BAND_COUNT - 1, Math.max(0, Math.floor(bandRatio * BAND_COUNT)));
    bands[bandIdx] += mag;
    counts[bandIdx] += 1;
  }

  for (let i = 0; i < BAND_COUNT; i++) {
    if (counts[i] > 0) bands[i] /= counts[i];
  }

  const normalizedBands = l2Normalize(bands);
  const centroidHz = totalMag > 0.01 ? weightedFreqSum / totalMag : 800;
  const pitchHz = estimatePitchHz(timeBuffer, sampleRate);

  return {
    frame: {
      bands: normalizedBands,
      pitchHz,
      centroidHz,
      rms,
    },
    level,
  };
}

export function buildVoiceprintProfile(
  frames: AcousticFrame[],
  ownerName = 'Owner'
): OwnerVoiceProfile | null {
  if (frames.length < 8) return null;

  const avgBands = new Array<number>(BAND_COUNT).fill(0);
  const pitches: number[] = [];
  let centroidSum = 0;

  for (const f of frames) {
    for (let i = 0; i < BAND_COUNT; i++) {
      avgBands[i] += f.bands[i];
    }
    if (f.pitchHz !== null) pitches.push(f.pitchHz);
    centroidSum += f.centroidHz;
  }

  const normalized = l2Normalize(avgBands.map((v) => v / frames.length));

  // Median pitch is resilient to occasional octave spikes
  let avgPitchHz = 180;
  if (pitches.length > 0) {
    const sorted = [...pitches].sort((a, b) => a - b);
    avgPitchHz = sorted[Math.floor(sorted.length / 2)];
  }

  return {
    ownerName: ownerName.trim() || 'Owner',
    bandProfile: normalized,
    avgPitchHz: Math.round(avgPitchHz),
    centroidHz: Math.round(centroidSum / frames.length),
    sampleCount: frames.length,
    enrolledAt: Date.now(),
  };
}

export function verifyAgainstVoiceprint(
  enrolled: OwnerVoiceProfile,
  liveFrames: AcousticFrame[],
  strictness: VoiceLockStrictness
): VoiceVerificationResult {
  if (liveFrames.length < 4) {
    return {
      matched: false,
      score: 0,
      frameCount: liveFrames.length,
      reason: 'Could not verify voice characteristics clearly. Speak directly into the microphone.',
    };
  }

  const liveAvgBands = new Array<number>(BAND_COUNT).fill(0);
  const pitches: number[] = [];
  let centroidSum = 0;

  for (const f of liveFrames) {
    for (let i = 0; i < BAND_COUNT; i++) {
      liveAvgBands[i] += f.bands[i];
    }
    if (f.pitchHz !== null) pitches.push(f.pitchHz);
    centroidSum += f.centroidHz;
  }

  const liveNorm = l2Normalize(liveAvgBands.map((v) => v / liveFrames.length));
  const spectralSim = cosineSimilarity(enrolled.bandProfile, liveNorm);

  let pitchScore = 0.78;
  if (pitches.length > 0 && enrolled.avgPitchHz > 0) {
    const sorted = [...pitches].sort((a, b) => a - b);
    const liveMedianPitch = sorted[Math.floor(sorted.length / 2)];
    const pitchDiff = Math.abs(liveMedianPitch - enrolled.avgPitchHz);
    pitchScore = Math.exp(-Math.pow(pitchDiff / 70, 2));
  }

  const liveCentroid = centroidSum / liveFrames.length;
  const centroidDiff = Math.abs(liveCentroid - enrolled.centroidHz);
  const centroidScore = Math.exp(-Math.pow(centroidDiff / 650, 2));

  const combined = 0.68 * spectralSim + 0.22 * pitchScore + 0.10 * centroidScore;
  const scorePct = Math.round(Math.max(0, Math.min(1, combined)) * 100);

  const threshold =
    strictness === 'strict' ? 86 : strictness === 'relaxed' ? 72 : 80;

  const matched = scorePct >= threshold;

  return {
    matched,
    score: scorePct,
    frameCount: liveFrames.length,
    reason: matched
      ? `Owner voice verified (${scorePct}% match)`
      : `Unrecognized voice (${scorePct}% match, needs ${threshold}%+). Access denied.`,
  };
}
