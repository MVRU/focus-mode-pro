import { describe, expect, it, vi } from "vitest";
import { normalizeCaretStyle, createCaretExtension } from "../caret";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { caretColorCss, normalizeCaretColor, normalizeHex } from "../caret-colors";
import FocusModePro from "../main";

describe("Enhanced caret", () => {
  it("defaults to Expand, 3px, and smooth movement, with a disable switch", async () => {
    const plugin = new FocusModePro();
    await plugin.onload();
    expect(plugin.settings).toMatchObject({
      enhancedCaret: true,
      caretStyle: "expand",
      smoothCaret: true,
      caretWidth: 3,
    });
    const extensions = vi.mocked(plugin.registerEditorExtension).mock.calls[0][0] as unknown[];
    expect(extensions).toHaveLength(1);
    await plugin.updateSetting("enhancedCaret", false);
    expect(extensions).toHaveLength(0);
    await plugin.updateSetting("enhancedCaret", true);
    expect(extensions).toHaveLength(1);
    plugin.onunload();
  });

  it("maps every style to editor classes and clamps invalid width safely", () => {
    for (const style of ["expand", "blink", "smooth", "phase", "solid"] as const) {
      const state = EditorState.create({ extensions: createCaretExtension(style, true, 99) });
      const attrs = state.facet(EditorView.editorAttributes);
      expect(attrs).toContainEqual({
        class: `fmp-caret fmp-caret-${style} fmp-caret-width-5 fmp-caret-motion`,
      });
    }
    expect(normalizeCaretStyle("unknown")).toBe("expand");
  });
});

describe("Theme-aware caret colors", () => {
  it("follows theme variables and validates custom RGB HEX", () => {
    expect(caretColorCss("accent", "#FFFFFF")).toBe(
      "var(--interactive-accent, var(--caret-color, var(--text-normal)))",
    );
    expect(caretColorCss("custom", "f84")).toBe("#FF8844");
    expect(normalizeHex("#xyz")).toBeNull();
    expect(normalizeCaretColor("unknown")).toBe("theme");
    expect(caretColorCss("custom", "bad input")).toBe("var(--caret-color, var(--text-normal))");
  });

  it("reconfigures existing editor extensions when the user changes color", async () => {
    const plugin = new FocusModePro();
    await plugin.onload();
    expect(plugin.settings.caretColor).toBe("theme");
    await plugin.updateSetting("caretColor", "accent");
    await plugin.updateSetting("caretHex", "#123456");
    expect(plugin.app.workspace.updateOptions).toHaveBeenCalledTimes(2);
    plugin.onunload();
  });
});
