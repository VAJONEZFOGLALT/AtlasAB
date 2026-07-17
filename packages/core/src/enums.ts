export const ThemeMode = {
  Dark: "dark",
  Light: "light",
  System: "system",
} as const;

export type ThemeMode = (typeof ThemeMode)[keyof typeof ThemeMode];

export const BlockingMode = {
  Paused: "paused",
  Selective: "selective",
  Full: "full",
} as const;

export type BlockingMode =
  (typeof BlockingMode)[keyof typeof BlockingMode];

export const LogLevel = {
  Debug: 0,
  Info: 1,
  Warn: 2,
  Error: 3,
} as const;

export type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];
