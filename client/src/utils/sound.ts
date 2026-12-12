const MUTE_KEY = 'uno_chamuyo_muted_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    try {
      localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    } catch {
      // Ignorar si almacenamiento no está disponible
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delaySec = 0,
    endFreq?: number,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + durationSec,
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  /** Sonido suave de carta apoyándose en la mesa */
  playCard(): void {
    this.tone(360, 0.075, 'triangle', 0.07, 0, 170);
  }

  /** Aviso sutil de que empezó tu turno */
  playYourTurn(): void {
    this.tone(523.25, 0.11, 'sine', 0.06, 0);
    this.tone(659.25, 0.14, 'sine', 0.065, 0.08);
  }

  /** Golpe tenso al apretar "¡Desconfío!" */
  playChallenge(): void {
    this.tone(180, 0.16, 'triangle', 0.1, 0, 110);
    this.tone(440, 0.12, 'sine', 0.06, 0.06, 392);
  }

  /** Veredicto de revelación */
  playReveal(wasBluff: boolean): void {
    if (wasBluff) {
      // Atrapado mintiendo: dos notas descendentes con chispa
      this.tone(466.16, 0.14, 'triangle', 0.08, 0.12);
      this.tone(311.13, 0.24, 'triangle', 0.085, 0.24);
    } else {
      // Dijo la verdad: acorde limpio ascendente
      this.tone(440, 0.14, 'sine', 0.07, 0.12);
      this.tone(554.37, 0.16, 'sine', 0.07, 0.2);
      this.tone(659.25, 0.22, 'sine', 0.075, 0.28);
    }
  }

  /** Pozo quemado por regla del 9 */
  playBurn(): void {
    this.tone(300, 0.18, 'sine', 0.06, 0, 120);
  }

  /** Fanfarria suave de victoria */
  playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.22, 'sine', 0.075, idx * 0.09);
    });
  }

  /** Burbuja suave al recibir un mensaje de chat */
  playChat(): void {
    this.tone(740, 0.07, 'sine', 0.05, 0, 980);
  }
}

export const soundEngine = new SoundEngine();

export function haptic(ms = 12): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignorar en navegadores sin vibración
  }
}
