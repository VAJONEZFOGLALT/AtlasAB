import type { ThemeTokens } from "./tokens";
import { DARK_TOKENS, LIGHT_TOKENS } from "./tokens";

function flattenTokens(
  tokens: ThemeTokens,
  prefix: string,
  obj: Record<string, string>,
  path: string = "",
): void {
  for (const [key, value] of Object.entries(tokens)) {
    const cssPath = path ? `${path}-${key}` : key;
    if (typeof value === "string") {
      obj[`${prefix}${cssPath}`] = value;
    } else if (typeof value === "object" && value !== null) {
      flattenTokens(
        value as unknown as ThemeTokens,
        prefix,
        obj,
        cssPath,
      );
    }
  }
}

export function generateThemeCSSVariables(mode: "dark" | "light"): string {
  const tokens = mode === "dark" ? DARK_TOKENS : LIGHT_TOKENS;
  const variables: Record<string, string> = {};
  flattenTokens(tokens, "--", variables);
  return Object.entries(variables)
    .map(([key, value]) => `  ${key}: ${value};`)
    .join("\n");
}

export function generateThemeCSS(mode: "dark" | "light"): string {
  const isDark = mode === "dark";
  const rootVars = generateThemeCSSVariables(mode);
  return [
    `:root {`,
    `  color-scheme: ${isDark ? "dark" : "light"};`,
    rootVars,
    `}`,
  ].join("\n");
}
