export interface DOMPatcherConfig {
  mutationThrottleMs: number;
  observeMutations: boolean;
}

export interface DOMPatcher {
  injectStyleSheet(css: string, id: string): void;
  removeStyleSheet(id: string): void;
  removeElements(selector: string): number;
  injectScript(code: string): void;
  destroy(): void;
}

export function createDOMPatcher(
  config: DOMPatcherConfig,
): DOMPatcher {
  const injectedStyleSheets = new Map<string, HTMLStyleElement>();
  let observer: MutationObserver | null = null;
  let observerCallbacks: Array<() => void> = [];
  let mutationTimer: ReturnType<typeof setTimeout> | null = null;

  function scheduleMutationCheck(callback: () => void): void {
    observerCallbacks.push(callback);
    if (mutationTimer !== null) return;

    mutationTimer = setTimeout(() => {
      mutationTimer = null;
      const cbs = observerCallbacks;
      observerCallbacks = [];
      for (const cb of cbs) {
        try {
          cb();
        } catch {
          // individual callback failure should not break others
        }
      }
    }, config.mutationThrottleMs);
  }

  if (config.observeMutations && typeof MutationObserver !== "undefined") {
    observer = new MutationObserver(() => {
      if (observerCallbacks.length > 0) {
        scheduleMutationCheck(() => {});
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: false,
      characterData: false,
    });
  }

  return {
    injectStyleSheet(css, id) {
      const existing = document.getElementById(id) as HTMLStyleElement | null;
      if (existing) {
        existing.textContent = css;
        return;
      }

      const style = document.createElement("style");
      style.id = id;
      style.textContent = css;
      style.setAttribute("type", "text/css");

      document.head?.appendChild(style);
      injectedStyleSheets.set(id, style);
    },

    removeStyleSheet(id) {
      const el = injectedStyleSheets.get(id) ?? document.getElementById(id);
      if (el) {
        el.remove();
        injectedStyleSheets.delete(id);
      }
    },

    removeElements(selector) {
      let removed = 0;
      try {
        const elements = document.querySelectorAll(selector);
        for (const el of elements) {
          if (el instanceof HTMLElement) {
            el.style.setProperty("display", "none", "important");
            el.style.setProperty("height", "0", "important");
            el.style.setProperty("width", "0", "important");
            el.style.setProperty("overflow", "hidden", "important");
            el.style.setProperty("position", "absolute", "important");
            el.style.setProperty("visibility", "hidden", "important");
            removed++;
          }
        }
      } catch {
        // invalid selector — skip gracefully
      }

      return removed;
    },

    injectScript(code) {
      try {
        const script = document.createElement("script");
        script.textContent = code;
        script.setAttribute("type", "text/javascript");
        script.setAttribute("data-atlas", "true");
        document.head?.appendChild(script);
        script.remove();
      } catch {
        // script injection failed — not critical
      }
    },

    destroy() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      for (const [id] of injectedStyleSheets) {
        this.removeStyleSheet(id);
      }
      observerCallbacks = [];
      if (mutationTimer !== null) {
        clearTimeout(mutationTimer);
        mutationTimer = null;
      }
    },
  };
}
