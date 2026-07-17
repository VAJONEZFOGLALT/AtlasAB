# Competitive Analysis: Atlas vs. Leading Privacy Extensions

## Feature Comparison Matrix

### Blocking Engine

| Feature | Atlas | AdGuard | uBlock Origin | Adblock Plus | Ghostery | Privacy Badger |
|---|---|---|---|---|---|---|
| DNR-based network blocking | ✅ | ✅ | ⚠ (MV3) | ⚠ (MV3) | ✅ | ❌ |
| Dynamic filtering (per-site firewall) | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ (3-state slider) |
| Strict blocking (block entire page) | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| HTML filtering | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Scriptlet injection | ❌ | ✅ | ✅ | ✅ | ❌ | ❌ |
| CNAME uncloaking | ❌ | ❌ | ✅ (FF) | ❌ | ⚠ (FF) | ❌ |
| Request type filtering | ⚠ (DNR only) | ✅ | ✅ | ✅ | ❌ | ❌ |
| Hosts file support | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Behind-the-scene filtering | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Redirect tracking protection | ❌ | ✅ | ❌ | ❌ | ✅ | ✅ |
| Behavioral/algorithmic blocking | ❌ | ❌ | ❌ | ❌ | ⚠ (heuristic) | ✅ (core) |

### Filter Lists

| Feature | Atlas | AdGuard | uBlock Origin | Adblock Plus | Ghostery | Privacy Badger |
|---|---|---|---|---|---|---|
| EasyList/EasyPrivacy built-in | ✅ | ✅ | ✅ | ✅ | ⚠ (custom lists) | ❌ (no lists) |
| Regional filter lists | ❌ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Custom filter list URLs | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Auto-updating filters | ✅ | ✅ | ✅ | ✅ | N/A | N/A |
| Optimized/lightweight filters | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Filter list viewer | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Per-list enable/disable | ⚠ (pending UI) | ✅ | ✅ | ✅ | N/A | ❌ |
| Acceptable Ads program | ❌ | ❌ | ❌ | ✅ (controversial) | ❌ | ❌ |

### Cosmetic Filtering

| Feature | Atlas | AdGuard | uBlock Origin | Adblock Plus | Ghostery | Privacy Badger |
|---|---|---|---|---|---|---|
| CSS element hiding | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Element removal (DOM cleanup) | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Element picker (visual selector) | ❌ | ✅ | ✅ | ✅ | ✅ (Distraction Eraser) | ❌ |
| Element zapper (temporary) | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Scriptlet injection | ❌ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Procedural cosmetic filters | ❌ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Generic cosmetic filters | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Collapse blocked element placeholders | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ |
| SPA DOM observer | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Widget replacement (click-to-load) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

### Privacy

| Feature | Atlas | AdGuard | uBlock Origin | Adblock Plus | Ghostery | Privacy Badger |
|---|---|---|---|---|---|---|
| Tracker blocking | ✅ | ✅ | ✅ | ⚠ (optional) | ✅ | ✅ (core) |
| Cookie consent banner blocking | ❌ | ❌ | ❌ | ✅ (Premium) | ✅ (Never-Consent) | ❌ |
| Do Not Track / GPC signal | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ (GPC + DNT) |
| WebRTC leak protection | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Referrer stripping | ❌ | ✅ | ❌ | ❌ | ✅ (heuristic) | ✅ (yellowlist) |
| User-agent spoofing | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Canvas fingerprinting blocking | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Prefetching disable | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Hyperlink auditing disable | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Block CSP reports | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Remote fonts blocking | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |

### Performance

| Feature | Atlas | AdGuard | uBlock Origin | Adblock Plus | Ghostery | Privacy Badger |
|---|---|---|---|---|---|---|
| Pre-compiled rules (selfie/cache) | ⚠ (storage) | ⚠ | ✅ (selfie) | ❌ | N/A | N/A |
| WebAssembly optimization | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Suspend tabs until ready | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Filter list fetch timeout config | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Benchmarking tools | ✅ (benchmark) | ❌ | ✅ | ❌ | ❌ | ❌ |

### User Experience

| Feature | Atlas | AdGuard | uBlock Origin | Adblock Plus | Ghostery | Privacy Badger |
|---|---|---|---|---|---|---|
| Popup with stats | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Dashboard with full settings | ✅ | ✅ | ✅ | ✅ | ⚠ (minimal) | ⚠ (minimal) |
| Per-site enable/disable | ⚠ (toggle) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Keyboard shortcuts | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Multi-language UI | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Theme support (dark/light) | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ |
| Context menu integration | ❌ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Privacy/Story timeline | ✅ | ❌ | ❌ | ❌ | ⚠ (tracker list) | ❌ |
| Element picker tool | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Inline filter creation from logger | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Filter issue reporter | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Backup/restore settings | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Sync across devices | ❌ | ❌ | ✅ (browser sync) | ✅ (account) | ❌ | ❌ |
| Share settings via link | ❌ | ✅ (v5.4) | ❌ | ❌ | ❌ | ❌ |

### Diagnostics

| Feature | Atlas | AdGuard | uBlock Origin | Adblock Plus | Ghostery | Privacy Badger |
|---|---|---|---|---|---|---|
| Real-time request logger | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Filter origin lookup | ❌ | ⚠ (MV3 limited) | ✅ | ❌ | ❌ | ❌ |
| Source code viewer | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Per-domain blocking stats | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| Console error monitoring | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

### Power User / Advanced

| Feature | Atlas | AdGuard | uBlock Origin | Adblock Plus | Ghostery | Privacy Badger |
|---|---|---|---|---|---|---|
| Custom static filters (My Filters) | ⚠ (pending) | ✅ | ✅ | ✅ | ❌ | ❌ |
| Custom dynamic rules (My Rules) | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Advanced user mode | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Blocking profiles/modes | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Benchmark tool | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Filter author mode | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |

---

## Gap Analysis: Features Atlas Is Missing

### High Impact, Low Effort

These features provide significant user value with minimal engineering investment:

| Feature | Why Users Want It | Effort | Source |
|---|---|---|---|
| **Per-site enable/disable from popup** | Users visit sites that break with ad blocking. Currently Atlas has a global toggle only. | Low | All competitors |
| **Element picker (visual selector)** | Most-used power feature across ALL competitors. Users want to hide elements themselves. | Low | AdGuard, uBO, ABP, Ghostery |
| **Element zapper (temporary hide)** | "Zap" annoying elements without creating permanent filters. | Low | uBlock Origin, Ghostery |
| **Custom filter lists (My Filters)** | Power users want to add their own rules. Atlas has the parser but no UI. | Low | All filter-list-based blockers |
| **Backup/export settings** | Users fear losing configuration. | Low | AdGuard, uBO, ABP |
| **Context menu integration** | Right-click → block element is intuitive for new users. | Low | AdGuard, uBO, ABP |
| **Keyboard shortcuts** | Power users rely on keyboard navigation. | Low | uBlock Origin |
| **Filter list enable/disable UI** | Currently hardcoded to 4 lists. Users want to pick which lists to enable. | Low | All |

### High Impact, Medium Effort

| Feature | Why Users Want It | Effort | Source |
|---|---|---|---|
| **Request logger / filtering log** | Debugging broken pages is impossible without seeing what was blocked. This is the #1 debugging tool. | Medium | AdGuard, uBO |
| **Cookie consent banner blocking** | Users universally hate cookie banners. Ghostery's "Never-Consent" is their most praised feature. | Medium | Ghostery, ABP (Premium) |
| **Privacy-oriented story/timeline** | Differentiator — no competitor has a narrative privacy timeline. Atlas already has the Story engine. | Medium | Atlas unique |
| **Scriptlet injection** | Anti-anti-adblock and cosmetic fixes require scriptlet injection. uBO has ~150+ community scriptlets. | Medium | uBO, AdGuard, ABP |

### Medium Impact, Medium Effort

| Feature | Why Users Want It | Effort | Source |
|---|---|---|---|
| **Regional filter lists** | Non-English users want local ad blocking lists. | Medium | AdGuard, uBO, ABP |
| **Element collapse (hide placeholders)** | After blocking an ad, empty white boxes remain. Collapse removes them. | Medium | uBO, AdGuard |
| **Filter issue reporter** | Users want to report broken sites directly from the extension. | Medium | uBO |
| **Sync across devices** | Users switch computers and want consistent settings. | Medium | uBO (browser sync), ABP (account) |

### High Impact, High Effort

| Feature | Why Users Want It | Effort | Source |
|---|---|---|---|
| **Dynamic filtering (per-site firewall)** | uBO's most celebrated advanced feature. Lets users block/allow domains on the fly. | High | uBlock Origin |
| **Real-time request logger** | Comprehensive traffic inspector. Requires significant UI development. | High | AdGuard, uBO |
| **Widget replacement** | Click-to-load social embeds prevents tracking without breaking pages. | High | Privacy Badger |

---

## Recommended Roadmap

### Alpha Polishing (Current → 0.2.0)

These are small, high-impact improvements that complete what already exists:

1. **Per-site enable/disable in popup** — Currently Atlas has a global toggle. Add per-site toggle that persists to chrome.storage.
2. **Filter list management UI** — Enable/disable individual filter lists from the dashboard. Show rule counts, update status.
3. **Element picker** — Visual element selector tool (hit Ctrl+Shift+click → highlight → create cosmetic filter → add to custom rules).
4. **Custom rules editor (My Filters)** — Text area in dashboard settings where users can write their own static filter rules.
5. **Backup/restore settings** — Export/import all settings, custom rules, and enabled lists as JSON.
6. **Keyboard shortcuts** — Open popup, open dashboard, toggle protection, open element picker.

**Expected user impact**: High. These are the features users notice immediately and use daily.

### Beta Features (0.3.0 → 0.5.0)

Medium-effort features that build product maturity:

7. **Request logger / filtering log** — Real-time display of blocked and allowed requests per tab. Color-coded by action. Show which rule blocked each request.
8. **Cookie consent banner blocking** — Integrate with existing cosmetic engine to hide cookie banners. Use known selectors database.
9. **Scriptlet injection** — Basic scriptlet engine inspired by uBO's `+js()` syntax. Ship 20-30 common scriptlets (anti-anti-adblock, Google Analytics opt-out, YouTube ad skip).
10. **Regional filter lists** — Detect browser locale, offer to enable relevant language-specific lists.
11. **Element collapse** — After blocking an image/iframe, collapse the empty placeholder space.
12. **Privacy score evolution** — Replace static 87 with real score derived from actual blocked/total ratio.
13. **Context menu integration** — Right-click → "Block element," "Block domain," "Report issue."

### Version 1.0 (0.6.0 → 1.0.0)

Ship-ready features for Chrome Web Store launch:

14. **Filter list viewer** — Browse installed list contents with syntax highlighting.
15. **Inline filter creation from logger** — Click a log entry → create a permanent filter rule from it.
16. **Widget replacement** — Replace Facebook/Twitter/YouTube embeds with click-to-load placeholders.
17. **Sync via browser account** — Use `chrome.storage.sync` to sync settings across devices.
18. **Element zapper** — Ctrl+click to temporarily hide an element (no permanent rule).
19. **Telemetry (opt-in)** — Anonymized aggregate blocking statistics for the Story engine and WhoTracks.Me-like transparency. Default off.
20. **Multi-language UI** — i18n framework for community translations via Crowdin/Weblate.

### Version 2.0 (Post-Launch)

Competitive differentiators that establish Atlas as a unique product:

21. **Dynamic filtering (per-site firewall)** — uBO's most celebrated feature. Per-domain block/allow/noop buttons in popup with temporary and persistent modes.
22. **Privacy Journey enhancements** — Weekly/monthly narrative summaries. "Your privacy month in review" (Spotify Wrapped for privacy).
23. **Anti-fingerprinting** — Canvas, WebGL, AudioContext, and font fingerprinting detection and blocking.
24. **Algorithmic tracker detection** — Heuristic approach like Ghostery's anti-tracking that catches trackers not in any filter list.
25. **Desktop companion app** — System-wide filtering with DNS-level blocking (like AdGuard desktop, but open source).
26. **Mobile browser** — Fork Firefox Focus with Atlas built-in (like Adblock Browser).

---

## Competitive Positioning

### Atlas's Current Advantages

| Advantage | Details |
|---|---|
| **Modular architecture** | Clean package boundaries that no competitor has matched at this level. |
| **Story engine** | Unique narrative privacy timeline. No competitor has anything similar. |
| **Full TypeScript** | uBO and ABP are legacy JavaScript codebases. AdGuard is partially TS. Atlas is 100% TS from day one. |
| **MV3-native** | Built for declarativeNetRequest from the start. AdGuard and uBO are struggling to port. |
| **Modern build pipeline** | Vite + workspaces + Vitest. Competitors use older tooling or custom build systems. |
| **Deterministic optimizer** | Data-driven DNR rule selection with detailed scoring reasons. |
| **Test coverage** | 112+ unit tests covering the core engine. |

### Atlas's Current Weaknesses

| Weakness | Impact |
|---|---|
| **No element picker** | Users can't visually select elements to hide. Most basic ad blocker feature. |
| **No request logger** | Debugging broken pages is impossible without seeing what was blocked. |
| **No cookie consent blocking** | One of the most requested features in the privacy space. |
| **No scriptlet injection** | Cannot counter anti-adblock scripts or perform advanced cosmetic fixes. |
| **Limited filter list selection** | Only 4 lists vs. uBO's 50+ and regional lists. |
| **No per-site controls** | Users can't selectively disable blocking on sites that break. |
| **No dynamic filtering** | Per-domain firewall is uBO's most beloved advanced feature. |
| **No keyboard shortcuts** | Power users expect keyboard-driven workflows. |
| **No context menu** | Right-click → block is standard in all major blockers. |

### The Atlas Differentiator

Atlas should not try to beat uBlock Origin at the filter list game. uBO has a 10-year head start, 50,000+ GitHub stars, and a massive community maintaining scriptlets and filters.

Atlas's winning strategy:

1. **Match uBO on core blocking** (95% coverage within 30K DNR limit)
2. **Surpass everyone on UX** (story engine, beautiful design, privacy journey)
3. **Win on transparency** (detailed scoring reasons for every rule, deterministic audit trail)
4. **Lead on architecture** (modular, tested, modern toolchain — attractive to contributors)
5. **Innovate on privacy** (cookie consent blocking, anti-fingerprinting, algorithmic detection)

The feature that will make users recommend Atlas is the **Privacy Journey** — a narrative timeline that turns raw blocking data into an engaging, personal story. No competitor has this. Users share their Spotify Wrapped; Atlas users will share their Privacy Journey screenshots.
