import { EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";

/** Center the actual cursor (including wrapped lines) after CM6 updates finish. */
export const typewriterExtension = [
  EditorView.editorAttributes.of({ class: "fmp-typewriter" }),
  ViewPlugin.fromClass(
    class {
      private frame: number | null = null;
      private readonly ownerWindow: Window;

      constructor(private readonly view: EditorView) {
        this.ownerWindow = view.dom.ownerDocument.defaultView ?? window;
        this.scheduleCenter();
      }

      update(update: ViewUpdate): void {
        if (update.selectionSet || update.docChanged || update.focusChanged) {
          this.scheduleCenter();
        }
      }

      private scheduleCenter(): void {
        if (!this.canCenter() || this.frame !== null) return;
        // Dispatching within ViewPlugin.update is forbidden by CodeMirror.
        this.frame = this.ownerWindow.requestAnimationFrame(() => {
          this.frame = null;
          if (!this.canCenter()) return;
          this.view.dispatch({
            effects: EditorView.scrollIntoView(this.view.state.selection.main.head, {
              y: "center",
            }),
          });
        });
      }

      private canCenter(): boolean {
        return (
          this.view.hasFocus &&
          !this.view.composing &&
          this.view.state.selection.ranges.every((range) => range.empty)
        );
      }

      destroy(): void {
        if (this.frame !== null) this.ownerWindow.cancelAnimationFrame(this.frame);
      }
    },
  ),
];
