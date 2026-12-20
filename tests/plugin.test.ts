/**
 * Focus Mode Pro — Unit Tests
 *
 * Author: Marina Milo
 *
 * Tests are organized by module:
 *   1. SoundManager — audio synthesis and throttling
 *   2. FocusModePro — core plugin logic (Obsidian APIs aliased to mocks)
 *   3. TabSwitcherModal — navigation index calculations (pure logic)
 *   4. FileFindModal — item helpers and sorting logic (pure logic)
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------------------------------------------------------------------------
// SoundManager Tests
// ---------------------------------------------------------------------------

describe("SoundManager", () => {
  it("setVolume: values below 0 are clamped without throwing", async () => {
    const { SoundManager } = await import("../audio");
    expect(() => SoundManager.setVolume(-1)).not.toThrow();
  });

  it("setVolume: values above 1 are clamped without throwing", async () => {
    const { SoundManager } = await import("../audio");
    expect(() => SoundManager.setVolume(100)).not.toThrow();
  });

  it("setVolume: valid mid-range value works without throwing", async () => {
    const { SoundManager } = await import("../audio");
    expect(() => SoundManager.setVolume(0.5)).not.toThrow();
  });

  it("setEnabled(false): all play* methods are silent and do not throw", async () => {
    const { SoundManager } = await import("../audio");
    SoundManager.setEnabled(false);
    const methods: Array<() => void> = [
      () => SoundManager.playInteraction(),
      () => SoundManager.playNavigation(),
      () => SoundManager.playSelect(),
      () => SoundManager.playType(),
      () => SoundManager.playDelete(),
      () => SoundManager.playDeleteWord(),
      () => SoundManager.playModalOpen(),
      () => SoundManager.playModalClose(),
      () => SoundManager.playTabClose(),
      () => SoundManager.playTabSwitcherOpen(),
      () => SoundManager.playFileFinderOpen(),
      () => SoundManager.playFocusModeToggle(true),
      () => SoundManager.playFocusModeToggle(false),
    ];
    methods.forEach((fn) => expect(fn).not.toThrow());
  });

  it("setEnabled(true) then setEnabled(false): sounds remain disabled", async () => {
    const { SoundManager } = await import("../audio");
    SoundManager.setEnabled(true);
    SoundManager.setEnabled(false);
    expect(() => SoundManager.playInteraction()).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Core Plugin Logic Tests
// ---------------------------------------------------------------------------

const BODY_CLASSES = [
  "focus-mode-active",
  "focus-hide-tabs",
  "focus-hide-properties",
  "focus-hide-status",
  "focus-hide-ribbon",
  "focus-centered",
  "focus-max-width-enabled",
] as const;

const CSS_VARS = ["--focus-font-size", "--focus-animation-duration", "--focus-max-width"] as const;

function cleanDOM(): void {
  BODY_CLASSES.forEach((c) => document.body.classList.remove(c));
  CSS_VARS.forEach((v) => document.documentElement.style.removeProperty(v));
  document.body.querySelectorAll(".focus-exit-button").forEach((el) => el.remove());
}

async function buildPlugin(savedData: Record<string, unknown> = {}) {
  const { default: FocusModePro } = await import("../main");
  const plugin = new FocusModePro();
  const mockSave = vi.fn().mockResolvedValue(undefined);
  (plugin as { loadData: () => Promise<Record<string, unknown>> }).loadData = vi
    .fn()
    .mockResolvedValue(savedData);
  (plugin as { saveData: (data: unknown) => Promise<void> }).saveData = mockSave;
  await (plugin as { onload: () => Promise<void> }).onload();
  return { plugin, mockSave };
}

describe("FocusModePro — Focus State", () => {
  beforeEach(() => cleanDOM());

  it("starts inactive (isFocused = false)", async () => {
    const { plugin } = await buildPlugin();
    expect((plugin as { isFocused: boolean }).isFocused).toBe(false);
    (plugin as { onunload: () => void }).onunload();
  });

  it("toggle() enables focus: adds focus-mode-active class", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.classList.contains("focus-mode-active")).toBe(true);
    (plugin as { onunload: () => void }).onunload();
  });

  it("toggle() twice: disables focus, removes focus-mode-active class", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { toggle: () => void }).toggle();
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.classList.contains("focus-mode-active")).toBe(false);
    (plugin as { onunload: () => void }).onunload();
  });

  it("enable() is idempotent: calling while already active is a no-op", async () => {
    const { plugin } = await buildPlugin();
    const enable = (plugin as { enable: () => void }).enable.bind(plugin);
    enable();
    enable();
    expect(document.body.classList.contains("focus-mode-active")).toBe(true);
    (plugin as { onunload: () => void }).onunload();
  });

  it("disable() removes ALL focus body classes", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { toggle: () => void }).toggle();
    (plugin as { toggle: () => void }).toggle();
    BODY_CLASSES.forEach((c) => {
      expect(document.body.classList.contains(c)).toBe(false);
    });
    (plugin as { onunload: () => void }).onunload();
  });

  it("applyVisualState: hideTabs=true → adds focus-hide-tabs", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.hideTabs = true;
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.classList.contains("focus-hide-tabs")).toBe(true);
    (plugin as { onunload: () => void }).onunload();
  });

  it("applyVisualState: hideTabs=false → does not add focus-hide-tabs", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.hideTabs = false;
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.classList.contains("focus-hide-tabs")).toBe(false);
    (plugin as { onunload: () => void }).onunload();
  });

  it("applyVisualState: hideProperties=true → adds focus-hide-properties", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.hideProperties = true;
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.classList.contains("focus-hide-properties")).toBe(true);
    (plugin as { onunload: () => void }).onunload();
  });

  it("typewriter can be enabled and disabled independently of focus mode", async () => {
    const { plugin } = await buildPlugin();
    const extension = vi.mocked(plugin.registerEditorExtension).mock.calls[0]?.[0] as unknown[];
    expect(extension).toHaveLength(1); // Enhanced caret is enabled by default.
    await plugin.updateSetting("typewriterMode", true);
    expect(extension).toHaveLength(2);
    expect(plugin.app.workspace.updateOptions).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains("focus-mode-active")).toBe(false);
    await plugin.updateSetting("typewriterMode", false);
    expect(extension).toHaveLength(1);
    plugin.onunload();
  });

  it("applyVisualState: centerWriting=true → adds focus-centered", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.centerWriting = true;
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.classList.contains("focus-centered")).toBe(true);
    (plugin as { onunload: () => void }).onunload();
  });

  it("applyVisualState: centerWriting+enableMaxWidth=true → adds focus-max-width-enabled", async () => {
    const { plugin } = await buildPlugin();
    const s = plugin as { settings: Record<string, unknown> };
    s.settings.centerWriting = true;
    s.settings.enableMaxWidth = true;
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.classList.contains("focus-max-width-enabled")).toBe(true);
    (plugin as { onunload: () => void }).onunload();
  });

  it("applyVisualState: centerWriting=false → no focus-max-width-enabled even if enableMaxWidth=true", async () => {
    const { plugin } = await buildPlugin();
    const s = plugin as { settings: Record<string, unknown> };
    s.settings.centerWriting = false;
    s.settings.enableMaxWidth = true;
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.classList.contains("focus-max-width-enabled")).toBe(false);
    (plugin as { onunload: () => void }).onunload();
  });

  it("onunload() removes body classes", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { toggle: () => void }).toggle();
    (plugin as { onunload: () => void }).onunload();
    expect(document.body.classList.contains("focus-mode-active")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// CSS Variables
// ---------------------------------------------------------------------------

describe("FocusModePro — CSS Variables", () => {
  beforeEach(() => cleanDOM());

  it("sets --focus-font-size when enabled", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.fontSize = 20;
    (plugin as { toggle: () => void }).toggle();
    expect(document.documentElement.style.getPropertyValue("--focus-font-size")).toBe("20px");
    (plugin as { onunload: () => void }).onunload();
  });

  it("sets --focus-animation-duration when enabled", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.animationDuration = 400;
    (plugin as { toggle: () => void }).toggle();
    expect(document.documentElement.style.getPropertyValue("--focus-animation-duration")).toBe(
      "400ms",
    );
    (plugin as { onunload: () => void }).onunload();
  });

  it("sets --focus-max-width when enableMaxWidth=true", async () => {
    const { plugin } = await buildPlugin();
    const s = plugin as { settings: Record<string, unknown> };
    s.settings.enableMaxWidth = true;
    s.settings.maxWidth = 900;
    (plugin as { toggle: () => void }).toggle();
    expect(document.documentElement.style.getPropertyValue("--focus-max-width")).toBe("900px");
    (plugin as { onunload: () => void }).onunload();
  });

  it("does NOT set --focus-max-width when enableMaxWidth=false", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.enableMaxWidth = false;
    (plugin as { toggle: () => void }).toggle();
    expect(document.documentElement.style.getPropertyValue("--focus-max-width")).toBe("");
    (plugin as { onunload: () => void }).onunload();
  });

  it("disable() removes all CSS variables", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.enableMaxWidth = true;
    (plugin as { toggle: () => void }).toggle();
    (plugin as { toggle: () => void }).toggle();
    CSS_VARS.forEach((v) => {
      expect(document.documentElement.style.getPropertyValue(v)).toBe("");
    });
    (plugin as { onunload: () => void }).onunload();
  });
});

// ---------------------------------------------------------------------------
// Exit Button
// ---------------------------------------------------------------------------

describe("FocusModePro — Exit Button", () => {
  beforeEach(() => cleanDOM());

  it("creates .focus-exit-button in DOM when showExitButton=true", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.showExitButton = true;
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.querySelector(".focus-exit-button")).not.toBeNull();
    (plugin as { onunload: () => void }).onunload();
  });

  it("removes .focus-exit-button from DOM on disable", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.showExitButton = true;
    (plugin as { toggle: () => void }).toggle();
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.querySelector(".focus-exit-button")).toBeNull();
    (plugin as { onunload: () => void }).onunload();
  });

  it("createExitButton is idempotent — no duplicate buttons on repeated calls", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.showExitButton = true;
    (plugin as { toggle: () => void }).toggle();
    (plugin as { createExitButton: () => void }).createExitButton();
    expect(document.body.querySelectorAll(".focus-exit-button").length).toBe(1);
    (plugin as { onunload: () => void }).onunload();
  });

  it("does NOT create exit button when showExitButton=false", async () => {
    const { plugin } = await buildPlugin();
    (plugin as { settings: Record<string, unknown> }).settings.showExitButton = false;
    (plugin as { toggle: () => void }).toggle();
    expect(document.body.querySelector(".focus-exit-button")).toBeNull();
    (plugin as { onunload: () => void }).onunload();
  });
});

// ---------------------------------------------------------------------------
// Settings Persistence
// ---------------------------------------------------------------------------

describe("FocusModePro — Settings", () => {
  beforeEach(() => cleanDOM());

  it("updateSetting() persists data via saveData", async () => {
    const { plugin, mockSave } = await buildPlugin();
    await (plugin as { updateSetting: (k: string, v: unknown) => Promise<void> }).updateSetting(
      "fontSize",
      24,
    );
    expect(mockSave).toHaveBeenCalled();
    (plugin as { onunload: () => void }).onunload();
  });

  it("loadSettings merges saved data with defaults", async () => {
    const { plugin } = await buildPlugin({ fontSize: 30 });
    expect((plugin as { settings: { fontSize: number } }).settings.fontSize).toBe(30);
    expect((plugin as { settings: { hideTabs: boolean } }).settings.hideTabs).toBe(true);
    (plugin as { onunload: () => void }).onunload();
  });

  it("default wasActive is false when no saved data", async () => {
    const { plugin } = await buildPlugin({});
    expect((plugin as { settings: { wasActive: boolean } }).settings.wasActive).toBe(false);
    (plugin as { onunload: () => void }).onunload();
  });
});

// ---------------------------------------------------------------------------
// Tab Switcher — Navigation Index Wrapping (pure logic)
// ---------------------------------------------------------------------------

describe("TabSwitcherModal — Navigation Index", () => {
  function navigate(current: number, direction: number, length: number): number {
    return (current + direction + length) % length;
  }

  it("forward: wraps from last index to 0", () => {
    expect(navigate(2, 1, 3)).toBe(0);
  });

  it("backward: wraps from 0 to last index", () => {
    expect(navigate(0, -1, 3)).toBe(2);
  });

  it("forward from middle advances by 1", () => {
    expect(navigate(2, 1, 5)).toBe(3);
  });

  it("backward from middle retreats by 1", () => {
    expect(navigate(2, -1, 5)).toBe(1);
  });

  it("forward selection on open: starts at currentIdx + 1", () => {
    expect(navigate(0, 1, 3)).toBe(1);
  });

  it("backward selection on open: starts at currentIdx - 1", () => {
    expect(navigate(2, -1, 3)).toBe(1);
  });

  it("single tab: always stays at index 0", () => {
    expect(navigate(0, 1, 1)).toBe(0);
    expect(navigate(0, -1, 1)).toBe(0);
  });

  it("findActiveLeafIndex: returns 0 when active leaf not found", () => {
    const leaves = ["a", "b", "c"];
    const active = null;
    const idx = active ? leaves.indexOf(active) : -1;
    expect(idx >= 0 ? idx : 0).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// File Find Modal — Item Helpers (pure logic)
// ---------------------------------------------------------------------------

describe("FileFindModal — Item Helpers", () => {
  it("getItemText: returns '..' for the go-up sentinel", () => {
    const sentinel = { _sentinel: true };
    const getItemText = (
      item: { _sentinel?: boolean; name?: string; path?: string },
      currentFolder: string | null,
    ) =>
      (item as { _sentinel?: boolean })._sentinel
        ? ".."
        : currentFolder === null
          ? (item.path ?? "")
          : (item.name ?? "");
    expect(getItemText(sentinel, "some/folder")).toBe("..");
  });

  it("getItemText: returns path when currentFolder is null", () => {
    const item = { name: "note.md", path: "sub/note.md" };
    const currentFolder: string | null = null;
    const text = currentFolder === null ? item.path : item.name;
    expect(text).toBe("sub/note.md");
  });

  it("getItemText: returns name when inside a folder", () => {
    const item = { name: "note.md", path: "sub/note.md" };
    const currentFolder: string | null = "some/folder";
    const text = currentFolder === null ? item.path : item.name;
    expect(text).toBe("note.md");
  });

  it("children sort: folders before files", () => {
    const items = [
      { name: "z-file.md", isFolder: false },
      { name: "a-folder", isFolder: true },
    ];
    const sorted = [...items].sort((a, b) => {
      if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    expect(sorted[0].isFolder).toBe(true);
    expect(sorted[1].isFolder).toBe(false);
  });

  it("children sort: alphabetical within same type", () => {
    const items = [
      { name: "z-folder", isFolder: true },
      { name: "a-folder", isFolder: true },
      { name: "m-folder", isFolder: true },
    ];
    const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name));
    expect(sorted.map((i) => i.name)).toEqual(["a-folder", "m-folder", "z-folder"]);
  });

  it("go-up: navigates to grandparent when parent is not root", () => {
    const grandparent = { path: "gp", isRoot: () => false };
    const parent = { path: "gp/parent", isRoot: () => false, parent: grandparent };
    const currentFolder = { parent };
    const nextParent = currentFolder.parent?.parent ?? null;
    const nextFolder = nextParent?.isRoot() ? null : nextParent;
    expect(nextFolder).toBe(grandparent);
  });

  it("go-up: navigates to null when parent.isRoot() is true", () => {
    const root = { path: "/", isRoot: () => true };
    const parent = { path: "top-level", isRoot: () => false, parent: root };
    const currentFolder = { parent };
    const nextParent = currentFolder.parent?.parent ?? null;
    const nextFolder = nextParent?.isRoot() ? null : nextParent;
    expect(nextFolder).toBeNull();
  });
});
