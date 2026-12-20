/**
 * Audio Synthesis Service for Focus Mode Pro
 *
 * Author: Marina Milo
 */

declare global {
  interface Window {
    webkitAudioContext: typeof AudioContext;
  }
}

export class SoundManager {
  private static audioContext: AudioContext | null = null;
  private static isEnabled = true;
  private static masterVolume = 0.5;
  private static lastPlayTimes: Record<string, number> = {};

  /** Set whether sounds are enabled globally. */
  public static setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
  }

  /** Set the global master volume (0.0 to 1.0). */
  public static setVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
  }

  private static getContext(): AudioContext | null {
    if (!this.isEnabled) return null;

    try {
      if (!this.audioContext) {
        const AudioCtx = window.AudioContext ?? window.webkitAudioContext;
        this.audioContext = new AudioCtx();
      }
      if (this.audioContext.state === "suspended") {
        void this.audioContext.resume();
      }
      return this.audioContext;
    } catch (e) {
      console.warn("Focus Mode Pro: Web Audio API not supported or failed to initialize.", e);
      return null;
    }
  }

  /**
   * Throttles play requests so the same sound ID isn't played multiple times
   * within a short threshold (prevents double-event clipping).
   */
  private static canPlay(id: string, throttleMs = 20): boolean {
    const now = Date.now();
    if (this.lastPlayTimes[id] && now - this.lastPlayTimes[id] < throttleMs) {
      return false;
    }
    this.lastPlayTimes[id] = now;
    return true;
  }

  /** UI feedback shares a single short, non-overlapping cue channel.
   * Typing and deletion intentionally use their existing independent timing. */
  private static playUiTick(start: number, end: number, duration: number, volume: number): void {
    if (!this.isEnabled || !this.canPlay("ui", 65)) return;
    this.playTick(start, end, duration, volume);
  }

  /** Subtle tick for toggles and settings. */
  public static playInteraction(volume = 0.2): void {
    this.playUiTick(450, 150, 0.03, volume);
  }

  /** Short tick for navigation up/down. */
  public static playNavigation(volume = 0.15): void {
    this.playUiTick(400, 100, 0.02, volume);
  }

  /** Slightly brighter tick for selecting/confirming. */
  public static playSelect(volume = 0.3): void {
    this.playUiTick(600, 200, 0.04, volume);
  }

  /** Soft tick for typing a character in the editor. */
  public static playType(volume = 0.12): void {
    if (!this.canPlay("type", 10)) return;
    this.playTick(350, 100, 0.015, volume);
  }

  /** Lower tick for a single backspace delete. */
  public static playDelete(volume = 0.15): void {
    if (!this.canPlay("delete", 15)) return;
    this.playTick(250, 80, 0.025, volume);
  }

  /** Double-thud for a whole-word delete (Ctrl+Backspace). */
  public static playDeleteWord(volume = 0.2): void {
    if (!this.canPlay("deleteWord", 30)) return;
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTick(200, 60, 0.03, volume, ctx.currentTime);
    this.playTick(180, 50, 0.04, volume, ctx.currentTime + 0.04);
  }

  /** Single, light cue for opening a standard dialog. */
  public static playModalOpen(volume = 0.25): void {
    this.playUiTick(500, 220, 0.04, volume);
  }

  /** Lower, softer cue for dismissing a dialog. */
  public static playModalClose(volume = 0.2): void {
    this.playUiTick(350, 120, 0.04, volume);
  }

  public static playTabClose(volume = 0.2): void {
    this.playUiTick(300, 50, 0.055, volume);
  }

  public static playTabSwitcherOpen(volume = 0.25): void {
    this.playUiTick(550, 230, 0.045, volume);
  }

  public static playFileFinderOpen(volume = 0.25): void {
    this.playUiTick(650, 300, 0.045, volume);
  }

  public static playFocusModeToggle(enabling: boolean, volume = 0.25): void {
    this.playUiTick(enabling ? 450 : 320, enabling ? 220 : 100, 0.05, volume);
  }

  /** Core tick synthesis engine. */
  private static playTick(
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    startTime?: number,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const t = startTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const finalVol = volume * this.masterVolume;

    osc.type = "sine";
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);

    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(finalVol, t + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    osc.stop(t + duration + 0.01);
  }
}
