import type { ReactNode } from "react";

export interface DashboardRoute {
  path: string;
  label: string;
  icon: ReactNode;
  component: React.ComponentType;
}

export type DashboardPage = "overview" | "blocking" | "analytics" | "logger" | "story" | "settings";
