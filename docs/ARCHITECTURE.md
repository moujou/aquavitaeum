# 🏛️ Aqua Vitaeum — Architecture Documentation

This document describes the system architecture, ESLint-enforced layer boundaries, Dexie v5 client-first persistence, OOP service modules, cloud synchronization protocol, and security tiers of **Aqua Vitaeum**.

---

## 🗺️ Architectural Topology & Layer Boundaries

Aqua Vitaeum is built as a **100% serverless, client-first static web application** (`output: "export"`) executing entirely inside the user's browser with full offline capabilities.

Dependencies strictly flow downward and are verified automatically via ESLint (`eslint.config.mjs` with `import/no-cycle` and `no-restricted-imports`):

```mermaid
graph TD
  subgraph App & Presentation Layer
    App[src/app/page.tsx — App Shell]
    App --> Nav[AppHeader / MobileBottomNav / DesktopFabLayer]
    App --> Search[GlobalSearch]
    App --> Views[JournalsOverview / JournalLandingPage / TastingCard / AromaCatalogView / ProfileView]
    App --> Scanner[SpiritScanModal — Photo, Text & Barcode]
  end

  subgraph Reactive Hooks & Context Tier
    Views & Search --> Hooks[useJournals / useSpiritCollection / useGlobalSearch / useFlavorTaxonomy]
    App --> NavHooks[useAppNavigation / useHistoryNavigation / useScrollHideBars]
    Views --> FormHooks[useTastingCardForm / usePhotoUpload / useMultiSelect / useAromaPinState]
    App & Views --> Ctx[GoogleDriveSyncContext / LanguageContext / ThemeContext / ToastContext]
  end

  subgraph OOP Services Layer
    Ctx --> SyncEngine[DriveSyncEngine — services/sync/drive-sync-engine.ts]
    Scanner --> AiService[ai-assistant-service — AiVisionProvider / GeminiVisionProvider]
  end

  subgraph Domain, Schema & Persistence Tier
    Hooks & SyncEngine --> Repo[spirit-repository.ts — Transactional Dexie Operations]
    Repo --> Dexie[Dexie.js v5 IndexedDB: spirits, journals, tombstones, aromaCatalog]
    SyncEngine --> DriveClient[DriveClient — lib/google/drive-client.ts]
    SyncEngine --> CatalogSync[AromaCatalogMerger / AromaCatalogDriveSync]
    Repo & SyncEngine & AiService --> Schemas[Zod v4 Schemas — lib/schemas/*]
    Hooks --> Taxonomy[flavor-taxonomy-service.ts + aroma-inference.ts + taxonomy-builder.ts]
  end

  subgraph Pure Foundation
    Taxonomy & Schemas --> Data[src/data/ — Static SWRI Taxonomy & Radar Dimensions]
    Data & Schemas --> Types[src/types/ — Pure Domain Type Contracts]
  end
```

### Enforced Import Boundaries (`eslint.config.mjs`)
- `src/data/**`: Forbidden from importing `@/lib/*` (pure static SSOT).
- `src/hooks/**`: Forbidden from importing `@/components/*`.
- `src/components/**`: Forbidden from importing `@/lib/db` directly (all persistence goes through hooks/repositories).
- Global: Zero circular dependencies (`import/no-cycle: error`) and no raw `console.log` (`no-console`).

---

## 💾 Client Storage Tier (Dexie.js v5 IndexedDB & `useLiveQuery`)

To bypass browser `localStorage` quotas and guarantee atomic persistence of tasting notes, high-resolution compressed photos, tombstones, and custom aroma catalogs, Aqua Vitaeum uses **IndexedDB** via **Dexie.js** (`src/lib/db.ts`) combined with reactive **`useLiveQuery`** subscriptions (`dexie-react-hooks`).

### Database Schema Evolution

- **Version 1**:
  - `spirits`: Primary key `id`. Indexes: `spiritType`, `distillery`, `name`, `rating100`.
- **Version 2**:
  - `journals`: Primary key `id`. Indexes: `name`, `createdAt`.
  - `spirits`: Adds `journalId` index for relational grouping by journal.
- **Version 3**:
  - `spirits`: Adds `updatedAt` and `dateTasted` indexes for efficient sorting and sync delta comparison.
- **Version 4** (`runLegacySpiritMigration`):
  - Idempotent migration repairing legacy Alpha-era spirit records (converting string `glance` to arrays, repairing orphaned `journalId`, backfilling timestamps) while preserving original entity IDs.
- **Version 5** (`runV5LocalStorageMigration`):
  - `tombstones`: Primary key `id`, indexes `type`, `deletedAt` — migrates legacy deletion tombstones out of `localStorage` into IndexedDB for atomic delete transactions (`[db.journals, db.spirits, db.tombstones]`).
  - `aromaCatalog`: Primary key `key` — persists the full custom aroma catalog snapshot (`AromaCatalogSnapshot`) in IndexedDB with synchronous in-memory hydration & versioned `useSyncExternalStore` notifications (`useFlavorTaxonomy.ts`).

### Transactional Repository (`src/lib/repositories/spirit-repository.ts`)
All multi-table mutations run inside atomic Dexie `db.transaction('rw', ...)` boundaries:
- `upsertSpiritIfNewer`: Lost-update protection via transactional re-read comparing `updatedAt` timestamps.
- `deleteJournalCascade` & `deleteSpiritTransactional`: Atomically remove records and write tombstones in one transaction.
- `bulkPurgeAromasFromSpirits` & `bulkRenameAromaInSpirits`: Atomic cross-collection aroma refactoring.
- `importJournalsAndSpiritsTransactional`: Atomic validated backup restoration.

---

## 🧩 Modular Subsystem Decomposition

```
src/
├── app/                                # Next.js App Router layout, page shell (~280 LOC), globals.css
├── types/                              # Pure TypeScript domain contracts (spirit, scan, navigation, sync)
├── data/                               # Static 9-category / 11-dimension SWRI taxonomy & radar SSOT
├── lib/
│   ├── db.ts                           # Dexie v5 database & v4/v5 idempotent migrations
│   ├── storage-keys.ts                 # Centralized localStorage key registry
│   ├── spirit-utils.ts                 # Pure formatting, CSPRNG UUIDs, finish curve builders
│   ├── flavor-matching.ts              # Shared descriptor/tag matching helpers (cycle-free)
│   ├── sync-tombstones.ts              # In-memory O(1) cache backed by Dexie v5 db.tombstones
│   ├── aroma-catalog-store.ts          # Subscribable catalog store with Dexie v5 persistence
│   ├── aroma-catalog-sync.ts           # Entry-level LWW AromaCatalogMerger & Drive sync
│   ├── backup/                         # backup-io.ts (file export/download) & backup-codec.ts (Zod import)
│   ├── google/                         # gis-token-client.ts, drive-client.ts (DriveClient), sync-error-formatter.ts
│   ├── i18n/                           # translations.ts (DE/EN dictionary + tn() pluralization helper)
│   ├── journals/                       # journal-stats.ts (pure single-pass journal aggregation)
│   ├── repositories/                   # spirit-repository.ts (transactional Dexie CRUD)
│   ├── scan/                           # apply-scan-result.ts (pure AI scan-to-Spirit mapper)
│   ├── schemas/                        # Zod v4 SSOT schemas (spirit, journal, aroma-catalog, deletions)
│   └── taxonomy/                       # flavor-taxonomy-service.ts, aroma-inference.ts, taxonomy-builder.ts
├── services/
│   ├── ai/                             # Strategy interface (AiVisionProvider), GeminiVisionProvider, key-store, prompt & sanitizer
│   ├── ai-assistant-service.ts         # Thin AI scan orchestrator & backward-compatible facade
│   └── sync/                           # DriveSyncEngine (dependency-injected two-way sync orchestrator)
├── context/                            # GoogleDriveSyncContext, LanguageContext, ThemeContext, ToastContext (split Actions/State)
├── hooks/                              # Reactive useLiveQuery & interaction hooks (useJournals, useSpiritCollection, useGlobalSearch, useAppNavigation, useHistoryNavigation, useMultiSelect, useAromaPinState, useDismissable, etc.)
└── components/
    ├── ui/                             # Accessible primitives (ModalShell, SortDropdown, ConfirmDialog, Sliders, Medallion)
    └── features/
        ├── aroma-catalog/              # AromaCatalogView, useAromaCatalog, AromaRow, FilterBar, Modals
        ├── collection/                 # SpiritCard & NoteListItem presenters
        ├── finish-diagram/             # Cubic Bezier finish time-intensity spline
        ├── flavor-tags/                # FlavorTagSelector, SensoryCompassDrawer, SpotlightFlavorSearch & custom-flavor-modal/
        ├── journals/                   # JournalsOverview, overview/* (EditForm, ManuscriptCard, CreateModal), landing/*
        ├── navigation/                 # AppHeader, MobileBottomNav, DesktopFabLayer
        ├── photos/                     # SpiritPhotoCarousel & camera/file upload
        ├── profile/                    # ProfileView, GoogleDriveSyncSection, AiAssistantSettingsSection
        ├── radar-chart/                # FlavorRadarChart, WhiskyAromaWheel, radar-scoring, wheel-data, subcomponents
        ├── scanner/                    # SpiritScanModal, ScanPhotoTab, ScanSearchTab, ScanBarcodeTab
        ├── search/                     # GlobalSearch (ARIA combobox backed by useGlobalSearch + useDeferredValue)
        ├── tasting-card/               # TastingCard workspace & modular section components
        └── welcome/                    # First-run onboarding experience
```

---

## 🧠 AI Assistant & Security Tier (Strict 100% BYOK — Strategy Pattern)

Aqua Vitaeum implements a **100% Client-Side BYOK (Bring Your Own Key)** architecture via a clean **Strategy pattern** (`src/services/ai/`):

- **Provider Abstraction (`AiVisionProvider`)**: `GeminiVisionProvider` (`src/services/ai/gemini-provider.ts`) implements `AiVisionProvider` (`ai-types.ts`) with 30s `AbortController` timeouts, typed `AiError` classification (`auth`, `quota`, `network`, `timeout`, `invalid_response`), and automatic multi-model fallback across free-tier Gemini Flash / Flash-Lite models.
- **Zero-Exposure Key Hygiene (`src/services/ai/key-store.ts`)**:
  - The user's personal Gemini key is stored exclusively on-device (`localStorage` key `aqua_gemini_api_key`).
  - There is **zero** `NEXT_PUBLIC_GEMINI_API_KEY` fallback or bundled key anywhere in the codebase or production output (`out/`).
  - UI settings (`AiAssistantSettingsSection.tsx`) hold only a masked summary (`••••••••${last4}`) in React state — the raw key is never pre-filled into DOM inputs or React state.
- **Pure Domain Mapping (`src/lib/scan/apply-scan-result.ts`)**: AI output is sanitized by `sanitize-analysis.ts` and mapped onto `Spirit` records cleanly without inventing missing metadata (e.g., no fabricated cask finishes).

---

## ☁️ Google Drive Sync & Tombstone Architecture

Synchronization is orchestrated by `DriveSyncEngine` (`src/services/sync/drive-sync-engine.ts`) communicating through `DriveClient` (`src/lib/google/drive-client.ts`) and `gis-token-client.ts`:

```mermaid
sequenceDiagram
  participant App as Browser (Dexie v5)
  participant GIS as Google Identity Services
  participant Engine as DriveSyncEngine
  participant Drive as Google Drive API (drive.file)

  App->>GIS: Request OAuth token on user action (in-memory ref only)
  GIS-->>App: Ephemeral access_token (~60 min, no unsolicited popups)
  App->>Engine: syncWithGoogleDrive()
  Engine->>Drive: Paginated list (pageSize=1000, nextPageToken)
  Engine->>Drive: Merge duplicate folders BEFORE deleting extras
  Engine->>Drive: Sync _deletions.json (60-day TTL tombstones)
  Engine->>Drive: Sync _aroma_catalog.json (entry-level LWW merge)
  Engine->>Drive: Compare appProperties.recordUpdatedAt vs local updatedAt
  Note over Engine,Drive: Idle cycles perform 0 redundant JSON downloads (clock-skew safe)
  Engine->>App: Transactional upsertSpiritIfNewer (Zod v4 validated)
```

Key resilience invariants:
1. **In-Memory OAuth Token (User-Initiated Only)**: Access tokens live exclusively in a React `useRef` inside `GoogleDriveSyncContext.tsx` (legacy `localStorage` tokens are purged on mount). OAuth popups are triggered only on explicit user action (never unsolicited on boot/refresh or background expiry). Foreground polling runs at a calm 60s interval while a session is active.
2. **Full Pagination (`nextPageToken`)**: `DriveClient.listFiles` follows `nextPageToken` with `pageSize=1000` so collections >100 items never suffer silent truncation.
3. **Zero-Data-Loss Duplicate Folder Consolidation**: If concurrent clients create duplicate journal folders, `DriveSyncEngine` moves/merges children into the canonical folder **before** trashing duplicates.
4. **Record-Level LWW (`appProperties.recordUpdatedAt`)**: Prevents Drive server clock skew from triggering endless re-downloads on idle sync cycles.
5. **Zod v4 Rogue-File & XSS Guard**: Remote `_journal.json`, `spirit_*.json`, `_deletions.json`, and `_aroma_catalog.json` files pass through strict Zod v4 schemas (`src/lib/schemas/`) that strip unknown keys and block remote tracking URLs (`http(s)://`) or SVG XSS payloads.

---

## 👆 Gesture, Navigation & Multi-Select Engine

- **History & Native OS Gesture Navigation (`src/hooks/useHistoryNavigation.ts` & `src/hooks/useAppNavigation.ts`)**: Integrates directly with the HTML5 History & `popstate` API for seamless Android/iOS back-swipe navigation across the view hierarchy (`welcome` → `journals-overview` → `journal-landing` → `journal-detail` / `aroma-catalog` / `profile`), using SSR-safe `useSyncExternalStore` hydration.
- **Multi-Select (`src/hooks/useMultiSelect.ts`)**: Touch long-press (500ms timer + haptic vibration) with synthetic click suppression and transactional bulk export/delete.

---

## 🖼️ Client-Side Image Compression Pipeline

[`src/hooks/usePhotoUpload.ts`](../src/hooks/usePhotoUpload.ts) ensures bottle photos never cause storage or rendering bottlenecks:
- Decodes uploaded or camera-captured images onto an offscreen `<canvas>`.
- Resizes to a maximum bounding box of `1000px` (preserving aspect ratio).
- Compresses as JPEG at `0.85` quality, shrinking raw 3–5MB camera photos to ~80–150KB before IndexedDB storage.
