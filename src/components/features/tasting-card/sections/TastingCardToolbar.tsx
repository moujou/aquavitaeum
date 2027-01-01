'use client';

import { Download, Trash2 } from 'lucide-react';
import { PageActionsDropdown, type DropdownActionItem } from '@/components/ui/PageActionsDropdown';
import { TranslationKey } from '@/lib/i18n/translations';

interface TastingCardToolbarProps {
  onExport: () => void;
  onRequestDelete?: () => void;
  language: 'EN' | 'DE';
  t: (key: TranslationKey) => string;
}

/**
 * Slim top action bar positioned outside the tasting note parchment,
 * matching the exact geometry, PageActionsDropdown, and clover-glow divider
 * of JournalsOverview, JournalLandingHeader, and AromaCategoryFilterBar.
 */
export function TastingCardToolbar({
  onExport,
  onRequestDelete,
  language,
  t,
}: TastingCardToolbarProps) {
  const items: DropdownActionItem[] = [
    {
      id: 'export-note',
      label: t('exportSingleNote'),
      icon: <Download size={16} />,
      onClick: onExport,
    },
    ...(onRequestDelete
      ? [
          {
            id: 'delete-note',
            label: t('deleteTastingNote'),
            icon: <Trash2 size={16} />,
            onClick: onRequestDelete,
            destructive: true,
          },
        ]
      : []),
  ];

  return (
    <div className="pb-1 w-full relative z-30">
      <div className="flex items-start justify-end gap-2 w-full min-h-[36px]">
        <div className="flex items-center gap-1.5 shrink-0">
          <PageActionsDropdown
            title={language === 'DE' ? 'Aktionen' : 'Actions'}
            items={items}
          />
        </div>
      </div>

      {/* Specular Clover Green Gradient Divider matching other view headers */}
      <div className="divider-clover-glow mt-1.5 mb-2.5" />
    </div>
  );
}
