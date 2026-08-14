/**
 * Authentic Mokugyo (Wooden Fish) & Temple Bell Acoustic Synthesis Engine
 *
 * Utilizes Web Audio API physical modeling to synthesize realistic wooden temple block percussion:
 * 1. Mallet impact click transient (micro-noise burst & fast high-mid transient)
 * 2. Helmholtz hollow cavity resonance (tuned bandpass resonance ~480-680Hz with Q factor)
 * 3. Wood body modal overtones (natural inharmonic vibrational modes of seasoned hardwood)
 * 4. Micro pitch & velocity humanization on repeated strikes
 */

export type MokugyoTone = "warm" | "zen" | "crisp" | "bowl";

export interface MokugyoToneConfig {
  id: MokugyoTone;
  name: string;
  desc: string;
  baseFreq: number;
  qFactor: number;
  decayTime: number;
  overtones: number[];
  bodyThump: number;
}

export const MOKUGYO_TONES: Record<MokugyoTone, MokugyoToneConfig> = {
  warm: {
    id: "warm",
    name: "Mõ Gỗ Trầm Ấm",
    desc: "Âm sắc gỗ mít già trầm ấm, dày dặn và ngân vang tự nhiên",
    baseFreq: 490,
    qFactor: 16,
    decayTime: 0.22,
    overtones: [1.38, 2.22, 3.45],
    bodyThump: 140,
  },
  zen: {
    id: "zen",
    name: "Mõ Thiền Tịnh Tông",
    desc: "Âm mộc chuẩn mực tại các thiền viện truyền thống",
    baseFreq: 570,
    qFactor: 19,
    decayTime: 0.19,
    overtones: [1.42, 2.31, 3.6],
    bodyThump: 160,
  },
  crisp: {
    id: "crisp",
    name: "Mõ Gỗ Thanh Tao",
    desc: "Âm thanh trong trẻo, đanh nhẹ, định tâm rõ ràng",
    baseFreq: 660,
    qFactor: 22,
    decayTime: 0.16,
    overtones: [1.45, 2.4, 3.8],
    bodyThump: 180,
  },
  bowl: {
    id: "bowl",
    name: "Chuông Bát Tây Tạng (432Hz)",
    desc: "Tần số chuông đồng ngân dài thanh tịnh xoa dịu tâm trí",
    baseFreq: 432,
    qFactor: 45,
    decayTime: 3.2,
    overtones: [2.01, 2.76, 4.02],
    bodyThump: 216,
  },
};

class MokugyoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume: number = 0.8;
  private currentTone: MokugyoTone = "zen";
  private autoTimer: number | null = null;
  private onAutoTickCallback: (() => void) | null = null;

  private initContext() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setTone(tone: MokugyoTone) {
    this.currentTone = tone;
  }

  public getTone(): MokugyoTone {
    return this.currentTone;
  }

  /**
   * Strike the Wooden Fish (Mõ Gỗ) with authentic physical acoustic modeling
   * @param customTone optional tone override
   * @param strikeVelocity 0.0 to 1.0 (mallet force)
   */
  public strike(customTone?: MokugyoTone, strikeVelocity: number = 0.95): void {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const toneKey = customTone || this.currentTone;
    const cfg = MOKUGYO_TONES[toneKey];
    const now = this.ctx.currentTime;
    const vel = Math.max(0.2, Math.min(1.2, strikeVelocity));

    // Subtle pitch jitter (+/- 1.5%) to simulate hand strike location variance
    const jitter = (Math.random() - 0.5) * 0.03;
    const baseFreq = cfg.baseFreq * (1 + jitter);

    if (toneKey === "bowl") {
      this.synthesizeSingingBowl(now, baseFreq, vel);
      return;
    }

    this.synthesizeMokugyoPercussion(now, baseFreq, cfg, vel);
  }

  private synthesizeMokugyoPercussion(
    now: number,
    baseFreq: number,
    cfg: MokugyoToneConfig,
    vel: number
  ) {
    if (!this.ctx || !this.masterGain) return;

    // 1. Primary Cavity Resonance (Helmholtz hollow core)
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();

    // Subtle initial pitch drop on impact (springiness of hollow wood cavity)
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(baseFreq * 1.08, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.02);

    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.linearRampToValueAtTime(0.9 * vel, now + 0.003); // Fast attack 3ms
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + cfg.decayTime);

    osc1.connect(gain1);
    gain1.connect(this.masterGain);
    osc1.start(now);
    osc1.stop(now + cfg.decayTime + 0.05);

    // 2. Woody Body Low Thump (The heavy dense heartwood)
    const oscThump = this.ctx.createOscillator();
    const gainThump = this.ctx.createGain();
    oscThump.type = "triangle";
    oscThump.frequency.setValueAtTime(cfg.bodyThump, now);
    oscThump.frequency.exponentialRampToValueAtTime(cfg.bodyThump * 0.7, now + 0.06);

    gainThump.gain.setValueAtTime(0.5 * vel, now);
    gainThump.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

    oscThump.connect(gainThump);
    gainThump.connect(this.masterGain);
    oscThump.start(now);
    oscThump.stop(now + 0.09);

    // 3. Wood Inharmonic Overtones (The characteristic crisp 'cốc' wooden slit timbre)
    cfg.overtones.forEach((ratio, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const overtoneOsc = this.ctx.createOscillator();
      const overtoneGain = this.ctx.createGain();

      overtoneOsc.type = idx % 2 === 0 ? "sine" : "triangle";
      overtoneOsc.frequency.setValueAtTime(baseFreq * ratio, now);

      const overtoneDecay = cfg.decayTime * (0.45 / (idx + 1));
      const overtoneAmp = (0.28 / (idx + 1)) * vel;

      overtoneGain.gain.setValueAtTime(overtoneAmp, now);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + overtoneDecay);

      overtoneOsc.connect(overtoneGain);
      overtoneGain.connect(this.masterGain);
      overtoneOsc.start(now);
      overtoneOsc.stop(now + overtoneDecay + 0.02);
    });

    // 4. Mallet Stick Transient Click (High-frequency contact burst)
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.015); // 15ms noise burst
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.2));
    }

    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(baseFreq * 2.8, now);
    noiseFilter.Q.setValueAtTime(4.0, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.35 * vel, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noiseSource.start(now);
  }

  private synthesizeSingingBowl(now: number, baseFreq: number, vel: number) {
    if (!this.ctx || !this.masterGain) return;

    // Rich harmonic multi-sine Tibetan singing bowl
    const harmonics = [
      { ratio: 1.0, amp: 0.7, decay: 3.5 },
      { ratio: 2.01, amp: 0.45, decay: 2.8 },
      { ratio: 2.76, amp: 0.35, decay: 2.2 },
      { ratio: 4.04, amp: 0.18, decay: 1.5 },
      { ratio: 5.42, amp: 0.09, decay: 0.9 },
    ];

    harmonics.forEach(({ ratio, amp, decay }) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq * ratio, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp * vel, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + decay + 0.1);
    });
  }

  /**
   * Start rhythmic auto-strike loop (e.g. 1000ms, 2000ms)
   */
  public startAutoChant(intervalMs: number, onTick?: () => void) {
    this.stopAutoChant();
    if (onTick !== undefined) {
      this.onAutoTickCallback = onTick;
    }

    // Immediate first strike
    this.strike();
    if (this.onAutoTickCallback) this.onAutoTickCallback();

    this.autoTimer = window.setInterval(() => {
      this.strike();
      if (this.onAutoTickCallback) this.onAutoTickCallback();
    }, intervalMs);
  }

  public stopAutoChant() {
    if (this.autoTimer !== null) {
      window.clearInterval(this.autoTimer);
      this.autoTimer = null;
    }
  }

  public isAutoChanting(): boolean {
    return this.autoTimer !== null;
  }

  /**
   * Play deep, warm, soothing Buddhist temple bronze bell (Đại Hồng Chung) on round completion.
   * Gentle velvet decay, low harmonic resonance, absolutely no harsh treble.
   */
  public playCelebrationBell() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const baseFreq = 216; // 216Hz warm deep temple bronze tone

    // Warm Low-pass filter to eliminate any sharp/piercing high frequencies
    const bellFilter = this.ctx.createBiquadFilter();
    bellFilter.type = "lowpass";
    bellFilter.frequency.setValueAtTime(850, now);
    bellFilter.Q.setValueAtTime(1.0, now);
    bellFilter.connect(this.masterGain);

    // Warm, peaceful harmonic spectrum
    const harmonics = [
      { freq: baseFreq * 0.5, amp: 0.22, decay: 4.5 }, // 108Hz deep sub warmth
      { freq: baseFreq * 1.0, amp: 0.38, decay: 4.2 }, // 216Hz fundamental
      { freq: baseFreq * 1.98, amp: 0.16, decay: 3.2 }, // Soft overtone
      { freq: baseFreq * 2.76, amp: 0.08, decay: 2.4 }, // Gentle shimmer
      { freq: baseFreq * 3.85, amp: 0.03, decay: 1.5 }, // Distant air
    ];

    harmonics.forEach(({ freq, amp, decay }) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      // Gentle soft felt attack (80ms) to prevent any click or harsh transient
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp * 0.75, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(gain);
      gain.connect(bellFilter);
      osc.start(now);
      osc.stop(now + decay + 0.1);
    });
  }
}

export const mokugyoAudioEngine = new MokugyoAudioEngine();
