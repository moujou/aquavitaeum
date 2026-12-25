'use client';

import { Clock, Layers, Star, ArrowDownAZ, ArrowUpZA } from 'lucide-react';
import type { JournalSortOption } from '@/types/spirit.types';
import { useLanguage } from '@/context/LanguageContext';
import { SortDropdown, type SortOptionItem } from '@/components/ui/SortDropdown';

export interface SortDropdownProps {
  value: JournalSortOption;
  onChange: (value: JournalSortOption) => void;
  className?: string;
}

export function JournalSortDropdown({ value, onChange, className }: SortDropdownProps) {
  const { t } = useLanguage();

  const sortOptions: SortOptionItem<JournalSortOption>[] = [
    { value: 'last_updated', label: t('sortLastEdited'), icon: <Clock size={16} /> },
    { value: 'bottle_count', label: t('sortBottleCount'), icon: <Layers size={16} /> },
    { value: 'rating', label: t('sortRating'), icon: <Star size={16} /> },
    { value: 'name_asc', label: t('sortNameAsc'), icon: <ArrowDownAZ size={16} /> },
    { value: 'name_desc', label: t('sortNameDesc'), icon: <ArrowUpZA size={16} /> },
  ];

  return (
    <SortDropdown
      value={value}
      options={sortOptions}
      onChange={onChange}
      ariaLabel={t('sortJournals')}
      className={className}
    />
  );
}
