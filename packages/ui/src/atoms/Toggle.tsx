import type { InputHTMLAttributes } from "react";

export interface ToggleProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  size?: "sm" | "md";
}

const sizeStyles = {
  sm: { track: "w-8 h-4.5", thumb: "w-3.5 h-3.5", translate: "translate-x-3.5" },
  md: { track: "w-10 h-5.5", thumb: "w-4.5 h-4.5", translate: "translate-x-4.5" },
};

export function Toggle({
  size = "md",
  checked,
  disabled,
  className = "",
  ...props
}: ToggleProps) {
  const s = sizeStyles[size];
  return (
    <label
      className={`relative inline-flex items-center cursor-pointer select-none ${
        disabled ? "opacity-40 cursor-not-allowed" : ""
      } ${className}`}
    >
      <input
        type="checkbox"
        className="sr-only peer"
        checked={checked}
        disabled={disabled}
        {...props}
      />
      <span
        className={`${s.track} flex items-center rounded-full transition-colors duration-200 ${
          checked
            ? "bg-accent"
            : "bg-surface-active border border-border"
        }`}
      >
        <span
          className={`${s.thumb} bg-white rounded-full shadow-sm transition-transform duration-200 ${
            checked ? s.translate : "translate-x-0.5"
          }`}
        />
      </span>
    </label>
  );
}
