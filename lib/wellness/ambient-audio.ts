/**
 * Ambient Audio Soundscape Engine for Zen Space
 * Plays real, studio-grade natural field recordings (Rain, Ocean, Stream, Tibetan Bowl, Forest Wind, Campfire, Birds)
 * with seamless looping, smooth volume crossfading, and gentle breathwork bells.
 */

const AMBIENT_TRACK_URLS: Record<string, string> = {
  rain: "/audio/ambient/rain.mp3",
  waves: "/audio/ambient/waves.mp3",
  bamboo: "/audio/ambient/bamboo.mp3",
  "singing-bowl": "/audio/ambient/singing-bowl.mp3",
  forest: "/audio/ambient/forest.mp3",
  campfire: "/audio/ambient/campfire.mp3",
  birds: "/audio/ambient/birds.mp3",
  "wind-chimes": "/audio/ambient/wind-chimes.mp3",
};

class AmbientSoundEngine {
  private currentAudio: HTMLAudioElement | null = null;
  private currentTrackId: string | null = null;
  private volume: number = 0.5;
  private fadeInterval: number | null = null;
  private ctx: AudioContext | null = null;

  private initCtx() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.currentAudio) {
      this.currentAudio.volume = this.volume;
    }
  }

  public getPlayingTrackId(): string | null {
    return this.currentTrackId;
  }

  public stopCurrentSound() {
    if (this.fadeInterval) {
      window.clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }

    if (!this.currentAudio) {
      this.currentTrackId = null;
      return;
    }

    const audioToStop = this.currentAudio;
    this.currentAudio = null;
    this.currentTrackId = null;

    // Smooth fade out over 300ms
    try {
      let currentVol = audioToStop.volume;
      const step = currentVol / 10;
      const timer = window.setInterval(() => {
        if (audioToStop.volume > step) {
          audioToStop.volume -= step;
        } else {
          window.clearInterval(timer);
          audioToStop.pause();
          audioToStop.currentTime = 0;
          audioToStop.src = "";
        }
      }, 30);
    } catch {
      audioToStop.pause();
      audioToStop.src = "";
    }
  }

  public playTrack(trackId: string) {
    if (typeof window === "undefined") return;

    if (this.currentTrackId === trackId) {
      this.stopCurrentSound();
      return;
    }

    this.stopCurrentSound();

    const trackUrl = AMBIENT_TRACK_URLS[trackId] || AMBIENT_TRACK_URLS.rain;

    try {
      const audio = new Audio(trackUrl);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = 0;

      const playPromise = audio.play();
      this.currentAudio = audio;
      this.currentTrackId = trackId;

      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            // Smooth fade in
            let vol = 0;
            const targetVol = this.volume;
            const step = targetVol / 15;
            this.fadeInterval = window.setInterval(() => {
              if (vol + step < targetVol) {
                vol += step;
                if (audio) audio.volume = vol;
              } else {
                if (audio) audio.volume = targetVol;
                if (this.fadeInterval) {
                  window.clearInterval(this.fadeInterval);
                  this.fadeInterval = null;
                }
              }
            }, 40);
          })
          .catch((err) => {
            console.warn("[AmbientSoundEngine] Autoplay blocked or audio load error:", err);
          });
      }
    } catch (e) {
      console.warn("[AmbientSoundEngine] Error playing ambient track:", e);
    }
  }

  // Soft Peaceful Breathwork Bell/Chime for breath phase transitions
  public playPhaseChime() {
    this.initCtx();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(432, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(528, this.ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.09, this.ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 1.2);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 1.3);
    } catch {
      /* ignore chime errors */
    }
  }

  /**
   * Cinematic Zen Sanctuary Entrance Sound Effect (Web Audio API Synthesizer)
   * Synthesizes a majestic 432Hz + 528Hz Solfeggio harmonic chime with deep singing bowl resonance
   * and gentle spatial shimmer when entering Zen space.
   */
  public playZenIntroSound(volume = 0.55) {
    if (typeof window === "undefined") return;
    this.initCtx();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const vol = Math.max(0.1, Math.min(1, volume));

      // Master gain node for the intro effect
      const introMaster = this.ctx.createGain();
      introMaster.gain.setValueAtTime(vol, now);
      introMaster.connect(this.ctx.destination);

      // 1. Deep Tibetan Bowl Sub-bass Swell (108Hz & 216Hz)
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(108, now);
      subOsc.frequency.exponentialRampToValueAtTime(216, now + 0.35);

      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.4 * vol, now + 0.1);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

      subOsc.connect(subGain);
      subGain.connect(introMaster);
      subOsc.start(now);
      subOsc.stop(now + 2.3);

      // 2. Harmonic Solfeggio Chimes (432Hz "Verdi's A" & 528Hz "Miracle/DNA Repair")
      const harmonics = [
        { freq: 432, targetFreq: 432, amp: 0.38, decay: 2.6, delay: 0.05 },
        { freq: 528, targetFreq: 528, amp: 0.32, decay: 2.4, delay: 0.12 },
        { freq: 864, targetFreq: 864, amp: 0.16, decay: 1.9, delay: 0.22 },
        { freq: 1056, targetFreq: 1056, amp: 0.1, decay: 1.6, delay: 0.3 },
        { freq: 1296, targetFreq: 1296, amp: 0.05, decay: 1.3, delay: 0.38 },
      ];

      harmonics.forEach(({ freq, targetFreq, amp, decay, delay }) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const startTime = now + delay;

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * 0.98, startTime);
        osc.frequency.exponentialRampToValueAtTime(targetFreq, startTime + 0.08);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(amp * vol, startTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

        osc.connect(gain);
        gain.connect(introMaster);
        osc.start(startTime);
        osc.stop(startTime + decay + 0.1);
      });

      // 3. Ethereal Shimmer / Crystal Sparkle (Gentle high-frequency aura)
      const shimmerFilter = this.ctx.createBiquadFilter();
      shimmerFilter.type = "bandpass";
      shimmerFilter.frequency.setValueAtTime(2400, now);
      shimmerFilter.Q.setValueAtTime(3.0, now);

      const shimmerOsc = this.ctx.createOscillator();
      const shimmerGain = this.ctx.createGain();
      shimmerOsc.type = "triangle";
      shimmerOsc.frequency.setValueAtTime(1728, now + 0.18);
      shimmerOsc.frequency.exponentialRampToValueAtTime(2592, now + 0.6);

      shimmerGain.gain.setValueAtTime(0.0001, now + 0.18);
      shimmerGain.gain.linearRampToValueAtTime(0.07 * vol, now + 0.3);
      shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

      shimmerOsc.connect(shimmerFilter);
      shimmerFilter.connect(shimmerGain);
      shimmerGain.connect(introMaster);
      shimmerOsc.start(now + 0.18);
      shimmerOsc.stop(now + 1.7);
    } catch (e) {
      console.warn("[AmbientSoundEngine] Error playing Zen intro sound:", e);
    }
  }
}

export const ambientAudioEngine = new AmbientSoundEngine();
