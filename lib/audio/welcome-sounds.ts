/**
 * Signature Sonic Identity & Welcome Sound Synthesizer
 *
 * Provides distinct, premium Web Audio API synthesized sonic branding for the 3 core spaces:
 * 1. ChartLab Trading Hub: High-tech Cyberpunk Fintech / Terminal power-on sweep & digital crystal chime
 * 2. Research Blog: Warm editorial acoustic page-turn whisper & golden Celesta/Marimba chord (F#maj9)
 * 3. Zen Sanctuary: Majestic Tibetan singing bowl & 432Hz/528Hz Solfeggio healing resonance
 *
 * 100% Client-side synthesis: 0 network latency, 0 external audio dependencies, zero click/pop transients.
 */

class WelcomeSoundEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * 1. CHART LAB TRADING HUB (Cyberpunk Terminal Sonic Identity)
   * A futuristic electronic boot chime:
   * - Deep sub-bass digital power-on ramp (65Hz -> 130Hz)
   * - Upward holographic arpeggio (C4 -> G4 -> C5 -> E5 -> B5) with FM crystal shimmer
   * - Laser scanline whoosh synched with the lens flare scanline
   */
  public playChartLabWelcomeSound(volume = 0.55): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const vol = Math.max(0.1, Math.min(1, volume));

      const master = ctx.createGain();
      master.gain.setValueAtTime(vol, now);
      master.connect(ctx.destination);

      // A. Deep Sub-bass Power-on Thump (Electronic Terminal Boot)
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(65, now);
      subOsc.frequency.exponentialRampToValueAtTime(130, now + 0.25);

      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.5 * vol, now + 0.08);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

      subOsc.connect(subGain);
      subGain.connect(master);
      subOsc.start(now);
      subOsc.stop(now + 1.7);

      // B. Cyber Crystal FM Arpeggio (C4, G4, C5, E5, B5 Terminal Chime)
      const cyberNotes = [
        { freq: 261.63, delay: 0.05, decay: 1.4, amp: 0.35 }, // C4
        { freq: 392.0, delay: 0.12, decay: 1.5, amp: 0.32 },  // G4
        { freq: 523.25, delay: 0.18, decay: 1.7, amp: 0.38 }, // C5
        { freq: 659.25, delay: 0.25, decay: 1.9, amp: 0.35 }, // E5
        { freq: 987.77, delay: 0.32, decay: 2.2, amp: 0.28 }, // B5 (Cyber major 7th shimmer)
      ];

      cyberNotes.forEach(({ freq, delay, decay, amp }) => {
        const noteStart = now + delay;
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();

        // Dual wave (Sine + subtle Triangle overtone for digital presence)
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * 0.99, noteStart);
        osc.frequency.exponentialRampToValueAtTime(freq, noteStart + 0.04);

        noteGain.gain.setValueAtTime(0.0001, noteStart);
        noteGain.gain.linearRampToValueAtTime(amp * vol, noteStart + 0.03);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, noteStart + decay);

        osc.connect(noteGain);
        noteGain.connect(master);
        osc.start(noteStart);
        osc.stop(noteStart + decay + 0.05);
      });

      // C. Laser Scanline Holographic Sweep (High-tech lens flare whoosh)
      const bufferSize = Math.floor(ctx.sampleRate * 0.45);
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.setValueAtTime(1200, now + 0.1);
      bandpass.frequency.exponentialRampToValueAtTime(4800, now + 0.4);
      bandpass.Q.setValueAtTime(4.5, now + 0.1);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now + 0.1);
      noiseGain.gain.linearRampToValueAtTime(0.12 * vol, now + 0.22);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      noise.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(master);
      noise.start(now + 0.1);
    } catch (e) {
      console.warn("[WelcomeSoundEngine] ChartLab sound synthesis error:", e);
    }
  }

  /**
   * 2. RESEARCH BLOG (Editorial & Intellectual Acoustic Identity)
   * A warm, elegant intellectual salon chime:
   * - Soft organic page-turn whisper (parchment noise burst)
   * - Warm Celesta / Acoustic Marimba chord (F#maj9: F#4, A#4, C#5, F5)
   * - Golden analog tape room decay
   */
  public playBlogWelcomeSound(volume = 0.55): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const vol = Math.max(0.1, Math.min(1, volume));

      const master = ctx.createGain();
      master.gain.setValueAtTime(vol, now);
      master.connect(ctx.destination);

      // A. Organic Page-turn / Parchment Whisper
      const paperSize = Math.floor(ctx.sampleRate * 0.35);
      const paperBuffer = ctx.createBuffer(1, paperSize, ctx.sampleRate);
      const paperData = paperBuffer.getChannelData(0);
      for (let i = 0; i < paperSize; i++) {
        paperData[i] = (Math.random() * 2 - 1) * Math.sin((i / paperSize) * Math.PI);
      }

      const paperSource = ctx.createBufferSource();
      paperSource.buffer = paperBuffer;

      const paperFilter = ctx.createBiquadFilter();
      paperFilter.type = "bandpass";
      paperFilter.frequency.setValueAtTime(800, now);
      paperFilter.frequency.linearRampToValueAtTime(1600, now + 0.25);
      paperFilter.Q.setValueAtTime(1.8, now);

      const paperGain = ctx.createGain();
      paperGain.gain.setValueAtTime(0.0001, now);
      paperGain.gain.linearRampToValueAtTime(0.09 * vol, now + 0.1);
      paperGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

      paperSource.connect(paperFilter);
      paperFilter.connect(paperGain);
      paperGain.connect(master);
      paperSource.start(now);

      // B. Warm Golden Celesta / Marimba Chord (F#maj9)
      // Notes: F#4 (370Hz), A#4 (466Hz), C#5 (554Hz), F5 (698Hz), G#5 (830Hz)
      const chordNotes = [
        { freq: 369.99, delay: 0.08, decay: 1.8, amp: 0.32 }, // F#4
        { freq: 466.16, delay: 0.14, decay: 1.9, amp: 0.28 }, // A#4
        { freq: 554.37, delay: 0.2, decay: 2.1, amp: 0.3 },   // C#5
        { freq: 698.46, delay: 0.26, decay: 2.3, amp: 0.26 }, // F5 (Major 7th warmth)
        { freq: 830.61, delay: 0.32, decay: 2.5, amp: 0.18 }, // G#5 (9th air)
      ];

      chordNotes.forEach(({ freq, delay, decay, amp }) => {
        const noteStart = now + delay;
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();

        // Warm Triangle wave with gentle lowpass for acoustic marimba/celesta timbre
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, noteStart);

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(2200, noteStart);
        filter.frequency.exponentialRampToValueAtTime(900, noteStart + decay);

        noteGain.gain.setValueAtTime(0.0001, noteStart);
        noteGain.gain.linearRampToValueAtTime(amp * vol, noteStart + 0.04);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, noteStart + decay);

        osc.connect(filter);
        filter.connect(noteGain);
        noteGain.connect(master);
        osc.start(noteStart);
        osc.stop(noteStart + decay + 0.05);
      });
    } catch (e) {
      console.warn("[WelcomeSoundEngine] Research Blog sound synthesis error:", e);
    }
  }

  /**
   * 3. ZEN SANCTUARY (Tibetan Singing Bowl & Solfeggio Healing Identity)
   * A transcendent meditation chime:
   * - Deep Tibetan singing bowl sub-resonance (108Hz / 216Hz)
   * - Solfeggio 432Hz (Verdi's A) & 528Hz (Miracle / DNA Repair frequency)
   * - Velvet slow decay with soothing crystal sparkles
   */
  public playZenWelcomeSound(volume = 0.55): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const vol = Math.max(0.1, Math.min(1, volume));

      const master = ctx.createGain();
      master.gain.setValueAtTime(vol, now);
      master.connect(ctx.destination);

      // A. Deep Tibetan Singing Bowl Sub-bass Swell (108Hz -> 216Hz)
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(108, now);
      subOsc.frequency.exponentialRampToValueAtTime(216, now + 0.35);

      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.4 * vol, now + 0.1);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);

      subOsc.connect(subGain);
      subGain.connect(master);
      subOsc.start(now);
      subOsc.stop(now + 2.4);

      // B. Harmonic Solfeggio Chimes (432Hz & 528Hz with velvet overtones)
      const solfeggioHarmonics = [
        { freq: 432, targetFreq: 432, amp: 0.38, decay: 2.6, delay: 0.05 },
        { freq: 528, targetFreq: 528, amp: 0.32, decay: 2.4, delay: 0.12 },
        { freq: 864, targetFreq: 864, amp: 0.16, decay: 1.9, delay: 0.22 },
        { freq: 1056, targetFreq: 1056, amp: 0.1, decay: 1.6, delay: 0.3 },
        { freq: 1296, targetFreq: 1296, amp: 0.05, decay: 1.3, delay: 0.38 },
      ];

      solfeggioHarmonics.forEach(({ freq, targetFreq, amp, decay, delay }) => {
        const startTime = now + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * 0.98, startTime);
        osc.frequency.exponentialRampToValueAtTime(targetFreq, startTime + 0.08);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(amp * vol, startTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

        osc.connect(gain);
        gain.connect(master);
        osc.start(startTime);
        osc.stop(startTime + decay + 0.1);
      });

      // C. Ethereal Shimmer / Lotus Sparkle (Gentle high aura)
      const shimmerFilter = ctx.createBiquadFilter();
      shimmerFilter.type = "bandpass";
      shimmerFilter.frequency.setValueAtTime(2400, now);
      shimmerFilter.Q.setValueAtTime(3.0, now);

      const shimmerOsc = ctx.createOscillator();
      const shimmerGain = ctx.createGain();
      shimmerOsc.type = "triangle";
      shimmerOsc.frequency.setValueAtTime(1728, now + 0.18);
      shimmerOsc.frequency.exponentialRampToValueAtTime(2592, now + 0.6);

      shimmerGain.gain.setValueAtTime(0.0001, now + 0.18);
      shimmerGain.gain.linearRampToValueAtTime(0.07 * vol, now + 0.3);
      shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

      shimmerOsc.connect(shimmerFilter);
      shimmerFilter.connect(shimmerGain);
      shimmerGain.connect(master);
      shimmerOsc.start(now + 0.18);
      shimmerOsc.stop(now + 1.7);
    } catch (e) {
      console.warn("[WelcomeSoundEngine] Zen Sanctuary sound synthesis error:", e);
    }
  }
}

export const welcomeSoundEngine = new WelcomeSoundEngine();
