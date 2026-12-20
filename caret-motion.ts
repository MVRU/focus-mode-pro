import type { EditorView, ViewUpdate } from "@codemirror/view";

interface Position {
  x: number;
  y: number;
  marker: HTMLElement;
}

/** Animate CodeMirror's existing marker after its asynchronous layout pass.
 * Unlike a CSS transition this also works when the marker node is replaced.
 */
export class CaretMotion {
  private previous: Position | null = null;
  private animation: Animation | null = null;
  private observer: MutationObserver | null = null;
  private frame: number | null = null;
  private pendingUntil = 0;
  private readonly win: Window;

  constructor(private readonly view: EditorView) {
    this.win = view.dom.ownerDocument.defaultView ?? window;
    this.connect();
  }

  private connect(): void {
    const layer = this.view.scrollDOM.querySelector(".cm-cursorLayer");
    if (!layer) {
      this.frame = this.win.requestAnimationFrame(() => {
        this.frame = null;
        const mounted = this.view.scrollDOM.querySelector(".cm-cursorLayer");
        if (mounted) this.observe(mounted);
      });
    } else this.observe(layer);
  }

  private observe(layer: Element): void {
    this.observer = new MutationObserver(() => this.move());
    this.observer.observe(layer, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    this.move();
  }

  update(update: ViewUpdate): void {
    if (!this.allowed()) {
      this.pendingUntil = 0;
      this.animation?.cancel();
      this.previous = null;
      return;
    }
    if (!this.previous) this.move();
    if (update.selectionSet || update.docChanged) {
      this.pendingUntil = this.win.performance.now() + 250;
    }
  }

  private allowed(): boolean {
    return (
      this.view.hasFocus &&
      !this.view.composing &&
      this.view.state.selection.ranges.every((range) => range.empty) &&
      !this.win.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    );
  }

  private move(): void {
    const marker = this.view.scrollDOM.querySelector<HTMLElement>(
      ".cm-cursorLayer .cm-cursor-primary",
    );
    if (!marker || !this.allowed()) {
      this.animation?.cancel();
      this.previous = null;
      this.pendingUntil = 0;
      return;
    }
    const x = Number.parseFloat(marker.style.left);
    const y = Number.parseFloat(marker.style.top);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const previous = this.previous;
    this.previous = { x, y, marker };
    // The layer's blink style can change before CodeMirror's next measurement.
    // Keep the movement pending until the marker itself actually changes.
    if (previous && previous.x === x && previous.y === y && previous.marker === marker) return;
    const animate = this.pendingUntil > this.win.performance.now();
    this.pendingUntil = 0;
    if (!animate || !previous || typeof marker.animate !== "function") return;
    let dx = previous.x - x;
    let dy = previous.y - y;
    // Continue from the actually rendered position if the user is typing rapidly.
    if (this.animation && previous.marker === marker) {
      try {
        const transform = this.win.getComputedStyle(marker).transform;
        if (transform !== "none") {
          const matrix = new DOMMatrixReadOnly(transform);
          dx += matrix.m41;
          dy += matrix.m42;
        }
      } catch {
        /* Native coordinates are a safe fallback. */
      }
    }
    this.animation?.cancel();
    if (Math.abs(dx) + Math.abs(dy) < 0.5 || Math.abs(dy) > this.view.scrollDOM.clientHeight)
      return;
    this.animation = marker.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
      { duration: 125, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
  }

  destroy(): void {
    this.observer?.disconnect();
    this.animation?.cancel();
    if (this.frame !== null) this.win.cancelAnimationFrame(this.frame);
  }
}
