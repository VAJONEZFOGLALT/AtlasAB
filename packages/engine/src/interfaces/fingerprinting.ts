export interface FingerprintingProtection {
  initialize(): Promise<void>;
  isFingerprintingScript(url: string): boolean;
  getDetectedTechniques(): FingerprintingTechnique[];
  getScore(): number;
}

export type FingerprintingTechnique =
  | "canvas"
  | "webgl"
  | "audio"
  | "font"
  | "webrtc"
  | "battery"
  | "screen"
  | "timezone";
