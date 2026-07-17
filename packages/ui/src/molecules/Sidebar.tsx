import type { ReactNode } from "react";

export interface SidebarProps {
  children: ReactNode;
  bottomContent?: ReactNode;
}

export function Sidebar({ children, bottomContent }: SidebarProps) {
  return (
    <aside className="w-56 flex-shrink-0 border-r border-border bg-surface-alt flex flex-col">
      <div className="flex items-center gap-2.5 px-4 h-14 border-b border-border">
        <div className="w-6 h-6 rounded-md bg-accent flex items-center justify-center">
          <svg
            viewBox="0 0 24 24"
            className="w-3.5 h-3.5 text-white"
            fill="currentColor"
          >
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
        </div>
        <span className="text-sm font-semibold text-text-primary">Atlas</span>
      </div>

      <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">{children}</nav>

      {bottomContent && (
        <div className="p-2 border-t border-border">{bottomContent}</div>
      )}
    </aside>
  );
}
