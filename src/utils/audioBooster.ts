export type BoostLevel = '1x' | '1.4x' | '2.0x';
export type EqPresetId = 'normal' | 'bass' | 'vocal' | 'classical';

export interface EqBandMeta {
  freq: number;
  label: string;
  type: BiquadFilterType;
}

export const EQ_BANDS: readonly EqBandMeta[] = [
  { freq: 60, label: '60Hz', type: 'lowshelf' },
  { freq: 230, label: '230Hz', type: 'peaking' },
  { freq: 910, label: '910Hz', type: 'peaking' },
  { freq: 3600, label: '3.6k', type: 'peaking' },
  { freq: 14000, label: '14k', type: 'highshelf' },
] as const;

export const EQ_PRESETS: Record<
  EqPresetId,
  {
    id: EqPresetId;
    label: string;
    shortLabel: string;
    gains: [number, number, number, number, number];
  }
> = {
  normal: {
    id: 'normal',
    label: 'Normal',
    shortLabel: 'Normal',
    gains: [0, 0, 0, 0, 0],
  },
  bass: {
    id: 'bass',
    label: 'Bass Boost',
    shortLabel: 'Bass Boost',
    gains: [8, 5, 1, 2, 3],
  },
  vocal: {
    id: 'vocal',
    label: 'Vocal Clear',
    shortLabel: 'Vocal Clear',
    gains: [-3, 1, 6, 5, 2],
  },
  classical: {
    id: 'classical',
    label: 'Classical/Bhajan',
    shortLabel: 'Classical',
    gains: [3, 2, 4, 3, 5],
  },
};

interface BoostPipeline {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  eqFilters: BiquadFilterNode[];
  gain: GainNode;
  compressor: DynamicsCompressorNode;
}

const pipelineMap = new WeakMap<HTMLMediaElement, BoostPipeline>();
const BOOST_STORAGE_KEY = 'playvibe_sound_boost_level';
const BOOST_PERCENT_STORAGE_KEY = 'playvibe_sound_boost_percent';
const EQ_STORAGE_KEY = 'playvibe_eq_preset';

export const BOOST_GAIN_VALUES: Record<BoostLevel, number> = {
  '1x': 1.0,
  '1.4x': 1.35,
  '2.0x': 2.0,
};

export function loadBoostLevel(): BoostLevel {
  try {
    const raw = localStorage.getItem(BOOST_STORAGE_KEY);
    if (raw === '1x' || raw === '1.4x' || raw === '2.0x') return raw;
  } catch {
    // ignore
  }
  return '1.4x';
}

export function saveBoostLevel(level: BoostLevel): void {
  try {
    localStorage.setItem(BOOST_STORAGE_KEY, level);
  } catch {
    // ignore
  }
}

export function loadBoostPercent(): number {
  try {
    const raw = localStorage.getItem(BOOST_PERCENT_STORAGE_KEY);
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0 && n <= 200) {
        return Math.round(n);
      }
    }
  } catch {
    // ignore
  }
  const lvl = loadBoostLevel();
  return Math.round((BOOST_GAIN_VALUES[lvl] ?? 1.0) * 100);
}

export function saveBoostPercent(percent: number): void {
  try {
    const clamped = Math.max(0, Math.min(200, Math.round(percent)));
    localStorage.setItem(BOOST_PERCENT_STORAGE_KEY, String(clamped));
  } catch {
    // ignore
  }
}

export function loadEqPreset(): EqPresetId {
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY);
    if (raw === 'normal' || raw === 'bass' || raw === 'vocal' || raw === 'classical') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'normal';
}

export function saveEqPreset(preset: EqPresetId): void {
  try {
    localStorage.setItem(EQ_STORAGE_KEY, preset);
  } catch {
    // ignore
  }
}

function isWebAudioSafeSource(mediaEl: HTMLMediaElement): boolean {
  const src = mediaEl.currentSrc || mediaEl.src || '';
  if (!src) return false;
  if (src.startsWith('blob:') || src.startsWith('data:')) return true;
  if (typeof window !== 'undefined') {
    try {
      const parsed = new URL(src, window.location.href);
      if (parsed.origin === window.location.origin) return true;
    } catch {
      return false;
    }
  }
  return mediaEl.crossOrigin === 'anonymous';
}

export function applyAudioBoost(
  mediaEl: HTMLMediaElement | null,
  level: BoostLevel,
  eqPreset?: EqPresetId
): boolean {
  const pct = Math.round((BOOST_GAIN_VALUES[level] ?? 1.35) * 100);
  return applyAudioGainPercent(mediaEl, pct, eqPreset);
}

export function applyAudioGainPercent(
  mediaEl: HTMLMediaElement | null,
  percent: number,
  eqPreset?: EqPresetId
): boolean {
  if (!mediaEl || typeof window === 'undefined') return false;
  const clampedPct = Math.max(0, Math.min(200, percent));
  // Native volume handles 0..100% smoothly on all media elements (including cross-origin)
  try {
    mediaEl.volume = clampedPct <= 100 ? clampedPct / 100 : 1.0;
  } catch {
    // ignore read-only volume errors on some iOS browsers
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return false;

  // When <= 100%, mediaEl.volume already attenuates; keep Web Audio gain at 1.0 so there is no double attenuation
  const targetGain = clampedPct > 100 ? clampedPct / 100 : 1.0;
  const resolvedPreset = eqPreset || loadEqPreset();
  const targetGains = EQ_PRESETS[resolvedPreset]?.gains || EQ_PRESETS.normal.gains;

  const existing = pipelineMap.get(mediaEl);
  if (existing) {
    try {
      if (existing.ctx.state === 'suspended') {
        void existing.ctx.resume().catch(() => {});
      }
      existing.gain.gain.setTargetAtTime(targetGain, existing.ctx.currentTime, 0.04);
      existing.eqFilters.forEach((filter, idx) => {
        filter.gain.setTargetAtTime(targetGains[idx] ?? 0, existing.ctx.currentTime, 0.04);
      });
      return true;
    } catch {
      return false;
    }
  }

  // Guard against muting cross-origin streams that do not send CORS headers
  if (!isWebAudioSafeSource(mediaEl)) {
    return false;
  }

  try {
    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(mediaEl);

    const eqFilters = EQ_BANDS.map((band, idx) => {
      const filter = ctx.createBiquadFilter();
      filter.type = band.type;
      filter.frequency.setValueAtTime(band.freq, ctx.currentTime);
      if (band.type === 'peaking') {
        filter.Q.setValueAtTime(1.1, ctx.currentTime);
      }
      filter.gain.setValueAtTime(targetGains[idx] ?? 0, ctx.currentTime);
      return filter;
    });

    const gain = ctx.createGain();
    gain.gain.value = targetGain;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-8, ctx.currentTime);
    compressor.knee.setValueAtTime(12, ctx.currentTime);
    compressor.ratio.setValueAtTime(8, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.15, ctx.currentTime);

    let chainNode: AudioNode = source;
    eqFilters.forEach((filter) => {
      chainNode.connect(filter);
      chainNode = filter;
    });
    chainNode.connect(gain);
    gain.connect(compressor);
    compressor.connect(ctx.destination);

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    pipelineMap.set(mediaEl, { ctx, source, eqFilters, gain, compressor });
    return true;
  } catch {
    return false;
  }
}

export function applyAudioEqualizer(
  mediaEl: HTMLMediaElement | null,
  eqPreset: EqPresetId,
  boostLevel?: BoostLevel
): boolean {
  return applyAudioBoost(mediaEl, boostLevel || loadBoostLevel(), eqPreset);
}

export function resumeAudioBoostContext(mediaEl: HTMLMediaElement | null): void {
  if (!mediaEl) return;
  const existing = pipelineMap.get(mediaEl);
  if (existing && existing.ctx.state === 'suspended') {
    void existing.ctx.resume().catch(() => {});
  }
}
