import type { FingerprintingProtection, FingerprintingTechnique } from "../interfaces/fingerprinting";

export interface FingerprintingConfig {
  canvas?: boolean;
  webgl?: boolean;
  audio?: boolean;
  font?: boolean;
  webrtc?: boolean;
}

const DEFAULT_CONFIG: FingerprintingConfig = {
  canvas: true,
  webgl: true,
  audio: true,
  font: true,
  webrtc: false,
};

const FINGERPRINTING_SCRIPT_PATTERNS: string[] = [
  "canvas",
  "fingerprint",
  "fingerprintjs",
  "fpjs",
  "clientjs",
  "client-js",
  "creadz",
  "audioctx",
  "webgl",
  "getClientRects",
  "toDataURL",
  "getParameter",
];

function generateCanvasOverride(): string {
  return `(function() {
  const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
  const origToBlob = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toDataURL = function() {
    try {
      const ctx = this.getContext("2d");
      if (ctx) {
        const pixelData = ctx.getImageData(0, 0, 1, 1);
        if (pixelData && pixelData.data) {
          pixelData.data[0] = pixelData.data[0] ^ 1;
          pixelData.data[1] = pixelData.data[1] ^ 1;
          pixelData.data[2] = pixelData.data[2] ^ 1;
          ctx.putImageData(pixelData, 0, 0);
        }
      }
    } catch(e) {}
    return origToDataURL.apply(this, arguments);
  };
  HTMLCanvasElement.prototype.toBlob = function(callback) {
    if (typeof callback !== "function") return;
    try {
      const ctx = this.getContext("2d");
      if (ctx) {
        const pixelData = ctx.getImageData(0, 0, 1, 1);
        if (pixelData && pixelData.data) {
          pixelData.data[0] = pixelData.data[0] ^ 1;
          pixelData.data[1] = pixelData.data[1] ^ 1;
          pixelData.data[2] = pixelData.data[2] ^ 1;
          ctx.putImageData(pixelData, 0, 0);
        }
      }
    } catch(e) {}
    return origToBlob.call(this, callback);
  };
  try {
    Object.defineProperty(HTMLCanvasElement.prototype, "toDataURL", { writable: false });
    Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", { writable: false });
  } catch(e) {}
})();`;
}

function generateWebGLOverride(): string {
  return `(function() {
  const origGetParameter = WebGLRenderingContext.prototype.getParameter;
  const spoofedValues = {};
  WebGLRenderingContext.prototype.getParameter = function(pname) {
    const key = pname ? pname.toString() : "";
    if (spoofedValues[key]) return spoofedValues[key];
    const result = origGetParameter.call(this, pname);
    switch (pname) {
      case 37445: spoofedValues[key] = "Intel Inc."; return spoofedValues[key];
      case 37446: spoofedValues[key] = "Intel Iris OpenGL Engine"; return spoofedValues[key];
      case 7936: spoofedValues[key] = "WebGL";
      case 7937: spoofedValues[key] = "1.0 (OpenGL ES 2.0 Chromium)";
      case 35724: spoofedValues[key] = "WebGL GLSL ES";
      case 36348: spoofedValues[key] = 8192;
      case 36349: spoofedValues[key] = 16384;
      case 34076: spoofedValues[key] = 8192;
      case 34024: spoofedValues[key] = 64;
    }
    return result;
  };
  const origGetExtension = WebGLRenderingContext.prototype.getExtension;
  WebGLRenderingContext.prototype.getExtension = function(name) {
    if (name && (name.includes("WEBGL_debug_renderer_info") || name.includes("WEBGL_debug"))) {
      return null;
    }
    return origGetExtension.call(this, name);
  };
})();`;
}

function generateAudioOverride(): string {
  return `(function() {
  const origGetChannelData = AudioContext.prototype.getChannelData;
  const origGetFloatFrequencyData = AnalyserNode.prototype.getFloatFrequencyData;
  const origGetByteFrequencyData = AnalyserNode.prototype.getByteFrequencyData;
  const origGetByteTimeDomainData = AnalyserNode.prototype.getByteTimeDomainData;
  const origGetFloatTimeDomainData = AnalyserNode.prototype.getFloatTimeDomainData;
  AudioContext.prototype.getChannelData = function() {
    const result = origGetChannelData.apply(this, arguments);
    if (result && result.length > 0) {
      for (let i = 0; i < result.length; i++) {
        result[i] = 0;
      }
    }
    return result;
  };
  AnalyserNode.prototype.getFloatFrequencyData = function(array) {
    if (array) {
      for (let i = 0; i < array.length; i++) {
        array[i] = -100;
      }
    }
    return origGetFloatFrequencyData ? origGetFloatFrequencyData.call(this, array) : undefined;
  };
  AnalyserNode.prototype.getByteFrequencyData = function(array) {
    if (array) {
      for (let i = 0; i < array.length; i++) {
        array[i] = 128;
      }
    }
    return origGetByteFrequencyData ? origGetByteFrequencyData.call(this, array) : undefined;
  };
  AnalyserNode.prototype.getByteTimeDomainData = function(array) {
    if (array) {
      for (let i = 0; i < array.length; i++) {
        array[i] = 128;
      }
    }
    return origGetByteTimeDomainData ? origGetByteTimeDomainData.call(this, array) : undefined;
  };
  AnalyserNode.prototype.getFloatTimeDomainData = function(array) {
    if (array) {
      for (let i = 0; i < array.length; i++) {
        array[i] = 0;
      }
    }
    return origGetFloatTimeDomainData ? origGetFloatTimeDomainData.call(this, array) : undefined;
  };
})();`;
}

function generateFontOverride(): string {
  return `(function() {
  const origMeasureText = CanvasRenderingContext2D.prototype.measureText;
  CanvasRenderingContext2D.prototype.measureText = function(text) {
    const metrics = origMeasureText.call(this, text);
    const width = metrics.width;
    const fakeMetrics = {
      width: width,
      actualBoundingBoxAscent: 0,
      actualBoundingBoxDescent: 0,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxRight: width,
      fontBoundingBoxAscent: 0,
      fontBoundingBoxDescent: 0,
      alphabeticBaseline: 0,
      hangingBaseline: 0,
      ideographicBaseline: 0,
      emHeightAscent: 0,
      emHeightDescent: 0
    };
    return fakeMetrics;
  };
  if (document.fonts && document.fonts.ready) {
    const origReady = document.fonts.ready;
    document.fonts.ready = Promise.resolve(new Set());
  }
})();`;
}

function generateWebRTCOverride(): string {
  return `(function() {
  const noop = function() {};
  if (typeof window.RTCPeerConnection !== "undefined") {
    const origCreateDataChannel = RTCPeerConnection.prototype.createDataChannel;
    RTCPeerConnection.prototype.createDataChannel = function() {
      return { send: noop, close: noop, readyState: "closed", label: "" };
    };
  }
  if (typeof window.webkitRTCPeerConnection !== "undefined") {
    window.webkitRTCPeerConnection = function() {};
    window.webkitRTCPeerConnection.prototype = {
      createDataChannel: noop, createOffer: noop, createAnswer: noop,
      setLocalDescription: noop, setRemoteDescription: noop, close: noop
    };
  }
})();`;
}

export function generateFingerprintingScripts(config: FingerprintingConfig = {}): string[] {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const scripts: string[] = [];
  if (cfg.canvas) scripts.push(generateCanvasOverride());
  if (cfg.webgl) scripts.push(generateWebGLOverride());
  if (cfg.audio) scripts.push(generateAudioOverride());
  if (cfg.font) scripts.push(generateFontOverride());
  if (cfg.webrtc) scripts.push(generateWebRTCOverride());
  return scripts;
}

const WELL_KNOWN_FP_SCRIPTS: ReadonlySet<string> = new Set([
  "fingerprintjs",
  "fingerprintjs2",
  "fingerprintjs3",
  "fpjs",
  "clientjs",
  "client-js",
  "creadz",
  "audioctx",
  "canvas-fingerprint",
  "webgl-fingerprint",
]);

export function createFingerprintingProtection(config: FingerprintingConfig = {}): FingerprintingProtection {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  let detected: FingerprintingTechnique[] = [];

  return {
    async initialize() {
      detected = [];
      const enabled: FingerprintingTechnique[] = [];
      if (cfg.canvas) enabled.push("canvas");
      if (cfg.webgl) enabled.push("webgl");
      if (cfg.audio) enabled.push("audio");
      if (cfg.font) enabled.push("font");
      if (cfg.webrtc) enabled.push("webrtc");
      detected = enabled;
    },

    isFingerprintingScript(url: string): boolean {
      const lower = url.toLowerCase();
      for (const pattern of FINGERPRINTING_SCRIPT_PATTERNS) {
        if (lower.includes(pattern)) return true;
      }
      for (const known of WELL_KNOWN_FP_SCRIPTS) {
        if (lower.includes(known)) return true;
      }
      return false;
    },

    getDetectedTechniques(): FingerprintingTechnique[] {
      return [...detected];
    },

    getScore(): number {
      if (detected.length === 0) return 0;
      if (detected.length >= 4) return 100;
      return detected.length * 25;
    },
  };
}
