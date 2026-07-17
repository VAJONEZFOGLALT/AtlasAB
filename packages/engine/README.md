# Atlas Protection Engine

## Architecture Diagram

```
┌────────────────────────────────────────────────────┐
│                  Background Worker                  │
│                                                      │
│  ┌──────────┐   ┌──────────────┐   ┌─────────────┐  │
│  │  DNR API  │   │  webRequest  │   │  chrome.*    │  │
│  │ (blocking)│   │  (stats only)│   │  APIs        │  │
│  └─────┬─────┘   └──────┬───────┘   └──────┬──────┘  │
│        │                │                   │          │
│        ▼                ▼                   ▼          │
│  ┌─────────────────────────────────────────────┐      │
│  │             ExtensionBridge                  │      │
│  │  - Manages DNR session                       │      │
│  │  - Tracks tabId → domain (Map<number,string>)|      │
│  │  - Forwards webRequest to EventBus           │      │
│  └───────────────────┬─────────────────────────┘      │
│                      │                                │
│                      ▼                                │
│  ┌─────────────────────────────────────────────┐      │
│  │               EventBus (single instance)     │      │
│  │  ┌──────────┐  ┌──────────┐  ┌───────────┐  │      │
│  │  │  Engine   │  │   Stats  │  │ Activity  │  │      │
│  │  │ (config)  │  │ Collector│  │ Collector │  │      │
│  │  └──────────┘  └────┬─────┘  └─────┬─────┘  │      │
│  │                     │               │          │      │
│  └─────────────────────┼───────────────┼──────────┘      │
│                        │               │                  │
│                        ▼               ▼                  │
│                  ┌──────────┐   ┌───────────┐            │
│                  │ Storage  │   │ In-Memory │            │
│                  │ (batched)│   │  RingBuf  │            │
│                  └──────────┘   └───────────┘            │
│                                                          │
│  ┌──────────────────────────────────────────────────┐   │
│  │         Message Relay (chrome.runtime)            │   │
│  │  ← popup polls getState every 2s                 │   │
│  │  ← dashboard polls getState every 2s             │   │
│  └──────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────┘
         │                        │
         ▼                        ▼
   ┌──────────┐           ┌─────────────┐
   │   Popup  │           │  Dashboard  │
   │  (React) │           │   (React)   │
   └──────────┘           └─────────────┘
         │                        │
         ▼                        ▼
   ┌──────────┐           ┌─────────────┐
   │StateRelay│           │ StateRelay  │
   │ (poll)   │           │  (poll)     │
   └──────────┘           └─────────────┘
```

## Event Flow

### Request Blocking (DNR path)
```
1. Browser → chrome.declarativeNetRequest (static rules compiled from filter lists)
2. DNR blocks matching requests synchronously — no async gap
3. chrome.webRequest.onBeforeRequest fires for ALL requests (blocked or not)
4. ExtensionBridge forwards to EventBus for stats only
```

### Statistics (EventBus path)
```
1. webRequest fires for each request
2. Bridge emits request:blocked on the background's single EventBus
3. StatsCollector receives event → increments in-memory counter
4. After 2 seconds OR 50 events: flush to chrome.storage.local
5. If service worker dies before flush: next load recovers from storage
```

### UI Updates
```
1. Popup/Dashboard → createStateRelay() → 2s poll timer
2. Poll sends chrome.runtime.sendMessage({ source: "atlas", type: "getState" })
3. Background worker responds with { stats, activity }
4. StateRelay calls updateFromRelay() on the Zustand store
5. React re-renders with new data
```

## Storage Write Strategy

**Problem**: `chrome.storage.local` is asynchronous and has write rate limits.
**Solution**: Debounced batch writes.

```
Request 1  →  increment counter  →  markDirty()
Request 2  →  increment counter  →  markDirty()
   ...
Request 50 →  increment counter  →  markDirty() → threshold hit → flushNow()
   OR
2 seconds pass with no new requests → flushTimer fires → flushNow()
```

- **Flush threshold**: 50 events (prevents excessive writes on heavy pages)
- **Time threshold**: 2 seconds (catches low-traffic periods)
- **On service worker suspend**: unsaved data is lost (acceptable — next page load recovers from storage)
- **On browser crash**: last flush is persisted, up to ~2s of data is lost (acceptable for statistics)

## MV3 Service Worker Lifecycle

### Initialization (idempotent)
```
1. chrome.runtime.onInstalled fires → initialize()
2. chrome.runtime.onStartup fires → initialize()
3. chrome.alarms.onAlarm fires → re-initializes if needed
```

`initialize()` has a guard:
```typescript
let initialized = false;
async function initialize(): Promise<void> {
  if (initialized) return;
  initialized = true;
  // ... setup ...
}
```

### Listener Registration
- `chrome.runtime.onInstalled` and `chrome.runtime.onStartup` are registered at module scope (top-level)
- Internal listeners (EventBus subscriptions) are registered inside `initialize()`
- The guard prevents duplicate subscriptions

### Suspension and Restart
- Service worker can be killed after ~30s of inactivity
- On restart: `chrome.runtime.onStartup` fires, `initialize()` runs again
- State is reconstructed from `chrome.storage.local`
- Tab tracking (`Map<number, string>`) is rebuilt by querying all open tabs
- DNR rules persist across suspensions (managed by Chrome)

### Critical Path
```
User installs extension
  → onInstalled fires → initialize()
  → DNR rules loaded → tabs enumerated → alarms created
  → User browses → DNR blocks requests → webRequest collects stats
  → Service worker suspends (idle)
  → Alarm fires → worker restarts → onStartup fires → initialize()
  → Guard prevents re-init → alarm handler runs
```

## Tab Tracking

Replaces the old `activeTabDomain` approach with a proper `Map<number, string>`:

```typescript
const tabDomains = new Map<number, string>();
```

- **Seeded** on initialization by querying all open tabs
- **Updated** on `tabs.onUpdated` when a page loads
- **Cleaned** on `tabs.onRemoved` and `tabs.onReplaced`
- Multiple tabs tracked simultaneously — prevents stale domain bugs

## Message Validation

All messages from external contexts (popup, dashboard, content scripts) are validated at the boundary:

```typescript
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (typeof message !== "object" || message === null) return;

  const msg = message as Record<string, unknown>;

  if (msg.source === "atlas" && msg.type === "getState") {
    // validated: source and type must match expected values
    statsCollector.getStats().then(...)
  }
});
```

## Remaining Technical Debt

| Item | Impact | Effort |
|---|---|---|
| **No DNR rules loaded on startup** — DNR session exists but no filter lists are compiled yet | Rules exist, no actual blocking until filter lists are loaded | 1 day |
| **`@atlas/messaging` package is unused** — interfaces exist but no consumer | Dead code, cognitive load | 1 hour |
| **No filter list parser** — `easylist.txt` cannot be parsed into `CompiledRule[]` | Blocking is using DNR but no rules are loaded | 2 days |
| **No SVG icon components** — inline SVG duplicated 20+ times across UI | Maintenance burden at 500+ files | 4 hours |
| **`ProtectionEngine` class is mostly unused** — DNR bypasses it for blocking | Dead code, but the classification and config logic is still used by the bridge | 2 hours |
| **No schemas for persisted data** — storage has no versioning or migration beyond defaults | Data corruption risk on upgrades | 1 day |
| **No error tracking** — all errors are silently logged or caught | Production debugging is impossible | 1 day |
