import type { WorkspaceLeaf } from "obsidian";

interface PdfViewer {
  pdfDocument: object | null;
  currentScaleValue: string;
}

/** Obsidian has no public PDF zoom API. Guard its native PDF.js bridge. */
function pdfViewerFor(leaf: WorkspaceLeaf | null): PdfViewer | null {
  if (!leaf || leaf.view.getViewType() !== "pdf") return null;
  const view = leaf.view as unknown as {
    viewer?: { child?: { pdfViewer?: { pdfViewer?: PdfViewer } } };
  };
  const viewer = view.viewer?.child?.pdfViewer?.pdfViewer;
  return viewer?.pdfDocument && typeof viewer.currentScaleValue === "string" ? viewer : null;
}

/** Apply native fit-width once per opened PDF; respect manual zoom and restore on exit. */
export class PdfWidthController {
  private readonly fitted = new Map<PdfViewer, { document: object; original: string }>();

  sync(leaf: WorkspaceLeaf | null): void {
    try {
      const viewer = pdfViewerFor(leaf);
      if (!viewer?.pdfDocument) return;
      const previous = this.fitted.get(viewer);
      if (previous?.document === viewer.pdfDocument) return;
      const original = viewer.currentScaleValue;
      if (!original) return; // Viewer is still initializing.
      viewer.currentScaleValue = "page-width";
      this.fitted.set(viewer, { document: viewer.pdfDocument, original });
    } catch {
      // Compatibility fallback: do not interfere with an unsupported PDF viewer.
    }
  }

  restore(): void {
    for (const [viewer, { document, original }] of this.fitted) {
      try {
        // Do not touch a different PDF or override subsequent deliberate user zoom.
        if (viewer.pdfDocument === document && viewer.currentScaleValue === "page-width") {
          if (original !== "page-width") viewer.currentScaleValue = original;
        }
      } catch {
        // The leaf may have been destroyed during the focus session.
      }
    }
    this.fitted.clear();
  }
}
