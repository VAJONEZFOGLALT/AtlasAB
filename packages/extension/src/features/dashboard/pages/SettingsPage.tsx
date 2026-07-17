import { useEffect, useState } from "react";
import {
  Card,
  Text,
  Toggle,
  Divider,
  Button,
  Badge,
} from "@atlas/ui";
import { useAppStore } from "../../../state";
import { ThemeMode } from "@atlas/core";
import { StorageService } from "@atlas/storage";
import { ChromeStorageBackend } from "../../../backends/chromeStorage";
import { createStateRelay } from "../../../lib/stateRelay";
import type { PipelineReportPayload } from "../../../lib/stateRelay";

const storage = new StorageService(new ChromeStorageBackend());
const relay = createStateRelay();

export function SettingsPage() {
  const settings = useAppStore((s) => s.settings);
  const theme = useAppStore((s) => s.theme);
  const extension = useAppStore((s) => s.extension);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const updateTheme = useAppStore((s) => s.updateTheme);
  const resetStats = useAppStore((s) => s.resetStats);
  const [pipeline, setPipeline] = useState<PipelineReportPayload | null>(null);

  useEffect(() => {
    relay.fetchPipelineReport().then(setPipeline).catch(() => {});
  }, []);

  const handleReset = async () => {
    await resetStats(storage);
  };

  const handleExport = async () => {
    try {
      const all = await storage.getAll();
      const blob = new Blob([JSON.stringify(all, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "atlas-settings.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // export failed
    }
  };

  const handleImport = async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (data.settings) await storage.set("settings", data.settings);
        if (data.theme) await storage.set("theme", data.theme);
        if (data.filterLists) await storage.set("filterLists", data.filterLists);
        if (data.customRules) await storage.set("customRules", data.customRules);
        window.location.reload();
      } catch {
        // import failed
      }
    };
    input.click();
  };
  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      {/* Appearance */}
      <Card padding="lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-accent-muted flex items-center justify-center text-accent">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
              <circle cx="12" cy="12" r="5" />
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
            </svg>
          </div>
          <div>
            <Text weight="semibold" size="lg">Appearance</Text>
            <Text size="sm" color="tertiary">Customize how Atlas looks</Text>
          </div>
        </div>
        <Divider className="mb-4" />

        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Dark Mode</Text>
              <Text size="sm" color="tertiary">Use dark theme across the extension</Text>
            </div>
            <Toggle checked={theme.mode === ThemeMode.Dark} onChange={(e) => updateTheme(storage, { mode: (e.target as HTMLInputElement).checked ? ThemeMode.Dark : ThemeMode.Light })} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Reduced Motion</Text>
              <Text size="sm" color="tertiary">Minimize animations and transitions</Text>
            </div>
            <Toggle checked={theme.reducedMotion} onChange={(e) => updateTheme(storage, { reducedMotion: (e.target as HTMLInputElement).checked })} />
          </div>

          <div>
            <Text weight="medium" className="mb-2">Accent Color</Text>
            <div className="flex gap-2">
              {["#6366f1", "#06b6d4", "#10b981", "#f59e0b", "#ef4444", "#ec4899"].map((color) => (
                <button
                  key={color}
                  className={`w-8 h-8 rounded-lg border-2 transition-transform duration-150 hover:scale-110 ${theme.accentColor === color ? "border-white ring-2 ring-accent" : "border-transparent"}`}
                  style={{ backgroundColor: color }}
                  onClick={() => updateTheme(storage, { accentColor: color })}
                >
                  {color === theme.accentColor && (
                    <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" className="w-full h-full p-1.5">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Protection */}
      <Card padding="lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-warning-muted flex items-center justify-center text-warning">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div>
            <Text weight="semibold" size="lg">Protection</Text>
            <Text size="sm" color="tertiary">Configure blocking behavior</Text>
          </div>
        </div>
        <Divider className="mb-4" />

        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Show Badge Count</Text>
              <Text size="sm" color="tertiary">Display blocked count on the extension icon</Text>
            </div>
            <Toggle checked={settings.showStatsBadge} onChange={(e) => updateSettings(storage, { showStatsBadge: (e.target as HTMLInputElement).checked })} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Auto-Update Filters</Text>
              <Text size="sm" color="tertiary">Automatically update filter lists daily</Text>
            </div>
            <Toggle checked={settings.autoUpdateFilters} onChange={(e) => updateSettings(storage, { autoUpdateFilters: (e.target as HTMLInputElement).checked })} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Cosmetic Filtering</Text>
              <Text size="sm" color="tertiary">Remove empty spaces left by blocked elements</Text>
            </div>
            <Toggle checked={settings.allowCosmeticFiltering} onChange={(e) => updateSettings(storage, { allowCosmeticFiltering: (e.target as HTMLInputElement).checked })} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <Text weight="medium">Update Interval</Text>
                <Text size="sm" color="tertiary">How often filter lists are refreshed</Text>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[6, 12, 24].map((hours) => (
                <button
                  key={hours}
                  className={`px-3 py-2 rounded-lg text-sm font-medium border transition-all duration-150 ${
                    settings.updateIntervalHours === hours
                      ? "border-accent bg-accent-muted text-accent"
                      : "border-border text-text-secondary hover:border-border-subtle hover:bg-surface-hover"
                  }`}
                  onClick={() => updateSettings(storage, { updateIntervalHours: hours })}
                >
                  {hours} hours
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Fingerprinting Protection */}
      <Card padding="lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-purple-muted flex items-center justify-center text-purple-500">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
              <path d="M12 11c0 3-2 5-2 5s-2-2-2-5a2 2 0 014 0z" />
              <path d="M17 13c0 4-3 7-5 7s-5-3-5-7c0-2.8 2.2-5 5-5s5 2.2 5 5z" />
            </svg>
          </div>
          <div>
            <Text weight="semibold" size="lg">Anti-Fingerprinting</Text>
            <Text size="sm" color="tertiary">Protect against browser fingerprinting techniques</Text>
          </div>
        </div>
        <Divider className="mb-4" />

        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Canvas Fingerprinting</Text>
              <Text size="sm" color="tertiary">Noise canvas output to prevent canvas-based fingerprinting</Text>
            </div>
            <Toggle checked={settings.fingerprintingCanvas} onChange={(e) => updateSettings(storage, { fingerprintingCanvas: (e.target as HTMLInputElement).checked })} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">WebGL Fingerprinting</Text>
              <Text size="sm" color="tertiary">Spoof WebGL renderer info and disable debug extensions</Text>
            </div>
            <Toggle checked={settings.fingerprintingWebGL} onChange={(e) => updateSettings(storage, { fingerprintingWebGL: (e.target as HTMLInputElement).checked })} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Audio Fingerprinting</Text>
              <Text size="sm" color="tertiary">Zero out AudioContext and AnalyserNode data</Text>
            </div>
            <Toggle checked={settings.fingerprintingAudio} onChange={(e) => updateSettings(storage, { fingerprintingAudio: (e.target as HTMLInputElement).checked })} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Font Fingerprinting</Text>
              <Text size="sm" color="tertiary">Spoof font metrics to prevent font enumeration</Text>
            </div>
            <Toggle checked={settings.fingerprintingFont} onChange={(e) => updateSettings(storage, { fingerprintingFont: (e.target as HTMLInputElement).checked })} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">WebRTC Leak Protection</Text>
              <Text size="sm" color="tertiary">Prevent WebRTC from leaking local IP addresses</Text>
            </div>
            <Toggle checked={settings.fingerprintingWebRTC} onChange={(e) => updateSettings(storage, { fingerprintingWebRTC: (e.target as HTMLInputElement).checked })} />
          </div>
        </div>
      </Card>

      {/* Data Management */}
      <Card padding="lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-surface-alt flex items-center justify-center text-text-secondary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
              <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
            </svg>
          </div>
          <div>
            <Text weight="semibold" size="lg">Data Management</Text>
            <Text size="sm" color="tertiary">Import, export, and reset your settings</Text>
          </div>
        </div>
        <Divider className="mb-4" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Button variant="secondary" size="lg" className="justify-start" onClick={handleExport}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Export Settings
          </Button>
          <Button variant="secondary" size="lg" className="justify-start" onClick={handleImport}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Import Settings
          </Button>
        </div>

        <Divider className="my-4" />

        <div className="flex items-center justify-between">
          <div>
            <Text weight="medium" color="danger">Reset All Settings</Text>
            <Text size="sm" color="tertiary">This will reset everything to default values</Text>
          </div>
          <Button variant="danger" size="sm" onClick={handleReset}>
            Reset
          </Button>
        </div>
      </Card>

      {/* Advanced */}
      <Card padding="lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-surface-alt flex items-center justify-center text-text-secondary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
          </div>
          <div>
            <Text weight="semibold" size="lg">Advanced</Text>
            <Text size="sm" color="tertiary">Expert settings and debugging tools</Text>
          </div>
        </div>
        <Divider className="mb-4" />

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Custom Rules</Text>
              <Text size="sm" color="tertiary">Add your own blocking rules (coming soon)</Text>
            </div>
            <Badge variant="default">Soon</Badge>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Developer Mode</Text>
              <Text size="sm" color="tertiary">Enable debugging and logging (coming soon)</Text>
            </div>
            <Badge variant="default">Soon</Badge>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Text weight="medium">Trusted Sites</Text>
              <Text size="sm" color="tertiary">Manage websites where protection is paused (coming soon)</Text>
            </div>
            <Badge variant="default">Soon</Badge>
          </div>
        </div>
      </Card>

      {/* Report Issue */}
      <Card padding="lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-danger-muted flex items-center justify-center text-danger">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div>
            <Text weight="semibold" size="lg">Report an Issue</Text>
            <Text size="sm" color="tertiary">Help us improve Atlas by reporting problems</Text>
          </div>
        </div>
        <Divider className="mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Button
            variant="secondary"
            size="lg"
            className="justify-start"
            onClick={() => {
              const version = extension.version;
              const ua = navigator.userAgent;
              let browser = "Unknown";
              if (ua.includes("Chrome")) browser = "Chrome";
              else if (ua.includes("Firefox")) browser = "Firefox";
              const params = new URLSearchParams({
                template: "issue_report.yml",
                title: "[Report] Issue",
                "labels[]": "user-report",
                extension_version: version,
                browser_os: browser,
                site_url: "",
                issue_type: "broken_site",
              });
              window.open(`https://github.com/anomalyco/atlas/issues/new?${params.toString()}`, "_blank");
            }}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            }
          >
            Broken Site
          </Button>
          <Button
            variant="secondary"
            size="lg"
            className="justify-start"
            onClick={() => {
              const version = extension.version;
              const ua = navigator.userAgent;
              let browser = "Unknown";
              if (ua.includes("Chrome")) browser = "Chrome";
              else if (ua.includes("Firefox")) browser = "Firefox";
              const params = new URLSearchParams({
                template: "issue_report.yml",
                title: "[Report] False Positive",
                "labels[]": "false-positive",
                extension_version: version,
                browser_os: browser,
                site_url: "",
                issue_type: "false_positive",
              });
              window.open(`https://github.com/anomalyco/atlas/issues/new?${params.toString()}`, "_blank");
            }}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            }
          >
            False Positive
          </Button>
          <Button
            variant="secondary"
            size="lg"
            className="justify-start"
            onClick={() => {
              const version = extension.version;
              const ua = navigator.userAgent;
              let browser = "Unknown";
              if (ua.includes("Chrome")) browser = "Chrome";
              else if (ua.includes("Firefox")) browser = "Firefox";
              const params = new URLSearchParams({
                template: "issue_report.yml",
                title: "[Report] Ad Not Blocked",
                "labels[]": "ad-not-blocked",
                extension_version: version,
                browser_os: browser,
                site_url: "",
                issue_type: "ad_not_blocked",
              });
              window.open(`https://github.com/anomalyco/atlas/issues/new?${params.toString()}`, "_blank");
            }}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              </svg>
            }
          >
            Ad Not Blocked
          </Button>
          <Button
            variant="secondary"
            size="lg"
            className="justify-start"
            onClick={() => {
              const version = extension.version;
              const ua = navigator.userAgent;
              let browser = "Unknown";
              if (ua.includes("Chrome")) browser = "Chrome";
              else if (ua.includes("Firefox")) browser = "Firefox";
              const params = new URLSearchParams({
                template: "issue_report.yml",
                title: "[Report] Other Issue",
                "labels[]": "other",
                extension_version: version,
                browser_os: browser,
                site_url: "",
                issue_type: "other",
              });
              window.open(`https://github.com/anomalyco/atlas/issues/new?${params.toString()}`, "_blank");
            }}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
            }
          >
            Other
          </Button>
        </div>
        <Divider className="my-4" />
        <Text size="xs" color="tertiary">
          Issues are opened directly on GitHub. You&apos;ll need a GitHub account to submit.
        </Text>
      </Card>

      {/* About */}
      <Card padding="lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-accent flex items-center justify-center text-white">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <Text weight="semibold" size="lg">About Atlas</Text>
            <Text size="sm" color="tertiary">Version and build information</Text>
          </div>
        </div>
        <Divider className="mb-4" />

        <div className="space-y-3">
          {[
            { label: "Version", value: extension.version },
            { label: "Build", value: "Production" },
            { label: "Engine", value: "Chromium MV3" },
            { label: "Filter Lists", value: `${pipeline?.lists.filter((l) => l.enabled).length ?? 0} active` },
            { label: "Total Rules", value: (pipeline?.totalNetworkRules ?? 0).toLocaleString() },
          ].map((item) => (
            <div key={item.label} className="flex justify-between">
              <Text size="sm" color="secondary">{item.label}</Text>
              <Text size="sm" color="tertiary">{item.value}</Text>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
