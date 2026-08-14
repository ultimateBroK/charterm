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
}

export const ambientAudioEngine = new AmbientSoundEngine();
