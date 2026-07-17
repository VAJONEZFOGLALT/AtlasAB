# Atlas

A modern, transparent, and beautiful browser privacy companion.

## Philosophy

Atlas isn't trying to be the most aggressive blocker. It aims to be the most enjoyable privacy tool you've ever used.

- **Beautiful UI** — Inspired by Arc Browser, Raycast, Linear, and Notion
- **Transparency** — See exactly what's being blocked and why
- **Local-first** — Your data stays on your device, always
- **Modular** — Monorepo with clean package boundaries
- **No telemetry, no accounts, no subscriptions**

## Getting Started

```bash
npm install
npm run dev          # Start development server
npm run build        # Build production extension
npm run typecheck    # Type-check all packages
npm run lint         # Lint all packages
npm run format       # Format all packages
```

## Build Output

The `packages/extension/dist/` folder contains the unpacked extension. Load it in Chrome via:

1. Navigate to `chrome://extensions`
2. Enable Developer Mode
3. Click "Load unpacked"
4. Select `packages/extension/dist/`

## Project Structure

See [ARCHITECTURE.md](ARCHITECTURE.md) for a full breakdown of architecture and design decisions.

```
packages/
├── core/          # Types, enums, constants (zero dependencies)
├── shared/        # cn(), formatters, React hooks
├── theme/         # Design tokens, CSS string generators
├── storage/       # StorageBackend interface + StorageService
├── messaging/     # MessagingTransport interface + MessageBus
├── ui/            # React component library (atomic design)
└── extension/     # Chrome MV3 extension (features, entries, backends)
    ├── src/
    │   ├── backends/     # Chrome-specific storage + messaging implementations
    │   ├── entries/      # background, content, popup, dashboard
    │   ├── features/     # dashboard, blocking (future), analytics (future)
    │   ├── lib/          # applyStyles utility
    │   └── state/        # Zustand app store
    ├── public/icons/
    └── scripts/
```

## Tech Stack

- **Manifest V3** — Latest Chrome extension API
- **TypeScript** — Strict mode, project references across packages
- **React 18** — UI framework
- **Vite 5** — Build tool (multi-entry, fast)
- **Tailwind CSS 3** — Utility-first styling with CSS variables
- **Zustand** — State management (lightweight, performant)
- **ESLint + Prettier** — Code quality

## Status

Atlas is in early development. The project foundation is complete:

- [x] Monorepo with 7 packages and enforced dependency boundaries
- [x] Theme system with CSS string generators (works in Shadow DOM)
- [x] Storage abstraction with injectable backends
- [x] Messaging abstraction (works with any transport)
- [x] UI component library (atomic design, 13 components)
- [x] Dashboard shell with hash-based routing and 4 pages
- [x] Background service worker with alarms
- [x] Popup UI with stats display
- [ ] Ad blocking (coming soon)
- [ ] Analytics & statistics (coming soon)
