import { SimEvent, WeaponId } from '../game/types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.75;
  private lastShotTime = 0;
  private lastHitTime = 0;

  public configure(muted: boolean, volume: number): void {
    this.muted = muted;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private ready(): AudioContext | null {
    if (this.muted || this.volume <= 0.01) return null;
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playUiClick(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);
    gain.gain.setValueAtTime(0.11 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playShot(weaponId: WeaponId = 'blue_falcon'): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastShotTime < 0.055) return;
    this.lastShotTime = now;

    const jitter = 0.92 + Math.random() * 0.16;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (weaponId === 'nova_shotgun') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
      gain.gain.setValueAtTime(0.11 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    } else if (weaponId === 'ion_beam') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1120 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);
      gain.gain.setValueAtTime(0.09 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    } else if (weaponId === 'vulcan_gatling') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(480 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.045);
      gain.gain.setValueAtTime(0.065 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.06);
      gain.gain.setValueAtTime(0.075 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(vol * this.volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  private playNoiseBurst(duration: number, vol: number, lowpassHz = 900): void {
    const ctx = this.ready();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpassHz;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(vol * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public processEvents(events: SimEvent[]): void {
    if (this.muted || this.volume <= 0.01) return;
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (const ev of events) {
      switch (ev.type) {
        case 'shot':
          this.playShot(ev.weaponId);
          break;
        case 'gate_hit':
          if (now - this.lastHitTime > 0.05) {
            this.lastHitTime = now;
            const pitch = 520 + Math.min(480, Math.max(0, (ev.value ?? 0) + 10) * 18);
            this.playTone(pitch, pitch * 1.15, 0.045, 'sine', 0.065);
          }
          break;
        case 'gate_flip':
          this.playTone(523, 784, 0.12, 'triangle', 0.16, 0);
          this.playTone(784, 1175, 0.16, 'triangle', 0.15, 0.06);
          break;
        case 'gate_pass':
          if ((ev.value ?? 1) > 0) {
            this.playTone(440, 880, 0.14, 'triangle', 0.15, 0);
            this.playTone(660, 1320, 0.16, 'sine', 0.13, 0.05);
          } else {
            this.playTone(260, 110, 0.18, 'sawtooth', 0.14);
          }
          break;
        case 'enemy_kill':
          this.playNoiseBurst(ev.heavy ? 0.22 : 0.11, ev.heavy ? 0.18 : 0.09, ev.heavy ? 1200 : 1600);
          this.playTone(ev.heavy ? 190 : 310, 72, 0.11, 'square', 0.07);
          break;
        case 'barrel_explode':
          this.playNoiseBurst(0.32, 0.24, 720);
          this.playTone(140, 38, 0.28, 'sawtooth', 0.18);
          break;
        case 'boss_spawn':
          this.playTone(180, 360, 0.26, 'sawtooth', 0.15, 0);
          this.playTone(180, 360, 0.26, 'sawtooth', 0.15, 0.28);
          break;
        case 'boss_crit':
          if (now - this.lastHitTime > 0.06) {
            this.lastHitTime = now;
            this.playTone(980, 1480, 0.06, 'triangle', 0.08);
          }
          break;
        case 'boss_kill':
          this.playNoiseBurst(0.55, 0.28, 650);
          this.playTone(392, 523, 0.18, 'triangle', 0.18, 0.05);
          this.playTone(523, 784, 0.22, 'triangle', 0.18, 0.18);
          this.playTone(784, 1046, 0.34, 'triangle', 0.2, 0.34);
          break;
        case 'support_strike':
        case 'airraid_strike':
          this.playTone(920, 210, 0.28, 'sawtooth', 0.14, 0);
          this.playNoiseBurst(0.45, 0.26, 800);
          break;
        case 'player_hurt':
        case 'armor_break':
          this.playNoiseBurst(0.18, 0.2, 600);
          this.playTone(210, 75, 0.2, 'sawtooth', 0.18);
          break;
        case 'field_clear':
        case 'chest_open':
        case 'star_core':
          this.playTone(587, 880, 0.12, 'triangle', 0.14, 0);
          this.playTone(880, 1175, 0.18, 'triangle', 0.14, 0.08);
          break;
        case 'breach_warn':
        case 'counter_barrage':
          this.playTone(420, 620, 0.16, 'square', 0.12, 0);
          this.playTone(420, 620, 0.16, 'square', 0.12, 0.18);
          break;
      }
    }
  }
}
