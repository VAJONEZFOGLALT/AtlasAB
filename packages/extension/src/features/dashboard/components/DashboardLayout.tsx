import { AppShell, Sidebar, Header, NavItem, Text } from "@atlas/ui";
import { useDashboardStore } from "../store";
import type { DashboardPage } from "../types";
import { OverviewPage } from "../pages/OverviewPage";
import { BlockingPage } from "../pages/BlockingPage";
import { AnalyticsPage } from "../pages/AnalyticsPage";
import { SettingsPage } from "../pages/SettingsPage";
import { PrivacyStoryPage } from "../pages/PrivacyStoryPage";
import { LiveLoggerPage } from "../../logger/LiveLoggerPage";

interface NavGroup {
  label: string;
  items: { page: DashboardPage; label: string; icon: JSX.Element }[];
}

const navGroups: NavGroup[] = [
  {
    label: "Main",
    items: [
      {
        page: "overview",
        label: "Overview",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
          </svg>
        ),
      },
      {
        page: "blocking",
        label: "Blocking",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
          </svg>
        ),
      },
      {
        page: "analytics",
        label: "Analytics",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
        ),
      },
      {
        page: "story",
        label: "Privacy Story",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
            <circle cx="12" cy="12" r="10" />
          </svg>
        ),
      },
      {
        page: "logger",
        label: "Logger",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
        ),
      },
      {
        page: "settings",
        label: "Settings",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
        ),
      },
    ],
  },
];

const pageComponents: Record<DashboardPage, React.ComponentType> = {
  overview: OverviewPage,
  blocking: BlockingPage,
  analytics: AnalyticsPage,
  logger: LiveLoggerPage,
  story: PrivacyStoryPage,
  settings: SettingsPage,
};

const pageTitles: Record<DashboardPage, string> = {
  overview: "Overview",
  blocking: "Blocking",
  analytics: "Analytics",
  logger: "Request Logger",
  story: "Privacy Story",
  settings: "Settings",
};

const pageSubtitles: Record<DashboardPage, string> = {
  overview: "Your privacy at a glance",
  blocking: "Manage filters and blocking rules",
  analytics: "Detailed statistics about blocked content",
  logger: "Real-time request inspection and debugging",
  story: "Your personal privacy narrative",
  settings: "Configure Atlas to your preferences",
};

export function DashboardLayout() {
  const currentPage = useDashboardStore((s) => s.currentPage);
  const navigate = useDashboardStore((s) => s.navigate);
  const PageComponent = pageComponents[currentPage];

  return (
    <AppShell
      sidebar={
        <Sidebar>
          {navGroups.map((group) => (
            <div key={group.label}>
              <Text
                size="2xs"
                color="tertiary"
                weight="medium"
                className="px-3 pt-4 pb-1.5 uppercase tracking-wider"
              >
                {group.label}
              </Text>
              {group.items.map((item) => (
                <NavItem
                  key={item.page}
                  label={item.label}
                  icon={item.icon}
                  active={currentPage === item.page}
                  onClick={() => navigate(item.page)}
                />
              ))}
            </div>
          ))}
        </Sidebar>
      }
      header={
        <Header
          title={pageTitles[currentPage]}
          subtitle={pageSubtitles[currentPage]}
        />
      }
    >
      <PageComponent />
    </AppShell>
  );
}
