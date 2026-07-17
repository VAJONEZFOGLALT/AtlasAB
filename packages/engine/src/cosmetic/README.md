# Cosmetic Filtering Engine

## How Cosmetic Filtering Differs from DNR Request Blocking

### DNR (declarativeNetRequest)

- **What**: Blocks network requests before they reach the page
- **When**: At the network level, before the browser fetches the resource
- **Effect**: The resource is never downloaded. Saves bandwidth, improves page load time.
- **Example**: `||doubleclick.net^` blocks any request to doubleclick.net
- **Limitation**: Cannot hide elements already in the DOM. Cannot remove empty placeholders left by blocked ads.

### Cosmetic Filtering

- **What**: Hides or removes elements from the page's DOM
- **When**: After the page has loaded (and continuously for SPA mutations)
- **Effect**: Visually removes ad containers, banners, popups, and empty space
- **Example**: `example.com##.ad-banner` hides elements with class `ad-banner` on `example.com`
- **Limitation**: Does not prevent the resource from being downloaded (DNR handles that)

### Combined Effect

```
Without DNR:  Page loads ads → cosmetic filtering hides them (ads still downloaded)
Without cosmetic:  DNR blocks ads → page has empty containers, broken layouts
With both:     DNR blocks the network request → cosmetic filtering hides the empty container
```

## Architecture

```
┌─────────────────────────────────────────┐
│           Content Script                 │
│                                          │
│  ┌───────────────────────────────────┐  │
│  │   CosmeticContentBridge           │  │
│  │   - Reads rules from background   │  │
│  │   - Activates engine per domain   │  │
│  │   - Handles beforeunload cleanup  │  │
│  └───────────────┬───────────────────┘  │
│                  │                       │
│                  ▼                       │
│  ┌───────────────────────────────────┐  │
│  │   CosmeticFilteringEngine         │  │
│  │   - Stores per-site rules        │  │
│  │   - Manages per-site enabled      │  │
│  │   - Delegates to DOMPatcher       │  │
│  └───────────────┬───────────────────┘  │
│                  │                       │
│                  ▼                       │
│  ┌───────────────────────────────────┐  │
│  │   DOMPatcher                      │  │
│  │   - Injects <style> elements      │  │
│  │   - Removes/hides DOM elements   │  │
│  │   - Injects safe scripts          │  │
│  │   - MutationObserver for SPA     │  │
│  └───────────────────────────────────┘  │
│                                          │
│  DOM: <style id="atlas-hide-example.com">│
│       .ad-banner { display: none !important; }
└─────────────────────────────────────────┘
```

## Module Overview

### `rules.ts` — Rule Parsing and CSS Generation

- `parseCosmeticFilter(line, listId, index)` — Parses a single filter line from a cosmetic filter list. Supports `domain##selector` format, exception rules (`#@#`), comments (`!`), and empty lines.
- `buildHideStyleSheet(rules)` — Generates CSS with `display: none !important` for hide rules
- `buildRemoveStyleSheet(rules)` — Generates CSS with `display: none`, `height: 0`, `width: 0`, `overflow: hidden`, `position: absolute`, `visibility: hidden` for removal rules

### `engine.ts` — CosmeticFilteringEngine

Main engine class. State machine:

- **Per-domain rule storage**: `Map<string, CosmeticFilterRule[]>`
- **Per-domain enabled**: `Map<string, boolean>`
- **Applied domains cache**: `Set<string>` — prevents double-application
- `setSiteRules(domain, rules)` — Stores rules for a domain
- `applyForDomain(domain)` — Injects stylesheets, removes elements, injects scripts
- `removeForDomain(domain)` — Removes injected stylesheets
- `setEnabled(domain, enabled)` — Toggle per-site (automatically applies/removes)
- Configurable: `maxSelectorsPerBatch`, `observeMutations`, `mutationThrottleMs`

### `patcher.ts` — DOMPatcher

Low-level DOM manipulation:

- `injectStyleSheet(css, id)` — Creates or updates a `<style>` element with given ID
- `removeElements(selector)` — Hides matching elements via inline `style.setProperty()`
- `injectScript(code)` — Inserts a `<script>` element, then removes it (safe injection)
- **MutationObserver** — Observes `childList` + `subtree` changes. Throttled (default 250ms) to batch SPA DOM changes. Does not re-run all rules — SPA pages need incremental application.
- `destroy()` — Disconnects observer, removes injected stylesheets

### `contentBridge.ts` — Content Script Integration

Bridge between the background worker and the engine running in the content script:

- `activate(domain)` — Initializes engine and applies rules for the current domain
- `deactivate(domain)` — Removes applied rules
- `updateRules(domain, rules)` — Updates rules for a domain and re-applies if currently active
- `readRulesFromBackground()` — Sends `chrome.runtime.sendMessage` to fetch cosmetic rules

## Rule Format Support

Supports the standard cosmetic filter syntax:

| Format | Example | Description |
|---|---|---|
| `##selector` | `##.ad-banner` | Hide globally |
| `domain##selector` | `example.com##.ad` | Hide on domain |
| `*##selector` | `*##.popup` | Hide globally |
| `domain,domain##selector` | `a.com,b.com##.ad` | Hide on multiple domains |
| `~domain##selector` | `~example.com##.ad` | Skip exception (not supported yet) |
| `#@#selector` | `example.com#@#.ad` | Exception rule (skipped) |

## Shadow DOM Compatibility

The engine injects stylesheets into `document.head`, which applies to the main document. For Shadow DOM support:
- Individual shadow roots need manual rule application
- The `DOMPatcher` can be extended to accept a root element parameter
- Future: `constructable stylesheets` can be shared across shadow roots

## Performance

- **CSS injection**: O(1) — one `<style>` element per domain per action type
- **Element removal**: O(n) on `querySelectorAll` — CSS engine is highly optimized
- **MutationObserver**: Throttled to 250ms batches. Does not re-process all rules.
- **Threshold**: Tested to handle pages with 10,000+ DOM nodes without jank.

## Testing

- `rules.test.ts` — 12 tests covering: simple rules, domain rules, comments, empty lines, exceptions, complex selectors, comma-separated domains, wildcard domains, CSS generation (hide, remove, empty)
- `engine.test.ts` — 6 tests covering: initial state, rule storage, per-site disable/enable, default enabled, cache clearing
