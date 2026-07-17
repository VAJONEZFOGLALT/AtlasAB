import { useState, useEffect, useCallback } from "react";
import type { ThemeMode } from "@atlas/core";

export interface ThemeContext {
  mode: ThemeMode;
  resolvedMode: "dark" | "light";
  reducedMotion: boolean;
  setMode: (mode: ThemeMode) => void;
  setReducedMotion: (value: boolean) => void;
  isDark: boolean;
}

function resolveSystemMode(): "dark" | "light" {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getResolvedMode(mode: ThemeMode): "dark" | "light" {
  if (mode === "system") return resolveSystemMode();
  return mode;
}

export function useTheme(
  initialMode: ThemeMode = "system",
): ThemeContext {
  const [mode, setModeState] = useState<ThemeMode>(initialMode);
  const [reducedMotion, setReducedMotion] = useState(false);
  const resolvedMode = getResolvedMode(mode);

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode);
  }, []);

  useEffect(() => {
    if (mode !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      setModeState("system");
    };
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, [mode]);

  return {
    mode,
    resolvedMode,
    reducedMotion,
    setMode,
    setReducedMotion,
    isDark: resolvedMode === "dark",
  };
}

export function applyThemeClass(mode: "dark" | "light"): void {
  const root = document.documentElement;
  if (mode === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}
