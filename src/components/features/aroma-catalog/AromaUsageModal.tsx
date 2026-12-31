'use client';

import { BookOpen, ArrowUpRight } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { ModalShell } from '@/components/ui/ModalShell';
import type { InspectorTarget, SpiritAromaMatch } from './aroma-catalog.types';

interface AromaUsageModalProps {
  target: InspectorTarget | null;
  onClose: () => void;
  onNavigateToSpirit?: (spiritId: string, journalId: string) => void;
}

export function AromaUsageModal({
  target,
  onClose,
  onNavigateToSpirit,
}: AromaUsageModalProps) {
  const { t } = useLanguage();

  const renderMatchContent = ({ spirit, journalName, inNose, inTaste }: SpiritAromaMatch) => (
    <>
      <div className="min-w-0 flex-1">
        <div className="font-display font-bold text-sm text-[var(--sepia-text)] group-hover:text-[var(--wood-selection)] truncate flex items-center gap-1.5">
          <span className="truncate">
            {spirit.name || spirit.distillery || 'Unbenannte Abfüllung'}
          </span>
          {onNavigateToSpirit && (
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          )}
        </div>
        <div className="text-xs text-[var(--sepia-muted)] font-body flex items-center gap-2 mt-0.5">
          <span className="inline-flex items-center gap-1 truncate">
            <BookOpen className="w-3 h-3 shrink-0" />
            {journalName}
          </span>
          {spirit.rating100 > 0 && (
            <span className="font-mono font-bold text-[var(--brass-accent)]">
              · {spirit.rating100}/100
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {inNose && (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-body font-bold bg-[var(--sensory-nose)]/15 text-[var(--sensory-nose)] border border-[var(--sensory-nose)]/30">
            {t('inNose')}
          </span>
        )}
        {inTaste && (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-body font-bold bg-[var(--sensory-taste)]/15 text-[var(--sensory-taste)] border border-[var(--sensory-taste)]/30">
            {t('inTaste')}
          </span>
        )}
      </div>
    </>
  );

  return (
    <ModalShell
      isOpen={Boolean(target)}
      onClose={onClose}
      title={target?.name ?? ''}
      subtitle={target ? `${t('spiritsWithAromaTitle')} (${target.matches.length})` : undefined}
      headerIcon={
        <span className="text-xl" aria-hidden="true">
          {target?.emoji || '🥃'}
        </span>
      }
      closeLabel={t('close')}
      maxWidthClassName="max-w-lg"
      panelClassName="max-h-[80vh]"
      zIndexClassName="z-[1050]"
    >
      <div className="p-4 overflow-y-auto flex flex-col gap-2.5">
        {target?.matches.map((match) =>
          onNavigateToSpirit ? (
            <button
              key={match.spirit.id}
              type="button"
              onClick={() => {
                onClose();
                onNavigateToSpirit(match.spirit.id, match.spirit.journalId);
              }}
              className="w-full text-left p-3 rounded-xl border border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] hover:border-[var(--wood-selection)] flex items-center justify-between gap-3 transition-all cursor-pointer group"
            >
              {renderMatchContent(match)}
            </button>
          ) : (
            <div
              key={match.spirit.id}
              className="p-3 rounded-xl border border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] flex items-center justify-between gap-3"
            >
              {renderMatchContent(match)}
            </div>
          )
        )}
      </div>
    </ModalShell>
  );
}
