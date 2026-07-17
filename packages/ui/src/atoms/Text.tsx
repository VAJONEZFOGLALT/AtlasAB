import type { ReactNode } from "react";

export type TextColor =
  | "primary"
  | "secondary"
  | "tertiary"
  | "accent"
  | "danger"
  | "success"
  | "inverse";
export type TextSize = "2xs" | "xs" | "sm" | "base" | "lg" | "xl" | "2xl" | "3xl";
export type TextWeight = "normal" | "medium" | "semibold" | "bold";

export interface TextProps {
  as?: "p" | "span" | "div" | "label" | "h1" | "h2" | "h3" | "h4";
  color?: TextColor;
  size?: TextSize;
  weight?: TextWeight;
  truncate?: boolean;
  children: ReactNode;
  className?: string;
}

const colorStyles: Record<TextColor, string> = {
  primary: "text-text-primary",
  secondary: "text-text-secondary",
  tertiary: "text-text-tertiary",
  accent: "text-accent",
  danger: "text-danger",
  success: "text-success",
  inverse: "text-text-inverse",
};

const sizeStyles: Record<TextSize, string> = {
  "2xs": "text-2xs",
  xs: "text-xs",
  sm: "text-sm",
  base: "text-base",
  lg: "text-lg",
  xl: "text-xl",
  "2xl": "text-2xl",
  "3xl": "text-3xl",
};

const weightStyles: Record<TextWeight, string> = {
  normal: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
  bold: "font-bold",
};

const elementMap = {
  p: "p",
  span: "span",
  div: "div",
  label: "label",
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
} as const;

export function Text({
  as: Component = "p",
  color = "primary",
  size = "base",
  weight = "normal",
  truncate = false,
  children,
  className = "",
}: TextProps) {
  const Tag = elementMap[Component];
  return (
    <Tag
      className={`${colorStyles[color]} ${sizeStyles[size]} ${weightStyles[weight]} ${
        truncate ? "truncate" : ""
      } ${className}`}
    >
      {children}
    </Tag>
  );
}
