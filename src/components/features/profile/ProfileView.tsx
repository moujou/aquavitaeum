'use client';

import { useState, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useGoogleDriveSync } from '@/hooks/useGoogleDriveSync';
import { LanguageToggle } from '@/components/ui/LanguageToggle';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { LayoutToggle } from '@/components/ui/LayoutToggle';
import { JournalLayoutToggle } from '@/components/ui/JournalLayoutToggle';
import { GoogleDriveSyncSection } from '@/components/features/profile/GoogleDriveSyncSection';
import { AiAssistantSettingsSection } from '@/components/features/profile/AiAssistantSettingsSection';
import { IosInstallGuideModal } from '@/components/features/pwa/IosInstallGuideModal';
import { User, Globe, Moon, LayoutGrid, BookOpen, Book, ShieldCheck, Smartphone } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OverviewLayout, JournalShelfLayout } from '@/hooks/useLayoutPreference';

interface ProfileViewProps {
  layout: OverviewLayout;
  onLayoutChange: (l: OverviewLayout) => void;
  journalLayout?: JournalShelfLayout;
  onJournalLayoutChange?: (l: JournalShelfLayout) => void;
  className?: string;
}

export function ProfileView({
  layout,
  onLayoutChange,
  journalLayout = 'manuscript',
  onJournalLayoutChange,
  className,
}: ProfileViewProps) {
  const { t, language } = useLanguage();
  const { isConnected, userProfile, sessionExpiresAt } = useGoogleDriveSync();
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Calmly refresh the remaining Google Drive session minutes every 30s while connected
  useEffect(() => {
    if (!isConnected || !sessionExpiresAt) return;
    const syncTick = setTimeout(() => setNowMs(Date.now()), 0);
    const interval = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      clearTimeout(syncTick);
      clearInterval(interval);
    };
  }, [isConnected, sessionExpiresAt]);

  const remainingMinutes =
    isConnected && sessionExpiresAt
      ? Math.max(1, Math.ceil((sessionExpiresAt - nowMs) / 60_000))
      : null;

  const activePhotoUrl =
    isConnected && userProfile?.photoUrl && userProfile.photoUrl !== failedAvatarUrl
      ? userProfile.photoUrl
      : null;
  const displayName = isConnected && userProfile?.displayName ? userProfile.displayName : t('profileTab');

  return (
    <div
      className={cn(
        'w-full max-w-xl sm:max-w-2xl md:max-w-3xl mx-auto flex flex-col justify-center items-center px-3 sm:px-6 py-6 my-auto min-h-[380px] animate-fade-in',
        className
      )}
    >
      {/* Main Profile Card Container */}
      <div className="w-full rounded-2xl border border-[var(--parchment-border)] bg-[var(--parchment-bg)] p-4 sm:p-8 md:p-10 text-center shadow-[0_10px_32px_-4px_rgba(35,20,8,0.13),0_2px_8px_rgba(35,115,71,0.08)] relative overflow-hidden">
        {/* Subtle Ambient Glow (Hidden in dark mode to avoid foggy green halos) */}
        <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-[var(--forest-green)]/10 dark:hidden blur-3xl pointer-events-none" />

        {/* Circular Avatar (Google Drive photo while actively connected; default icon when local/offline) */}
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-[var(--forest-green)]/40 flex items-center justify-center bg-[var(--forest-green)]/10 mx-auto mb-4 shadow-xs text-[var(--forest-green)] relative z-10 overflow-hidden">
          {activePhotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activePhotoUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setFailedAvatarUrl(activePhotoUrl)}
              className="w-full h-full object-cover"
            />
          ) : (
            <User size={38} className="sm:size-[44px] stroke-[1.5]" />
          )}
        </div>

        {/* Profile Name (Google display name while actively connected; "Du" / "You" when local) */}
        <h2
          className={cn(
            'font-display text-xl sm:text-2xl font-bold text-[var(--foreground)] tracking-wide relative z-10 truncate px-2',
            remainingMinutes !== null ? 'mb-1' : 'mb-6'
          )}
        >
          {displayName}
        </h2>

        {/* Calm, italic session-remaining subtitle directly below the name while connected */}
        {remainingMinutes !== null && (
          <p
            title={
              language === 'DE'
                ? 'Aus Datenschutzgründen bleibt deine Google-Sitzung nur ~60 Min. im Arbeitsspeicher aktiv. Danach einfach erneut verbinden.'
                : 'For privacy, your Google session stays in memory only (~60 min). Simply reconnect afterwards.'
            }
            className="font-body text-xs italic text-[var(--sepia-muted)] mb-6 relative z-10 cursor-help inline-flex items-center gap-1.5"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--forest-green)] shrink-0" aria-hidden="true" />
            <span>
              {language === 'DE'
                ? `Google Drive aktiv · noch ~${remainingMinutes} Min.`
                : `Google Drive active · ~${remainingMinutes} min left`}
            </span>
          </p>
        )}

        {/* Settings Box */}
        <div className="w-full bg-[var(--pub-bg-panel)] border border-[var(--forest-green)]/20 rounded-xl divide-y divide-[var(--parchment-divider)] text-left overflow-hidden shadow-xs relative z-10">
          {/* Row 1: Language */}
          <div className="flex items-center justify-between gap-3 p-3.5 sm:p-5 hover:bg-black/[0.02] transition-colors">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 pr-2">
              <div className="w-9 h-9 rounded-lg bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 flex items-center justify-center text-[var(--forest-green)] shrink-0">
                <Globe size={18} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-semibold text-[var(--foreground)] truncate">
                  {t('profileLanguage')}
                </p>
                <p className="font-body text-xs text-[var(--sepia-muted)] mt-0.5 truncate">
                  Sprache / Language
                </p>
              </div>
            </div>
            <LanguageToggle className="shrink-0" />
          </div>

          {/* Row 2: Theme / Appearance */}
          <div className="flex items-center justify-between gap-3 p-3.5 sm:p-5 hover:bg-black/[0.02] transition-colors">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 pr-2">
              <div className="w-9 h-9 rounded-lg bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 flex items-center justify-center text-[var(--forest-green)] shrink-0">
                <Moon size={18} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-semibold text-[var(--foreground)] truncate">
                  {t('themeAppearance')}
                </p>
                <p className="font-body text-xs text-[var(--sepia-muted)] mt-0.5 truncate">
                  {t('themeAppearanceDesc')}
                </p>
              </div>
            </div>
            <ThemeToggle className="shrink-0" />
          </div>

          {/* Row 3: Journals Shelf Layout (Manuskript vs Bücherregal) */}
          <div className="flex items-center justify-between gap-3 p-3.5 sm:p-5 hover:bg-black/[0.02] transition-colors">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 pr-2">
              <div className="w-9 h-9 rounded-lg bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 flex items-center justify-center text-[var(--forest-green)] shrink-0">
                {journalLayout === 'bookshelf' ? <Book size={18} /> : <BookOpen size={18} />}
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-semibold text-[var(--foreground)] truncate">
                  {t('journalLayout')}
                </p>
                <p className="font-body text-xs text-[var(--sepia-muted)] mt-0.5 truncate">
                  {t('journalLayoutDesc')}
                </p>
              </div>
            </div>
            {onJournalLayoutChange && (
              <JournalLayoutToggle value={journalLayout} onChange={onJournalLayoutChange} className="shrink-0" />
            )}
          </div>

          {/* Row 3: Tasting Cards Overview Layout */}
          <div className="flex items-center justify-between gap-3 p-3.5 sm:p-5 hover:bg-black/[0.02] transition-colors">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 pr-2">
              <div className="w-9 h-9 rounded-lg bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 flex items-center justify-center text-[var(--forest-green)] shrink-0">
                <LayoutGrid size={18} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-semibold text-[var(--foreground)] truncate">
                  {t('overviewLayout')}
                </p>
                <p className="font-body text-xs text-[var(--sepia-muted)] mt-0.5 truncate">
                  {t('overviewLayoutDesc')}
                </p>
              </div>
            </div>
            <LayoutToggle value={layout} onChange={onLayoutChange} className="shrink-0" />
          </div>

          {/* Row 4: Google Drive Cloud Sync & Backup */}
          <GoogleDriveSyncSection />

          {/* Row 5: Cask & Spirit AI Assistant Settings */}
          <AiAssistantSettingsSection />

          {/* Row 6: Install App on Home Screen (PWA Guide) */}
          <div className="flex items-center justify-between gap-3 p-3.5 sm:p-5 hover:bg-black/[0.02] transition-colors">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0 pr-2">
              <div className="w-9 h-9 rounded-lg bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 flex items-center justify-center text-[var(--forest-green)] shrink-0">
                <Smartphone size={18} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-semibold text-[var(--foreground)] truncate">
                  {language === 'DE' ? 'App auf Homescreen installieren' : 'Install on Home Screen'}
                </p>
                <p className="font-body text-xs text-[var(--sepia-muted)] mt-0.5 truncate">
                  {language === 'DE' ? 'PWA-Anleitung für iPhone, Android & Desktop' : 'PWA Guide for iPhone, Android & Desktop'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsInstallModalOpen(true)}
              className="px-3.5 py-1.5 rounded-lg border border-[var(--parchment-border)] bg-[var(--pub-bg-alt)] hover:bg-black/5 text-[var(--sepia-text)] font-semibold text-xs transition-all cursor-pointer active:scale-95 shrink-0 shadow-2xs"
            >
              {language === 'DE' ? 'Anleitung' : 'Guide'}
            </button>
          </div>

          {/* Privacy Guarantee Banner: Always at the very bottom of Profile settings */}
          <div className="p-3.5 sm:p-4 bg-[var(--forest-green)]/10 flex items-start gap-2.5 text-xs text-[var(--sepia-text)] leading-relaxed">
            <ShieldCheck size={17} className="text-[var(--forest-green)] shrink-0 mt-0.5" />
            <span>{t('privacyNoteGoogle')}</span>
          </div>
        </div>

        {/* Discrete App Version Footer */}
        <p className="font-mono text-[11px] sm:text-xs text-[var(--sepia-muted)]/60 tracking-wider mt-6 relative z-10 select-none">
          Aqua Vitaeum · Beta v0.1.0
        </p>
      </div>

      {/* PWA Install Guide Modal */}
      <IosInstallGuideModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
      />
    </div>
  );
}
