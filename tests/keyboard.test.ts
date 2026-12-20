import { beforeEach, describe, expect, it, vi } from "vitest";
import FocusModePro from "../main";
import { openedFinders, Platform, TFile } from "./__mocks__/obsidian";

const leaf = (file: string) => ({
  getViewState: () => ({ type: "markdown", state: { file } }),
  getDisplayText: () => file,
  view: { getViewType: () => "markdown" },
});

async function setup(count = 3, enabled = true) {
  const plugin = new FocusModePro();
  const leaves = ["a", "b", "c"].slice(0, count).map(leaf);
  const workspace = plugin.app.workspace;
  vi.mocked(plugin.loadData).mockResolvedValue({ enableSounds: false, useCtrlTab: enabled });
  vi.mocked(workspace.iterateRootLeaves).mockImplementation((callback) => {
    leaves.forEach((item) => callback(item));
  });
  vi.mocked(workspace.getMostRecentLeaf).mockReturnValue(leaves[0] ?? null);
  await plugin.onload();
  const callbacks = vi.mocked(plugin.registerDomEvent).mock.calls;
  const key = (type: "keydown" | "keyup", init: KeyboardEventInit) => {
    const event = new KeyboardEvent(type, { ...init, cancelable: true });
    const callback = callbacks.find(([target, name]) => target === window && name === type)?.[2];
    callback?.(event);
    return event;
  };
  return { plugin, workspace, leaves, key };
}

const selected = () => document.querySelector(".fmp-is-selected")?.textContent;

describe("Visual Ctrl+Tab switcher", () => {
  beforeEach(() => {
    document.body.querySelectorAll(".fmp-tab-switcher-content").forEach((el) => el.remove());
  });

  it("shows the modal, cycles while held, and confirms only on release", async () => {
    const { workspace, leaves, key, plugin } = await setup();
    expect(key("keydown", { key: "Tab", ctrlKey: true }).defaultPrevented).toBe(true);
    expect(selected()).toBe("b");
    expect(workspace.setActiveLeaf).not.toHaveBeenCalled();
    key("keydown", { key: "Tab", ctrlKey: true });
    expect(selected()).toBe("c");
    key("keydown", { key: "Tab", ctrlKey: true, shiftKey: true });
    expect(selected()).toBe("b");
    key("keyup", { key: "Control" });
    expect(workspace.setActiveLeaf).toHaveBeenCalledWith(leaves[1], { focus: true });
    expect(selected()).toBeUndefined();
    plugin.onunload();
  });

  it("never intercepts Command+Tab, Alt+Tab or Ctrl+Tab when disabled", async () => {
    const { key, plugin, workspace } = await setup(3, false);
    expect(key("keydown", { key: "Tab", ctrlKey: true }).defaultPrevented).toBe(false);
    await plugin.updateSetting("useCtrlTab", true);
    expect(key("keydown", { key: "Tab", metaKey: true }).defaultPrevented).toBe(false);
    expect(key("keydown", { key: "Tab", altKey: true }).defaultPrevented).toBe(false);
    expect(workspace.setActiveLeaf).not.toHaveBeenCalled();
    expect(selected()).toBeUndefined();
    plugin.onunload();
  });

  it("Escape cancels without activating a different note", async () => {
    const { key, workspace, plugin } = await setup();
    key("keydown", { key: "Tab", ctrlKey: true });
    key("keydown", { key: "Escape" });
    key("keyup", { key: "Control" });
    expect(workspace.setActiveLeaf).not.toHaveBeenCalled();
    expect(selected()).toBeUndefined();
    plugin.onunload();
  });

  it("preserves native behavior when no file-backed tab exists", async () => {
    const { key, plugin } = await setup(0);
    expect(key("keydown", { key: "Tab", ctrlKey: true }).defaultPrevented).toBe(false);
    plugin.onunload();
  });
});

describe("File Finder shortcut", () => {
  beforeEach(() => {
    openedFinders.length = 0;
    Platform.isMacOS = true;
  });

  it.each([
    [true, ["Ctrl", "Shift"]],
    [false, ["Mod", "Alt"]],
  ])("registers the expected platform shortcut (macOS=%s)", async (isMacOS, modifiers) => {
    Platform.isMacOS = isMacOS;
    const { plugin } = await setup();
    const command = vi
      .mocked(plugin.addCommand)
      .mock.calls.find(([cmd]) => cmd.id === "open-file-finder")?.[0];
    expect(command?.hotkeys).toEqual([{ modifiers, key: "F" }]);
    command?.callback?.();
    expect(openedFinders).toHaveLength(1);
    plugin.onunload();
  });

  it("returns loaded files and opens the selected file in a new tab with Cmd+Enter", async () => {
    const { plugin, workspace } = await setup();
    const note = Object.assign(new TFile(), { path: "Notes/test.md", name: "test.md" });
    vi.mocked(plugin.app.vault.getAllLoadedFiles).mockReturnValue([note]);
    const newTab = { openFile: vi.fn() };
    vi.mocked(workspace.getLeaf).mockReturnValue(newTab);
    const command = vi
      .mocked(plugin.addCommand)
      .mock.calls.find(([cmd]) => cmd.id === "open-file-finder")?.[0];
    command?.callback?.();
    const finder = openedFinders[0] as {
      getItems: () => unknown[];
      onChooseItem: (item: unknown, event: KeyboardEvent) => void;
    };
    expect(finder.getItems()).toEqual([note]);
    finder.onChooseItem(note, new KeyboardEvent("keydown", { key: "Enter", metaKey: true }));
    expect(workspace.getLeaf).toHaveBeenCalledWith("tab");
    expect(newTab.openFile).toHaveBeenCalledWith(note);
    plugin.onunload();
  });
});
