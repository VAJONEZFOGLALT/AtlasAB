export interface ThemeTokens {
  colors: ColorTokens;
  radius: RadiusTokens;
  animation: AnimationTokens;
}

export interface ColorTokens {
  surface: string;
  surfaceAlt: string;
  surfaceHover: string;
  surfaceActive: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;
  accent: string;
  accentHover: string;
  accentMuted: string;
  danger: string;
  dangerHover: string;
  dangerMuted: string;
  success: string;
  successMuted: string;
  warning: string;
  warningMuted: string;
}

export interface RadiusTokens {
  sm: string;
  DEFAULT: string;
  md: string;
  lg: string;
  xl: string;
  "2xl": string;
}

export interface AnimationTokens {
  durationFast: string;
  durationNormal: string;
  durationSlow: string;
}

export const DARK_TOKENS: ThemeTokens = {
  colors: {
    surface: "#0e0e10",
    surfaceAlt: "#161618",
    surfaceHover: "#1e1e20",
    surfaceActive: "#27272a",
    border: "#27272a",
    borderSubtle: "#1e1e20",
    textPrimary: "#fafafa",
    textSecondary: "#a1a1aa",
    textTertiary: "#71717a",
    textInverse: "#0e0e10",
    accent: "#6366f1",
    accentHover: "#818cf8",
    accentMuted: "rgba(99, 102, 241, 0.15)",
    danger: "#ef4444",
    dangerHover: "#f87171",
    dangerMuted: "rgba(239, 68, 68, 0.15)",
    success: "#22c55e",
    successMuted: "rgba(34, 197, 94, 0.15)",
    warning: "#f59e0b",
    warningMuted: "rgba(245, 158, 11, 0.15)",
  },
  radius: {
    sm: "6px",
    DEFAULT: "8px",
    md: "10px",
    lg: "12px",
    xl: "16px",
    "2xl": "20px",
  },
  animation: {
    durationFast: "150ms",
    durationNormal: "200ms",
    durationSlow: "300ms",
  },
};

export const LIGHT_TOKENS: ThemeTokens = {
  ...DARK_TOKENS,
  colors: {
    surface: "#ffffff",
    surfaceAlt: "#f9fafb",
    surfaceHover: "#f3f4f6",
    surfaceActive: "#e5e7eb",
    border: "#e5e7eb",
    borderSubtle: "#f3f4f6",
    textPrimary: "#18181b",
    textSecondary: "#52525b",
    textTertiary: "#a1a1aa",
    textInverse: "#ffffff",
    accent: "#6366f1",
    accentHover: "#4f46e5",
    accentMuted: "rgba(99, 102, 241, 0.1)",
    danger: "#ef4444",
    dangerHover: "#dc2626",
    dangerMuted: "rgba(239, 68, 68, 0.1)",
    success: "#16a34a",
    successMuted: "rgba(22, 163, 74, 0.1)",
    warning: "#d97706",
    warningMuted: "rgba(217, 119, 6, 0.1)",
  },
};
