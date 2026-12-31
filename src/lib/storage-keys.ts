/**
 * Centralized localStorage & sessionStorage key registry.
 * Existing string values are preserved verbatim for backward compatibility with stored user data.
 */
export const STORAGE_KEYS = {
  // Preferences & UI state
  theme: 'av-theme',
  language: 'aquavitaeum_language_setting',
  legacyLanguage: 'aqua-vitaeum-language',
  welcomeCompleted: 'aqua-vitaeum-welcome-completed',
  noteLayout: 'aqua-vitaeum-note-layout',
  journalLayout: 'aqua-vitaeum-journal-layout',
  noteSort: 'aquavitaeum_note_sort',
  journalSort: 'aquavitaeum_journal_sort',

  // Session navigation state (sessionStorage)
  sessionStarted: 'aqua-vitaeum-session-started',
  activeView: 'aqua-vitaeum-active-view',
  activeJournalId: 'aqua-vitaeum-active-journal-id',
  activeSpiritId: 'aqua-vitaeum-active-spirit-id',

  // AI BYOK settings
  geminiApiKey: 'aqua_gemini_api_key',
  geminiModelPreference: 'aqua_gemini_model_preference',

  // Google Drive sync settings (tokens are NEVER stored here; legacy keys kept for cleanup only)
  googleClientId: 'aqua-vitaeum-google-client-id',
  googleSyncEnabled: 'aqua-vitaeum-google-sync-enabled',
  lastSyncTime: 'aqua-vitaeum-last-sync-time',
  legacyGoogleToken: 'aqua-vitaeum-google-token',
  legacyGoogleTokenExpires: 'aqua-vitaeum-google-token-expires-at',

  // Legacy localStorage mirrors for Dexie v5 migration
  tombstones: 'aqua-vitaeum-tombstones',
  customFlavors: 'aquavitaeum_custom_flavors',
  standardFlavorOverrides: 'aquavitaeum_standard_flavor_overrides',
  customCategories: 'aquavitaeum_custom_categories',
  customSubcategories: 'aquavitaeum_custom_subcategories',
  deletedDefaultSubcategories: 'aquavitaeum_deleted_default_subcategories',
} as const;
