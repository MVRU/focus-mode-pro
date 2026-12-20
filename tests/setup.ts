/**
 * Vitest setup — Obsidian DOM Extensions Polyfill
 *
 * Obsidian extends the native DOM with helper methods like createEl(), addClass(), hasClass(),
 * toggleClass(), createSpan(), createDiv(). Since jsdom does not include these,
 * we polyfill them on HTMLElement.prototype so the plugin source code works in tests.
 */

function createEl<K extends keyof HTMLElementTagNameMap>(
  this: HTMLElement,
  tag: K,
  opts?: { cls?: string | string[]; text?: string; attr?: Record<string, string> },
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (opts?.cls) {
    const classes = Array.isArray(opts.cls) ? opts.cls : opts.cls.split(" ");
    el.classList.add(...classes.filter(Boolean));
  }
  if (opts?.text) {
    el.textContent = opts.text;
  }
  if (opts?.attr) {
    for (const [k, v] of Object.entries(opts.attr)) {
      el.setAttribute(k, v);
    }
  }
  this.appendChild(el);
  return el;
}

Object.assign(HTMLElement.prototype, {
  createEl,
  createSpan(opts?: { cls?: string; text?: string }) {
    return (this as HTMLElement).createEl("span", opts);
  },
  createDiv(opts?: { cls?: string; text?: string }) {
    return (this as HTMLElement).createEl("div", opts);
  },
  addClass(cls: string) {
    (this as HTMLElement).classList.add(cls);
    return this;
  },
  removeClass(cls: string) {
    (this as HTMLElement).classList.remove(cls);
    return this;
  },
  hasClass(cls: string) {
    return (this as HTMLElement).classList.contains(cls);
  },
  toggleClass(cls: string, value?: boolean) {
    if (value !== undefined) {
      (this as HTMLElement).classList.toggle(cls, value);
    } else {
      (this as HTMLElement).classList.toggle(cls);
    }
    return this;
  },
  setText(text: string) {
    (this as HTMLElement).textContent = text;
    return this;
  },
  empty() {
    (this as HTMLElement).innerHTML = "";
  },
  setAttr(attr: string, value: string) {
    (this as HTMLElement).setAttribute(attr, value);
  },
  hide() {
    (this as HTMLElement).style.display = "none";
  },
  show() {
    (this as HTMLElement).style.display = "";
  },
});

HTMLElement.prototype.scrollIntoView = function () {};
