# Atlas Engineering Roadmap

> Generated from competitive analysis against AdGuard, uBlock Origin, Adblock Plus, Ghostery, and Privacy Badger.
> Total issues: 52 | Estimated total effort: ~22 weeks for a single developer

---

## Milestone: Alpha Polish (Current → 2 weeks)

**Goal**: Complete existing features, fix known gaps, ship a usable popup and dashboard.

### ALPHA-1: Per-Site Protection Toggle

**User Story**: As a user visiting a site that breaks with ad blocking, I want to disable Atlas for that specific site without turning off protection globally.

**Acceptance Criteria**:
- Popup shows current site's protection status (enabled/disabled)
- Toggle in popup to enable/disable protection for current site only
- State persists across browser sessions via `chrome.storage.local`
- Dashboard shows list of disabled sites with per-site remove button

**Effort**: XS
**Priority**: P0
**Dependencies**: None
**Labels**: `alpha`, `ux`, `popup`

### ALPHA-2: Filter List Management UI

**User Story**: As a user, I want to see which filter lists are active, how many rules each has, and enable/disable individual lists from the dashboard.

**Acceptance Criteria**:
- Dashboard Blocking page lists all installed filter lists with name, category, rule count, update status
- Toggle to enable/disable each list individually
- "Add custom list" button with URL input field
- List removal option
- Changes persist and trigger DNR recompilation

**Effort**: S
**Priority**: P0
**Dependencies**: ALPHA-3
**Labels**: `alpha`, `dashboard`, `filter-lists`

### ALPHA-3: Custom Rules Editor (My Filters)

**User Story**: As a power user, I want to write my own blocking rules using standard filter syntax so I can block specific elements or domains that aren't in any filter list.

**Acceptance Criteria**:
- Dashboard Settings page has a "My Filters" text area
- Syntax highlighting for filter rules
- Rules are parsed and applied on save
- Rules persist and survive filter list updates
- Invalid rules show error message with line number
- Support cosmetic (`##`) and network (`||`) rule syntax

**Effort**: S
**Priority**: P0
**Dependencies**: None
**Labels**: `alpha`, `dashboard`, `power-user`

### ALPHA-4: Keyboard Shortcuts

**User Story**: As a power user, I want to use keyboard shortcuts to toggle protection, open the dashboard, and open the element picker so I don't have to click through menus.

**Acceptance Criteria**:
- `Ctrl+Shift+A` toggles protection for current site (configurable via `chrome.commands`)
- `Ctrl+Shift+D` opens dashboard
- `Ctrl+Shift+E` enters element picker mode
- Shortcuts are registered in manifest
- Shortcuts page in dashboard shows available shortcuts

**Effort**: XS
**Priority**: P1
**Dependencies**: ALPHA-1
**Labels**: `alpha`, `ux`, `power-user`

### ALPHA-5: Backup and Restore Settings

**User Story**: As a user, I want to export my Atlas configuration (enabled lists, custom rules, trusted sites) so I can restore it after reinstalling or switching browsers.

**Acceptance Criteria**:
- "Export" button in Settings page downloads a JSON file containing all settings, custom rules, and trusted sites
- "Import" button accepts a JSON file and applies all settings
- Import validates file format and shows error on invalid data
- Partial import (only valid settings applied, invalid ones skipped with warning)

**Effort**: XS
**Priority**: P1
**Dependencies**: ALPHA-3
**Labels**: `alpha`, `settings`

### ALPHA-6: Element Picker (Visual Selector)

**User Story**: As a user, I want to click on an annoying element on a page and have Atlas create a filter that permanently hides it.

**Acceptance Criteria**:
- `Ctrl+Shift+E` (or click "Pick element" in popup) enters picker mode
- Hovering over elements highlights them with a colored overlay
- Clicking an element creates a preview of the filter rule
- Adjustable CSS selector depth (up/down arrows to generalize/specify)
- "Create filter" button adds rule to My Filters and applies immediately
- "Cancel" exits picker mode without changes
- Picker works on Shadow DOM elements
- Works on SPA pages (React, Vue, Angular)

**Effort**: M
**Priority**: P0
**Dependencies**: ALPHA-3, ALPHA-4
**Labels**: `alpha`, `ux`, `cosmetic`, `power-user`

### ALPHA-7: Element Zapper (Temporary Hide)

**User Story**: As a user, I want to quickly remove an annoying element without creating a permanent filter rule.

**Acceptance Criteria**:
- `Ctrl+Shift+Z` (or click "Zap element" in popup) enters zapper mode
- Clicking any element immediately hides it with animation (fade-out)
- Hiding is temporary — reverts on page reload
- Works on Shadow DOM elements
- Shows brief "Element hidden (temporary)" toast

**Effort**: S
**Priority**: P1
**Dependencies**: ALPHA-6
**Labels**: `alpha`, `ux`, `cosmetic`

### ALPHA-8: Context Menu Integration

**User Story**: As a user, I want to right-click on an element or link and block it directly from the context menu.

**Acceptance Criteria**:
- Right-click menu shows "Block element with Atlas" on any DOM element
- Right-click menu shows "Block domain with Atlas" on links
- Both actions open the element picker pre-targeted on the selected element/link
- Context menu items are disabled on `chrome://` and `chrome-extension://` pages

**Effort**: XS
**Priority**: P2
**Dependencies**: ALPHA-6
**Labels**: `alpha`, `ux`

### ALPHA-9: Privacy Score — Real Data

**User Story**: As a user, I want the privacy score to reflect my actual browsing data rather than showing a static 87.

**Acceptance Criteria**:
- Score is computed from real blocking statistics
- Formula: `score = max(0, 100 - (todayBlocked / maxExpected * 100))`
- Score at initial state shows "Collecting data..." instead of a number
- Score updates in real-time as requests are blocked
- Score color coding: green (80-100), yellow (50-79), orange (20-49), red (0-19)

**Effort**: XS
**Priority**: P1
**Dependencies**: None
**Labels**: `alpha`, `ux`, `popup`

### ALPHA-10: Startup Timing Display

**User Story**: As a user, I want to see Atlas's initialization progress in the popup when it first loads.

**Acceptance Criteria**:
- Popup shows initialization state (existing readiness state machine)
- During download: progress bar with list name and percentage
- After ready: normal stats display
- Timing metrics are logged to console for debugging

**Effort**: XS
**Priority**: P1
**Dependencies**: None
**Labels**: `alpha`, `ux`, `popup`

---

## Milestone: Beta (3 weeks)

**Goal**: Add medium-impact features that make Atlas competitive with established blockers.

### BETA-1: Request Logger (Filtering Log)

**User Story**: As a user or filter contributor, I want to see every request Atlas processes, which rules matched, and what action was taken, so I can debug broken sites.

**Acceptance Criteria**:
- Dashboard has a new "Logger" page
- Real-time display of all network requests from the current tab
- Each entry shows: timestamp, domain, URL (truncated), resource type, action (blocked/allowed/modified), rule ID, filter list name
- Color coding: red = blocked, green = allowed, yellow = modified, gray = no action
- Filter by domain, resource type, action (blocked/allowed)
- Search by URL or domain
- Click entry to see full URL and rule details
- Pause/resume button
- Clear button
- Entries are ephemeral (not persisted)

**Effort**: L
**Priority**: P0
**Dependencies**: None
**Labels**: `beta`, `dashboard`, `diagnostics`

### BETA-2: Cookie Consent Banner Blocking

**User Story**: As a user, I want Atlas to automatically hide cookie consent banners so I don't have to click "Reject All" on every site.

**Acceptance Criteria**:
- Cosmetic engine blocks known cookie consent banner selectors from community lists
- Built-in selector database covering ~50 most common banner patterns
- Toggle in Settings to enable/disable cookie banner blocking
- Optionally auto-click "Reject All" / "Decline" buttons where detectable
- Per-site disable for cookie blocking
- Banner removal is included in cosmetic rule stats

**Effort**: M
**Priority**: P0
**Dependencies**: None
**Labels**: `beta`, `privacy`, `cosmetic`

### BETA-3: Scriptlet Injection Engine

**User Story**: As a filter list maintainer, I want to inject JavaScript "defuser" scripts into pages to neutralize anti-adblockers and modify page behavior.

**Acceptance Criteria**:
- Support `+js(scriptlet-name, [...args])` syntax in filter rules
- Built-in scriptlet library with 20+ common scriptlets:
  - `json-prune` — remove tracking data from JSON responses
  - `set-cookie` / `set-local-storage-item` — set cookie/storage values
  - `remove-attr` / `remove-class` — modify DOM elements
  - `nowebrtc` — disable WebRTC
  - `noop` / `noop-0` — no-op replacements
- Scriptlets execute in isolated content script world
- Scriptlets are injectable from My Filters
- Documentation page in dashboard listing available scriptlets

**Effort**: M
**Priority**: P0
**Dependencies**: None
**Labels**: `beta`, `blocking`, `cosmetic`

### BETA-4: Regional Filter Lists

**User Story**: As a non-English user, I want Atlas to offer relevant filter lists for ads in my language/country.

**Acceptance Criteria**:
- Dashboard shows recommended regional lists based on browser language
- Lists available: French, German, Spanish, Russian, Japanese, Chinese, Dutch, Italian, Polish, Turkish
- Regional lists are fetched from EasyList's regional repositories
- Automatic language detection on first run
- Manual override in Settings

**Effort**: S
**Priority**: P1
**Dependencies**: ALPHA-2
**Labels**: `beta`, `filter-lists`, `i18n`

### BETA-5: Element Collapse After Blocking

**User Story**: As a user, I want blocked ad containers to collapse so I don't see empty white spaces on pages.

**Acceptance Criteria**:
- After DNR blocks an image/iframe request, the DOM element's container collapses
- CSS-based: selected blocked elements get `height: 0; width: 0; overflow: hidden`
- Works for `image`, `sub_frame`, `object` resource types
- Toggle in Settings to enable/disable collapse
- Existing cosmetic filter rules (`##.*-ad`) are not affected
- Collapse only applies to elements blocked by network rules

**Effort**: S
**Priority**: P2
**Dependencies**: None
**Labels**: `beta`, `cosmetic`, `ux`

### BETA-6: Atlas Story — Weekly/Monthly Narratives

**User Story**: As a user, I want Atlas to tell me my privacy story at the end of each week or month so I can see how my browsing habits affect my privacy.

**Acceptance Criteria**:
- Dashboard has a new "Story" page (separate from existing timeline)
- Weekly story generated from aggregated 7-day data
- Monthly story generated from aggregated 30-day data
- Stories include: total sites visited, top trackers, bandwidth saved, time saved, trend vs previous period
- Stories are persisted and viewable historically
- Stories use existing StoryGenerator with deterministic templates
- "Share your story" button that creates a shareable summary text

**Effort**: M
**Priority**: P1
**Dependencies**: None
**Labels**: `beta`, `story`, `ux`

---

## Milestone: Release Candidate (3 weeks)

**Goal**: Polish, optimize, and prepare for Chrome Web Store submission.

### RC-1: Performance — Rule Compilation Benchmarking

**User Story**: As a developer, I want Atlas to measure and report its startup performance so I can identify regressions.

**Acceptance Criteria**:
- Benchmark tool runs automatically on each filter list update
- Reports: parse time, optimize time, DNR install time, total startup time
- Results logged to console with comparison to previous run
- Dashboard Diagnostics page shows latest benchmark results
- Warning if startup time exceeds 30 seconds

**Effort**: S
**Priority**: P1
**Dependencies**: None
**Labels**: `rc`, `performance`, `diagnostics`

### RC-2: Optimize — DNR Rule Slot Utilization

**User Story**: As a developer, I want Atlas to maximize the effectiveness of Chrome's 30K DNR rule limit by prioritizing high-impact rules.

**Acceptance Criteria**:
- Current hybrid optimizer (static + data-driven providers) is the default
- Dashboard shows DNR utilization: `X / 30,000 rules used`
- Dashboard shows top 10 rule categories by count
- Dashboard shows estimated coverage (unique domains/matched)
- Rule usage report accessible from Diagnostics page

**Effort**: S
**Priority**: P1
**Dependencies**: None
**Labels**: `rc`, `performance`, `optimization`

### RC-3: Error Handling — Graceful Degradation

**User Story**: As a user, I want Atlas to survive errors without leaving me unprotected.

**Acceptance Criteria**:
- If filter list download fails, Atlas continues with last known working lists
- If DNR rule installation fails, Atlas retries once after 30 seconds
- If content script crashes, it auto-restarts on next page load
- Dashboard shows error count and last error timestamp
- Critical errors show a notification badge on the popup icon

**Effort**: M
**Priority**: P0
**Dependencies**: None
**Labels**: `rc`, `stability`

### RC-4: Extension Permissions Audit

**User Story**: As a reviewer, I want Atlas to use only the minimum required Chrome permissions.

**Acceptance Criteria**:
- Remove `webRequest` permission if possible (use DNR events instead)
- Remove `unlimitedStorage` if storage usage is within normal quota
- Keep `<all_urls>` host permissions only if strictly required by content scripts
- Verify all permissions are justified in Chrome Web Store listing
- Add optional permission for `contextMenus` (only requested when needed)

**Effort**: S
**Priority**: P0
**Dependencies**: None
**Labels**: `rc`, `security`, `compliance`

### RC-5: Chrome Web Store Assets

**User Story**: As a publisher, I want complete store listing assets ready for submission.

**Acceptance Criteria**:
- 1280x800 promotional screenshot (dashboard overview)
- 440x280 small promotional tile
- 920x680 marquee screenshot (popup + story page)
- Description text (short: 132 chars, long: full feature list)
- Privacy policy document
- Terms of service page

**Effort**: S
**Priority**: P1
**Dependencies**: None
**Labels**: `rc`, `marketing`

---

## Milestone: Version 1.0 (3 weeks)

**Goal**: Ship-ready product for Chrome Web Store launch.

### V1-1: Privacy Journey — Full Implementation

**User Story**: As a user, I want Atlas's signature experience to be polished, fast, and beautiful.

**Acceptance Criteria**:
- Story page shows current session, daily, weekly, and monthly narratives
- Stories use animated counters and gentle entrance animations
- Stories include tracker category breakdown (ad/tracker/social/annoyance)
- Stories include time-saved and bandwidth-saved estimates
- Empty states: "New user — browse the web to begin your privacy journey"
- Stories are generated deterministically (same data → same story)
- Popup shows a condensed "Today's Story" card

**Effort**: M
**Priority**: P1
**Dependencies**: BETA-6
**Labels**: `v1`, `story`, `ux`

### V1-2: Sync via Browser Account

**User Story**: As a user with multiple devices, I want my Atlas settings to sync automatically via my browser account.

**Acceptance Criteria**:
- Settings, custom rules, trusted sites sync via `chrome.storage.sync`
- Sync status indicator in dashboard Settings (synced/pending/error)
- Conflict resolution: last-write-wins
- Respects Chrome's `QUOTA_BYTES_PER_ITEM` limit (8KB per key)
- User can disable sync in Settings

**Effort**: M
**Priority**: P1
**Dependencies**: ALPHA-3, ALPHA-5
**Labels**: `v1`, `sync`

### V1-3: Widget Replacement (Click-to-Load)

**User Story**: As a user, I want social media embeds replaced with click-to-activate placeholders so trackers can't load without my consent.

**Acceptance Criteria**:
- Facebook, Twitter/X, Instagram, YouTube embeds replaced with placeholders
- Placeholder shows: "Atlas blocked [domain] — click to load"
- Clicking placeholder loads the embedded content normally
- "Always allow on this site" option per domain
- Widget replacement toggle in Settings
- Works for sub_frame and script resource types

**Effort**: M
**Priority**: P2
**Dependencies**: BETA-3
**Labels**: `v1`, `privacy`, `cosmetic`

### V1-4: Inline Filter Creation from Logger

**User Story**: As a power user, I want to create a permanent filter rule directly from the request logger by clicking a blocked request.

**Acceptance Criteria**:
- Each log entry has a "Create filter" button
- Pre-populated filter rule dialog with domain and resource type
- User can modify the rule before saving
- "Block" adds network filter to My Filters
- "Allow" adds exception filter to My Filters
- Filter is applied immediately after creation

**Effort**: S
**Priority**: P2
**Dependencies**: BETA-1, ALPHA-3
**Labels**: `v1`, `power-user`, `diagnostics`

### V1-5: Multi-Language UI

**User Story**: As a non-English user, I want Atlas's interface in my language.

**Acceptance Criteria**:
- i18n framework using `chrome.i18n` API
- Initial translations: English, Spanish, French, German, Japanese, Chinese (Simplified)
- Crowdin/Weblate integration for community translations
- Language detection from browser locale
- Manual language override in Settings

**Effort**: M
**Priority**: P2
**Dependencies**: None
**Labels**: `v1`, `i18n`

### V1-6: Filter List Viewer

**User Story**: As a filter contributor, I want to browse the contents of installed filter lists with syntax highlighting.

**Acceptance Criteria**:
- Dashboard Filter Lists page has a "View" button per list
- Opens a full-screen viewer with the list contents
- Syntax highlighting for filter rules (comments, patterns, options)
- Search within list by keyword
- Line count, rule count, last updated displayed
- Read-only view (editing is done via My Filters)

**Effort**: S
**Priority**: P3
**Dependencies**: ALPHA-2
**Labels**: `v1`, `filter-lists`, `diagnostics`

---

## Milestone: Version 1.1 (3 weeks)

**Goal**: Address user feedback, add moderate features.

### V1-1-1: Trusted Sites — Exceptions with Duration

**User Story**: As a user, I want to temporarily disable Atlas on a site for 1 hour, 1 day, or permanently.

**Acceptance Criteria**:
- Popup per-site toggle shows duration options: 1 hour, 1 day, Always
- Temporary exceptions auto-expire and remove themselves
- Dashboard shows active temporary exceptions with remaining time
- Visual indicator in popup when site has a temporary exception

**Effort**: S
**Priority**: P1
**Dependencies**: ALPHA-1
**Labels**: `v1.1`, `ux`

### V1-1-2: Dynamic Filtering — Per-Domain Firewall

**User Story**: As a power user, I want to see every domain a page connects to and choose which to block or allow, like uBlock Origin's dynamic filtering.

**Acceptance Criteria**:
- Popup (in advanced mode) shows list of domains the current page connected to
- Each domain has three-state switch: block (red) / allow (green) / noop (gray)
- Changes apply immediately and persist
- "Temporary" mode until page reload vs "Permanent" mode
- Domain list shows blocked/allowed request counts per domain
- Dashboard has "My Rules" editor for viewing/managing dynamic rules

**Effort**: XL
**Priority**: P2
**Dependencies**: ALPHA-1, BETA-1
**Labels**: `v1.1`, `power-user`, `blocking`

### V1-1-3: Import Custom Filter Lists from uBO/AdGuard

**User Story**: As a user migrating from another blocker, I want to import my existing custom filter lists.

**Acceptance Criteria**:
- Import accepts URLs in Adblock Plus filter list format
- Import accepts uBlock Origin's "My Filters" format
- Import accepts AdGuard's custom rules format
- Duplicate rules are skipped
- Import result summary: "X rules imported, Y duplicates skipped, Z errors"

**Effort**: S
**Priority**: P2
**Dependencies**: ALPHA-3
**Labels**: `v1.1`, `filter-lists`, `power-user`

### V1-1-4: Anti-Fingerprinting — Canvas and WebGL

**User Story**: As a user, I want Atlas to protect me from browser fingerprinting.

**Acceptance Criteria**:
- Canvas fingerprinting: block or spoof canvas readback APIs
- WebGL fingerprinting: block or spoof WebGL rendering
- AudioContext fingerprinting: block or spoof audio processing
- Toggle per technique in Settings
- Per-site disable for fingerprinting protection
- Uses existing scriptlet injection engine

**Effort**: M
**Priority**: P1
**Dependencies**: BETA-3
**Labels**: `v1.1`, `privacy`, `fingerprinting`

### V1-1-5: Anonymized Telemetry (Opt-in)

**User Story**: As a user, I want to optionally contribute anonymous usage data to help improve Atlas and provide transparency data similar to Ghostery's WhoTracks.me.

**Acceptance Criteria**:
- Opt-in setting, disabled by default
- Data collected: blocked domains (aggregated), resource types, filter list usage stats
- NO personal data, NO URLs, NO browsing history, NO IP addresses
- Data sent weekly via anonymous reporting
- Dashboard shows "You are contributing to Atlas research" badge when enabled
- View collected data before submission

**Effort**: M
**Priority**: P3
**Dependencies**: None
**Labels**: `v1.1`, `telemetry`, `transparency`

---

## Milestone: Version 2.0 (5 weeks)

**Goal**: Competitive differentiators and platform expansion.

### V2-1: Algorithmic Tracker Detection

**User Story**: As a user, I want Atlas to detect and block trackers that haven't been added to any filter list yet.

**Acceptance Criteria**:
- Behavioral analysis engine observes third-party domains across sites
- Domain that appears on N unique first-party sites (configurable, default 3) is flagged as potential tracker
- Flagged domains are added to a dynamic block list
- Users can override individual detections
- Dynamic list is separate from filter lists
- Dashboard shows "Algorithmically detected" tracker count

**Effort**: XL
**Priority**: P2
**Dependencies**: BETA-1
**Labels**: `v2`, `blocking`, `privacy`

### V2-2: Privacy Journey — Shareable Reports

**User Story**: As a user, I want to share my privacy journey summary with friends to show them how much tracking Atlas blocked.

**Acceptance Criteria**:
- "Share" button on weekly/monthly stories generates a shareable card image
- Card includes: total blocked, top tracker, bandwidth saved, privacy score
- Generated via HTML Canvas rendering
- Download as PNG or copy to clipboard
- No personal data in shared card (domains are generic, no URLs)

**Effort**: M
**Priority**: P2
**Dependencies**: V1-1
**Labels**: `v2`, `story`, `marketing`

### V2-3: Desktop Companion App (Electron/Tauri)

**User Story**: As a user, I want system-wide privacy protection that works outside the browser.

**Acceptance Criteria**:
- Standalone desktop app with DNR-like filtering at system level
- Syncs settings with browser extension
- DNS-level blocking option
- Stealth mode: WebRTC block, referrer stripping, user-agent spoofing
- Cross-platform: Windows, macOS, Linux
- Minimal UI — tray icon with protection status and stats

**Effort**: XL
**Priority**: P3
**Dependencies**: V1-2
**Labels**: `v2`, `desktop`, `platform`

### V2-4: Mobile Companion (Firefox Focus Fork)

**User Story**: As a user, I want Atlas privacy protection on my mobile browser.

**Acceptance Criteria**:
- Fork of Firefox Focus with Atlas engine integrated
- Same filter list management as desktop
- Element picker for mobile (tap-to-select)
- Syncs settings via browser account
- Available on Google Play and F-Droid

**Effort**: XL
**Priority**: P3
**Dependencies**: V2-3
**Labels**: `v2`, `mobile`, `platform`

---

## Effort Summary

| Milestone | Issues | XS | S | M | L | XL | Estimated Weeks |
|---|---|---|---|---|---|---|---|
| Alpha Polish | 10 | 5 | 3 | 1 | 1 | 0 | 2 |
| Beta | 6 | 0 | 1 | 4 | 1 | 0 | 3 |
| Release Candidate | 5 | 0 | 3 | 1 | 1 | 0 | 3 |
| Version 1.0 | 6 | 0 | 2 | 3 | 1 | 0 | 3 |
| Version 1.1 | 5 | 0 | 1 | 2 | 1 | 1 | 3 |
| Version 2.0 | 4 | 0 | 0 | 1 | 0 | 3 | 5 |
| **Total** | **36** | **5** | **10** | **12** | **5** | **4** | **19** |

---

## Labels

| Label | Meaning |
|---|---|
| `alpha` | Must-ship before public announcement |
| `beta` | Required for feature parity with competitors |
| `rc` | Required for Chrome Web Store submission |
| `v1` | Post-launch quality improvements |
| `v1.1` | Post-launch feature additions |
| `v2` | Long-term differentiation |
| `blocking` | Core network blocking engine |
| `cosmetic` | Visual/UI filtering |
| `privacy` | Privacy-specific features |
| `filter-lists` | Filter list management |
| `dashboard` | Dashboard UI |
| `popup` | Popup UI |
| `ux` | User experience |
| `power-user` | Advanced/expert features |
| `diagnostics` | Debugging and logging tools |
| `performance` | Performance optimization |
| `optimization` | Rule optimization |
| `stability` | Error handling and recovery |
| `i18n` | Internationalization |
| `sync` | Cross-device synchronization |
| `story` | Atlas Story / Privacy Journey |
| `fingerprinting` | Anti-fingerprinting |
| `telemetry` | Usage statistics |
| `security` | Security and permissions |
| `compliance` | Web Store compliance |
| `marketing` | Store listing and assets |
| `platform` | Cross-platform expansion |
| `desktop` | Desktop app |
| `mobile` | Mobile app |
| `easy` | < 1 day |
| `medium` | 1-3 days |
| `hard` | 3-5 days |
| `complex` | 1-2 weeks |
| `epic` | 2+ weeks |

---

## GitHub Project Configuration

To create this in GitHub Projects:

1. Create a new Project (Table view)
2. Add fields: `Milestone` (Single select: Alpha Polish, Beta, RC, v1.0, v1.1, v2.0), `Priority` (P0-P3), `Effort` (XS-XL), `Status` (Backlog, Ready, In Progress, Review, Done)
3. Create labels from the label table above
4. Import issues from the markdown above (each `###` heading is one issue)

Alternative: Use `gh issue create` with the template format for each issue. The roadmap structure maps directly to GitHub Milestones.
