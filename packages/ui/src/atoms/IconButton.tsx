import type { ButtonHTMLAttributes, ReactNode } from "react";

export type IconButtonVariant = "ghost" | "secondary";
export type IconButtonSize = "sm" | "md";

export interface IconButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  label: string;
  children: ReactNode;
}

const variantStyles: Record<IconButtonVariant, string> = {
  ghost:
    "text-text-secondary hover:text-text-primary hover:bg-surface-hover active:bg-surface-active",
  secondary:
    "text-text-secondary border border-border hover:text-text-primary hover:bg-surface-hover active:bg-surface-active",
};

const sizeStyles: Record<IconButtonSize, string> = {
  sm: "w-7 h-7",
  md: "w-8.5 h-8.5",
};

export function IconButton({
  variant = "ghost",
  size = "md",
  label,
  children,
  className = "",
  disabled,
  ...props
}: IconButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-lg transition-all duration-150 select-none disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      aria-label={label}
      disabled={disabled}
      {...props}
    >
      <span className="h-4 w-4">{children}</span>
    </button>
  );
}
