import { useState } from "react";
import { Button } from "@atlas/ui";

const GITHUB_REPO = "https://github.com/anomalyco/atlas/issues/new";

interface ReportIssueButtonProps {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  className?: string;
  label?: string;
}

async function getBrowserInfo(): Promise<string> {
  const ua = navigator.userAgent;
  let browser = "Unknown";
  if (ua.includes("Chrome")) browser = "Chrome";
  else if (ua.includes("Firefox")) browser = "Firefox";
  else if (ua.includes("Edg")) browser = "Edge";
  else if (ua.includes("Safari")) browser = "Safari";

  let os = "Unknown";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";
  else if (ua.includes("Android")) os = "Android";

  return `${browser} on ${os}`;
}

export function openReportIssue(currentUrl?: string) {
  return async () => {
    const extensionVersion = chrome.runtime?.getManifest?.()?.version ?? "unknown";
    const browserInfo = await getBrowserInfo();
    const siteUrl = currentUrl ?? (await getCurrentTabUrl()) ?? "unknown";
    const params = new URLSearchParams({
      template: "issue_report.yml",
      title: `[Report] Issue with ${new URL(siteUrl).hostname || siteUrl}`,
      "labels[]": "user-report",
      extension_version: extensionVersion,
      browser_os: browserInfo,
      site_url: siteUrl,
    });
    window.open(`${GITHUB_REPO}?${params.toString()}`, "_blank");
  };
}

async function getCurrentTabUrl(): Promise<string | undefined> {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs[0]?.url;
  } catch {
    return undefined;
  }
}

export function ReportIssueButton({
  variant = "secondary",
  size = "sm",
  className,
  label = "Report Issue",

}: ReportIssueButtonProps) {
  const [currentUrl, setCurrentUrl] = useState<string | undefined>();

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={async () => {
        try {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          const url = tabs[0]?.url;
          setCurrentUrl(url);
        } catch { /* popup context may not be available */ }
        openReportIssue(currentUrl)();
      }}
      icon={
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
          <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      }
    >
      {label}
    </Button>
  );
}
