# Focus Mode Pro

Focus Mode Pro is an Obsidian plugin designed for deep work, providing a minimalist writing environment and high-efficiency navigation tools.

## Features

- **Advanced Focus Mode**: A togglable distraction-free environment.
  - Automatically hides sidebars, ribbons, tabs, and status bars.
  - Centered writing area with configurable maximum width.
  - Dynamic font size adjustments for optimal readability.
  - Fit-to-width for standalone PDFs and images, enabled by default. Disable non-Markdown fitting (or PDF/image fitting individually) without exiting focus mode. Canvas, graph and other specialized views retain their native zoom; focus mode still hides workspace chrome.

https://github.com/user-attachments/assets/04a13a24-2602-4762-bda1-2242f467dda8

- **File Finder**: A lightning-fast modal for searching files and navigating your vault without leaving the keyboard.
- **Tab Switcher**: Windows-style `Ctrl+Tab` experience to quickly cycle through open documents.

https://github.com/user-attachments/assets/68e6cd8f-9cc7-4ab9-9f5f-ddc9ad2f7485

- **Enhanced text cursor**: Theme-aware 3px caret by default, with Expand, Blink, Smooth, Phase, and Solid animations and smooth movement. Configurable width, visual theme-derived color palette with swatches or custom HEX color, and reduced-motion support. Position animation follows the actual CodeMirror marker, including rapid movement.
- **Typewriter Mode**: Works independently of Focus Mode and keeps your active line vertically centered while editing (temporarily pauses during text selection), preventing "bottom-of-the-screen" fatigue.
- **Acoustic Feedback**: Minimalist acoustic ticks for typing, deletion, vertical cursor movement, and UI interactions. Dialog and shortcut feedback uses one short cue without layered duplicates.
- **Performance Optimized**: Built for speed using native Obsidian APIs and lightweight CSS transitions.

## Technical Details

### Compatibility

- **Obsidian Version**: Requires v1.7.2 or higher.
- **Platform**: Desktop (macOS tested; Windows and Linux keyboard bindings provided). Mobile compatibility is not verified.

### How it Works

- **Focus Mode**: Uses a custom CSS injection system to dynamically toggle UI elements via class body manipulation.
- **File Finder**: Uses Obsidian’s `FuzzySuggestModal` to search loaded vault files and navigate folders.
- **Enhanced text cursor**: Reuses CodeMirror’s selection markers and animates movement between their measured positions.
- **Typewriter Mode**: Leverages the CodeMirror 6 editor API to manage scroll offsets dynamically based on the cursor position.

### Known Limitations

- May conflict with other plugins that heavily modify the editor's scroll behavior or force-hide UI elements via persistent CSS.
- Tab Switcher behavior depends on global hotkey availability (see [Hotkeys and Conflicts](#hotkeys-and-conflicts)).
- PDF fit-to-width depends on a guarded internal Obsidian PDF.js bridge; unsupported viewer versions retain native zoom.

## Plugin Settings

<img width="798" height="879" alt="Settings Overview" src="https://github.com/user-attachments/assets/a4b1d959-2caf-4159-a2ef-e79745418209" />
<img width="790" height="392" alt="Typography Settings" src="https://github.com/user-attachments/assets/4d858b1c-afb0-4e75-84c4-b30cdc79a680" />

## Installation

### Manual Installation

1. Download the latest release (`main.js`, `manifest.json`, `styles.css`) from the [Releases](https://github.com/MVRU/focus-mode-pro/releases) page.
2. Create a folder named `focus-mode-pro` in your vault's `.obsidian/plugins/` directory.
3. Move the downloaded files into that folder.
4. Reload Obsidian or enable the plugin in **Settings > Community plugins**.

## Hotkeys and Conflicts

> [!WARNING]
> The visual Ctrl+Tab switcher intentionally replaces Obsidian’s native tab navigation. Disable **Use Ctrl+Tab switcher** in Focus Mode Pro settings to restore native behavior. The other default shortcuts can be customized in **Settings > Hotkeys**.

<img width="776" height="285" alt="Hotkey Configuration" src="https://github.com/user-attachments/assets/c17a64e0-87e6-4c9d-815f-e608ef396c09" />

### Default Shortcuts

| Action                 | macOS            | Windows/Linux  |
| ---------------------- | ---------------- | -------------- |
| Toggle focus mode      | Cmd + Option + Z | Ctrl + Alt + Z |
| Open file finder       | Ctrl + Shift + F | Ctrl + Alt + F |
| Toggle typewriter mode | Cmd + Option + T | Ctrl + Alt + T |
| Visual tab switcher    | Ctrl + Tab       | Ctrl + Tab     |

Hold **Ctrl** while pressing **Tab** to advance or **Shift + Tab** to go backward; release Ctrl to confirm. Escape cancels. Cmd+Tab and Alt+Tab are not intercepted. The switcher can also be opened from the command palette and navigated with Tab, Shift+Tab, and Enter.

In File Finder, use arrows to navigate, Enter to open or expand, and Cmd+Enter on macOS / Ctrl+Enter on Windows or Linux to open a file in a new tab.

## Roadmap & Future Functionalities

### 1. Semantic Context Isolation (Graph-Based Scoping)

Transform the vault from a flat file system into a focused knowledge cluster during deep work sessions.

- **Scoped Search**: Restrict the `File Finder` and global search to index only 1st and 2nd-degree connections (links) or notes sharing the same active `#tags`. This eliminates "noise" from unrelated projects.
- **Focus Lockdown**: An optional "hard-gate" that prevents opening files outside the current semantic scope, mitigating context-switching and "rabbit-hole" browsing.

### 2. UI Noise Suppression (Silent Mode)

- **Toast Interception**: An optional toggle to suppress all Obsidian system notifications and third-party "toasts" while Focus Mode is active.
- **Zero-Distraction Environment**: Ensure that background sync messages or plugin updates do not interrupt the visual flow of the editor.

### 3. Atomic Note Guardrails (Threshold Alerts)

Promote a more modular and interconnected vault by monitoring note density.

- **Character Thresholds**: Set a configurable soft-limit for `.md` files. Once exceeded, a subtle visual indicator appears (e.g., a progress bar or border color shift).
- **Architectural Incentive**: This encourages the "Atomic Note" principle, signaling the user to refactor long documents into smaller, linked entities to maintain a healthy knowledge graph.

### 4. Live Session Telemetry (Focus Analytics)

A minimalist, toggleable telemetry bar at the bottom of the workspace providing real-time performance data:

- **Flow Duration**: Total time spent in the current Focus Mode session.
- **Write Velocity**: Average Words Per Minute (WPM) and keystroke consistency.
- **Focus Depth**: A metric tracking the frequency of window-blur events (times you left Obsidian) to evaluate the quality of the session.

## Development

Use Node.js 24 LTS and the pinned pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm test
```

The build produces `main.js`; install it together with `manifest.json` and `styles.css` in a separate test vault before publishing a release.

## Contributions

Contributions are welcome! Focus Mode Pro is open-source.

1. **Fork** the repository.
2. Create a feature branch.
3. Submit a **Pull Request**.

_Note: The `main` branch is protected. All contributions must be made via approved Pull Requests._

## License

This project is licensed under the [MIT License](LICENSE).

---

Created by **Marina Milo**.
