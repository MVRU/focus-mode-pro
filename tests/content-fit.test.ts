import { describe, expect, it, vi } from "vitest";
import type { WorkspaceLeaf } from "obsidian";
import { PdfWidthController } from "../content-fit";
import FocusModePro from "../main";

function pdf(scale = "page-height") {
  const viewer = { pdfDocument: {} as object | null, currentScaleValue: scale };
  const leaf = {
    view: { getViewType: () => "pdf", viewer: { child: { pdfViewer: { pdfViewer: viewer } } } },
  } as unknown as WorkspaceLeaf;
  return { viewer, leaf };
}

describe("PDF fit width", () => {
  it("sets native width fit and restores the original zoom", () => {
    const { viewer, leaf } = pdf("0.75");
    const controller = new PdfWidthController();
    controller.sync(leaf);
    expect(viewer.currentScaleValue).toBe("page-width");
    controller.restore();
    expect(viewer.currentScaleValue).toBe("0.75");
  });

  it("waits for the PDF to load and preserves subsequent manual zoom", () => {
    const { viewer, leaf } = pdf();
    const controller = new PdfWidthController();
    viewer.pdfDocument = null;
    controller.sync(leaf);
    expect(viewer.currentScaleValue).toBe("page-height");
    viewer.pdfDocument = {};
    controller.sync(leaf);
    expect(viewer.currentScaleValue).toBe("page-width");
    viewer.currentScaleValue = "1.25";
    controller.sync(leaf);
    controller.restore();
    expect(viewer.currentScaleValue).toBe("1.25");
  });

  it("does not restore the previous document's zoom to a replacement PDF", () => {
    const { viewer, leaf } = pdf("0.5");
    const controller = new PdfWidthController();
    controller.sync(leaf);
    viewer.pdfDocument = {};
    viewer.currentScaleValue = "page-fit";
    controller.sync(leaf);
    expect(viewer.currentScaleValue).toBe("page-width");
    controller.restore();
    expect(viewer.currentScaleValue).toBe("page-fit");
  });

  it("ignores non-PDF and incomplete viewer objects without throwing", () => {
    const controller = new PdfWidthController();
    expect(() => controller.sync(null)).not.toThrow();
    expect(() =>
      controller.sync({ view: { getViewType: () => "markdown" } } as WorkspaceLeaf),
    ).not.toThrow();
    expect(() =>
      controller.sync({ view: { getViewType: () => "pdf" } } as WorkspaceLeaf),
    ).not.toThrow();
  });

  it("disabling non-Markdown fitting restores zoom while maintaining focus mode", async () => {
    const plugin = new FocusModePro();
    const { viewer, leaf } = pdf();
    vi.mocked(plugin.loadData).mockResolvedValue({ enableSounds: false });
    vi.mocked(plugin.app.workspace.getMostRecentLeaf).mockReturnValue(leaf);
    await plugin.onload();
    plugin.toggle();
    expect(viewer.currentScaleValue).toBe("page-width");
    expect(document.body.classList.contains("focus-fit-images")).toBe(true);
    await plugin.updateSetting("fitNonMarkdown", false);
    expect(viewer.currentScaleValue).toBe("page-height");
    expect(document.body.classList.contains("focus-fit-images")).toBe(false);
    expect(document.body.classList.contains("focus-mode-active")).toBe(true);
    plugin.onunload();
  });
});
