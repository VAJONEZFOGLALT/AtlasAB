# Atlas Alpha Benchmark Report

**Date:** 7/10/2026, 7:48:43 PM
**Atlas Version:** 0.1.0
**Sites Tested:** 10

## Summary

| Metric | Value |
|---|---|
| Total Blocked Requests | 36 |
| Average Blocked Per Site | 5 |
| Successful Sites | 8/10 |
| Failed Sites | 2 |
| Average Load Time | 2447ms |
| Sites With Zero Blocks | 4 |
| Console Error Count | 86 |

## Atlas vs No Extension

| Site | No Extension | Atlas | Difference |
|---|---|---|---|
| Adblock Test | 0 | 1 | +1 |
| YouTube | 0 | 0 | 0 |
| Reddit | 0 | 0 | 0 |
| X (Twitter) | 0 | 0 | 0 |
| CNN | 0 | 10 | +10 |
| Fandom | 0 | 6 | +6 |
| Forbes | 0 | 4 | +4 |
| NY Times | 0 | 12 | +12 |
| BBC | 0 | 3 | +3 |
| Wikipedia | 0 | 0 | 0 |

## Site Results

### ❌ 🛡️ Adblock Test

**URL:** https://adblock.turtlecute.org
**Load Time:** 30002ms
**Navigation:** Failed — page.goto: Timeout 30000ms exceeded.
Call log:
[2m  - navigating to "https://adblock.turtlecute.org/", waiting until "networkidle"[22m


| Metric | Value |
|---|---|
| Total Requests | 232 |
| Blocked | 1 |
| Allowed | 128 |
| Failed (non-blocked) | 103 |
| Console Errors | 20 |

**Top Blocked Domains:**

| Domain | Count |
|---|---|
| hotjar.com | 1 |

**Request Type Breakdown:**

| Type | Count |
|---|---|
| fetch | 1 |

**Console Errors (first 5):**

- `Failed to load resource: the server responded with a status of 404 ()`
- `Failed to load resource: the server responded with a status of 403 ()`
- `Failed to load resource: the server responded with a status of 404 ()`
- `Failed to load resource: the server responded with a status of 404 ()`
- `Failed to load resource: the server responded with a status of 404 ()`

![Screenshot](..\screenshots\Adblock_Test.png)

### ✅ ⚠️ YouTube

**URL:** https://www.youtube.com
**Load Time:** 3334ms
**Navigation:** Success

| Metric | Value |
|---|---|
| Total Requests | 15 |
| Blocked | 0 |
| Allowed | 7 |
| Failed (non-blocked) | 8 |
| Console Errors | 8 |

**Console Errors (first 5):**

- `Failed to load resource: the server responded with a status of 403 ()`
- `Failed to load resource: the server responded with a status of 400 ()`
- `Failed to load resource: the server responded with a status of 403 (Forbidden)`
- `Failed to load resource: the server responded with a status of 403 (Forbidden)`
- `Failed to load resource: the server responded with a status of 403 (Forbidden)`

![Screenshot](..\screenshots\YouTube.png)

### ✅ ⚠️ Reddit

**URL:** https://www.reddit.com
**Load Time:** 788ms
**Navigation:** Success

| Metric | Value |
|---|---|
| Total Requests | 1 |
| Blocked | 0 |
| Allowed | 0 |
| Failed (non-blocked) | 1 |
| Console Errors | 1 |

**Console Errors (first 5):**

- `Failed to load resource: the server responded with a status of 403 ()`

![Screenshot](..\screenshots\Reddit.png)

### ❌ ⚠️ X (Twitter)

**URL:** https://x.com
**Load Time:** 30002ms
**Navigation:** Failed — page.goto: Timeout 30000ms exceeded.
Call log:
[2m  - navigating to "https://x.com/", waiting until "networkidle"[22m


| Metric | Value |
|---|---|
| Total Requests | 0 |
| Blocked | 0 |
| Allowed | 0 |
| Failed (non-blocked) | 0 |
| Console Errors | 5 |

**Console Errors (first 5):**

- `Executing inline script violates the following Content Security Policy directive 'script-src 'self' 'unsafe-inline' http...`
- `Not signed in with the identity provider.`
- `[GSI_LOGGER]: FedCM get() rejects with AbortError: signal is aborted without reason`
- `Not signed in with the identity provider.`
- `[GSI_LOGGER]: FedCM get() rejects with NetworkError: Error retrieving a token.`

![Screenshot](..\screenshots\X__Twitter_.png)

### ✅ 🛡️ CNN

**URL:** https://www.cnn.com
**Load Time:** 3523ms
**Navigation:** Success

| Metric | Value |
|---|---|
| Total Requests | 13 |
| Blocked | 10 |
| Allowed | 3 |
| Failed (non-blocked) | 0 |
| Console Errors | 18 |

**Top Blocked Domains:**

| Domain | Count |
|---|---|
| pubads.g.doubleclick.net | 2 |
| cdn.optimizely.com | 1 |
| cdn.ml314.com | 1 |
| vi.ml314.com | 1 |
| sb.scorecardresearch.com | 1 |
| secure.quantserve.com | 1 |
| imasdk.googleapis.com | 1 |
| securepubads.g.doubleclick.net | 1 |
| pagead2.googlesyndication.com | 1 |

**Request Type Breakdown:**

| Type | Count |
|---|---|
| script | 7 |
| xhr | 3 |

**Console Errors (first 5):**

- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`

![Screenshot](..\screenshots\CNN.png)

### ✅ 🛡️ Fandom

**URL:** https://www.fandom.com
**Load Time:** 1754ms
**Navigation:** Success

| Metric | Value |
|---|---|
| Total Requests | 10 |
| Blocked | 6 |
| Allowed | 3 |
| Failed (non-blocked) | 1 |
| Console Errors | 7 |

**Top Blocked Domains:**

| Domain | Count |
|---|---|
| google-analytics.com | 2 |
| beacon.wikia-services.com | 2 |
| privacyportal-eu.onetrust.com | 1 |
| g2.gumgum.com | 1 |

**Request Type Breakdown:**

| Type | Count |
|---|---|
| fetch | 3 |
| ping | 1 |
| script | 1 |
| other | 1 |

**Console Errors (first 5):**

- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: the server responded with a status of 401 ()`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`

![Screenshot](..\screenshots\Fandom.png)

### ✅ 🛡️ Forbes

**URL:** https://www.forbes.com
**Load Time:** 2620ms
**Navigation:** Success

| Metric | Value |
|---|---|
| Total Requests | 4 |
| Blocked | 4 |
| Allowed | 0 |
| Failed (non-blocked) | 0 |
| Console Errors | 7 |

**Top Blocked Domains:**

| Domain | Count |
|---|---|
| pl.connatix.com | 2 |
| privacyportal.onetrust.com | 1 |
| geolocation.forbes.com | 1 |

**Request Type Breakdown:**

| Type | Count |
|---|---|
| fetch | 3 |
| ping | 1 |

**Console Errors (first 5):**

- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Geolocation fetch error:  TypeError: Failed to fetch
    at window.fetch.window.fetch (https://js.datadome.co/tags.js:2:...`
- `The script resource is behind a redirect, which is disallowed.`
- `ServiceWorker registration failed: SecurityError: Failed to register a ServiceWorker for scope ('https://www.forbes.com/...`

![Screenshot](..\screenshots\Forbes.png)

### ✅ 🛡️ NY Times

**URL:** https://www.nytimes.com
**Load Time:** 5151ms
**Navigation:** Success

| Metric | Value |
|---|---|
| Total Requests | 16 |
| Blocked | 12 |
| Allowed | 2 |
| Failed (non-blocked) | 2 |
| Console Errors | 16 |

**Top Blocked Domains:**

| Domain | Count |
|---|---|
| a.et.nytimes.com | 3 |
| pagead2.googlesyndication.com | 3 |
| als-svc.nytimes.com | 2 |
| static.chartbeat.com | 1 |
| googletagmanager.com | 1 |
| warp.media.net | 1 |
| c.amazon-adsystem.com | 1 |

**Request Type Breakdown:**

| Type | Count |
|---|---|
| script | 7 |
| ping | 2 |
| xhr | 2 |
| fetch | 1 |

**Console Errors (first 5):**

- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`

![Screenshot](..\screenshots\NY_Times.png)

### ✅ 🛡️ BBC

**URL:** https://www.bbc.com
**Load Time:** 1562ms
**Navigation:** Success

| Metric | Value |
|---|---|
| Total Requests | 3 |
| Blocked | 3 |
| Allowed | 0 |
| Failed (non-blocked) | 0 |
| Console Errors | 4 |

**Top Blocked Domains:**

| Domain | Count |
|---|---|
| cdn.optimizely.com | 2 |
| static.chartbeat.com | 1 |

**Request Type Breakdown:**

| Type | Count |
|---|---|
| script | 2 |
| xhr | 1 |

**Console Errors (first 5):**

- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `[OPTIMIZELY] - ERROR 2026-07-10T17:48:41.198Z PollingDatafileManager: Error fetching datafile: `
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`
- `Failed to load resource: net::ERR_BLOCKED_BY_CLIENT`

![Screenshot](..\screenshots\BBC.png)

### ✅ ⚠️ Wikipedia

**URL:** https://www.wikipedia.org
**Load Time:** 843ms
**Navigation:** Success

| Metric | Value |
|---|---|
| Total Requests | 0 |
| Blocked | 0 |
| Allowed | 0 |
| Failed (non-blocked) | 0 |
| Console Errors | 0 |

![Screenshot](..\screenshots\Wikipedia.png)

## Top Blocked Domains (All Sites)

| # | Domain | Count | % of Total |
|---|---|---|---|
| 1 | pagead2.googlesyndication.com | 4 | 11.1% |
| 2 | cdn.optimizely.com | 3 | 8.3% |
| 3 | a.et.nytimes.com | 3 | 8.3% |
| 4 | pubads.g.doubleclick.net | 2 | 5.6% |
| 5 | google-analytics.com | 2 | 5.6% |
| 6 | beacon.wikia-services.com | 2 | 5.6% |
| 7 | pl.connatix.com | 2 | 5.6% |
| 8 | als-svc.nytimes.com | 2 | 5.6% |
| 9 | static.chartbeat.com | 2 | 5.6% |
| 10 | hotjar.com | 1 | 2.8% |
| 11 | cdn.ml314.com | 1 | 2.8% |
| 12 | vi.ml314.com | 1 | 2.8% |
| 13 | sb.scorecardresearch.com | 1 | 2.8% |
| 14 | secure.quantserve.com | 1 | 2.8% |
| 15 | imasdk.googleapis.com | 1 | 2.8% |
| 16 | securepubads.g.doubleclick.net | 1 | 2.8% |
| 17 | privacyportal-eu.onetrust.com | 1 | 2.8% |
| 18 | g2.gumgum.com | 1 | 2.8% |
| 19 | privacyportal.onetrust.com | 1 | 2.8% |
| 20 | geolocation.forbes.com | 1 | 2.8% |

## Areas of Concern

### Sites With No Blocked Requests

- **YouTube** — https://www.youtube.com
- **Reddit** — https://www.reddit.com
- **Wikipedia** — https://www.wikipedia.org

Possible causes: DNR rules don't cover these sites' tracking domains, or the rules were not yet downloaded during navigation.

### Sites With High Console Errors

- **Adblock Test** — 20 errors
- **YouTube** — 8 errors
- **CNN** — 18 errors
- **Fandom** — 7 errors
- **Forbes** — 7 errors
- **NY Times** — 16 errors

### Sites With Navigation Failures

- **Adblock Test** — page.goto: Timeout 30000ms exceeded.
Call log:
[2m  - navigating to "https://adblock.turtlecute.org/", waiting until "networkidle"[22m

- **X (Twitter)** — page.goto: Timeout 30000ms exceeded.
Call log:
[2m  - navigating to "https://x.com/", waiting until "networkidle"[22m


## Effectiveness

- Without Atlas: **0** blocked requests (Chrome's built-in protection)
- With Atlas: **36** blocked requests
- Additional blocks by Atlas: **36**
- Improvement: **100%**

## Key Findings

1. **Atlas blocked 36 requests across 8 successfully loaded sites.**
2. **Top blocked domains:** pagead2.googlesyndication.com, cdn.optimizely.com, a.et.nytimes.com, pubads.g.doubleclick.net, google-analytics.com
3. **4 sites had zero blocked requests** — these are sites where either the DNR rules don't match or the extension hadn't finished downloading rules.
4. **2 sites failed to load** within the 30s timeout.
5. **Average page load time:** 2447ms across all successful sites.

## Next Development Priorities

1. **Extend DNR rule coverage** to include more tracking domains found on YouTube, Reddit, and Wikipedia.
2. **Improve filter download timing** — ensure rules are active before first navigation completes.
3. **Add cosmetic filtering coverage** for sites with visible ad containers.
4. **Reduce console errors** from the content script and extension bridge.