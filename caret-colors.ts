export const THEME_CARET_COLORS = {
  theme: { label: "Theme cursor", variable: "--caret-color" },
  accent: { label: "Theme accent", variable: "--interactive-accent" },
  text: { label: "Theme text", variable: "--text-normal" },
  link: { label: "Theme link", variable: "--link-color" },
  red: { label: "Theme red", variable: "--color-red" },
  orange: { label: "Theme orange", variable: "--color-orange" },
  yellow: { label: "Theme yellow", variable: "--color-yellow" },
  green: { label: "Theme green", variable: "--color-green" },
  cyan: { label: "Theme cyan", variable: "--color-cyan" },
  blue: { label: "Theme blue", variable: "--color-blue" },
  purple: { label: "Theme purple", variable: "--color-purple" },
  pink: { label: "Theme pink", variable: "--color-pink" },
} as const;

export type CaretColor = keyof typeof THEME_CARET_COLORS | "custom";

export function normalizeCaretColor(value: unknown): CaretColor {
  return value === "custom" ||
    (typeof value === "string" && Object.prototype.hasOwnProperty.call(THEME_CARET_COLORS, value))
    ? (value as CaretColor)
    : "theme";
}

export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^#?([\da-f]{6}|[\da-f]{3})$/i);
  if (!match) return null;
  const hex = match[1].toUpperCase();
  return "#" + (hex.length === 3 ? [...hex].map((char) => char.repeat(2)).join("") : hex);
}

export function caretColorCss(source: CaretColor, custom: string): string {
  const color = normalizeCaretColor(source);
  return color === "custom"
    ? (normalizeHex(custom) ?? "var(--caret-color, var(--text-normal))")
    : `var(${THEME_CARET_COLORS[color].variable}, var(--caret-color, var(--text-normal)))`;
}

/** Resolve CSS colors (including color-mix and palette aliases) using the browser. */
export interface CaretColorOption {
  label: string;
  hex: string | null;
}

export function themeCaretPalette(element: HTMLElement): Record<string, CaretColorOption> {
  const doc = element.ownerDocument;
  const win = doc.defaultView;
  const options: Record<string, CaretColorOption> = {
    theme: { label: "Theme cursor (automatic)", hex: null },
  };
  if (!win) return options;
  const probe = doc.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
  const canvas = doc.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return options;
  element.appendChild(probe);
  try {
    for (const [key, item] of Object.entries(THEME_CARET_COLORS)) {
      const token = win.getComputedStyle(element).getPropertyValue(item.variable).trim();
      if (!token) continue;
      probe.style.color = `var(${item.variable})`;
      const color = win.getComputedStyle(probe).color;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const pixels = ctx.getImageData(0, 0, 1, 1).data;
      if (pixels[3] < 16) continue;
      const hex =
        "#" +
        Array.from(pixels.slice(0, 3), (n) => n.toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase();
      options[key] = { label: key === "theme" ? "Theme cursor (automatic)" : item.label, hex };
    }
  } finally {
    probe.remove();
  }
  return options;
}
