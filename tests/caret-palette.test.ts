import { describe, expect, it, vi } from "vitest";
import { renderCaretPalette } from "../caret-palette";

describe("Visual caret color palette", () => {
  it("shows a real swatch and HEX label for every palette option", () => {
    const container = document.createElement("div");
    const selected = vi.fn();
    const palette = renderCaretPalette(
      container,
      {
        theme: { label: "Theme cursor", hex: "#917959" },
        green: { label: "Theme green", hex: "#50C465" },
        custom: { label: "Custom HEX color", hex: "#FFFFFF" },
      },
      "theme",
      selected,
    );
    const buttons = Array.from(container.querySelectorAll("button"));
    expect(buttons).toHaveLength(3);
    expect(
      buttons[1].querySelector<HTMLElement>(".fmp-caret-color-swatch")?.style.backgroundColor,
    ).toBe("rgb(80, 196, 101)");
    expect(buttons[1].textContent).toContain("#50C465");
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    buttons[1].click();
    expect(selected).toHaveBeenCalledWith("green");
    expect(buttons[0].getAttribute("aria-pressed")).toBe("false");
    expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
    palette.updateColor("custom", "#AA33FF");
    expect(
      buttons[2].querySelector<HTMLElement>(".fmp-caret-color-swatch")?.style.backgroundColor,
    ).toBe("rgb(170, 51, 255)");
    expect(buttons[2].textContent).toContain("#AA33FF");
  });
});
