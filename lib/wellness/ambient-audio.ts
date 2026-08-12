/**
 * Ambient Audio Synthesizer Engine for Zen Space
 * Uses Web Audio API to procedurally generate soothing natural soundscapes & chimes.
 */

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private currentTrackId: string | null = null;
  private mainGain: GainNode | null = null;
  private activeNodes: (AudioNode | number)[] = [];
  private volume: number = 0.4;
  private lfoTimer: number | null = null;

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.mainGain && this.ctx) {
      this.mainGain.gain.setTargetAtTime(this.volume * 0.3, this.ctx.currentTime, 0.1);
    }
  }

  public getPlayingTrackId(): string | null {
    return this.currentTrackId;
  }

  public stopCurrentSound() {
    if (this.lfoTimer) {
      window.clearInterval(this.lfoTimer);
      this.lfoTimer = null;
    }

    if (this.mainGain && this.ctx) {
      try {
        this.mainGain.gain.setTargetAtTime(0.001, this.ctx.currentTime, 0.2);
      } catch {
        /* ignore */
      }
    }

    setTimeout(() => {
      this.activeNodes.forEach((node) => {
        try {
          if (typeof node !== "number" && "stop" in node && typeof (node as any).stop === "function") {
            (node as any).stop();
          }
          if (typeof node !== "number" && "disconnect" in node) {
            node.disconnect();
          }
        } catch {
          /* ignore */
        }
      });
      this.activeNodes = [];
      this.currentTrackId = null;
    }, 250);
  }

  public playTrack(trackId: string) {
    this.initCtx();
    if (!this.ctx) return;

    if (this.currentTrackId === trackId) {
      this.stopCurrentSound();
      return;
    }

    this.stopCurrentSound();

    setTimeout(() => {
      if (!this.ctx) return;
      this.currentTrackId = trackId;

      this.mainGain = this.ctx.createGain();
      this.mainGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      this.mainGain.gain.setTargetAtTime(this.volume * 0.3, this.ctx.currentTime, 0.3);
      this.mainGain.connect(this.ctx.destination);

      switch (trackId) {
        case "rain":
          this.createRainSound();
          break;
        case "waves":
          this.createWavesSound();
          break;
        case "bamboo":
          this.createBambooChimeSound();
          break;
        case "singing-bowl":
          this.createSingingBowlSound();
          break;
        case "forest":
          this.createForestBreezeSound();
          break;
        default:
          this.createRainSound();
      }
    }, 300);
  }

  private createNoiseBuffer(duration = 3): AudioBuffer | null {
    if (!this.ctx) return null;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // 1. Soft Rain Soundscape
  private createRainSound() {
    if (!this.ctx || !this.mainGain) return;
    const buffer = this.createNoiseBuffer(4);
    if (!buffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(650, this.ctx.currentTime);

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.setValueAtTime(150, this.ctx.currentTime);

    noise.connect(lowpass);
    lowpass.connect(highpass);
    highpass.connect(this.mainGain);
    noise.start();

    this.activeNodes.push(noise, lowpass, highpass);
  }

  // 2. Ocean Waves Soundscape (Rolling LFO)
  private createWavesSound() {
    if (!this.ctx || !this.mainGain) return;
    const buffer = this.createNoiseBuffer(5);
    if (!buffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(250, this.ctx.currentTime);

    const waveGain = this.ctx.createGain();
    waveGain.gain.setValueAtTime(0.2, this.ctx.currentTime);

    noise.connect(filter);
    filter.connect(waveGain);
    waveGain.connect(this.mainGain);
    noise.start();

    let time = 0;
    this.lfoTimer = window.setInterval(() => {
      if (!this.ctx) return;
      time += 0.1;
      const waveCycle = (Math.sin(time * 0.8) + 1) / 2; // 0 to 1
      const freq = 200 + waveCycle * 500;
      const gainVal = 0.1 + waveCycle * 0.45;
      filter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.2);
      waveGain.gain.setTargetAtTime(gainVal, this.ctx.currentTime, 0.2);
    }, 100);

    this.activeNodes.push(noise, filter, waveGain);
  }

  // 3. Bamboo Water & Wind Chime Soundscape
  private createBambooChimeSound() {
    if (!this.ctx || !this.mainGain) return;
    const buffer = this.createNoiseBuffer(3);
    if (!buffer) return;

    const stream = this.ctx.createBufferSource();
    stream.buffer = buffer;
    stream.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(500, this.ctx.currentTime);
    filter.Q.setValueAtTime(1.5, this.ctx.currentTime);

    stream.connect(filter);
    filter.connect(this.mainGain);
    stream.start();

    // Occasional wind chime tones
    const chimeFreqs = [528, 639, 741, 852, 963, 1056];
    this.lfoTimer = window.setInterval(() => {
      if (!this.ctx || !this.mainGain || Math.random() > 0.45) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const freq = chimeFreqs[Math.floor(Math.random() * chimeFreqs.length)];
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, this.ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 2.5);

      osc.connect(gain);
      gain.connect(this.mainGain);
      osc.start();
      osc.stop(this.ctx.currentTime + 2.6);
    }, 1800);

    this.activeNodes.push(stream, filter);
  }

  // 4. Tibetan Singing Bowl Resonant Ambient
  private createSingingBowlSound() {
    if (!this.ctx || !this.mainGain) return;
    const freqs = [216, 432, 648];

    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.mainGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      const baseGain = 0.2 / (idx + 1);
      gain.gain.setValueAtTime(baseGain, this.ctx.currentTime);

      osc.connect(gain);
      gain.connect(this.mainGain);
      osc.start();
      this.activeNodes.push(osc, gain);
    });

    let phase = 0;
    this.lfoTimer = window.setInterval(() => {
      if (!this.ctx || !this.mainGain) return;
      phase += 0.08;
      const shimmer = 0.25 + Math.sin(phase) * 0.1;
      this.mainGain.gain.setTargetAtTime(shimmer * this.volume * 0.3, this.ctx.currentTime, 0.1);
    }, 100);
  }

  // 5. Pine Forest Breeze Soundscape
  private createForestBreezeSound() {
    if (!this.ctx || !this.mainGain) return;
    const buffer = this.createNoiseBuffer(5);
    if (!buffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(320, this.ctx.currentTime);
    bandpass.Q.setValueAtTime(0.8, this.ctx.currentTime);

    noise.connect(bandpass);
    bandpass.connect(this.mainGain);
    noise.start();

    let angle = 0;
    this.lfoTimer = window.setInterval(() => {
      if (!this.ctx) return;
      angle += 0.05;
      const sweep = 250 + Math.sin(angle) * 150;
      bandpass.frequency.setTargetAtTime(sweep, this.ctx.currentTime, 0.3);
    }, 150);

    this.activeNodes.push(noise, bandpass);
  }

  // Soft Peaceful Breathwork Bell/Chime
  public playPhaseChime() {
    this.initCtx();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(432, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(528, this.ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, this.ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 1.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 1.3);
  }
}

export const ambientAudioEngine = new AmbientSoundEngine();
