# 📚 Aqua Vitaeum — Technical Documentation & Developer Guide

This document contains the complete technical documentation, developer setup guide, CLI script references, static export deployment workflow, AI assistant specifications, human-instinctive flavor taxonomy, and system architecture for **Aqua Vitaeum**.

---

## 🛠️ Quick Start for Developers

**Prerequisites**: Node.js v20.0.0 or higher (v24 recommended) and npm v10+.

To run Aqua Vitaeum locally on your machine:

```bash
# 1. Install project dependencies
npm install

# 2. Start local development server (http://localhost:3000)
npm run dev

# 3. Run TypeScript type checking
npm run type-check

# 4. Run unit test suite via Vitest
npm run test

# 5. Run test coverage audit
npm run test:coverage

# 6. Build production static export bundle
npm run build
```

---

## 💻 Available CLI Scripts

| Script Command | Description | Purpose |
| :--- | :--- | :--- |
| `npm run dev` | Starts Next.js development server with Turbopack | Local interactive development with hot module replacement |
| `npm run build` | Compiles production static export (`./out`) | Generates standalone static HTML/CSS/JS export with Turbopack |
| `npm run start` | Serves compiled Next.js application | Production server environment preview |
| `npm run lint` | Executes ESLint checks (incl. layer boundaries & `import/no-cycle`) | Code style, React 19 hooks rules, a11y, and architecture boundary validation |
| `npm run type-check` | Runs TypeScript compiler (`tsc --noEmit`) | Strict mode type verification (`noUnusedLocals`, `noUnusedParameters`, ES2022) |
| `npm run test` | Executes Vitest test suite once (with `fake-indexeddb`) | Runs all 487 unit & integration tests across 71 test files (100% pass rate) |
| `npm run test:watch` | Runs Vitest in interactive watch mode | Real-time test-driven development (TDD) |
| `npm run test:coverage` | Generates Vitest coverage reports via v8 | Enforces coverage thresholds (lines ≥ 75%, branches ≥ 60%, functions ≥ 70%) |

---

## 🚀 Deployment & Static Export Architecture

Aqua Vitaeum is configured for **Static HTML Export Mode** (`output: "export"` in `next.config.ts`), allowing zero-overhead, serverless hosting on **GitHub Pages**, Cloudflare Pages, or static CDNs:

- **Static Bundle Generation**: `npm run build` outputs pure static HTML, CSS, and JavaScript into the `./out` directory.
- **Client Storage Resilience**: Data persistence uses a high-capacity client-side **IndexedDB database (managed via Dexie.js)**, eliminating browser `localStorage` size limits and allowing unlimited photos and tasting notes.
- **Canvas Image Compression**: When bottle images are uploaded or captured via camera, the application dynamically scales and compresses them on the client side using a `<canvas>` element (down to a max boundary of 1000px, 85% JPEG quality), shrinking raw 3–5MB uploads down to ~80–150KB before IndexedDB serialization.
- **Multi-Journal Architecture & Reactive IndexedDB (`Dexie v5` + `useLiveQuery`)**: Tasting notes, journals, deletion tombstones (`tombstones`), and custom aroma catalogs (`aromaCatalog`) are stored in **Dexie.js v5 IndexedDB**. Reactive `useLiveQuery` hooks (`useJournals.ts`, `useSpiritCollection.ts`, `useGlobalSearch.ts`) paired with pure stats aggregation (`journal-stats.ts`) compute aggregated metrics (bottle counts, average ratings, latest tasted timestamps, recent spirits log, top-3 drams with medals, and unique region counts) in real time without N+1 queries.
- **Automated CI/CD Workflows**:
  - `.github/workflows/ci.yml`: `Build & Code Quality` — Runs ESLint, `tsc --noEmit`, Vitest test suite, and static build validation on every Pull Request.
  - `.github/workflows/deploy.yml`: `Production Deployment` — Runs ESLint, `tsc --noEmit`, Vitest test suite, and deploys the static build artifact to GitHub Pages on every push to `main`.
  - `.github/dependabot.yml`: Automated weekly dependency & GitHub Actions security updates.

---

## 🧠 Cask & Spirit AI Assistant & Scanner (Google Gemini 2.5 / 3.x)

Aqua Vitaeum includes a powerful, **100% free and serverless AI Assistant** powered by Google Gemini:

### 1. 100% Client-Side BYOK (Bring Your Own Key) Security Model
- **Direct Browser-to-Google Communication**: The API key is stored strictly on the user's device (`aqua_gemini_api_key`) via `src/services/ai/key-store.ts`. There is **zero** `NEXT_PUBLIC_GEMINI_API_KEY` fallback or bundled key, and the raw key is never held in React component state or pre-filled into DOM inputs (masked UI display `••••••••${last4}`).
- **Strategy Pattern & Resilience**: Powered by `AiVisionProvider` / `GeminiVisionProvider` (`src/services/ai/gemini-provider.ts`) with 30s `AbortController` timeouts and typed `AiError` error handling.
- **Zero Intermediary Servers**: No developer or proxy servers ever intercept API keys, images, or tasting notes.
- **Free Tier Compatible**: Users obtain a free personal API key directly from Google AI Studio.

### 2. Multimodal Label & Barcode Scanner
- **Dual Recognition Pipeline**:
  - **Barcode Scanning**: Reads UPC-A, EAN-13, and QR codes directly in-browser using native `BarcodeDetector` (with automatic fallback to `zxing-wasm`).
  - **Bottle Photo & Label OCR**: Analyzes label photos via Google Gemini Flash models.
- **Automated Domain Autopopulation & Multilingual Sommelier Notes**:
  - Automatically identifies spirit name, distillery, bottler / independent bottler (e.g. Signatory Vintage, Gordon & MacPhail), country/region, spirit category, ABV, age statement, and cask maturation types.
  - Fully localized in the user's active UI language (German / English), generating authentic German tasting notes, cask finish specifications, and German aroma descriptors (`Torfrauch`, `Rosine`, `Leder`, `Kaffee`, etc.) when in German mode.
  - Generates structured 11-dimension sensory radar scores across 9 canonical SWRI aroma categories (Nose and Palate) and extracts curated flavor tags without inventing missing cask metadata.
- **Model Flexibility & Free-Tier Resilience**:
  - Defaults to **Detailed** mode (`gemini-3.8-flash` → `gemini-3-flash` → automatic `429`/overload fallback to `gemini-3.5-flash-lite` / `gemini-3.1-flash-lite` / `gemini-2.5-flash-lite`) so users receive rich 5–8 aroma profiles, structured Nose/Palate/Finish notes, and pre-populated finish curves while seamlessly switching across independent free-tier quotas. Users can also opt into **Quota Saver** (`Sparsam`) mode in Profile settings.

---

## 🎴 Responsive Layouts & UX Ergonomics

The application provides two complementary viewing modes tailored for different usage contexts:

### 1. 🎴 Kartenansicht (Card / Magazine Feed View)
- **Smartphone (`< 640px`)**: Single-column full-width card feed (`grid-cols-1`). Jede Tasting-Karte wird als vollwertiger, magazinartiger Steckbrief mit Flaschenbild, Sommelier-Siegel, Fassreifung, Aromen-Kategorie-Icons und Sternen dargestellt.
- **Tablet (`sm:grid-cols-2`)**: 2 Spalten für optimale Raumnutzung auf Tablets.
- **Desktop (`lg:grid-cols-3`)**: 3 Spalten im harmonischen Atelier-Raster.

### 2. 📋 Kompaktliste (List View)
- Flache, platzsparende Tabellenansicht mit Schnellübersicht (Flaschen-Thumbnail, Name, Destillerie, Region, ABV, Aromen-Tags und Score-Medaille).
- Ideal für schnelles Überfliegen und Suchen in umfangreichen Sammlungen.

### 3. 👆 Gesten & Multi-Select (`useMultiSelect.ts`)
- **Long-Press Selektionsmodus**: Durch langes Drücken (500ms Timer mit haptischem Vibrations-Feedback `navigator.vibrate(40)`) wird der Mehrfachauswahl-Modus aktiviert.
- **Bulk Actions**: Ermöglicht das gemeinsame Exportieren oder Löschen mehrerer ausgewählter Tasting-Notizen über das Aktionen-Menü.
- **Native OS History & Gesten-Navigation (`useHistoryNavigation.ts`)**: Direkte Anbindung an die HTML5 History & PopState API zur nahtlosen Unterstützung nativer Wischgesten (Google Pixel/Android Zurück-Geste und iOS Edge-Swipe) mit sauberer Breadcrumb-Hierarchie (Flasche ➔ Journal ➔ Bücherregal/App-Schließen).

### 4. 🌙 Mondschein-Nacht & Irische Akzente (`ThemeContext.tsx` & `ThemeToggle.tsx`)
- **Modernes Dark-Theme**: Beruhigende, tiefe Mitternachts-Schieferflächen (`#0D1115` Canvas, `#141A21` Tasting Cards & Ledgers wie bei GitHub/Reddit Dark) kombiniert mit lebendigen irischen Pub-Akzenten (`#2E945D` Kleegrün für Buttons/Toggles, `#E59632` Pot-Still Bernstein für Medaillen und `#F5EFE1` Elfenbein-Schrift mit 14.5:1 AAA-Kontrast).
- **Zero-FOUC & 0ms Latenz**: Ein inline-ausgeführter Pre-Paint-Script im `<head>` setzt das `data-theme="pub-dark"` Attribut vor dem ersten Frame-Render; keine separaten CSS-Dateien, kein Flackern, vollständige Offline-Verfügbarkeit.
- **Ergonomischer Icon-Schalter**: Kompakter 2-Zustands-Umschalter (☀️ Sonne / 🌙 Mond) ohne störenden Text, diskret zentriert im Einstellungsbereich (*Erscheinungsbild / Appearance*).

---

## ☁️ Google Drive Cloud Sync & Datensouveränität

Aqua Vitaeum bietet eine **100% serverlose, datenschutzfreundliche Cloud-Synchronisation**:

- **Serverloser Zero-Footprint**: Synchronisiert direkt zwischen IndexedDB und dem privaten Google Drive des Nutzers.
- **Ordnerstruktur im Google Drive**:
  ```
  Google Drive /
  └── Aqua Vitaeum/
      ├── _aroma_catalog.json                 (Custom-Aromen, Kategorien, Unterkategorien & Overrides)
      ├── _deletions.json                     (Tombstone-Manifest für Spirits, Journals & Aromen, 60-Tage-TTL)
      ├── Islay Single Malts/
      │   ├── _journal.json                   (ID, Name, CoverImage, CreatedAt, UpdatedAt)
      │   └── spirit_<UUID>.json              (Kanonischer Spirit-Datensatz, ID-stabil)
      └── Speyside Collection/
          ├── _journal.json
          └── spirit_<UUID>.json
  ```
- **Modulare Sync-Engine (`DriveClient` & `DriveSyncEngine`)**:
  - Vollständige `nextPageToken`-Paginierung (`pageSize=1000`), verlustfreie Zusammenführung doppelt angelegter Journal-Ordner vor dem Löschen sowie Datensatz-basiertes Last-Write-Wins über `appProperties.recordUpdatedAt` (verhindert unnötige Re-Downloads durch Google-Drive-Uhrzeitabweichungen).
  - OAuth-Access-Tokens werden ausschließlich im Arbeitsspeicher (`useRef`) gehalten und bei Ablauf still via Google Identity Services erneuert (kein Persistieren von OAuth-Tokens in `localStorage`).
- **Aroma-Katalog Cloud Sync (`aroma-catalog-store.ts` & `aroma-catalog-sync.ts`)**:
  - Modularer OOP-Aufbau aus `AromaCatalogStore` (persistiert in Dexie v5 `db.aromaCatalog`), `AromaCatalogMerger` und `AromaCatalogDriveSync`: synchronisiert eigene Aromen, Standard-Overrides, Haupt- und Unterkategorien über `_aroma_catalog.json` mit eintragsweisem Last-Write-Wins-Merge (`id` + `updatedAt`) und Tombstone-Löschungen.
  - Wird zusätzlich im lokalen JSON-Vollbackup (`downloadLocalBackupFile` / `importLocalBackupFile`) mitgesichert.
- **Atomare Tombstone-Löschungsverwaltung (`sync-tombstones.ts` + Dexie v5 `db.tombstones`)**:
  - Gelöschte Notizen und Journale werden atomar innerhalb derselben Dexie-Transaktion (`spirit-repository.ts`) entfernt und als Tombstone mit Zeitstempel gespeichert, sodass gelöschte Einträge bei der nächsten Synchronisation remote sauber entfernt werden.
- **Rogue-File Guard, Legacy-Normalisierung & Zod-v4-Validierung**:
  - Alle Dateien werden vor der strikten **Zod-v4-Schema-Prüfung** (`src/lib/schemas/`) durch `normalizeLegacySpirit()` abwärtskompatibel normalisiert (z. B. altes String-`glance` → Array, fehlende Timestamps, verwaiste `journalId`) — bestehende IDs bleiben unverändert, unbekannte Felder werden entfernt und externe Tracking-URLs (`http(s)://`) sowie SVG-Payloads in Bildfeldern blockiert.
  - Zusätzlich reparieren die idempotenten **Dexie-v4- & v5-Upgrades** (`runLegacySpiritMigration` & `runV5LocalStorageMigration`) lokale Alt-Datensätze einmalig beim App-Start.
  - Fremde oder weiterhin ungültige Dateien werden nicht-destruktiv übersprungen (`skippedInvalidFiles++`), ohne den Sync zu unterbrechen oder Nutzerdaten auf Drive zu löschen.
- **Offline-Export & Import**:
  - **Gesamt-Backup**: Vollständiges `.json` Backup aller Notizen und Journals (`downloadLocalBackupFile`).
  - **Journal-Export/Import**: Einzelne Journals exportieren und importieren.
  - **Einzelnotiz-Export/Import**: Spezifische Tastings als `.json` Datei teilen.

---

## 🎨 Design System & Visual Specification

Aqua Vitaeum basiert auf einer Designsprache im Stil eines **historischen irischen Destillerie-Ateliers** (Warm Vintage Linen Canvas, Letterpress Walnut Ink, Irish Clover Green Accents, pot-still Amber-Copper Highlights).

- **The 3 Button Archetypes Standard**:
  1. *Typ 1 (Primäre Interaktion & Aktive Toggles)*: Sattes Irish Wood Green (`bg-[var(--wood-selection)]` / `bg-[var(--wood-dark)]`) oder Bernsteingold (`bg-[var(--brass-accent)]`) mit **reinweißem Text und reinweißen Icons** (`text-white` / `text-[var(--fab-text)]`).
  2. *Typ 2 (Sekundäre Buttons & Utilities)*: Chamois Pergament (`bg-[var(--pub-bg-panel)]` / `bg-[var(--pub-bg-alt)]/60`) mit Sepia-Tinte (`text-[var(--sepia-text)]` / `text-[var(--sepia-muted)]`).
  3. *Typ 3 (Dekorative Badges & Begleit-Icons)*: Rein passive Begleit-Elemente (`pointer-events-none`). Dürfen niemals als interaktive Buttons verwendet werden.
- **Metadata Cleanliness & Atomizität**: Strikt getrennte Felder ohne Schrägstriche (`Brennerei`, `Abfüller`, `Region`, `Fass-Nr.`, `Cask Finish`).

Für die vollständige Design-Spezifikation, Farbtoken-Tabellen und WCAG AAA Kontrastwerte:
👉 **[`docs/DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md)**

---

## 🥃 Human-Instinctive Flavor Palette Matrix

Aqua Vitaeum bildet Aromen deskriptiv über 9 kanonische SWRI-Kategorien (11 Radar-Dimensionen) auf natürliche Farbtöne ab:

| Category | Descriptor | Hex Code | Color Description | Contrast Ratio |
| :--- | :--- | :--- | :--- | :--- |
| **Peaty** | Peat Smoke | `#655A52` | Smoky Grey-Brown | High Visibility |
| **Peaty** | Ash / Soot | `#4F565C` | Ash Slate Grey | High Visibility |
| **Maritime & Mineral** | Sea Salt | `#2B788B` | Marine Coastal Teal | High Visibility |
| **Peaty** | Iodine | `#1C6878` | Medical Kelp Cyan | High Visibility |
| **Fruity** | Green Apple | `#3E8E41` | Crisp Apple Green | High Visibility |
| **Fruity** | Citrus Peel | `#C88210` | Citrus Amber Gold | High Visibility |
| **Winey & Dried Fruit** | Dried Fig | `#6E2235` | Rich Burgundy Plum | High Visibility |
| **Sweetness & Bakery** | Dark Chocolate | `#4A2E1B` | 85% Cacao Espresso | High Visibility |
| **Sweetness & Bakery** | Vanilla & Honey | `#D49B22` | Warm Amber Honey | High Visibility |
| **Woody** | Toasted Oak | `#8B4513` | Mahogany Barrel Oak | High Visibility |

---

---

## 🛡️ Security, Privacy & Threat Mitigation

Aqua Vitaeum operates under a **Zero-Knowledge, Local-First Security Architecture**:

1. **Static Export Isolation**: With `output: "export"`, no server backend or Node.js runtime is exposed in production. The entire application executes locally within the browser sandbox, eliminating server-side RCE, SSRF, and backend SQL injection vectors.
2. **Local-First Sandboxing**: Tasting notes, high-resolution bottle photos, and custom journal records reside solely within client-side IndexedDB (`@/lib/db`). Zero user data or telemetry is transmitted to third-party tracking services.
3. **Strict 100% BYOK Secret Hygiene**: Google Gemini AI keys are managed strictly via Bring-Your-Own-Key (`aqua_gemini_api_key`) with zero `NEXT_PUBLIC_*` fallback. Keys are masked in the UI (`••••••••${last4}`), never loaded as raw values into React state, and sent directly to official Google endpoints (`generativelanguage.googleapis.com`) via HTTPS.
4. **Least-Privilege Cloud Authorization & Ephemeral Tokens**: Google Drive Backup requests strictly `https://www.googleapis.com/auth/drive.file`, limiting access exclusively to app-created files inside `Aqua Vitaeum/`, and stores OAuth access tokens solely in memory (never in `localStorage`).
5. **CSPRNG Identifiers**: Cryptographic security uses the W3C Web Crypto API (`crypto.randomUUID()` / `crypto.getRandomValues()`) for high-entropy RFC 4122 v4 entity identification (zero `Math.random()` fallback).
6. **XSS & Injection Hardening**: All presentation data utilizes React's contextual auto-escaping; all imported and synced JSON payloads pass through strict **Zod v4** schemas (`src/lib/schemas/`) that strip unknown properties and block remote image URLs or SVG XSS payloads.

---

## 🧪 Testing & 7-Agent Pre-Commit Protocol

Aqua Vitaeum enforces a mandatory **7-Agent Verification Protocol** (`AGENTS.md`) before every commit:

| Agent Role | Verification Command / Target | Requirement |
| :--- | :--- | :--- |
| **1. Software Expert** | Clean code & DRY | Strict TypeScript (`npm run type-check`), 0 unused variables, 0 `console.log`. |
| **2. Software Architect** | Module boundaries | ESLint-enforced layer flow (`types` ➔ `data` ➔ `lib` ➔ `services` ➔ `hooks`/`context` ➔ `components` ➔ `app`), 0 cycles. |
| **3. Quality Expert** | `npm run type-check`, `npm run lint`, `npm run test:coverage`, `npm run build` | 0 errors, 0 warnings, 100% pass rate (487 tests across 71 suites), coverage thresholds green (75%/60%/70%). |
| **4. UX/UI Expert** | Design consistency & WCAG | WCAG AAA contrast, CSS custom properties (0 raw hex in markup), proper ARIA bindings. |
| **5. Security & Privacy Expert** | Security audit | 0 secrets in repo/bundle, strict BYOK masking, in-memory OAuth token, least-privilege OAuth, Zod v4 validation. |
| **6. Documentation Agent** | `docs/` synchronization | Keep `ARCHITECTURE.md`, `DOCUMENTATION.md` & `DESIGN_SYSTEM.md` up-to-date. |
| **7. Marketing Agent** | Redational polish | Atmospheric "Connoisseur's Codex" Irish pub & manuscript tone. |

```bash
# Vor jedem Commit ausführen:
npm run type-check
npm run lint
npm run test:coverage
npm run build
```

