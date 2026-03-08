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
  MarkdownView,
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

import { SoundManager } from "./audio";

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
  enableSounds: boolean;
  enableTypingSounds: boolean;
  uiVolume: number;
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
  enableSounds: true,
  enableTypingSounds: true,
  uiVolume: 50,
};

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

    SoundManager.setEnabled(this.settings.enableSounds);
    SoundManager.setVolume(this.settings.uiVolume / 100);

    this.addCommand({
      id: "toggle-focus-mode",
      name: "Toggle focus mode",
      callback: () => this.toggle(),
    });

    this.addCommand({
      id: "open-file-finder",
      name: "Open file finder",
      callback: () => {
        SoundManager.playFileFinderOpen();
        new FileFindModal(this.app).open();
      },
    });

    this.addCommand({
      id: "open-tab-switcher",
      name: "Open tab switcher",
      callback: () => {
        if (!this.tabSwitcherOpen) {
          SoundManager.playTabSwitcherOpen();
          this.tabSwitcherOpen = true;
          new TabSwitcherModal(this.app, this, true, () => {
            this.tabSwitcherOpen = false;
          }).open();
        }
      },
    });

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
        SoundManager.playTabSwitcherOpen();
        this.tabSwitcherOpen = true;
        new TabSwitcherModal(this.app, this, forward, () => {
          this.tabSwitcherOpen = false;
        }).open();
      },
      true,
    );

    this.registerEvent(
      // @ts-expect-error - undocumented event
      this.app.workspace.on("cursor-activity", (leaf: WorkspaceLeaf) => {
        if (this.isFocused && this.settings.typewriterMode) {
          const view = leaf.view;
          if (view instanceof MarkdownView) {
            const editor = view.editor;
            if (editor) {
              const cursor = editor.getCursor();
              editor.scrollIntoView({ from: cursor, to: cursor }, true);
            }
          }
        }
      }),
    );

    this.registerDomEvent(
      document,
      "keydown",
      (evt: KeyboardEvent) => {
        if (!this.settings.enableSounds) return;

        const target = evt.target as HTMLElement;
        if (!target) return;

        if (target.closest(".modal") || target.closest(".prompt")) {
          if (
            evt.key === "ArrowUp" ||
            evt.key === "ArrowDown" ||
            (evt.ctrlKey && (evt.key === "n" || evt.key === "p"))
          ) {
            SoundManager.playNavigation();
          } else if (evt.key === "Enter") {
            SoundManager.playSelect();
          } else if (evt.key === "Escape") {
            SoundManager.playModalClose();
          }
          return;
        }

        if (evt.key === "Escape") {
          SoundManager.playModalClose();
        }

        if (evt.key === "w" && (evt.ctrlKey || evt.metaKey)) {
          SoundManager.playTabClose();
        }

        if (this.settings.enableTypingSounds) {
          if (target.hasClass("cm-content") || target.closest(".cm-content")) {
            if (evt.key === "Backspace") {
              if (evt.ctrlKey || evt.metaKey) {
                SoundManager.playDeleteWord();
              } else {
                SoundManager.playDelete();
              }
            } else if (evt.key === "Enter") {
              SoundManager.playType(0.18);
            } else if (evt.key === "Delete") {
              SoundManager.playDelete();
            } else if (evt.key.length === 1 && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
              SoundManager.playType();
            }
          }
        }
      },
      true,
    );

    const observer = new MutationObserver((mutations) => {
      if (!this.settings.enableSounds) return;
      for (const mutation of mutations) {
        for (const node of Array.from(mutation.addedNodes)) {
          if (node instanceof HTMLElement) {
            if (node.hasClass("modal-container") || node.hasClass("prompt")) {
              SoundManager.playModalOpen();
              return;
            }
          }
        }
        for (const node of Array.from(mutation.removedNodes)) {
          if (node instanceof HTMLElement) {
            if (node.hasClass("modal-container") || node.hasClass("prompt")) {
              SoundManager.playModalClose();
              return;
            }
          }
        }
      }
    });

    observer.observe(document.body, { childList: true });

    this.register(() => observer.disconnect());

    this.addRibbonIcon("maximize", "Toggle focus mode", () => this.toggle());
    this.addSettingTab(new FocusModeSettingTab(this.app, this));

    this.app.workspace.onLayoutReady(() => {
      if (this.settings.rememberState && this.settings.wasActive) {
        this.enable();
      }
    });
  }

  onunload(): void {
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
    if (key === "enableSounds") {
      SoundManager.setEnabled(value as boolean);
    } else if (key === "uiVolume") {
      SoundManager.setVolume((value as number) / 100);
    }
    if (this.isFocused) {
      this.reapply();
    }
  }

  private enable(): void {
    if (this.isFocused) return;

    SoundManager.playFocusModeToggle(true);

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

    void this.saveSettings();
  }

  private disable(): void {
    if (!this.isFocused) return;

    SoundManager.playFocusModeToggle(false);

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
    void this.saveSettings();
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
      attr: { "aria-label": "Exit focus mode", type: "button" },
    });
    setIcon(btn, "cross");
    btn.createSpan({ text: " Exit focus" });

    btn.onclick = () => this.disable();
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

    new Setting(containerEl).setName("Audio & Feedback").setHeading();

    this.addToggle(
      containerEl,
      "Enable UI sounds",
      "Play elegant acoustic ticks when interacting with menus, modales, and settings.",
      "enableSounds",
    );

    this.addToggle(
      containerEl,
      "Enable typing sounds",
      "Play minimalist acoustic ticks when typing or deleting characters in the editor.",
      "enableTypingSounds",
    );

    new Setting(containerEl)
      .setName("UI sound volume")
      .setDesc("Adjust the volume of the UI feedback sounds.")
      .addSlider((slider) =>
        slider
          .setLimits(0, 100, 1)
          .setValue(s.uiVolume)
          .setDynamicTooltip()
          .onChange((v) => {
            void this.plugin.updateSetting("uiVolume", v);
            if (this.plugin.getSettings().enableSounds) {
              SoundManager.playInteraction();
            }
          }),
      );

    new Setting(containerEl).setName("Typography").setHeading();

    new Setting(containerEl)
      .setName("Font size")
      .setDesc("Editor font size while focus mode is active.")
      .addSlider((slider) =>
        slider
          .setLimits(12, 40, 1)
          .setValue(s.fontSize)
          .setDynamicTooltip()
          .onChange((v) => void this.plugin.updateSetting("fontSize", v)),
      );

    new Setting(containerEl).setName("Layout").setHeading();

    new Setting(containerEl)
      .setName("Centered writing")
      .setDesc("Center the writing area horizontally within the editor pane.")
      .addToggle((t) =>
        t.setValue(s.centerWriting).onChange((v) => {
          void this.plugin.updateSetting("centerWriting", v);
          this.display();
        }),
      );

    if (s.centerWriting) {
      new Setting(containerEl)
        .setName("Limit max width")
        .setDesc("Constrain writing area to a maximum width.")
        .addToggle((t) =>
          t.setValue(s.enableMaxWidth).onChange((v) => {
            void this.plugin.updateSetting("enableMaxWidth", v);
            this.display();
          }),
        );

      if (s.enableMaxWidth) {
        new Setting(containerEl)
          .setName("Max width (px)")
          .setDesc("Maximum column width for centered writing.")
          .addSlider((slider) =>
            slider
              .setLimits(400, 1600, 50)
              .setValue(s.maxWidth)
              .setDynamicTooltip()
              .onChange((v) => void this.plugin.updateSetting("maxWidth", v)),
          );
      }
    }

    new Setting(containerEl).setName("Visibility").setHeading();

    this.addToggle(containerEl, "Hide sidebars", "Collapse side panels.", "hideSidebars");
    this.addToggle(containerEl, "Hide tabs", "Hide editor tabs.", "hideTabs");
    this.addToggle(containerEl, "Hide properties", "Collapse frontmatter panel.", "hideProperties");
    this.addToggle(containerEl, "Hide status bar", "Hide bottom status bar.", "hideStatusBar");
    this.addToggle(containerEl, "Hide ribbon", "Hide icon bar.", "hideRibbon");

    new Setting(containerEl).setName("Behavior").setHeading();

    this.addToggle(
      containerEl,
      "Typewriter mode",
      "Keep active line centered vertically.",
      "typewriterMode",
    );
    this.addToggle(containerEl, "Show exit button", "Show floating exit button.", "showExitButton");
    this.addToggle(containerEl, "Remember state", "Restore focus mode on launch.", "rememberState");

    new Setting(containerEl)
      .setName("Animation duration (ms)")
      .setDesc("Speed of transitions.")
      .addSlider((slider) =>
        slider
          .setLimits(0, 1000, 50)
          .setValue(s.animationDuration)
          .setDynamicTooltip()
          .onChange((v) => void this.plugin.updateSetting("animationDuration", v)),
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
        t.setValue(!!this.plugin.getSettings()[key]).onChange((v) => {
          if (this.plugin.getSettings().enableSounds) {
            SoundManager.playInteraction();
          }
          void this.plugin.updateSetting(key, v);
        }),
      );
  }
}

class FileFindModal extends FuzzySuggestModal<TAbstractFile> {
  private currentFolder: TFolder | null;
  private readonly goUpSentinel: TFolder;
  private openNewTab = false;

  constructor(app: App, startFolder: TFolder | null = null) {
    super(app);
    this.currentFolder = startFolder;
    const root = app.vault.getRoot();
    if (!(root instanceof TFolder)) throw new Error("Vault root is not a folder.");
    this.goUpSentinel = root;
    this.refreshUI();

    this.scope.register(["Ctrl"], "Enter", () => {
      this.openNewTab = true;
      // @ts-expect-error - undocumented Obsidian UI API
      this.chooser?.useSelectedItem(new MouseEvent("click", { ctrlKey: true }));
      return false;
    });

    this.scope.register(["Meta"], "Enter", () => {
      this.openNewTab = true;
      // @ts-expect-error - undocumented Obsidian UI API
      this.chooser?.useSelectedItem(new MouseEvent("click", { metaKey: true }));
      return false;
    });

    this.scope.register([], "ArrowUp", () => {
      SoundManager.playNavigation();
      return false;
    });
    this.scope.register([], "ArrowDown", () => {
      SoundManager.playNavigation();
      return false;
    });
    this.scope.register(["Ctrl"], "n", () => {
      SoundManager.playNavigation();
      return false;
    });
    this.scope.register(["Ctrl"], "p", () => {
      SoundManager.playNavigation();
      return false;
    });
  }

  private refreshUI(): void {
    const path = this.currentFolder ? `/${this.currentFolder.path}/` : "Vault";
    this.setPlaceholder(`${path} — Search...`);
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
      const titleEl = el.createEl("span", { cls: "fmp-suggest-title fmp-go-up" });
      setIcon(titleEl, "corner-up-left");
      titleEl.createSpan({ text: " .." });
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
    const iconEl = titleEl.createSpan({ cls: "fmp-suggest-icon" });
    setIcon(iconEl, isFolder ? "folder" : "file-text");
    titleEl.createSpan({ text: ` ${name}` });

    if (parentPath) {
      el.createEl("div", { cls: "fmp-suggest-path", text: parentPath });
    }
  }

  onChooseItem(item: TAbstractFile, _evt: MouseEvent | KeyboardEvent): void {
    SoundManager.playSelect();

    if (item === this.goUpSentinel) {
      const parent = this.currentFolder?.parent ?? null;
      const nextFolder = parent?.isRoot() ? null : parent;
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
      void this.app.workspace.getLeaf("tab").openFile(item);
    } else {
      const leaf = this.app.workspace.getMostRecentLeaf() ?? this.app.workspace.getLeaf(false);
      void leaf.openFile(item);
    }
  }
}

class TabSwitcherModal extends Modal {
  private leaves: WorkspaceLeaf[];
  private selectedIndex: number;
  private itemEls: HTMLElement[] = [];
  private onCloseCallback: () => void;

  constructor(app: App, _plugin: FocusModePro, forward: boolean, onCloseCallback: () => void) {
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
      const view = leaf.view;
      if (!("file" in view) || !view.file) return;
      if (view.getViewType() === "empty") return;
      if (!leaf.getDisplayText()) return;
      result.push(leaf);
    });
    return result;
  }

  private findActiveLeafIndex(): number {
    const active = this.app.workspace.getMostRecentLeaf();
    const idx = active ? this.leaves.indexOf(active) : -1;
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

    this.onKeyUp = this.onKeyUp.bind(this);
    document.addEventListener("keyup", this.onKeyUp);
  }

  private onKeyUp(evt: KeyboardEvent): void {
    if (evt.key === "Control" || evt.key === "Meta") {
      this.confirmAndClose();
    }
  }

  onClose(): void {
    document.removeEventListener("keyup", this.onKeyUp);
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

      item.onclick = () => {
        this.selectedIndex = i;
        this.confirmAndClose();
      };

      item.onmouseover = () => {
        this.selectedIndex = i;
        this.updateSelection();
      };

      this.itemEls.push(item);
    }
  }

  private navigate(direction: number): void {
    const nextIdx = (this.selectedIndex + direction + this.leaves.length) % this.leaves.length;
    if (this.selectedIndex !== nextIdx) {
      SoundManager.playNavigation();
    }
    this.selectedIndex = nextIdx;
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
    SoundManager.playSelect();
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
