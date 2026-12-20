import { vi } from "vitest";

export const Plugin = class {
  app = {
    workspace: {
      leftSplit: { collapsed: false, collapse: vi.fn(), expand: vi.fn() },
      rightSplit: { collapsed: false, collapse: vi.fn(), expand: vi.fn() },
      updateOptions: vi.fn(),
      onLayoutReady: vi.fn((cb: () => void) => cb()),
      on: vi.fn(() => ({ id: "mock-event" })),
      off: vi.fn(),
      iterateRootLeaves: vi.fn(),
      getMostRecentLeaf: vi.fn(() => null),
      setActiveLeaf: vi.fn(),
      getLeaf: vi.fn(() => ({ openFile: vi.fn() })),
    },
    vault: {
      getRoot: vi.fn(() => Object.assign(new TFolder(), { path: "/", isRoot: () => true })),
      getAllLoadedFiles: vi.fn(() => []),
    },
  };
  saveData = vi.fn().mockResolvedValue(undefined);
  loadData = vi.fn().mockResolvedValue({});
  register = vi.fn();
  registerEvent = vi.fn();
  registerDomEvent = vi.fn();
  registerEditorExtension = vi.fn();
  addCommand = vi.fn();
  addRibbonIcon = vi.fn();
  addSettingTab = vi.fn();
};

export const Modal = class {
  constructor(public app = new Plugin().app) {}
  containerEl = document.createElement("div");
  modalEl = Object.assign(document.createElement("div"), {
    addClass: function (c: string) {
      (this as HTMLElement).classList.add(c);
    },
  });
  titleEl = { hide: vi.fn() };
  contentEl = Object.assign(document.createElement("div"), {
    empty: function () {
      (this as HTMLElement).innerHTML = "";
    },
    addClass: function (c: string) {
      (this as HTMLElement).classList.add(c);
    },
    createEl: function (tag: string, opts?: { cls?: string; text?: string }) {
      const el = document.createElement(tag);
      if (opts?.cls) el.className = opts.cls;
      if (opts?.text) el.textContent = opts.text;
      (this as HTMLElement).appendChild(el);
      return el;
    },
  });
  scope = { register: vi.fn() };
  open = vi.fn(() => {
    document.body.appendChild(this.contentEl);
    (this as { onOpen?: () => void }).onOpen?.();
  });
  close = vi.fn(() => {
    this.contentEl.remove();
    (this as { onClose?: () => void }).onClose?.();
  });
};

export const openedFinders: unknown[] = [];
export const FuzzySuggestModal = class {
  constructor(public app: unknown) {}
  containerEl = document.createElement("div");
  selectActiveSuggestion = vi.fn();
  setPlaceholder = vi.fn();
  setInstructions = vi.fn();
  scope = { register: vi.fn() };
  open = vi.fn(() => {
    openedFinders.push(this);
  });
  close = vi.fn();
};

export const PluginSettingTab = class {
  app: unknown;
  containerEl = document.createElement("div");
};

export const Setting = class {
  setName = vi.fn().mockReturnThis();
  setDesc = vi.fn().mockReturnThis();
  setHeading = vi.fn().mockReturnThis();
  addToggle = vi.fn().mockReturnThis();
  addSlider = vi.fn().mockReturnThis();
};

export class TFile {
  path = "";
  name = "";
  parent = null;
}
export class TFolder {
  path = "";
  name = "";
  parent: null = null;
  children: unknown[] = [];
  isRoot = () => false;
}
export class TAbstractFile {}
export class MarkdownView {}
export class WorkspaceLeaf {
  view = { getViewType: () => "markdown", file: null };
  getDisplayText = () => "";
}

export const setIcon = vi.fn();
export const Platform = { isMacOS: true };
