/**
 * Focus Mode Pro
 * Advanced focus mode plugin for Obsidian.
 *
 * Author: Marina Milo
 * Compatibility: Obsidian 1.7+
 */

import {
  App,
  FuzzySuggestModal,
  Modal,
  Plugin,
  PluginSettingTab,
  Setting,
  TAbstractFile,
  TFile,
  TFolder,
  WorkspaceLeaf,
  setIcon,
} from "obsidian";

/* =====================================================
   SETTINGS MODEL
===================================================== */

interface FocusModeSettings {
  fontSize: number;
  hideTabs: boolean;
  hideProperties: boolean;
  hideStatusBar: boolean;
  hideRibbon: boolean;
  hideSidebars: boolean;
  showExitButton: boolean;
  animationDuration: number;
  rememberState: boolean;
  centerWriting: boolean;
  enableMaxWidth: boolean;
  maxWidth: number;
  typewriterMode: boolean;
  wasActive: boolean;
}

const DEFAULT_SETTINGS: FocusModeSettings = {
  fontSize: 18,
  hideTabs: true,
  hideProperties: true,
  hideStatusBar: true,
  hideRibbon: false,
  hideSidebars: true,
  showExitButton: true,
  animationDuration: 300,
  rememberState: true,
  centerWriting: true,
  enableMaxWidth: false,
  maxWidth: 900,
  typewriterMode: false,
  wasActive: false,
};

/* =====================================================
   MAIN PLUGIN
===================================================== */

export default class FocusModePro extends Plugin {
  settings!: FocusModeSettings;
  private isFocused = false;
  private exitButton: HTMLElement | null = null;
  private tabSwitcherOpen = false;

  private leftSplitWasCollapsed = false;
  private rightSplitWasCollapsed = false;

  private static readonly BODY_CLASSES = [
    "focus-mode-active",
    "focus-hide-tabs",
    "focus-hide-properties",
    "focus-hide-status",
    "focus-hide-ribbon",
    "focus-typewriter",
    "focus-centered",
    "focus-max-width-enabled",
  ] as const;

  private static readonly CSS_VARS = [
    "--focus-font-size",
    "--focus-animation-duration",
    "--focus-max-width",
  ] as const;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.addCommand({
      id: "toggle-focus-mode",
      name: "Toggle Focus Mode",
      callback: () => this.toggle(),
      hotkeys: [{ modifiers: ["Mod", "Shift"], key: "Z" }],
    });

    this.addCommand({
      id: "open-file-finder",
      name: "Open File Finder",
      callback: () => new FileFindModal(this.app).open(),
      hotkeys: [{ modifiers: ["Mod", "Shift"], key: "P" }],
    });

    this.addCommand({
      id: "open-tab-switcher",
      name: "Open Tab Switcher",
      callback: () => {
        if (!this.tabSwitcherOpen) {
          this.tabSwitcherOpen = true;
          new TabSwitcherModal(this.app, this, true, () => {
            this.tabSwitcherOpen = false;
          }).open();
        }
      },
      hotkeys: [
        { modifiers: ["Mod"], key: "Tab" },
        { modifiers: ["Mod", "Shift"], key: "Tab" },
      ],
    });

    // Handle Ctrl+Tab for Tab Switcher
    this.registerDomEvent(
      document,
      "keydown",
      (evt: KeyboardEvent) => {
        if (!(evt.ctrlKey || evt.metaKey) || evt.key !== "Tab") return;

        if (this.tabSwitcherOpen) {
          evt.preventDefault();
          evt.stopPropagation();
          return;
        }

        evt.preventDefault();
        evt.stopPropagation();

        const forward = !evt.shiftKey;
        this.tabSwitcherOpen = true;
        new TabSwitcherModal(this.app, this, forward, () => {
          this.tabSwitcherOpen = false;
        }).open();
      },
      true,
    );

    // Dynamic vertical centering for typewriter mode
    this.registerEvent(
      (this.app.workspace as any).on("cursor-activity", (leaf: WorkspaceLeaf) => {
        if (this.isFocused && this.settings.typewriterMode) {
          const view = leaf.view;
          if (view.getViewType() === "markdown") {
            const editor = (view as any).editor;
            if (editor) {
              editor.scrollIntoView(editor.getCursor(), true);
            }
          }
        }
      }),
    );

    this.addRibbonIcon("maximize", "Toggle Focus Mode", () => this.toggle());
    this.addSettingTab(new FocusModeSettingTab(this.app, this));

    this.app.workspace.onLayoutReady(() => {
      if (this.settings.rememberState && this.settings.wasActive) {
        this.enable();
      }
    });
  }

  async onunload(): Promise<void> {
    this.disable();
  }

  public toggle(): void {
    if (this.isFocused) {
      this.disable();
    } else {
      this.enable();
    }
  }

  public getSettings(): FocusModeSettings {
    return this.settings;
  }

  public async updateSetting<K extends keyof FocusModeSettings>(
    key: K,
    value: FocusModeSettings[K],
  ): Promise<void> {
    this.settings[key] = value;
    await this.saveSettings();
    if (this.isFocused) {
      this.reapply();
    }
  }

  private enable(): void {
    if (this.isFocused) return;

    this.isFocused = true;
    this.settings.wasActive = true;

    this.leftSplitWasCollapsed = this.app.workspace.leftSplit.collapsed;
    this.rightSplitWasCollapsed = this.app.workspace.rightSplit.collapsed;

    document.body.classList.add("focus-mode-active");

    this.applyVisualState();
    this.applyCSSVariables();

    if (this.settings.hideSidebars) {
      this.app.workspace.leftSplit.collapse();
      this.app.workspace.rightSplit.collapse();
    }

    if (this.settings.showExitButton) {
      this.createExitButton();
    }

    this.saveSettings();
  }

  private disable(): void {
    if (!this.isFocused) return;

    this.isFocused = false;
    this.settings.wasActive = false;

    document.body.classList.remove(...FocusModePro.BODY_CLASSES);

    if (this.settings.hideSidebars) {
      if (!this.leftSplitWasCollapsed) {
        this.app.workspace.leftSplit.expand();
      }
      if (!this.rightSplitWasCollapsed) {
        this.app.workspace.rightSplit.expand();
      }
    }

    const style = document.documentElement.style;
    FocusModePro.CSS_VARS.forEach((v) => style.removeProperty(v));

    this.removeExitButton();
    this.saveSettings();
  }

  private reapply(): void {
    this.applyVisualState();
    this.applyCSSVariables();
  }

  private applyVisualState(): void {
    const { classList } = document.body;
    const s = this.settings;

    classList.toggle("focus-hide-tabs", s.hideTabs);
    classList.toggle("focus-hide-properties", s.hideProperties);
    classList.toggle("focus-hide-status", s.hideStatusBar);
    classList.toggle("focus-hide-ribbon", s.hideRibbon);
    classList.toggle("focus-typewriter", s.typewriterMode);
    classList.toggle("focus-centered", s.centerWriting);
    classList.toggle("focus-max-width-enabled", s.centerWriting && s.enableMaxWidth);
  }

  private applyCSSVariables(): void {
    const style = document.documentElement.style;
    style.setProperty("--focus-font-size", `${this.settings.fontSize}px`);
    style.setProperty("--focus-animation-duration", `${this.settings.animationDuration}ms`);

    if (this.settings.enableMaxWidth) {
      style.setProperty("--focus-max-width", `${this.settings.maxWidth}px`);
    } else {
      style.removeProperty("--focus-max-width");
    }
  }

  private createExitButton(): void {
    if (this.exitButton) return;

    const btn = document.body.createEl("button", {
      cls: "focus-exit-button",
      text: "✕ Exit Focus",
      attr: { "aria-label": "Exit Focus Mode", type: "button" },
    });

    this.registerDomEvent(btn, "click", () => this.disable());
    this.exitButton = btn;
  }

  private removeExitButton(): void {
    if (this.exitButton) {
      this.exitButton.remove();
      this.exitButton = null;
    }
  }

  private async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  private async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}

/* =====================================================
   SETTINGS TAB
===================================================== */

class FocusModeSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private plugin: FocusModePro,
  ) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.getSettings();

    containerEl.createEl("h3", { text: "Typography" });

    new Setting(containerEl)
      .setName("Font Size")
      .setDesc("Editor font size while focus mode is active.")
      .addSlider((slider) =>
        slider
          .setLimits(12, 40, 1)
          .setValue(s.fontSize)
          .setDynamicTooltip()
          .onChange((v) => this.plugin.updateSetting("fontSize", v)),
      );

    containerEl.createEl("h3", { text: "Layout" });

    new Setting(containerEl)
      .setName("Centered Writing")
      .setDesc("Center the writing area horizontally within the editor pane.")
      .addToggle((t) =>
        t.setValue(s.centerWriting).onChange((v) => {
          this.plugin.updateSetting("centerWriting", v);
          this.display();
        }),
      );

    if (s.centerWriting) {
      new Setting(containerEl)
        .setName("Limit Max Width")
        .setDesc("Constrain writing area to a maximum width.")
        .addToggle((t) =>
          t.setValue(s.enableMaxWidth).onChange((v) => {
            this.plugin.updateSetting("enableMaxWidth", v);
            this.display();
          }),
        );

      if (s.enableMaxWidth) {
        new Setting(containerEl)
          .setName("Max Width (px)")
          .setDesc("Maximum column width for centered writing.")
          .addSlider((slider) =>
            slider
              .setLimits(400, 1600, 50)
              .setValue(s.maxWidth)
              .setDynamicTooltip()
              .onChange((v) => this.plugin.updateSetting("maxWidth", v)),
          );
      }
    }

    containerEl.createEl("h3", { text: "Visibility" });

    this.addToggle(containerEl, "Hide Sidebars", "Collapse side panels.", "hideSidebars");
    this.addToggle(containerEl, "Hide Tabs", "Hide editor tabs.", "hideTabs");
    this.addToggle(containerEl, "Hide Properties", "Collapse frontmatter panel.", "hideProperties");
    this.addToggle(containerEl, "Hide Status Bar", "Hide bottom status bar.", "hideStatusBar");
    this.addToggle(containerEl, "Hide Ribbon", "Hide icon bar.", "hideRibbon");

    containerEl.createEl("h3", { text: "Behavior" });

    this.addToggle(
      containerEl,
      "Typewriter Mode",
      "Keep active line centered vertically.",
      "typewriterMode",
    );
    this.addToggle(containerEl, "Show Exit Button", "Show floating exit button.", "showExitButton");
    this.addToggle(containerEl, "Remember State", "Restore focus mode on launch.", "rememberState");

    new Setting(containerEl)
      .setName("Animation Duration (ms)")
      .setDesc("Speed of transitions.")
      .addSlider((slider) =>
        slider
          .setLimits(0, 1000, 50)
          .setValue(s.animationDuration)
          .setDynamicTooltip()
          .onChange((v) => this.plugin.updateSetting("animationDuration", v)),
      );
  }

  private addToggle(
    container: HTMLElement,
    name: string,
    desc: string,
    key: keyof FocusModeSettings,
  ): void {
    new Setting(container)
      .setName(name)
      .setDesc(desc)
      .addToggle((t) =>
        t
          .setValue(this.plugin.getSettings()[key] as boolean)
          .onChange((v) => this.plugin.updateSetting(key, v)),
      );
  }
}

/* =====================================================
   FILE FUZZY FINDER MODAL
===================================================== */

class FileFindModal extends FuzzySuggestModal<TAbstractFile> {
  private currentFolder: TFolder | null;
  private readonly goUpSentinel: TFolder;
  private openNewTab = false;

  constructor(app: App, startFolder: TFolder | null = null) {
    super(app);
    this.currentFolder = startFolder;
    this.goUpSentinel = app.vault.getRoot() as TFolder;
    this.refreshUI();

    this.scope.register(["Ctrl"], "Enter", () => {
      this.openNewTab = true;
      (this as any).chooser?.useSelectedItem({ ctrlKey: true } as KeyboardEvent);
      return false;
    });

    this.scope.register(["Meta"], "Enter", () => {
      this.openNewTab = true;
      (this as any).chooser?.useSelectedItem({ metaKey: true } as KeyboardEvent);
      return false;
    });
  }

  private refreshUI(): void {
    const path = this.currentFolder ? `📂 /${this.currentFolder.path}/` : "🔍 Vault";
    this.setPlaceholder(`${path} — Search…`);
    this.setInstructions([
      { command: "↑↓", purpose: "navigate" },
      { command: "↵", purpose: "open / expand" },
      { command: "ctrl+↵", purpose: "open in new tab" },
      { command: "esc", purpose: "close" },
    ]);
  }

  getItems(): TAbstractFile[] {
    if (this.currentFolder === null) {
      return this.app.vault.getAllLoadedFiles();
    }

    const children = [...this.currentFolder.children].sort((a, b) => {
      const af = a instanceof TFolder;
      const bf = b instanceof TFolder;
      if (af !== bf) return af ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    const parent = this.currentFolder.parent;
    if (parent) {
      return [this.goUpSentinel, ...children];
    }
    return children;
  }

  getItemText(item: TAbstractFile): string {
    if (item === this.goUpSentinel) return "..";
    return this.currentFolder === null ? item.path : item.name;
  }

  renderSuggestion(match: import("obsidian").FuzzyMatch<TAbstractFile>, el: HTMLElement): void {
    const item = match.item;
    el.addClass("fmp-file-suggest-item");

    if (item === this.goUpSentinel) {
      const parent = this.currentFolder?.parent;
      el.createEl("span", { cls: "fmp-suggest-title fmp-go-up", text: "↑  .." });
      el.createEl("div", {
        cls: "fmp-suggest-path",
        text: parent?.isRoot() ? "/ (vault root)" : `/${parent?.path ?? ""}`,
      });
      return;
    }

    const isFolder = item instanceof TFolder;
    const name = item.name || item.path;
    const showPath = this.currentFolder === null;
    const parentPath = showPath && item.parent && !item.parent.isRoot() ? item.parent.path : "";

    const titleEl = el.createEl("span", { cls: "fmp-suggest-title" });
    titleEl.createEl("span", { cls: "fmp-suggest-icon", text: isFolder ? "📁 " : "" });
    titleEl.createEl("span", { text: name });

    if (parentPath) {
      el.createEl("div", { cls: "fmp-suggest-path", text: parentPath });
    }
  }

  async onChooseItem(item: TAbstractFile, _evt: MouseEvent | KeyboardEvent): Promise<void> {
    if (item === this.goUpSentinel) {
      const parent = this.currentFolder?.parent ?? null;
      const nextFolder = parent?.isRoot() ? null : (parent ?? null);
      new FileFindModal(this.app, nextFolder).open();
      return;
    }

    if (item instanceof TFolder) {
      new FileFindModal(this.app, item).open();
      return;
    }

    if (!(item instanceof TFile)) return;

    const wantsNewTab = this.openNewTab;
    this.openNewTab = false;

    if (wantsNewTab) {
      await this.app.workspace.getLeaf("tab").openFile(item);
    } else {
      const leaf = this.app.workspace.getMostRecentLeaf() ?? this.app.workspace.getLeaf(false);
      await leaf.openFile(item);
    }
  }
}

/* =====================================================
   TAB SWITCHER MODAL
===================================================== */

class TabSwitcherModal extends Modal {
  private leaves: WorkspaceLeaf[];
  private selectedIndex: number;
  private itemEls: HTMLElement[] = [];
  private onCloseCallback: () => void;

  constructor(
    app: App,
    private plugin: FocusModePro,
    forward: boolean,
    onCloseCallback: () => void,
  ) {
    super(app);
    this.onCloseCallback = onCloseCallback;
    this.leaves = this.collectLeaves();

    const currentIdx = this.findActiveLeafIndex();
    if (this.leaves.length === 0) {
      this.selectedIndex = 0;
    } else {
      this.selectedIndex = forward
        ? (currentIdx + 1) % this.leaves.length
        : (currentIdx - 1 + this.leaves.length) % this.leaves.length;
    }
  }

  private collectLeaves(): WorkspaceLeaf[] {
    const result: WorkspaceLeaf[] = [];
    this.app.workspace.iterateRootLeaves((leaf) => {
      const view = leaf.view as any;
      if (!view.file) return;
      if (view.getViewType() === "empty") return;
      if (!leaf.getDisplayText()) return;
      result.push(leaf);
    });
    return result;
  }

  private findActiveLeafIndex(): number {
    const active = this.app.workspace.activeLeaf;
    const idx = this.leaves.indexOf(active!);
    return idx >= 0 ? idx : 0;
  }

  onOpen(): void {
    if (this.leaves.length === 0) {
      this.close();
      return;
    }

    this.modalEl.addClass("fmp-tab-switcher-modal");
    this.titleEl.hide();
    this.contentEl.addClass("fmp-tab-switcher-content");
    this.contentEl.empty();

    this.buildUI();
    this.updateSelection();
    this.scrollToSelected();

    // Hotkeys within modal
    this.scope.register([], "Tab", (evt: KeyboardEvent) => {
      evt.preventDefault();
      this.navigate(1);
      return false;
    });

    this.scope.register(["Shift"], "Tab", (evt: KeyboardEvent) => {
      evt.preventDefault();
      this.navigate(-1);
      return false;
    });

    this.scope.register([], "Enter", () => {
      this.confirmAndClose();
      return false;
    });

    this.scope.register(["Ctrl"], "Tab", (evt: KeyboardEvent) => {
      evt.preventDefault();
      this.navigate(1);
      return false;
    });

    this.scope.register(["Ctrl", "Shift"], "Tab", (evt: KeyboardEvent) => {
      evt.preventDefault();
      this.navigate(-1);
      return false;
    });

    this.plugin.registerDomEvent(document, "keyup", (evt: KeyboardEvent) => {
      if (evt.key === "Control" || evt.key === "Meta") {
        this.confirmAndClose();
      }
    });
  }

  onClose(): void {
    this.onCloseCallback();
  }

  private buildUI(): void {
    this.contentEl.empty();
    this.itemEls = [];

    const grid = this.contentEl.createEl("div", { cls: "fmp-tab-switcher-grid" });

    for (const [i, leaf] of this.leaves.entries()) {
      const item = grid.createEl("div", { cls: "fmp-tab-switcher-item" });

      const iconEl = item.createEl("div", { cls: "fmp-tab-switcher-icon" });
      setIcon(iconEl, this.getIconForLeaf(leaf));

      item.createEl("div", { cls: "fmp-tab-switcher-title", text: leaf.getDisplayText() });

      this.plugin.registerDomEvent(item, "click", () => {
        this.selectedIndex = i;
        this.confirmAndClose();
      });

      this.plugin.registerDomEvent(item, "mouseover", () => {
        this.selectedIndex = i;
        this.updateSelection();
      });

      this.itemEls.push(item);
    }
  }

  private navigate(direction: number): void {
    this.selectedIndex = (this.selectedIndex + direction + this.leaves.length) % this.leaves.length;
    this.updateSelection();
    this.scrollToSelected();
  }

  private updateSelection(): void {
    this.itemEls.forEach((el, i) => {
      el.toggleClass("fmp-is-selected", i === this.selectedIndex);
    });
  }

  private scrollToSelected(): void {
    this.itemEls[this.selectedIndex]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  private confirmAndClose(): void {
    const leaf = this.leaves[this.selectedIndex];
    this.close();
    if (leaf) {
      this.app.workspace.setActiveLeaf(leaf, { focus: true });
    }
  }

  private getIconForLeaf(leaf: WorkspaceLeaf): string {
    const viewType = leaf.view.getViewType();
    const iconMap: Record<string, string> = {
      markdown: "file-text",
      pdf: "file-text",
      image: "image",
      audio: "headphones",
      video: "monitor",
      canvas: "layout-dashboard",
      graph: "git-fork",
      localgraph: "git-fork",
      search: "search",
      backlink: "links",
      tag: "tag",
      "file-explorer": "folder",
      starred: "star",
      outline: "list",
    };
    return iconMap[viewType] ?? "file";
  }
}
