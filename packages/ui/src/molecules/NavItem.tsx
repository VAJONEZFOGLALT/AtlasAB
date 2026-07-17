import type { ReactNode } from "react";

export interface NavItemProps {
  label: string;
  icon: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

export function NavItem({
  label,
  icon,
  active = false,
  disabled = false,
  onClick,
}: NavItemProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
        active
          ? "bg-accent-muted text-accent"
          : "text-text-secondary hover:text-text-primary hover:bg-surface-hover"
      } ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <span className="w-4 h-4 flex-shrink-0">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}
