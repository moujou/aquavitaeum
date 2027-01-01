# 🎨 Aqua Vitaeum — Design System & Visual Specification

This document is the **Single Source of Truth (SSOT)** for all UI/UX design, visual aesthetics, color theory, typography pairings, elevation layers, and sensory matrices across **Aqua Vitaeum**.

---

## 🏛️ 1. Design Philosophy: The Master Distiller's Archival Atelier

Aqua Vitaeum is crafted around the sensory atmosphere of a **bespoke, warm archival spirits atelier**:

- **Warm Vintage Linen Canvas (`#ECE5D8`)**: Warm, unhurried, tactile natural paper base (~4% deeper saturation) ensuring 100% glare-free sunlight legibility and organic luxury depth.
- **Warm Antique Chamois Cards (`#F5EFE1`)**: Elevated chamois parchment canvas for cards, dialogs & panels, providing soothing, glare-free reading comfort in all lighting conditions (especially during evening tastings).
- **Deep Letterpress Walnut Ink (`#2B1E14`)**: High-contrast, authentic letterpress ink achieving a superior **13.5:1 WCAG AAA** contrast ratio across all parchment surfaces.
- **Calibrated Irish Clover Green (`#237347` / `#2E945D`)**: Fresh botanical highland clover accents for secondary branding, Glencairn placeholder badges, card header banners, and primary action triggers (`--fab-bg`).
- **Signature Clover Green Selection (`#2E945D`)**: High-contrast active selection for card borders, toggle pills, and navigation tabs.
- **Distiller's Amber-Copper (`#C97A1E` / `#FFD166`)**: Warm glowing pot-still copper highlights strictly reserved for rating stars, score medals, and hover title shimmer.

---

## 📐 2. Architecture: The 3-Tier Design System

```mermaid
graph TD
    A["<b>Tier 1: Design Specification</b><br/>(docs/DESIGN_SYSTEM.md)<br/><i>UX Guidelines, Rationale, Handout & Rules</i>"] --> B["<b>Tier 2: Code Tokens & Utility Classes</b><br/>(src/app/globals.css)<br/><i>Executable CSS Custom Properties</i>"]
    A --> C["<b>Tier 3: AI Steering Directives</b><br/>(AGENTS.md)<br/><i>Mandatory AI Enforcement & Forbidden Patterns</i>"]
    B --> D["<b>React / Next.js Components</b><br/>(src/components/)"]
    C --> D
```

| Tier | File | Purpose |
| :--- | :--- | :--- |
| **Spec & Handout** | `docs/DESIGN_SYSTEM.md` | Human-readable & UX agent guide with design theory, color codes, contrast, and recipes. |
| **Code Implementation** | `src/app/globals.css` | CSS Custom Properties (`:root` default / `[data-theme="pub-dark"]`) and compound utility classes. |
| **Agent Enforcement** | `AGENTS.md` | Mandatory steering directives preventing color drift and enforcing named token usage. |

---

## 🎨 3. Design Token Matrix

### 3.1 Canvas & Surfaces (2026 Unified Editorial Atelier)

| Token Name | Hex Value | Role & Surface |
| :--- | :--- | :--- |
| `--pub-bg` | `#ECE5D8` | Main app background, scrollable view areas (Warm Vintage Linen). |
| `--pub-bg-alt` | `#E0D5C1` | Secondary parchment depth, chips, and structural headers. |
| `--pub-bg-panel` | `#F5EFE1` | Elevated cards, dialogs, and tasting card surfaces (Warm Antique Chamois). |
| `--nav-bg` | `#ECE5D8` | Seamless floating ultra-clean glassmorphism navigation bar surface. |
| `--nav-active` | `#2E945D` | Signature Irish Clover Green active navigation tab indicator. |
| `--nav-inactive` | `#8A7360` | Muted warm sepia slate for inactive navigation items. |
| `--wood-accent` | `#2E945D` | Clover green primary secondary and structural accent. |
| `--wood-dark` | `#237347` | Deep clover green tone. |
| `--wood-selection` | `#2E945D` | Signature Irish Clover Green for active pills, toggles, and card selection. |
| `--forest-green` | `#2E945D` | Vibrant Irish Clover green for badges, placeholders, and action triggers. |
| `--sensory-nose` | `#C97A1E` | Luminous Amber-Gold for Nose aroma radar layers and sliders. |
| `--sensory-taste` | `#1C6B7D` | Maritime Coastal Teal for Taste palate radar layers, sliders, and flavor tags. |
| `--foreground` | `#2B1E14` | Primary aged sepia ink text (13.5:1 AAA). |

### 3.2 Brass & Metallic Accents (Amber-Copper)

| Token Name | Hex Value | Role & Surface |
| :--- | :--- | :--- |
| `--brass-accent` | `#C97A1E` | Primary rating stars, medals, and score numbers (Amber-Copper). |
| `--brass-muted` | `#A66519` | Secondary brass subtitles and section eyebrow labels. |
| `--brass-light` | `#E59632` | Score highlights. |

### 3.3 Parchment Tasting Card & Ink

| Token Name | Hex Value / RGBA | Role & Surface |
| :--- | :--- | :--- |
| `--parchment-bg` | `#F5EFE1` | Tasting card body canvas (`.parchment`) in warm chamois cream. |
| `--parchment-bg-alt` | `#EAE1CE` | Alternate parchment depth for nested sections and chips. |
| `--parchment-border` | `#D0C2AB` | 1px bookbinder hairline rule and input underlines. |
| `--parchment-divider` | `rgba(35, 115, 71, 0.28)` | Clover Green tinted section divider lines. |
| `--sepia-text` | `#2B1E14` | Primary ink on parchment (14.2:1 AAA). |
| `--sepia-muted` | `#6D5949` | Placeholders, inactive items, secondary labels. |
| `--sepia-light` | `#8A6E55` | Section header labels. |

### 3.4 Floating Action Buttons (FABs) & Primary CTAs

| Token Name | Hex Value / RGBA | Role & Surface |
| :--- | :--- | :--- |
| `--fab-bg` | `#2E945D` | Primary action button / mobile FAB background (Irish Clover). |
| `--fab-bg-hover` | `#237347` | Primary action button hover background. |
| `--fab-text` | `#FDFBF7` | FAB icon and typography color (Crisp Ivory). |
| `--fab-border` | `rgba(255, 209, 102, 0.5)` | Subtle amber-gold ring outline on FABs. |

### 3.5 Moonlight Night & Irish Accents (`[data-theme="pub-dark"]`)

Activated via `document.documentElement.setAttribute('data-theme', 'pub-dark')` or the theme switcher in Settings.

| Token Name | Hex Value / RGBA | Role & Surface |
| :--- | :--- | :--- |
| `--pub-bg` | `#0D1115` | Modern deep midnight slate canvas (like GitHub/Reddit Dark). |
| `--pub-bg-alt` | `#151B22` | Subtle elevated dark charcoal for headers, chips, and bars. |
| `--pub-bg-panel` | `#1A212A` | Elevated modal surfaces & dialogs. |
| `--nav-bg` | `#0D1115` | Seamless midnight navigation bar. |
| `--parchment-bg` | `#141A21` | Sleek dark charcoal slate tasting cards & ledger bodies. |
| `--parchment-bg-alt` | `#0E1318` | Inset card panels & input backgrounds. |
| `--parchment-border` | `#252F3B` | Subtle dark hairline borders. |
| `--parchment-divider` | `rgba(229, 150, 50, 0.20)` | Amber copper divider lines. |
| `--sepia-text` / `--foreground` | `#F5EFE1` | Warm Ivory primary text (**14.5 : 1 WCAG AAA**). |
| `--sepia-muted` / `--nav-inactive` | `#8D9BA6` | Moonlit Slate secondary labels & inactive tabs (**5.8 : 1 WCAG AA**). |
| `--brass-accent` | `#E59632` | Luminous amber pot-still copper for stars & score medallions. |
| `--wood-dark` | `#1B5436` | Deep Irish forest green card & modal header wood. |
| `--wood-selection` / `--fab-bg` | `#236E46` | Deep clover green active toggle buttons & primary CTAs. |
| `--fab-text` | `#FDFBF7` | Crisp ivory white button text and icons. |

### 3.6 Semantic Chart, Danger & Elevation Tokens

Defined in both `:root` and `[data-theme="pub-dark"]` in `src/app/globals.css` so SVG chart gradients, destructive actions, FABs, and toasts never hardcode hex values or raw box shadows:

| Token Name | Role & Surface |
| :--- | :--- |
| `--chart-nose-start` / `--chart-nose-mid` / `--chart-nose-end` | Amber radial/linear SVG gradient stops for the Nose sensory polygon (`ActiveSensoryShape.tsx`). |
| `--chart-taste-start` / `--chart-taste-mid` / `--chart-taste-end` | Coastal Teal SVG gradient stops for the Palate sensory polygon (`ActiveSensoryShape.tsx`). |
| `--danger-bg` / `--danger-bg-hover` / `--danger-border` / `--danger-text` | Destructive action buttons (`ConfirmDialog.tsx`) and error toast notifications (`ToastContext.tsx`). |
| `--shadow-fab` / `--shadow-toast` / `--shadow-toast-err` | Theme-calibrated elevation shadows for floating desktop action buttons and toast notifications. |

---

## 🔤 4. Typography Scale & Font Pairings

Aqua Vitaeum pairs an authentic editorial serif with a clean, high-legibility geometric sans-serif:

```mermaid
graph LR
    A["<b>Inter</b><br/>(Modern Geometric Sans — Primary UI)<br/><i>Tables, Aroma Headers, Modals, Inputs, Controls, Body</i>"] --- B["<b>Playfair Display</b><br/>(Editorial Serif Accent — <code>.font-editorial</code>)<br/><i>Brand Logo, Sommelier Seal, Tasting Note & Journal Titles/Descriptions</i>"]
```

| Type Role | Font Family | Tailwind Class | Usage Guidelines |
| :--- | :--- | :--- | :--- |
| **Editorial Accents** | `Playfair Display` (self-hosted variable) | `font-editorial font-bold` / `font-editorial italic` | Brand title („Aqua Vitaeum“), Sommelier score medallion, tasting note titles, journal names & descriptions. |
| **UI Headings** | `Inter` (self-hosted variable) | `font-display font-bold text-[var(--foreground)]` | Section headings, aroma catalog table headers, modal headers, buttons & navigation. |
| **Body & UI** | `Inter` | `font-body` | All form inputs, metadata details, paragraph text, tags. |
| **Micro Labels** | `Inter` | `font-body uppercase tracking-wider text-[11px]` | Form field uppercase headers (`FieldLabel`), rating sliders. |

### 4.1 Standardized 3-Tier Typographic Color System
1. **Tier 1 (Content Titles & Expression Names)**: Always Deep Bookbinder Walnut (`text-[var(--foreground)]` `#2B1E14`), shifting into Warm Gold on interactive hover (`group-hover:text-[var(--brass-accent)]`).
2. **Tier 2 (Structural Headers & Metadata Labels)**: Muted Antique Walnut (`text-[var(--sepia-muted)]` `#6D5949` or `text-[var(--sepia-light)]` `#8A6E55` with `uppercase tracking-wider font-bold`). Serves as a discreet structural guide without competing with content titles.
3. **Tier 3 (Interactive Accents & Badges)**: Luminous Amber-Copper (`text-[var(--brass-accent)]` `#C97A1E`) strictly reserved for active rating stars, score medals, and interactive highlights.

---

## ⚡ 5. Compound Utility Classes & Component Standards

### 5.0 The 4-Tier Action & Button Hierarchy System

To ensure crystal-clear visual guidance and prevent action clutter ("Action Competition"), all buttons and interactive triggers across Aqua Vitaeum follow a strict 4-tier system:

| Tier | Name | Visual Styling | Rule & Usage | Examples |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 1** | **Primary Action / CTA** | Solid Pub Dark Green (`bg-[var(--wood-dark)]` / `bg-[var(--fab-bg)]`), crisp ivory text, optional gold brass outline (`border-[var(--brass-accent)]/50`). | **Max 1 per section/screen.** The single most important forward action. | `[ + Neue Spirituose ]` (FAB), `[ ✨ KI-Flaschenanalyse ]`, `[ Notiz Speichern ]`, `[ Spirituose scannen ]`. |
| **Tier 2** | **Secondary / Utility Tools** | Warm Chamois Parchment (`bg-[var(--pub-bg-panel)]` / `bg-[var(--parchment-bg)]`), hairline border (`border-[var(--parchment-border)]`), forest green icon (`text-[var(--forest-green)]`). | Supporting tools that must **not** steal visual focus from the Primary CTA. | `[ 📷 Kamera ]`, `[ 📤 Foto hochladen ]`, `[ 📖 Aromen-Kompass ]`, `[ + Eigenes Aroma ]`, `[ 🔽 Sortieren ]`, `[ 🔍 Filtern ]`. |
| **Tier 3** | **Interactive Toggles & Tabs** | Inactive: Sand/Muted (`bg-[var(--pub-bg-alt)]`, `text-[var(--sepia-muted)]`).<br/>Active: State Clover Green (`bg-[var(--wood-selection)] text-white`) + Amber Gold accents (`border-[var(--brass-accent)]`, `text-amber-200` sparkles). | State-driven segmented controls, view switchers, filter pills, and selected diagram chips. | `[ 🧭 Netzdiagramm ]` vs `[ 🥧 Aromenrad ]`, `[ Alle / Nase / Geschmack ]`, Aroma Category & Note chips (when active). |
| **Tier 4** | **Tertiary / Ghost / Danger** | Ghost/Borderless (`text-[var(--sepia-muted)] hover:bg-black/5`).<br/>Danger: Red fill (`bg-red-600 text-white`) strictly reserved for destructive deletion. | Non-intrusive actions (cancel, clear, dismiss, delete). | `[ ✕ Abbrechen ]`, `[ Alle leeren ]`, `[ ✕ Schließen ]`, Confirm Delete modal. |

### 5.1 Floating Action Button (`.btn-fab`)
Used for all desktop circular action buttons and mobile primary triggers:
```css
.btn-fab {
  background-color: var(--fab-bg);
  color: var(--fab-text);
  border: 1px solid var(--fab-border);
}
.btn-fab:hover {
  background-color: var(--fab-bg-hover);
}
```

### 5.2 Card Toggle Button (`.card-toggle`)
Used for segmented pills inside parchment tasting cards (e.g. Cask Strength, Natural Color, Finish Mode):
```css
.card-toggle {
  border-color: var(--parchment-border);
  background-color: rgba(43, 30, 20, 0.05);
  color: var(--sepia-muted);
}
.card-toggle:hover {
  background-color: rgba(43, 30, 20, 0.10);
}
.card-toggle[aria-pressed="true"] {
  background-color: var(--wood-selection);
  border-color: var(--wood-selection);
  color: var(--parchment-bg);
}
```

### 5.3 Parchment Underline Input (`.input-parchment`)
Used for all text inputs, textareas, and select elements on the parchment ledger:
```css
.input-parchment {
  background: transparent;
  border-bottom: 1px solid var(--parchment-border);
  color: var(--sepia-text);
}
.input-parchment::placeholder {
  color: var(--parchment-border);
}
.input-parchment:focus {
  border-bottom-color: var(--sepia-muted);
  outline: none;
}
```

### 5.4 Seamless Photo-to-Liquid Bar Transition (`SpiritCard`)
- **Edge-to-Edge Bottle Photo Showcase**: The bottle photograph attaches directly to the signature animated liquid shimmer ribbon with zero white gap line (`border-b` on the photo container is eliminated).
- **Subtle Lower Divider**: The liquid bar is bounded at the bottom with `border-b border-[var(--parchment-border)]/50` to separate cleanly from card text.

### 5.5 Selection & Multi-Delete Standard (Light-OS Standard)
- **Unselected Items**: Softly dimmed to `opacity-40 scale-[0.98]` (no dirty black overlays).
- **Selected Items**: 100% crystal clear (`opacity-100 scale-[1.02]`) with Warm Light Honey Oak border (`border-[var(--wood-selection)] ring-2 ring-[var(--wood-selection)]/45 shadow-[0_0_25px_rgba(179,137,93,0.3)]`) and ivory checkmark badge.
- **Prominent Action Buttons**: High-contrast red delete action button (`bg-red-600 hover:bg-red-700 text-white font-bold`) and ivory done button (`[✕ Fertig]`).
- **Header Transformation**: Top search bar automatically transforms into a selection mode status badge during active selection.

### 5.6 Content-Aligned 64px Desktop FABs
- **Ergonomic Sizing**: Large `w-16 h-16` circular action triggers with `size={28}` icons for comfortable desktop pointer interaction.
- **Outer Grid Anchorage**: Anchored directly outside the `max-w-6xl` content column (`right-4 xl:-right-10 2xl:-right-16` / `left-4 xl:-left-10 2xl:-left-16`), keeping CTAs perpetually accessible while maximizing reading canvas width.

### 5.7 Clover Green Header Banners & Card Accents
- **Journal Cards**: Compact `px-4 py-2.5 sm:py-3` banner in Deep Clover Green (`bg-[var(--wood-dark)]`) with prominent ivory title (`text-lg sm:text-xl font-bold text-[var(--parchment-bg)]`) and tight subtitle spacing (`mt-0.5`).
- **Card Footers (`SpiritCard`)**: Grounded with solid Clover Green status bar (`bg-[var(--wood-dark)] text-[var(--parchment-bg)]`) for regional provenance and date stamps.

### 5.8 Screen-Stable Page Actions Dropdown (`PageActionsDropdown`)
- **Discrete Action Trigger (`w-9 h-9`)**: Styled in warm chamois parchment (`bg-[var(--pub-bg-panel)] border-[var(--forest-green)]/35 text-[var(--forest-green)]`) with an intuitive Three-Dots (`MoreHorizontal` `•••`) icon and smooth active scale animation.
- **Pixel-Perfect Alignment**: Harmonized across Bookshelf, Journal Landing, and Detail Ledger views to eliminate visual jumping during navigation transitions.
- **Contextual Actions**: Centralizes bulk selection, single note/journal export (`.json`), file import, and destructive removal without visual clutter (distinct from app settings in the Profile tab).

### 5.9 Responsive Grid System & Photo Treatments
- **Smartphone Grid (`< 640px`)**: Strictly enforces **2 items per row** (`grid-cols-2`) with compact gaps (`gap-3`) for dense archival browsing.
- **Desktop Grid (`>= 1024px`)**: Capped at **4 columns** (`lg:grid-cols-4`) perfectly flush with the top AppHeader logo and user boundaries.
- **Subtle Image Vignette**: Replaced heavy dark shadows with an ultra-subtle, airy gradient (`from-black/20 to-transparent`, `h-5 sm:h-6`) preserving pristine glass clarity.

### 5.10 Glencairn Single-Mesh 3D Inset Logo
- **Crystal Wall Inset**: Scale factor `0.905` creating an authentic ~8px optical light gap between amber liquid and ivory glass contours.
- **Pure Vector Compliance**: 100% comment-free XML markup with explicit `width="512" height="512"` and standard XML prolog.

### 5.11 Tactile Open-Book & Hardcover Journal Cards (`JournalsOverview`)
- **Open-Book Spread (`JournalManuscriptCard`)**: Left cover page in the user's chosen spine palette (`getSpinePalette` / `--spine-*`) with full-bleed cover artwork or circular `<BookOpen />` emblem, centered book spine/fold with subtle brass ornament and soft gutter shadows, and right parchment manuscript page (`font-editorial` title + italic description, desktop hover circular `[✏️]`/`[🗑️]` actions hidden on touch, recent tastings & top-3 drams ledger, and grounded footer with note count, region count, and brass average-score pill).
- **Hardcover Bookshelf (`JournalBookshelfView`)**: Matching vertical hardcover book with left spine ornament, peeking neutral page block on the right, flush editorial title segment, and grounded footer.

### 5.12 Bottle Showcase Standards (`SpiritCard`, `NoteGridView` & `NoteListItem`)
- **Responsive Card Grid (`NoteGridView`)**: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` providing an expansive, legible 3-column desktop and single/dual column mobile/tablet browsing experience.
- **Generous Bottle Showcase Canvas (`SpiritCard`)**:
  - *Edge-to-Edge Bottle Display*: Full-width canvas with `aspect-[4/5] sm:aspect-[3/4]` and `object-contain`, ensuring uncropped bottle silhouettes with prominent Sommelier score badges.
  - *Structured Editorial Body*: 6 distinct data rows with 8 active flavor category chips, tasting quote snippet, and grounded star rating/date footer.
### 5.13 Twin Dropdowns & Rating Segmented Controls (`NoteSortDropdown` & `NoteFilterDropdown`)
- **Twin Header Dropdowns**: Compact 36px buttons (`h-9 min-h-[36px] px-2.5 sm:px-3 text-xs`) positioned left-aligned on the ledger header, styled with chamois parchment (`bg-[var(--pub-bg-panel)] border-[var(--forest-green)]/35 text-[var(--forest-green)]`).
- **Rating Segmented Bar**: 4-column connected toggle pill bar (`[ Alle ] [ 80+ ] [ 85+ ] [ 90+ ]`) styled in `bg-[var(--pub-bg)]` with active Clover Green fill (`bg-[var(--forest-green)] text-white shadow-xs font-bold`) and high-contrast ink labels.
- **Minimalist Overview Header**: Low-profile, single-row toolbar layout with subtle journal subtitle lockup placed directly beneath the Clover Glow divider.

### 5.14 The 3 Button Archetypes Standard (Mandatory Interaction Design)

To prevent visual inconsistencies and maintain a crystal-clear distinction between interactive actions and passive decorations, all buttons and interactive elements across Aqua Vitaeum strictly conform to one of three archetypes:

```mermaid
graph TD
    A["Button & Element Categorization"] --> B["<b>Typ 1: Primäre Interaktion & Aktive Toggles</b><br/><i>Sattes Grün / Bernsteingold mit REINWEISSEM Icon & Text</i>"]
    A --> C["<b>Typ 2: Sekundäre Buttons & Utilities</b><br/><i>Pergament/Panel mit Sepia-Tinte & subtilem Hover</i>"]
    A --> D["<b>Typ 3: Dekorative Badges & Begleit-Icons</b><br/><i>REIN PASSIV & pointer-events-none (KEIN Button!)</i>"]
```

| Archetyp | Funktion & Verwendung | Token- & Styling-Regel | Beispiele in Aqua Vitaeum |
| :--- | :--- | :--- | :--- |
| **Typ 1: Primäre Interaktions-Buttons & Aktive Toggles** | Hauptaktionen, primäre CTAs und **aktive Toggle-Zustände**. | **Fläche:** Sattes Irish Wood Green (`bg-[var(--wood-selection)]` / `bg-[var(--wood-dark)] hover:bg-[var(--wood-accent)]`) bzw. für Cover-Highlights Bernsteingold (`bg-[var(--brass-accent)]`).<br>**Text & Icons:** **Immer reinweiß** (`text-white` / `text-[var(--fab-text)]`). Keine grünen oder gedämpften Icons auf satter Fläche!<br>**Feedback:** `shadow-xs`, `active:scale-95`. | • `[ 📖 Katalog ]` (`FlavorTagSelector`)<br>• `[ + Aroma ]` (`FlavorTagSelector`)<br>• `[ ✨ Flasche analysieren ]` (Foto-Header & Toolbar)<br>• Aktiver Thumbnail-Stern (`bg-[var(--brass-accent)] text-white`)<br>• Aktive Toggles (Sprache `[DE]`, `[Moon]`, Layouts)<br>• Speichern/Übernehmen in Modals (`ConfirmDialog`, `CustomFlavorModal`, `SpiritScanModal`) |
| **Typ 2: Sekundäre Buttons, Inaktive Toggles & Utilities** | Neutrale Werkzeuge, sekundäre Auslöser, Abbrechen/Schließen und inaktive Toggle-Zustände. Destruktive Buttons (Löschen) sind im Ruhezustand neutral und warnen bei Hover rot. | **Fläche:** Pergament / Pub-Panel (`bg-[var(--pub-bg-panel)]` oder `bg-[var(--pub-bg-alt)]/60`).<br>**Rand:** Dezenter Pergamentrand (`border-[var(--parchment-border)]`).<br>**Text & Icons:** Warmes Sepia (`text-[var(--sepia-text)]` bzw. `text-[var(--sepia-muted)]`).<br>**Feedback:** `hover:bg-[var(--pub-bg-alt)] hover:text-[var(--foreground)] active:scale-95`. | • Inaktiver Thumbnail-Stern (`text-[var(--sepia-muted)] hover:border-[var(--brass-accent)]`)<br>• Foto-Aktionen: `Kamera`, `Upload` im Leer-Zustand<br>• `Abbrechen` / `Zurück` in Modals<br>• Inaktive Toggles (z.B. inaktive Sprache `EN` oder inaktives `Sun`)<br>• Mülleimer `[ 🗑️ ]` (hover rot) |
| **Typ 3: Dekorative Badges & Begleit-Icons (PASSIV)** | Rein optische Begleiter neben Textzeilen (wie links im Profil) oder statische Info-Badges. | **Fläche & Text:** Zarte Tönung (`bg-[var(--forest-green)]/10 text-[var(--forest-green)] border border-[var(--forest-green)]/30`).<br>⚠️ **STRIKTES VERBOT:** Dies sind **keine klickbaren Buttons** (`pointer-events-none`). Kein interaktiver Button darf als Klickfläche diesen blassen Badge-Look tragen! | • Linke Zeilen-Icons in Einstellungen/Profil (`Globe`, `Moon`, `Bookshelf`, `HardDrive`)<br>• Statische Status-Badges ("Aktiv", "Synchronisiert") |

### 5.15 Metadata Cleanliness & Atomicity Standard
1. **Keine Schrägstriche ("/") in Labels**: UI-Felder und Metadaten trennen Entitäten sauber atomar:
   - `Brennerei` (Hersteller/Distillery)
   - `Abfüller` (Unabhängiger Abfüller/Bottler)
   - `Region` (Terroir/Herkunft)
   - `Fass-Nr.` (Cask / Batch Number)
   - `Cask Finish` (Fassveredelung)
2. **Silent Background Synchronization**: Bei schnellen Benutzerinteraktionen (z.B. Thumbnail-Cover-Stern) wird die Aktualisierung im Hintergrund synchronisiert (`isSilent`), ohne dass die Verkostungskarte neu ungemountet wird oder flackert.

### 5.16 Mobile Touch Ergonomics & Slider Scroll Disambiguation (`LiquidColourSlider` & `SommelierScoreSlider`)
1. **Synchronized Balanced Tube Dimensions (100% Identical Visual Weight)**:
   - Beide Röhren (`LiquidColourSlider` & `SommelierScoreSlider`) besitzen exakt die gleiche, ausgewogene Dicke von **14px auf Mobile / 16px auf Desktop** (`h-3.5 sm:h-4`).
   - Dies stellt sicher, dass das 21-stufige Farbspektrum des Whiskys leuchtstark und glasklar erkennbar ist, ohne klobig oder überdimensioniert zu wirken.
   - Der Thumb-Knopf ist harmonisch auf 24–26px (`w-6 h-6 sm:w-6.5 sm:h-6.5`) skaliert mit einer 14–16px Kern-Farblinse.
2. **Scroll-Disambiguation gegen versehentliche Manipulation**:
   - **`touch-pan-y` statt `touch-none`**: Ermöglicht dem mobilen Browser ungehindertes vertikales Scrollen über der gesamten Slider-Breite.
   - **Gesten-Unterscheidung**: Bei Touch-Berührung wird der Wert nicht sofort auf `pointerdown` verändert.
     - Wenn die Geste vertikal verläuft (`deltaY > 6px && deltaY > deltaX`), scrollt die Seite butterweich weiter und der Slider bricht die Touch-Erfassung ab.
     - Nur bei bewusster horizontaler Wischbewegung (`deltaX > 6px && deltaX > deltaY`) oder gezieltem Tippen (`pointerup` ohne Bewegung) wird der Wert angepasst.

### 5.17 Dark-Mode Transition Synchronization & Mobile System Safe-Area Standard
1. **Targeted Scroll Transitions (0ms Theme Switch Sync)**:
   - Header (`#app-header`) und Bottom-Navigation (`MobileBottomNav`) animieren auf Scroll ausschließlich `transform` und `opacity` (`transition-[transform,opacity] duration-300 ease-in-out`).
   - Bei einem Theme-Wechsel (Hell ↔ Dunkel) interpolieren Hintergrundfarben und Ränder nicht asynchron, sondern wechseln absolut simultan (0 ms Verzögerung) über alle Flächen hinweg.
2. **Mobile OS Color Scheme & Gesture Bar Integration**:
   - `color-scheme: light` in `:root` und `color-scheme: dark` in `[data-theme="pub-dark"]` garantieren, dass die native System-Navigationsleiste (Wischbalken am Smartphone) im Dunkelmodus automatisch auf schwarzen Hintergrund mit hellem Indikator umstellt.
   - `viewport` definiert Media-Query-gestützte `themeColor`-Werte (`#ECE5D8` für Hellmodus, `#0D1115` für Dunkelmodus).
   - `MobileBottomNav` erstreckt sich mit `h-[calc(4rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px))]` nahtlos über die gesamte untere Safe-Area bis an die Gehäusekante.

### 5.18 Native OS History & Gesture Navigation Standard (Android Pixel & iOS)
1. **OS-Level Edge Swipe Integration**:
   - Moderne mobile Betriebssysteme (Google Pixel/Android Gesten-Navigation, iOS Safari/PWA Edge-Swipe) fangen Wischgesten am Bildschirmrand auf Betriebssystemebene ab und rufen `window.history.back()` auf.
   - Aqua Vitaeum verzichtet vollständig auf fehleranfällige manuelle DOM-Touch-Listener (`touchstart`/`touchend` Wischkoordinaten).
   - Stattdessen synchronisiert [`useHistoryNavigation`](file:///C:/dev/workspace/aquavitaeum/src/hooks/useHistoryNavigation.ts) alle Ansichtswechsel bidirektional mit der HTML5 History & PopState API.
2. **Breadcrumb-Hierarchie (Ergonomie wie native Apps z. B. WhatsApp)**:
   - **Bücherregal (`overview`)**: Startseite / Root der App. Eine native Zurück-Geste auf dieser Ebene schließt/minimiert die App wie vom Betriebssystem vorgesehen.
   - **Journal-Übersicht (`journal-landing`)**: Eine Zurück-Geste kehrt zum Bücherregal zurück.
   - **Flaschen-Detailkarte (`journal-detail`)**: Eine Zurück-Geste kehrt zur Flaschenübersicht des aktuellen Notizbuchs zurück.
   - **Aromakatalog (`aromas`)**: Eigenständige Hauptansicht im 3-Tab-Navigationssystem (`Notizbücher | Aromakatalog | Profil`).
   - **Profil (`profile`)**: Eine Zurück-Geste kehrt zur zuvor geöffneten Ansicht zurück.
3. **Synchronisierte Steuerelemente**:
   - Sowohl die native Betriebssystem-Wischgeste als auch die In-App Zurück-Buttons (Desktop FABs und `MobileBottomNav` Tabs) nutzen dieselbe `navigateBack()` Methode und halten den History-Stack absolut konsistent.

### 5.19 Standalone Aroma Catalog & Atomic 1-Word Taxonomy (`AromaCatalogView` & `spirit-flavor-taxonomy.ts`)
1. **Strict Separation of Concerns (Search & Pick vs. Manage)**:
   - **In der Verkostungsnotiz (`FlavorTagSelector`, `SensoryCompassDrawer`, `SpotlightFlavorSearch`)**: Reine Auswahl- und Suchoberfläche (*Pure Search & Pick*) ohne ablenkende Erstellungs- oder Lösch-Buttons.
   - **Im eigenständigen Aromakatalog (`AromaCatalogView`)**: Zentrale Verwaltung aller Aromen über die Hauptnavigation (`Aromakatalog` mit maßgeschneidertem `AromaIcon`).
2. **Atomare 1-Wort-Basis-Aromen**:
   - Alle Standard-Aromen der 9 Kategorien sind auf prägnante, eigenständige 1-Wort-Begriffe reduziert (`Torf`/`Peat`, `Rauch`/`Smoke`, `Zitrone`/`Lemon`, `Apfel`/`Apple`, `Salz`/`Salt`, `Eiche`/`Oak`, `Honig`/`Honey`, `Malz`/`Malz`, etc.).
   - Zusammengesetzte Begriffe (`Peat Smoke`, `Green Apple`, `Lemon Peel`, `Sea Salt`) bleiben in `aliases[]` hinterlegt, sodass bestehende Verkostungsnotizen und die Volltextsuche zu 100 % abwärtskompatibel bleiben.
3. **Einheitliche Bearbeitung & Optionale Katalog-Beschreibung**:
   - Alle Aromen im Katalog (Standard- und Nutzer-Aromen) erscheinen in einer ruhigen, einheitlichen Zeilenstruktur mit freistehendem Emoji (`text-lg`, oder bündig ohne Icon bei `Kein Icon`), Namen (`text-sm`), Farb-Badge sowie Stift-Aktion.
   - Jedes Aroma unterstützt ein optionales Feld `description?: string` (*Beschreibung*), das exklusiv im Aromakatalog unterhalb des Namens angezeigt wird, während Verkostungskarten und Aromen-Chips kompakt bleiben.

### 5.20 3-Zone Mobile-First Button Layout & Concise Copy Standard (No AI Slop)
1. **3-Zonen-Regel für Icon vs. Text (Google Material 3 & Apple HIG Mobile-First)**:
   - **Zone 1 — Toolbars, Header & Settings-Aktionsgruppen (`Icon-Only`)**: Wenn 2 oder mehr Werkzeug-Aktionen nebeneinander stehen (`[...]`, `[▽]` Filter, `[✕]` Auswahlmodus beenden, `[🔄][✏️][🗑️]` in den Profil-Einstellungen), sind sie strikt quadratische **Icon-Only**-Buttons (`w-9 h-9` in Toolbars, `w-10 h-10` in Einstellungszeilen) mit `title` und `aria-label`.
   - **Zone 2 — Modal-Footer, Segmented Tabs & Formular-Aktionen (`Text-Only`)**: Dialog-Footer (`Abbrechen`, `Speichern`, `Erstellen`, `Löschen`, `Übernehmen`, `Fertig`) sowie mehrteilige Modal-Tab-Leisten (`Aroma | Kategorie | Unterkategorie`, `Nase | Geschmack`) sind **Text-Only** ohne dekorative Icons.
   - **Zone 3 — Sortier-Dropdowns & Hero-CTAs**: Sortier-Dropdowns zeigen das aktive Kriterium ausgeschrieben mit Chevron (`[Zuletzt bearbeitet ▾]` / `[Zuletzt verkostet ▾]`).
2. **Prägnante UI-Texte & Verbot redundanter Zusätze (Anti-Slop Rule)**:
   - **Keine Kontext-Wiederholung in Buttons**: Wenn der Kontext durch Modal-Titel oder Tab bereits gesetzt ist, lautet der Button **`Speichern`**, **`Erstellen`**, **`Löschen`** oder **`Übernehmen`** (niemals `Aroma speichern`, `Kategorie speichern`, `Unterkategorie speichern`, `Journal erstellen` im Modal-Footer, `Ja, Notiz löschen` oder `In Notiz übernehmen`).
   - **Keine Klammer-Zusätze ohne Informationsgewinn**: Redundante Klammern wie `Allgemein (Ohne)`, `Beschreibung (optional)`, `Cover-Foto (optional)`, `Buchfarbe (Einband)` oder `Füllmenge (ml)` sind verboten. Stattdessen werden kurze, präzise 1-Wort-Begriffe verwendet (`Allgemein`, `Beschreibung`, `Cover-Foto`, `Buchfarbe`, `Füllmenge`, `Name`, `Farbe`, `Icon`, `Kategorie`, `Unterkategorie`, `Vorschau`).

---

## 🍷 6. Instinctive Sensory Flavor Palette (SWRI Taxonomy)

Aqua Vitaeum maps flavor descriptors to human-instinctive colors based on natural cognitive associations:

| Dimension | Canonical Hex | Color Name | Sensory Association |
| :--- | :--- | :--- | :--- |
| **Peaty** | `#E65100` | Flame Ember | Peat smoke, campfire, kiln peat. |
| **Fruity** | `#D81B60` | Berry Crimson | Fresh orchards, berries, stone fruits. |
| **Floral** | `#8E24AA` | Lavender Violet | Heather, rosewater, blossoms. |
| **Spicy** | `#F57C00` | Warm Spice Amber | Cinnamon, clove, nutmeg, black pepper. |
| **Cereal** | `#C59B27` | Golden Malt | Barley, porridge, toasted oats. |
| **Woody** | `#6D4C41` | Toasted Oak | Virgin oak, cedarwood, cedar resin. |
| **Winey** | `#880E4F` | Sherry Burgundy | Oloroso, PX cask, port, dark raisins. |
| **Chocolate** | `#3E2723` | Dark Cocoa | Roasted cocoa nibs, espresso, fudge. |
| **Feinty** | `#00796B` | Waxen Teal | Beeswax, leather, tobacco pouch. |
| **Sulphury** | `#558B2F` | Mineral Olive | Gunpowder, matches, struck flint. |
| **Nutty** | `#795548` | Walnut Brown | Roasted hazelnut, almond, marzipan. |

---

## 🛡️ 7. Accessibility & Color Contrast Standards

All text color combinations are calibrated against **WCAG 2.2 Level AAA / AA**:

| Foreground Surface | Background Surface | Contrast Ratio | Rating |
| :--- | :--- | :--- | :--- |
| `--foreground` (`#2B1E14`) | `--pub-bg` (`#ECE5D8`) | **13.5 : 1** | Triple-A (AAA) |
| `--sepia-text` (`#2B1E14`) | `--parchment-bg` (`#F5EFE1`) | **14.2 : 1** | Triple-A (AAA) |
| `--sepia-muted` (`#6D5949`) | `--parchment-bg` (`#F5EFE1`) | **5.4 : 1** | Double-A (AA) |
| `--fab-text` (`#FDFBF7`) | `--fab-bg` (`#2E945D`) | **5.4 : 1** | Double-A (AA+) |
| `--parchment-bg` (`#F5EFE1`) | `--wood-selection` (`#2E945D`) | **4.6 : 1** | Double-A (AA) |
| *Pub-Dark* `--sepia-text` (`#F5EFE1`) | *Pub-Dark* `--parchment-bg` (`#141A21`) | **14.5 : 1** | Triple-A (AAA) |
| *Pub-Dark* `--sepia-muted` (`#8D9BA6`) | *Pub-Dark* `--parchment-bg` (`#141A21`) | **5.8 : 1** | Double-A (AA) |
| *Pub-Dark* `--fab-text` (`#FDFBF7`) | *Pub-Dark* `--fab-bg` (`#2E945D`) | **5.4 : 1** | Double-A (AA+) |

---

## 🚫 8. Implementation Rules for Contributors & AI Agents

1. **NEVER use raw hex codes** in component markup (e.g. `bg-[#C59B27]` is strictly prohibited).
2. **Always reference CSS custom properties** via Tailwind arbitrary token syntax: `bg-[var(--brass-accent)]` or `bg-[var(--wood-selection)]`.
3. **Use compound utility classes** (`.btn-fab`, `.card-toggle`, `.input-parchment`, `.parchment`) whenever applicable.
4. **Data-driven exceptions**: Flavor taxonomy colors (`spirit-flavor-taxonomy.ts`) and dynamic spirit color variables (`colourHex`) are data entities and may remain as dynamic values.
