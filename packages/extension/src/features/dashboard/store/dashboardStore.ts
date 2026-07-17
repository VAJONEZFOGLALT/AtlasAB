import { create } from "zustand";
import type { DashboardPage } from "../types";

function getHashPage(): DashboardPage {
  const hash = window.location.hash.replace("#", "") || "overview";
  if (
    ["overview", "blocking", "analytics", "logger", "story", "settings"].includes(hash)
  ) {
    return hash as DashboardPage;
  }
  return "overview";
}

export interface DashboardState {
  currentPage: DashboardPage;
  navigate: (page: DashboardPage) => void;
}

export const useDashboardStore = create<DashboardState>()((set) => ({
  currentPage: getHashPage(),
  navigate: (page) => {
    window.location.hash = page;
    set({ currentPage: page });
  },
}));

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => {
    useDashboardStore.setState({ currentPage: getHashPage() });
  });
}
