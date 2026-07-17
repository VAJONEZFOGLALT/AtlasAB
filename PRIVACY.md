# Privacy Policy

**Last updated:** 2026-07-17

Atlas is a local-first browser privacy extension. This policy explains what data the extension accesses, processes, and transmits.

## Data collection

Atlas **does not** collect, store, or transmit any personal data, browsing history, or user identifiers.

### What Atlas processes locally

All of the following happens **on your device only**:

- **Network request URLs** — inspected to determine if they match blocking rules. No URLs are transmitted externally.
- **Blocking statistics** — counts of blocked requests (by domain and type) are stored locally in `chrome.storage.local`. These are used to display your blocking stats in the popup and dashboard.
- **Filter lists** — downloaded from public sources (EasyList, EasyPrivacy, etc.) and stored locally. These are standard ad-blocking filter lists used by all major ad blockers.
- **Custom rules** — any rules you create via the element picker or "My Filters" are stored locally only.
- **Per-site settings** — domains you choose to disable protection for are stored locally.

### Network requests Atlas makes

1. **Filter list downloads** — Atlas downloads filter lists from public URLs (e.g., `easylist.to`, `raw.githubusercontent.com`). These are the same lists used by uBlock Origin, AdGuard, and Adblock Plus.
2. **Nothing else** — Atlas makes no analytics calls, no telemetry pings, no beacon requests.

### Permissions Atlas requests

| Permission | Why it's needed |
|------------|----------------|
| `storage` | Store your settings, filter lists, and stats locally |
| `unlimitedStorage` | Filter lists can be several MB each; this prevents storage quota errors |
| `alarms` | Schedule periodic filter list updates |
| `declarativeNetRequest` | Block network requests (the core blocking mechanism) |
| `declarativeNetRequestFeedback` | Read which DNR rules matched (shown in the Logger) |
| `webRequest` | Observe request metadata for stats and logging |
| `<all_urls>` | Apply blocking rules across all websites you visit |

## Data sharing

Atlas does **not** share any data with third parties. There is no analytics SDK, no telemetry framework, and no remote server (except for downloading filter lists from public URLs).

## Open source

The full source code is available on GitHub. Anyone can inspect, audit, or build the extension from source.

## Changes to this policy

If this policy changes, the updated version will be published on GitHub with a new "Last updated" date.

## Contact

For privacy concerns: `atlas-security [at] atlas-browser.org`
