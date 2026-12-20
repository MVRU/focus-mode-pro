import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SoundManager } from "../audio";
import FocusModePro from "../main";

type Tick = { start: number; end: number; stopAt: number; volume: number };
const ticks: Tick[] = [];
class FakeAudioContext {
  currentTime = 1;
  state = "running";
  destination = {};
  createOscillator() {
    const tick: Tick = { start: 0, end: 0, stopAt: 0, volume: 0 };
    ticks.push(tick);
    return {
      type: "",
      frequency: {
        setValueAtTime: (value: number) => {
          tick.start = value;
        },
        exponentialRampToValueAtTime: (value: number) => {
          tick.end = value;
        },
      },
      connect: vi.fn(),
      start: vi.fn(),
      stop: (time: number) => {
        tick.stopAt = time;
      },
    };
  }
  createGain() {
    const tick = ticks[ticks.length - 1];
    return {
      gain: {
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: (value: number) => {
          tick.volume = value;
        },
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    };
  }
}

let time = 1000;
beforeEach(() => {
  vi.useFakeTimers();
  time += 1000;
  vi.setSystemTime(time);
  ticks.length = 0;
  vi.stubGlobal("AudioContext", FakeAudioContext);
  SoundManager.setEnabled(true);
  SoundManager.setVolume(0.5);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Acoustic feedback", () => {
  it("plays one oscillator for each opening cue and suppresses trailing duplicate dialog feedback", () => {
    SoundManager.playFileFinderOpen();
    SoundManager.playModalOpen();
    SoundManager.playModalClose();
    expect(ticks).toHaveLength(1);
    expect(ticks[0].start).toBe(650);
    vi.advanceTimersByTime(65);
    SoundManager.playTabSwitcherOpen();
    SoundManager.playModalOpen();
    expect(ticks).toHaveLength(2);
    expect(ticks[1].start).toBe(550);
  });

  it("preserves typing, deleting and delete-word synthesis independently of UI cues", () => {
    SoundManager.playFocusModeToggle(true);
    SoundManager.playType();
    SoundManager.playDelete();
    SoundManager.playDeleteWord();
    expect(ticks).toHaveLength(5);
    expect(ticks[1]).toEqual({ start: 350, end: 100, stopAt: 1.025, volume: 0.06 });
    expect(ticks[2]).toEqual({ start: 250, end: 80, stopAt: 1.035, volume: 0.075 });
    expect(ticks[3].start).toBe(200);
    expect(ticks[4].start).toBe(180);
  });

  it("uses the existing typing sound for up/down in a Markdown editor, not outside it", async () => {
    const plugin = new FocusModePro();
    await plugin.onload();
    const handler = vi
      .mocked(plugin.registerDomEvent)
      .mock.calls.find(([target, event]) => target === document && event === "keydown")?.[2];
    const editor = document.createElement("div");
    editor.className = "cm-content";
    const outside = document.createElement("div");
    function key(target: HTMLElement, name: string) {
      const event = new KeyboardEvent("keydown", { key: name });
      Object.defineProperty(event, "target", { value: target });
      handler?.(event);
    }
    key(editor, "ArrowUp");
    vi.advanceTimersByTime(15);
    key(editor, "ArrowDown");
    vi.advanceTimersByTime(15);
    key(outside, "ArrowUp");
    expect(ticks.map((tick) => tick.start)).toEqual([350, 350]);
    await plugin.updateSetting("enableTypingSounds", false);
    vi.advanceTimersByTime(15);
    key(editor, "ArrowDown");
    expect(ticks).toHaveLength(2);
    plugin.onunload();
    for (const [cleanup] of vi.mocked(plugin.register).mock.calls) cleanup();
  });
});
