import { normalizeHex, type CaretColorOption } from "./caret-colors";

/** Visible, keyboard-accessible color tiles replace the OS-managed native select. */
export function renderCaretPalette(
  container: HTMLElement,
  options: Record<string, CaretColorOption>,
  selected: string,
  onSelect: (value: string) => void,
) {
  const doc = container.ownerDocument;
  const grid = doc.createElement("div");
  grid.className = "fmp-caret-palette-grid";
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Cursor color palette");
  container.appendChild(grid);
  const buttons = new Map<string, HTMLButtonElement>();
  const previews = new Map<string, { swatch: HTMLElement; hex: HTMLElement }>();

  function select(value: string) {
    for (const [key, button] of buttons) {
      button.setAttribute("aria-pressed", String(key === value));
    }
  }

  function updateColor(key: string, hex: string | null) {
    const preview = previews.get(key);
    if (!preview) return;
    const color = normalizeHex(hex);
    preview.swatch.style.backgroundColor = color ?? "";
    preview.swatch.classList.toggle("fmp-caret-swatch-fallback", !color);
    preview.hex.textContent = color ?? "Theme default";
    const button = buttons.get(key);
    button?.setAttribute("aria-label", `${options[key].label}, ${preview.hex.textContent}`);
  }

  for (const [key, option] of Object.entries(options)) {
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "fmp-caret-color-tile";
    const swatch = doc.createElement("span");
    swatch.className = "fmp-caret-color-swatch";
    swatch.setAttribute("aria-hidden", "true");
    const details = doc.createElement("span");
    details.className = "fmp-caret-color-details";
    const label = doc.createElement("span");
    label.className = "fmp-caret-color-label";
    label.textContent = option.label;
    const hex = doc.createElement("span");
    hex.className = "fmp-caret-color-hex";
    details.append(label, hex);
    button.append(swatch, details);
    grid.append(button);
    buttons.set(key, button);
    previews.set(key, { swatch, hex });
    updateColor(key, option.hex);
    button.addEventListener("click", () => {
      select(key);
      onSelect(key);
    });
  }
  select(selected);
  return { select, updateColor };
}
