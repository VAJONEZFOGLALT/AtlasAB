# Atlas Architecture

## Guiding Principles

- **Monorepo, not monolith**: Shared libraries (`@atlas/core`, `@atlas/storage`, etc.) are separate packages with enforced dependency boundaries. Platform-specific code lives only in platform packages (`@atlas/extension`).
- **Hexagonal-inspired Core**: `@atlas/core` has zero dependencies on browser APIs or UI frameworks. It contains only types, enums, and constants.
- **Dependency injection for platform APIs**: `StorageBackend` and `MessagingTransport` are interfaces. Implementations are injected by the platform package. Business logic never touches `chrome.*` directly.
- **CSS string generation over DOM manipulation**: `@atlas/theme` emits CSS strings, not DOM operations. This works in Shadow DOM, workers, and server-side rendering.
- **Feature-first within the extension**: Feature modules live inside `@atlas/extension/src/features/`. Each has its own components, store, and types.

## Package Structure

```
atlas/
├── packages/
│   ├── core/             # Types, enums, constants. Pure TS. Zero dependencies.
│   ├── shared/           # cn(), formatters, hooks. Depends only on React.
│   ├── theme/            # Theme tokens, CSS string generators. Depends on @atlas/core.
│   ├── storage/          # StorageBackend interface + StorageService. Depends on @atlas/core.
│   ├── messaging/        # MessagingTransport interface + MessageBus. Depends on @atlas/core.
│   ├── ui/               # React component library (atomic design). Depends on @atlas/shared.
│   └── extension/        # Chrome MV3 extension. Depends on all @atlas/* packages.
├── internal/             # Internal tooling (tsconfig references, shared configs).
├── tsconfig.base.json    # Shared TypeScript configuration.
└── package.json          # Workspace root.
```

## Package Boundaries

```
@atlas/extension
  ├── @atlas/ui (React components)
  ├── @atlas/theme (CSS tokens)
  ├── @atlas/storage (StorageService + InMemoryBackend)
  ├── @atlas/messaging (MessageBus)
  ├── @atlas/shared (cn, formatters, hooks)
  ├── @atlas/core (types, enums, constants)
  └── Platform backends (ChromeStorageBackend, ChromeMessagingTransport)

@atlas/ui
  └── @atlas/shared (cn utility)

@atlas/storage
  └── @atlas/core (types, constants)

@atlas/theme
  └── @atlas/core (enums)

@atlas/messaging
  └── @atlas/core (types)

@atlas/shared
  └── react (hooks)

@atlas/core
  └── (nothing — pure TypeScript)
```

## Key Decisions

### Why monorepo with workspaces?

Each @atlas/* package is independently versioned and type-checked. The dependency graph is explicit in each `package.json`. A feature in a future desktop companion depends on `@atlas/storage` and `@atlas/core` — it never accidentally imports Chrome-specific code. TypeScript project references (`tsc -b`) ensure incremental compilation across packages.

### Why dependency injection for storage?

`StorageService` receives a `StorageBackend` in its constructor. The Chrome extension provides `ChromeStorageBackend`. The future desktop companion provides a SQLite backend. The Firefox extension provides `FirefoxStorageBackend`. No package other than `@atlas/extension` (or `@atlas/extension-firefox`) ever imports `chrome.storage`.

### Why CSS string generation?

The theme package exports `generateThemeCSS(mode)` which returns a CSS string. The popup and dashboard inject it via a `<style>` tag. Content scripts can inject it into a Shadow DOM root. This works everywhere — no `document.documentElement` dependency in the theme package itself.

### Why keep features inside @atlas/extension?

Creating a separate npm package for each feature (blocking, analytics, settings) would require 30+ `package.json` files for a single developer. The feature-first architecture is maintained through folder structure and convention, not package boundaries. When a feature grows large enough to warrant extraction, it can be moved to its own package.

### Why hash-based routing for the dashboard?

Chrome extensions have strict CSP. Hash-based routing avoids `pushState` complications. The dashboard has 4 pages — React Router is unnecessary overhead.

### Why atomic design for UI?

Small components (Button, Card, Toggle) are individually testable and tree-shakable. Composing atoms into molecules (StatCard) and molecules into organisms (AppShell) prevents props drilling and duplicated layout code as the component count grows past 100.

## Adding a New Platform

1. Create `packages/atlas-extension-firefox/` (or whatever platform).
2. Depend on the same `@atlas/*` packages.
3. Implement platform-specific backends (e.g., `FirefoxStorageBackend`).
4. Import components from `@atlas/ui` and features from the shared feature packages.

## Adding a New Feature

1. Create `packages/extension/src/features/<feature>/` with `components/`, `pages/`, `store/`, `types/`.
2. Define types in `types/`, store in `store/`, components in `components/`.
3. If the feature needs new UI components, add them to `@atlas/ui`.
4. Wire it into the dashboard by adding a page component and nav item.
