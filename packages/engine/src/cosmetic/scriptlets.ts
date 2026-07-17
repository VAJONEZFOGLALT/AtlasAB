export interface ScriptletDefinition {
  name: string;
  aliases: string[];
  generate: (...args: string[]) => string;
}

function escapeJs(str: string): string {
  return str.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

const abortCurrentScript: ScriptletDefinition = {
  name: "abort-current-script",
  aliases: ["acs"],
  generate(name: string, searchString: string): string {
    const safeName = escapeJs(name);
    const safeSearch = escapeJs(searchString);
    return `(function() {
  const targetName = "${safeName}";
  const targetSearch = "${safeSearch}";
  const rid = Math.random().toString(36).slice(2);
  const nativeError = Error;
  let aborted = false;
  const handler = function(e) {
    if (aborted) return;
    try {
      const stack = new nativeError().stack;
      if (stack && (stack.includes(targetName) || (targetSearch && stack.includes(targetSearch)))) {
        aborted = true;
        e.stopImmediatePropagation();
        e.preventDefault();
        const p = Object.getOwnPropertyDescriptor(this && this.constructor ? this.constructor.prototype : {}, e.type);
        if (p && p.value) {
          p.value = function(){};
        }
      }
    } catch(_) {}
  };
  const eventTypes = ["beforescriptexecute", "DOMContentLoaded", "readystatechange"];
  for (const et of eventTypes) {
    try { document.addEventListener(et, handler, true); } catch(_) {}
  }
  const origCreateElement = document.createElement.bind(document);
  document.createElement = function(tag, options) {
    if ((tag || "").toLowerCase() === "script") {
      const el = origCreateElement(tag, options);
      const origSetAttribute = el.setAttribute.bind(el);
      Object.defineProperty(el, "src", {
        get: function() { return ""; },
        set: function(val) {
          if (typeof val === "string" && val.includes(targetName)) {
            aborted = true;
            return;
          }
          origSetAttribute("src", val);
        },
        configurable: true
      });
      return el;
    }
    return origCreateElement(tag, options);
  };
})();`;
  },
};

const setConstant: ScriptletDefinition = {
  name: "set-constant",
  aliases: ["sc"],
  generate(name: string, value: string): string {
    const safePath = escapeJs(name);
    const safeValue = escapeJs(value);
    let parsedValue: unknown = safeValue;
    if (value === "true") parsedValue = true;
    else if (value === "false") parsedValue = false;
    else if (value === "undefined") parsedValue = undefined;
    else if (value === "null") parsedValue = null;
    else if (value === "''" || value === "") parsedValue = "";
    else if (/^[0-9]+(?:\.[0-9]+)?$/.test(value)) parsedValue = Number(value);
    else parsedValue = value;
    const jsValue = JSON.stringify(parsedValue);
    return `(function() {
  const path = "${safePath}";
  const parts = path.replace(/^window\\.?/,"").split(".");
  const value = ${jsValue};
  let obj = typeof window !== "undefined" ? window : globalThis;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!obj[parts[i]]) {
      try {
        if (parts[i + 1] && /^[0-9]+$/.test(parts[i + 1])) {
          obj[parts[i]] = [];
        } else {
          obj[parts[i]] = {};
        }
      } catch(_) { return; }
    }
    obj = obj[parts[i]];
  }
  const lastKey = parts[parts.length - 1];
  if (lastKey) {
    Object.defineProperty(obj, lastKey, {
      get: function() { return value; },
      set: function() {},
      configurable: true,
      enumerable: true
    });
  }
})();`;
  },
};

const jsonPrune: ScriptletDefinition = {
  name: "json-prune",
  aliases: ["jp"],
  generate(paths: string): string {
    const rawPaths = paths.split(",").map((p) => p.trim()).filter(Boolean);
    const escapedPaths = rawPaths.map((p) => escapeJs(p));
    const pathsArray = JSON.stringify(escapedPaths);
    return `(function() {
  const prunePaths = ${pathsArray};
  const nativeParse = JSON.parse;
  JSON.parse = function(text, reviver) {
    const parsed = nativeParse.call(this, text, reviver);
    if (parsed && typeof parsed === "object") {
      (function prune(obj, depth) {
        if (depth > 10 || !obj || typeof obj !== "object") return;
        if (Array.isArray(obj)) {
          for (let i = 0; i < obj.length; i++) prune(obj[i], depth + 1);
        } else {
          for (const key of Object.keys(obj)) {
            if (prunePaths.includes(key)) {
              try { delete obj[key]; } catch(_) {}
            } else {
              prune(obj[key], depth + 1);
            }
          }
        }
      })(parsed, 0);
    }
    return parsed;
  };
})();`;
  },
};

const preventAddEventListener: ScriptletDefinition = {
  name: "prevent-addEventListener",
  aliases: ["pael"],
  generate(type: string, searchString: string): string {
    const safeType = escapeJs(type);
    const safeSearch = escapeJs(searchString);
    return `(function() {
  const targetType = "${safeType}";
  const targetSearch = "${safeSearch}";
  const nativeAddEventListener = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function(type, listener, options) {
    if (typeof type === "string" && (type === targetType || targetType === "")) {
      if (targetSearch) {
        if (typeof listener === "function" && listener.toString().includes(targetSearch)) {
          return;
        }
        if (typeof options === "object" && options && options.handleEvent && typeof options.handleEvent === "function") {
          if (options.handleEvent.toString().includes(targetSearch)) {
            return;
          }
        }
      } else {
        return;
      }
    }
    return nativeAddEventListener.call(this, type, listener, options);
  };
})();`;
  },
};

const abortOnPropertyRead: ScriptletDefinition = {
  name: "abort-on-property-read",
  aliases: ["aopr", "abort-on-property-read"],
  generate(property: string): string {
    const safeProp = escapeJs(property);
    return `(function() {
  const targetProp = "${safeProp}";
  const parts = targetProp.replace(/^window\\.?/,"").split(".");
  let obj = window;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!obj[parts[i]]) return;
    obj = obj[parts[i]];
  }
  const lastKey = parts[parts.length - 1];
  if (!lastKey) return;
  let stored = obj[lastKey];
  Object.defineProperty(obj, lastKey, {
    get: function() {
      throw new ReferenceError("Aborted property read: " + targetProp);
    },
    set: function(v) { stored = v; },
    configurable: true,
    enumerable: true
  });
})();`;
  },
};

const abortOnPropertyWrite: ScriptletDefinition = {
  name: "abort-on-property-write",
  aliases: ["aopw", "abort-on-property-write"],
  generate(property: string): string {
    const safeProp = escapeJs(property);
    return `(function() {
  const targetProp = "${safeProp}";
  const parts = targetProp.replace(/^window\\.?/,"").split(".");
  let obj = window;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!obj[parts[i]]) return;
    obj = obj[parts[i]];
  }
  const lastKey = parts[parts.length - 1];
  if (!lastKey) return;
  let stored;
  Object.defineProperty(obj, lastKey, {
    get: function() { return stored; },
    set: function(v) {
      throw new ReferenceError("Aborted property write: " + targetProp);
    },
    configurable: true,
    enumerable: true
  });
})();`;
  },
};

const nowebrtc: ScriptletDefinition = {
  name: "nowebrtc",
  aliases: ["nowebrtc"],
  generate(): string {
    return `(function() {
  const noop = function() {};
  if (typeof window.RTCPeerConnection !== "undefined") {
    window.RTCPeerConnection = function() {};
    window.RTCPeerConnection.prototype = { createDataChannel: noop, createOffer: noop, createAnswer: noop, setLocalDescription: noop, setRemoteDescription: noop, close: noop };
  }
  if (typeof window.webkitRTCPeerConnection !== "undefined") {
    window.webkitRTCPeerConnection = function() {};
    window.webkitRTCPeerConnection.prototype = { createDataChannel: noop, createOffer: noop, createAnswer: noop, setLocalDescription: noop, setRemoteDescription: noop, close: noop };
  }
})();`;
  },
};

const noop: ScriptletDefinition = {
  name: "noop",
  aliases: ["noop-1"],
  generate(): string {
    return `(function() { return 1; })();`;
  },
};

const noop1s: ScriptletDefinition = {
  name: "noop-1s",
  aliases: ["noop-1s"],
  generate(): string {
    return `(function() { return "1s"; })();`;
  },
};

const noop2: ScriptletDefinition = {
  name: "noop-2",
  aliases: ["noop-2"],
  generate(): string {
    return `(function() { return 2; })();`;
  },
};

const noop3: ScriptletDefinition = {
  name: "noop-3",
  aliases: ["noop-3"],
  generate(): string {
    return `(function() { return 3; })();`;
  },
};

const noop0: ScriptletDefinition = {
  name: "noop-0",
  aliases: ["noop-0"],
  generate(): string {
    return `(function() { return 0; })();`;
  },
};

const noopJs: ScriptletDefinition = {
  name: "noop-js",
  aliases: ["noop-js"],
  generate(): string {
    return `(function() { return function(){}; })();`;
  },
};

const setLocalStorageItem: ScriptletDefinition = {
  name: "set-local-storage-item",
  aliases: ["slsi", "set-local-storage-item"],
  generate(key: string, value: string): string {
    const safeKey = escapeJs(key);
    const safeValue = escapeJs(value);
    return `(function() {
  try {
    localStorage.setItem("${safeKey}", "${safeValue}");
  } catch(e) {}
})();`;
  },
};

const setSessionStorageItem: ScriptletDefinition = {
  name: "set-session-storage-item",
  aliases: ["sssi", "set-session-storage-item"],
  generate(key: string, value: string): string {
    const safeKey = escapeJs(key);
    const safeValue = escapeJs(value);
    return `(function() {
  try {
    sessionStorage.setItem("${safeKey}", "${safeValue}");
  } catch(e) {}
})();`;
  },
};

const removeAttr: ScriptletDefinition = {
  name: "remove-attr",
  aliases: ["ra", "remove-attr"],
  generate(attr: string, selector: string): string {
    const safeAttr = escapeJs(attr);
    const safeSelector = escapeJs(selector || "*");
    return `(function() {
  const targetAttr = "${safeAttr}";
  const targetSelector = "${safeSelector}";
  function remove() {
    try {
      const elements = document.querySelectorAll(targetSelector);
      for (const el of elements) {
        el.removeAttribute(targetAttr);
      }
    } catch(e) {}
  }
  remove();
  const observer = new MutationObserver(function() { remove(); });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();`;
  },
};

const removeClass: ScriptletDefinition = {
  name: "remove-class",
  aliases: ["rc", "remove-class"],
  generate(cls: string, selector: string): string {
    const safeClass = escapeJs(cls);
    const safeSelector = escapeJs(selector || "*");
    return `(function() {
  const targetClass = "${safeClass}";
  const targetSelector = "${safeSelector}";
  function remove() {
    try {
      const elements = document.querySelectorAll(targetSelector);
      for (const el of elements) {
        el.classList.remove(targetClass);
      }
    } catch(e) {}
  }
  remove();
  const observer = new MutationObserver(function() { remove(); });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
})();`;
  },
};

const jsonPruneRaw: ScriptletDefinition = {
  name: "json-prune-raw",
  aliases: ["jpr", "json-prune-raw"],
  generate(paths: string, needle: string, replacement: string): string {
    const rawPaths = paths.split(",").map((p) => p.trim()).filter(Boolean);
    const escapedPaths = rawPaths.map((p) => escapeJs(p));
    const pathsArray = JSON.stringify(escapedPaths);
    const safeNeedle = escapeJs(needle || "");
    const safeReplacement = escapeJs(replacement || "");
    return `(function() {
  const prunePaths = ${pathsArray};
  const needle = "${safeNeedle}";
  const replacement = "${safeReplacement}";
  const nativeStringify = JSON.stringify;
  const nativeParse = JSON.parse;
  JSON.parse = function(text, reviver) {
    const parsed = nativeParse.call(this, text, reviver);
    if (parsed && typeof parsed === "object") {
      (function prune(obj, depth) {
        if (depth > 10 || !obj || typeof obj !== "object") return;
        if (Array.isArray(obj)) {
          for (let i = 0; i < obj.length; i++) prune(obj[i], depth + 1);
        } else {
          for (const key of Object.keys(obj)) {
            if (prunePaths.includes(key)) {
              try { delete obj[key]; } catch(_) {}
            } else {
              prune(obj[key], depth + 1);
            }
          }
        }
      })(parsed, 0);
    }
    return parsed;
  };
  JSON.stringify = function(value, replacer, space) {
    if (needle && typeof value === "string" && value.indexOf(needle) !== -1) {
      return replacement;
    }
    return nativeStringify.call(this, value, replacer, space);
  };
})();`;
  },
};

const trustedReplaceXhrResponse: ScriptletDefinition = {
  name: "trusted-replace-xhr-response",
  aliases: ["trxr", "trusted-replace-xhr-response"],
  generate(pattern: string, replacement: string): string {
    const safePattern = escapeJs(pattern);
    const safeReplacement = escapeJs(replacement || "");
    return `(function() {
  const targetPattern = "${safePattern}";
  const targetReplacement = "${safeReplacement}";
  const nativeOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    this._atlasUrl = typeof url === "string" ? url : "";
    return nativeOpen.apply(this, arguments);
  };
  const nativeResponseText = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, "responseText");
  Object.defineProperty(XMLHttpRequest.prototype, "responseText", {
    get: function() {
      let val = nativeResponseText ? nativeResponseText.get.call(this) : "";
      if (typeof val === "string" && val.includes(targetPattern)) {
        val = val.split(targetPattern).join(targetReplacement);
      }
      return val;
    },
    configurable: true,
    enumerable: true
  });
  const nativeResponse = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, "response");
  Object.defineProperty(XMLHttpRequest.prototype, "response", {
    get: function() {
      let val = nativeResponse ? nativeResponse.get.call(this) : "";
      if (typeof val === "string" && val.includes(targetPattern)) {
        val = val.split(targetPattern).join(targetReplacement);
      }
      return val;
    },
    configurable: true,
    enumerable: true
  });
})();`;
  },
};

const trustedReplaceFetchResponse: ScriptletDefinition = {
  name: "trusted-replace-fetch-response",
  aliases: ["trfr", "trusted-replace-fetch-response"],
  generate(pattern: string, replacement: string): string {
    const safePattern = escapeJs(pattern);
    const safeReplacement = escapeJs(replacement || "");
    return `(function() {
  const targetPattern = "${safePattern}";
  const targetReplacement = "${safeReplacement}";
  const nativeFetch = window.fetch;
  if (!nativeFetch) return;
  window.fetch = function(input, init) {
    return nativeFetch.call(this, input, init).then(function(response) {
      const clone = response.clone();
      return clone.text().then(function(body) {
        if (typeof body === "string" && body.includes(targetPattern)) {
          const modified = body.split(targetPattern).join(targetReplacement);
          return new Response(modified, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers
          });
        }
        return response;
      }).catch(function() {
        return response;
      });
    });
  };
})();`;
  },
};

const hrefSanitizer: ScriptletDefinition = {
  name: "href-sanitizer",
  aliases: ["href-sanitizer"],
  generate(property: string): string {
    const safeProp = escapeJs(property || "location");
    return `(function() {
  const targetProp = "${safeProp}";
  const parts = targetProp.replace(/^window\\.?/,"").split(".");
  let obj = window;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!obj[parts[i]]) return;
    obj = obj[parts[i]];
  }
  const lastKey = parts[parts.length - 1];
  if (!lastKey) return;
  let storedHref;
  try { storedHref = obj[lastKey]; } catch(e) {}
  Object.defineProperty(obj, lastKey, {
    get: function() { return storedHref; },
    set: function(val) {
      if (typeof val === "string") {
        try {
          const url = new URL(val, window.location.href);
          if (url.hostname && url.hostname !== window.location.hostname && /(track|analytics|ad|click|redirect)/i.test(url.hostname + url.pathname)) {
            return;
          }
        } catch(e) {}
      }
      storedHref = val;
    },
    configurable: true,
    enumerable: true
  });
})();`;
  },
};

const preventElementSrcLoading: ScriptletDefinition = {
  name: "prevent-element-src-loading",
  aliases: ["pesl", "prevent-element-src-loading"],
  generate(tagName: string, match: string): string {
    const safeTag = escapeJs(tagName || "");
    const safeMatch = escapeJs(match || "");
    return `(function() {
  const targetTag = "${safeTag}";
  const targetMatch = "${safeMatch}";
  const nativeCreateElement = document.createElement.bind(document);
  document.createElement = function(tag, options) {
    const el = nativeCreateElement(tag, options);
    if (targetTag && tag && tag.toLowerCase() === targetTag.toLowerCase()) {
      const nativeSetAttribute = el.setAttribute.bind(el);
      Object.defineProperty(el, "src", {
        get: function() { return ""; },
        set: function(val) {
          if (typeof val === "string" && (!targetMatch || val.includes(targetMatch))) {
            return;
          }
          nativeSetAttribute("src", val);
        },
        configurable: true
      });
    }
    return el;
  };
})();`;
  },
};

const preventFetch: ScriptletDefinition = {
  name: "prevent-fetch",
  aliases: ["pf", "prevent-fetch"],
  generate(pattern: string): string {
    const safePattern = escapeJs(pattern || "");
    return `(function() {
  const targetPattern = "${safePattern}";
  const nativeFetch = window.fetch;
  if (!nativeFetch) return;
  window.fetch = function(input, init) {
    const url = typeof input === "string" ? input : (input && typeof input.url === "string" ? input.url : "");
    if (url.includes(targetPattern)) {
      return new Promise(function(resolve) {
        resolve(new Response("", { status: 200, statusText: "Blocked" }));
      });
    }
    return nativeFetch.call(this, input, init);
  };
})();`;
  },
};

const preventXhr: ScriptletDefinition = {
  name: "prevent-xhr",
  aliases: ["px", "prevent-xhr"],
  generate(pattern: string): string {
    const safePattern = escapeJs(pattern || "");
    return `(function() {
  const targetPattern = "${safePattern}";
  const nativeOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    const urlStr = typeof url === "string" ? url : "";
    if (urlStr.includes(targetPattern)) {
      this._atlasBlocked = true;
    }
    return nativeOpen.apply(this, arguments);
  };
  const nativeSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function(body) {
    if (this._atlasBlocked) {
      Object.defineProperty(this, "readyState", { get: function() { return 4; }, configurable: true });
      Object.defineProperty(this, "status", { get: function() { return 200; }, configurable: true });
      Object.defineProperty(this, "responseText", { get: function() { return ""; }, configurable: true });
      Object.defineProperty(this, "response", { get: function() { return ""; }, configurable: true });
      if (typeof this.onreadystatechange === "function") {
        this.readyState = 4;
        this.onreadystatechange.call(this);
      }
      return;
    }
    return nativeSend.call(this, body);
  };
})();`;
  },
};

const preventRequestAnimationFrame: ScriptletDefinition = {
  name: "prevent-requestAnimationFrame",
  aliases: ["praf", "prevent-requestanimationframe"],
  generate(pattern: string): string {
    const safePattern = escapeJs(pattern || "");
    return `(function() {
  const targetPattern = "${safePattern}";
  const nativeRAF = window.requestAnimationFrame;
  window.requestAnimationFrame = function(callback) {
    if (targetPattern && typeof callback === "function" && callback.toString().includes(targetPattern)) {
      return 0;
    }
    return nativeRAF.call(this, callback);
  };
})();`;
  },
};

const preventSetTimeout: ScriptletDefinition = {
  name: "prevent-setTimeout",
  aliases: ["pst", "prevent-settimeout"],
  generate(pattern: string): string {
    const safePattern = escapeJs(pattern || "");
    return `(function() {
  const targetPattern = "${safePattern}";
  const nativeST = window.setTimeout;
  window.setTimeout = function(handler, delay) {
    if (targetPattern && typeof handler === "function" && handler.toString().includes(targetPattern)) {
      return 0;
    }
    if (targetPattern && typeof handler === "string" && handler.includes(targetPattern)) {
      return 0;
    }
    return nativeST.call(this, handler, delay);
  };
})();`;
  },
};

const preventSetInterval: ScriptletDefinition = {
  name: "prevent-setInterval",
  aliases: ["psi", "prevent-setinterval"],
  generate(pattern: string): string {
    const safePattern = escapeJs(pattern || "");
    return `(function() {
  const targetPattern = "${safePattern}";
  const nativeSI = window.setInterval;
  window.setInterval = function(handler, interval) {
    if (targetPattern && typeof handler === "function" && handler.toString().includes(targetPattern)) {
      return 0;
    }
    if (targetPattern && typeof handler === "string" && handler.includes(targetPattern)) {
      return 0;
    }
    return nativeSI.call(this, handler, interval);
  };
})();`;
  },
};

const adjustSetInterval: ScriptletDefinition = {
  name: "adjust-setInterval",
  aliases: ["asi", "adjust-setinterval"],
  generate(match: string, interval: string): string {
    const safeMatch = escapeJs(match || "");
    const safeInterval = escapeJs(interval || "1000");
    return `(function() {
  const targetMatch = "${safeMatch}";
  const targetInterval = parseInt("${safeInterval}", 10) || 1000;
  const nativeSI = window.setInterval;
  window.setInterval = function(handler, delay) {
    if (targetMatch) {
      let matches = false;
      if (typeof handler === "function") {
        matches = handler.toString().includes(targetMatch);
      } else if (typeof handler === "string") {
        matches = handler.includes(targetMatch);
      }
      if (matches) {
        return nativeSI.call(this, handler, Math.max(delay, targetInterval));
      }
    }
    return nativeSI.call(this, handler, delay);
  };
})();`;
  },
};

const adjustSetTimeout: ScriptletDefinition = {
  name: "adjust-setTimeout",
  aliases: ["asto", "adjust-settimeout"],
  generate(match: string, delay: string): string {
    const safeMatch = escapeJs(match || "");
    const safeDelay = escapeJs(delay || "1000");
    return `(function() {
  const targetMatch = "${safeMatch}";
  const targetDelay = parseInt("${safeDelay}", 10) || 1000;
  const nativeST = window.setTimeout;
  window.setTimeout = function(handler, d) {
    if (targetMatch) {
      let matches = false;
      if (typeof handler === "function") {
        matches = handler.toString().includes(targetMatch);
      } else if (typeof handler === "string") {
        matches = handler.includes(targetMatch);
      }
      if (matches) {
        return nativeST.call(this, handler, Math.max(d, targetDelay));
      }
    }
    return nativeST.call(this, handler, d);
  };
})();`;
  },
};

const noeval: ScriptletDefinition = {
  name: "noeval",
  aliases: ["noeval"],
  generate(): string {
    return `(function() {
  const nativeEval = window.eval;
  window.eval = function() { return undefined; };
  Object.defineProperty(window, "eval", {
    get: function() { return function() { return undefined; }; },
    set: function(v) {},
    configurable: true,
    enumerable: true
  });
  if (window.setTimeout) {
    const nativeST = window.setTimeout;
    window.setTimeout = function(handler, delay) {
      if (typeof handler === "string") return 0;
      return nativeST.call(this, handler, delay);
    };
  }
  if (window.setInterval) {
    const nativeSI = window.setInterval;
    window.setInterval = function(handler, interval) {
      if (typeof handler === "string") return 0;
      return nativeSI.call(this, handler, interval);
    };
  }
  try {
    Object.defineProperty(document, "write", {
      get: function() { return function() {}; },
      set: function(v) {},
      configurable: true
    });
  } catch(e) {}
  try {
    Object.defineProperty(document, "writeln", {
      get: function() { return function() {}; },
      set: function(v) {},
      configurable: true
    });
  } catch(e) {}
})();`;
  },
};

const noSetTimeoutIf: ScriptletDefinition = {
  name: "no-setTimeout-if",
  aliases: ["nsti", "no-settimeout-if"],
  generate(match: string): string {
    const safeMatch = escapeJs(match || "");
    return `(function() {
  const targetMatch = "${safeMatch}";
  const nativeST = window.setTimeout;
  window.setTimeout = function(handler, delay) {
    if (targetMatch) {
      let matches = false;
      if (typeof handler === "function") {
        matches = handler.toString().includes(targetMatch);
      } else if (typeof handler === "string") {
        matches = handler.includes(targetMatch);
      }
      if (matches) return 0;
    }
    return nativeST.call(this, handler, delay);
  };
})();`;
  },
};

const noSetIntervalIf: ScriptletDefinition = {
  name: "no-setInterval-if",
  aliases: ["nsii", "no-setinterval-if"],
  generate(match: string): string {
    const safeMatch = escapeJs(match || "");
    return `(function() {
  const targetMatch = "${safeMatch}";
  const nativeSI = window.setInterval;
  window.setInterval = function(handler, interval) {
    if (targetMatch) {
      let matches = false;
      if (typeof handler === "function") {
        matches = handler.toString().includes(targetMatch);
      } else if (typeof handler === "string") {
        matches = handler.includes(targetMatch);
      }
      if (matches) return 0;
    }
    return nativeSI.call(this, handler, interval);
  };
})();`;
  },
};

const setCookie: ScriptletDefinition = {
  name: "set-cookie",
  aliases: ["set-cookie"],
  generate(name: string, value: string, path: string): string {
    const safeName = escapeJs(name || "");
    const safeValue = escapeJs(value || "");
    const safePath = escapeJs(path || "/");
    return `(function() {
  try {
    document.cookie = "${safeName}=${safeValue}; path=${safePath}; max-age=31536000; SameSite=Lax";
  } catch(e) {}
})();`;
  },
};

const spoofCss: ScriptletDefinition = {
  name: "spoof-css",
  aliases: ["spoof-css"],
  generate(selector: string, property: string, value: string): string {
    const safeSelector = escapeJs(selector || "");
    const safeProperty = escapeJs(property || "");
    const safeValue = escapeJs(value || "");
    return `(function() {
  const targetSelector = "${safeSelector}";
  const targetProperty = "${safeProperty}";
  const targetValue = "${safeValue}";
  const nativeGetComputedStyle = window.getComputedStyle;
  window.getComputedStyle = function(element, pseudoElt) {
    const style = nativeGetComputedStyle.call(this, element, pseudoElt);
    if (targetSelector) {
      try {
        if (element.matches && element.matches(targetSelector)) {
          Object.defineProperty(style, targetProperty, {
            get: function() { return targetValue; },
            configurable: true,
            enumerable: true
          });
        }
      } catch(e) {}
    }
    return style;
  };
  const nativeGetPropertyValue = CSSStyleDeclaration.prototype.getPropertyValue;
  CSSStyleDeclaration.prototype.getPropertyValue = function(prop) {
    if (prop === targetProperty) return targetValue;
    return nativeGetPropertyValue.call(this, prop);
  };
})();`;
  },
};

export const builtinScriptlets: ScriptletDefinition[] = [
  abortCurrentScript,
  setConstant,
  jsonPrune,
  preventAddEventListener,
  abortOnPropertyRead,
  abortOnPropertyWrite,
  nowebrtc,
  noop,
  noop1s,
  noop2,
  noop3,
  noop0,
  noopJs,
  setLocalStorageItem,
  setSessionStorageItem,
  removeAttr,
  removeClass,
  jsonPruneRaw,
  trustedReplaceXhrResponse,
  trustedReplaceFetchResponse,
  hrefSanitizer,
  preventElementSrcLoading,
  preventFetch,
  preventXhr,
  preventRequestAnimationFrame,
  preventSetTimeout,
  preventSetInterval,
  adjustSetInterval,
  adjustSetTimeout,
  noeval,
  noSetTimeoutIf,
  noSetIntervalIf,
  setCookie,
  spoofCss,
];

const scriptletMap = new Map<string, ScriptletDefinition>();

export function getScriptletDefinition(name: string): ScriptletDefinition | undefined {
  if (scriptletMap.size === 0) {
    for (const def of builtinScriptlets) {
      scriptletMap.set(def.name, def);
      for (const alias of def.aliases) {
        scriptletMap.set(alias, def);
      }
    }
  }
  return scriptletMap.get(name);
}

export function generateScriptletCode(scriptletName: string, args: string[]): string | null {
  const def = getScriptletDefinition(scriptletName);
  if (!def) return null;
  try {
    return def.generate(...args);
  } catch {
    return null;
  }
}
