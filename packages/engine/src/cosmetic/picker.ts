const PICKER_HIGHLIGHT_CLASS = "atlas-picker-highlight";
const PICKER_PREVIEW_CLASS = "atlas-picker-preview";
const PICKER_STYLE_ID = "atlas-picker-styles";
const PICKER_CONTAINER_ID = "atlas-picker-container";

interface PickerState {
  active: boolean;
  currentElement: Element | null;
  currentDepth: number;
  overlayEl: HTMLDivElement | null;
  previewEl: HTMLDivElement | null;
  highlightEl: HTMLDivElement | null;
  onSelect: ((selector: string) => void) | null;
  onCancel: (() => void) | null;
}

const state: PickerState = {
  active: false,
  currentElement: null,
  currentDepth: 1,
  overlayEl: null,
  previewEl: null,
  highlightEl: null,
  onSelect: null,
  onCancel: null,
};

function injectPickerStyles(): void {
  if (document.getElementById(PICKER_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = PICKER_STYLE_ID;
  style.textContent = `
    .${PICKER_HIGHLIGHT_CLASS} {
      position: absolute;
      pointer-events: none;
      z-index: 2147483647;
      background: rgba(99, 102, 241, 0.15);
      border: 2px solid #6366f1;
      border-radius: 2px;
      transition: all 0.1s ease;
    }
    .${PICKER_PREVIEW_CLASS} {
      position: fixed;
      bottom: 16px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 2147483647;
      background: #1e1e2e;
      color: #cdd6f4;
      border: 1px solid #45475a;
      border-radius: 8px;
      padding: 12px 16px;
      font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
      font-size: 13px;
      line-height: 1.5;
      box-shadow: 0 4px 24px rgba(0,0,0,0.4);
      max-width: 90vw;
      display: flex;
      flex-direction: column;
      gap: 8px;
      pointer-events: auto;
    }
    .${PICKER_PREVIEW_CLASS} .selector-text {
      color: #a6e3a1;
      word-break: break-all;
    }
    .${PICKER_PREVIEW_CLASS} .actions {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
    }
    .${PICKER_PREVIEW_CLASS} .actions button {
      padding: 4px 12px;
      border-radius: 4px;
      border: none;
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
      transition: opacity 0.15s;
    }
    .${PICKER_PREVIEW_CLASS} .actions button:hover {
      opacity: 0.8;
    }
    .${PICKER_PREVIEW_CLASS} .btn-create {
      background: #6366f1;
      color: white;
    }
    .${PICKER_PREVIEW_CLASS} .btn-cancel {
      background: #45475a;
      color: #cdd6f4;
    }
    .${PICKER_PREVIEW_CLASS} .depth-control {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .${PICKER_PREVIEW_CLASS} .depth-control button {
      width: 24px;
      height: 24px;
      border-radius: 4px;
      border: 1px solid #45475a;
      background: #313244;
      color: #cdd6f4;
      font-size: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .${PICKER_PREVIEW_CLASS} .depth-control button:disabled {
      opacity: 0.4;
      cursor: default;
    }
    .${PICKER_PREVIEW_CLASS} .depth-label {
      color: #9399b2;
      font-size: 11px;
    }
    .atlas-picker-target {
      outline: 2px solid #6366f1 !important;
      outline-offset: -2px !important;
    }
  `;
  document.documentElement.appendChild(style);
}

function removePickerStyles(): void {
  const style = document.getElementById(PICKER_STYLE_ID);
  if (style) style.remove();
}

function createOverlay(): HTMLDivElement {
  const existing = document.getElementById(PICKER_CONTAINER_ID);
  if (existing) existing.remove();

  const container = document.createElement("div");
  container.id = PICKER_CONTAINER_ID;
  container.style.cssText =
    "position:fixed;top:0;left:0;width:100%;height:100%;z-index:2147483646;pointer-events:none";

  const highlight = document.createElement("div");
  highlight.className = PICKER_HIGHLIGHT_CLASS;
  container.appendChild(highlight);

  const preview = document.createElement("div");
  preview.className = PICKER_PREVIEW_CLASS;
  preview.style.display = "none";
  container.appendChild(preview);

  document.documentElement.appendChild(container);

  state.overlayEl = container;
  state.highlightEl = highlight;
  state.previewEl = preview;

  return container;
}

function removeOverlay(): void {
  const container = document.getElementById(PICKER_CONTAINER_ID);
  if (container) container.remove();
  state.overlayEl = null;
  state.highlightEl = null;
  state.previewEl = null;
}

function getTagSelector(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (el.id) return `#${CSS.escape(el.id)}`;
  const classes = Array.from(el.classList)
    .filter((c) => !c.startsWith("atlas-"))
    .map((c) => `.${CSS.escape(c)}`);
  if (classes.length > 0) return `${tag}${classes.join("")}`;
  return tag;
}

export function generateSelector(el: Element, depth: number): string {
  let current: Element | null = el;
  const parts: string[] = [];

  for (let i = 0; i < depth && current; i++) {
    parts.unshift(getTagSelector(current));
    current = current.parentElement;
  }

  return parts.join(" > ");
}

function updateHighlight(el: Element): void {
  if (!state.highlightEl) return;
  const rect = el.getBoundingClientRect();
  state.highlightEl.style.top = `${rect.top + window.scrollY}px`;
  state.highlightEl.style.left = `${rect.left + window.scrollX}px`;
  state.highlightEl.style.width = `${rect.width}px`;
  state.highlightEl.style.height = `${rect.height}px`;
}

function updatePreview(): void {
  if (!state.previewEl || !state.currentElement) return;
  const selector = generateSelector(state.currentElement, state.currentDepth);
  state.previewEl.innerHTML = `
    <div class="selector-text">${escapeHtml(selector)}</div>
    <div class="depth-control">
      <span class="depth-label">Depth:</span>
      <button class="depth-down" ${state.currentDepth <= 1 ? "disabled" : ""}>−</button>
      <span class="depth-label">${state.currentDepth}</span>
      <button class="depth-up">+</button>
    </div>
    <div class="actions">
      <button class="btn-cancel">Cancel</button>
      <button class="btn-create">Create filter</button>
    </div>
  `;
  state.previewEl.style.display = "flex";

  state.previewEl.querySelector(".btn-create")?.addEventListener("click", () => {
    state.onSelect?.(selector);
  });
  state.previewEl.querySelector(".btn-cancel")?.addEventListener("click", () => {
    state.onCancel?.();
  });
  state.previewEl.querySelector(".depth-up")?.addEventListener("click", () => {
    state.currentDepth++;
    updatePreview();
    if (state.currentElement) updateHighlight(state.currentElement);
  });
  state.previewEl.querySelector(".depth-down")?.addEventListener("click", () => {
    if (state.currentDepth > 1) {
      state.currentDepth--;
      updatePreview();
      if (state.currentElement) updateHighlight(state.currentElement);
    }
  });
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function onMouseMove(e: MouseEvent): void {
  if (!state.active) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el || el === state.currentElement) return;
  if (el === state.overlayEl || el === state.highlightEl || el === state.previewEl) return;
  if (state.overlayEl?.contains(el)) return;

  state.currentElement = el;
  updateHighlight(el);
}

function onClick(e: MouseEvent): void {
  if (!state.active) return;
  e.preventDefault();
  e.stopPropagation();

  if (!state.currentElement) return;
  state.currentDepth = 1;
  updatePreview();
}

function onKeyDown(e: KeyboardEvent): void {
  if (!state.active) return;
  if (e.key === "Escape") {
    state.onCancel?.();
  }
}

export function enterPickerMode(options?: {
  onSelect?: (selector: string) => void;
  onCancel?: () => void;
}): void {
  if (state.active) return;

  state.active = true;
  state.currentElement = null;
  state.currentDepth = 1;
  state.onSelect = options?.onSelect ?? null;
  state.onCancel = options?.onCancel ?? null;

  injectPickerStyles();
  createOverlay();

  document.addEventListener("mousemove", onMouseMove, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKeyDown, true);

  document.body.style.cursor = "crosshair";
}

export function exitPickerMode(): void {
  if (!state.active) return;

  state.active = false;
  state.currentElement = null;
  state.currentDepth = 1;

  document.removeEventListener("mousemove", onMouseMove, true);
  document.removeEventListener("click", onClick, true);
  document.removeEventListener("keydown", onKeyDown, true);

  document.body.style.cursor = "";

  removeOverlay();
  removePickerStyles();
}

export async function saveCustomCosmeticRule(selector: string): Promise<void> {
  const key = "atlas:customCosmeticRules";
  const result = await chrome.storage.local.get(key);
  const rules: string[] = result[key] ?? [];
  if (!rules.includes(selector)) {
    rules.push(selector);
    await chrome.storage.local.set({ [key]: rules });
  }
}

export function applyCustomCosmeticRule(selector: string): void {
  const styleId = "atlas-custom-cosmetic";
  let style = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = styleId;
    document.documentElement.appendChild(style);
  }
  style.textContent += `\n${selector} { display: none !important; }`;
}

export async function loadCustomCosmeticRules(): Promise<string[]> {
  const key = "atlas:customCosmeticRules";
  const result = await chrome.storage.local.get(key);
  return result[key] ?? [];
}

export async function loadAndApplyCustomCosmeticRules(): Promise<void> {
  const rules = await loadCustomCosmeticRules();
  if (rules.length === 0) return;
  const styleId = "atlas-custom-cosmetic";
  let style = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = styleId;
    document.documentElement.appendChild(style);
  }
  style.textContent = rules.map((s) => `${s} { display: none !important; }`).join("\n");
}
