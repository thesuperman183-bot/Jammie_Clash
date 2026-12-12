class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('jammie_sound_muted');
      if (saved === 'true') this.muted = true;
    } catch {
      // Ignore storage failures
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    try {
      localStorage.setItem('jammie_sound_muted', String(mute));
    } catch {
      // Ignore
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak: number = 0.16,
    delay: number = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    this.playTone(540, 720, 0.07, 'sine', 0.1);
  }

  public playJump() {
    this.playTone(220, 480, 0.12, 'sine', 0.1);
  }

  public playSwing() {
    this.playTone(320, 140, 0.08, 'triangle', 0.09);
  }

  public playHit(heavy = false) {
    this.playTone(heavy ? 170 : 210, 55, heavy ? 0.18 : 0.11, 'sawtooth', heavy ? 0.2 : 0.14);
  }

  public playBlock() {
    this.playTone(620, 440, 0.08, 'square', 0.08);
  }

  public playSpecial() {
    this.playTone(300, 920, 0.22, 'sawtooth', 0.14);
    this.playTone(460, 1240, 0.24, 'triangle', 0.1, 0.05);
  }

  public playJarPop() {
    this.playTone(380, 780, 0.1, 'sine', 0.14);
    this.playTone(520, 1080, 0.14, 'triangle', 0.12, 0.09);
  }

  public playJarSplash() {
    this.playTone(260, 95, 0.22, 'sine', 0.18);
    this.playTone(440, 210, 0.16, 'triangle', 0.12, 0.04);
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.16, 'triangle', 0.14, idx * 0.09);
    });
  }

  public playDefeat() {
    const notes = [392, 349.23, 311.13, 246.94];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.2, 'sawtooth', 0.1, idx * 0.13);
    });
  }
}

export const soundEngine = new SoundEngine();
