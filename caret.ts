import { drawSelection, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { CaretMotion } from "./caret-motion";
import { caretColorCss, type CaretColor } from "./caret-colors";

export const CARET_STYLES = ["expand", "blink", "smooth", "phase", "solid"] as const;
export type CaretStyle = (typeof CARET_STYLES)[number];

export function normalizeCaretStyle(value: unknown): CaretStyle {
  return CARET_STYLES.includes(value as CaretStyle) ? (value as CaretStyle) : "expand";
}

/** Reuse CodeMirror's actual cursor markers, rather than duplicating caret coordinates. */
export function createCaretExtension(
  style: CaretStyle,
  smooth: boolean,
  width: number,
  color: CaretColor = "theme",
  custom = "#FFFFFF",
) {
  const pixels = Number.isFinite(width) ? Math.round(Math.max(1, Math.min(5, width))) : 3;
  return [
    drawSelection({ cursorBlinkRate: 0 }),
    EditorView.theme({ "&.fmp-caret": { "--fmp-caret-color": caretColorCss(color, custom) } }),
    EditorView.editorAttributes.of({
      class: [
        "fmp-caret",
        `fmp-caret-${normalizeCaretStyle(style)}`,
        `fmp-caret-width-${pixels}`,
        smooth ? "fmp-caret-motion" : "",
      ]
        .filter(Boolean)
        .join(" "),
    }),
    ViewPlugin.fromClass(
      class {
        private restart = false;
        private readonly motion: CaretMotion | null;

        constructor(private readonly view: EditorView) {
          this.updateClasses();
          this.motion = smooth ? new CaretMotion(view) : null;
        }

        update(update: ViewUpdate): void {
          if (update.selectionSet || update.docChanged || update.focusChanged) {
            this.restart = !this.restart;
          }
          this.updateClasses();
          this.motion?.update(update);
        }

        private updateClasses(): void {
          const classes = this.view.dom.classList;
          classes.toggle("fmp-caret-restart", this.restart);
          classes.toggle(
            "fmp-caret-selection",
            this.view.composing || this.view.state.selection.ranges.some((range) => !range.empty),
          );
        }

        destroy(): void {
          this.motion?.destroy();
          this.view.dom.classList.remove("fmp-caret-restart", "fmp-caret-selection");
        }
      },
    ),
  ];
}
