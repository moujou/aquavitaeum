'use client';

import { Clock, Star, ArrowDownAZ, ArrowUpZA, Flame } from 'lucide-react';
import type { NoteSortOption } from '@/types/spirit.types';
import { useLanguage } from '@/context/LanguageContext';
import { SortDropdown, type SortOptionItem } from '@/components/ui/SortDropdown';

export interface NoteSortDropdownProps {
  value: NoteSortOption;
  onChange: (value: NoteSortOption) => void;
  className?: string;
}

export function NoteSortDropdown({ value, onChange, className }: NoteSortDropdownProps) {
  const { t } = useLanguage();

  const sortOptions: SortOptionItem<NoteSortOption>[] = [
    { value: 'date_desc', label: t('sortTastedDate'), icon: <Clock size={15} /> },
    { value: 'rating_desc', label: t('sortRatingHigh'), icon: <Star size={15} /> },
    { value: 'rating_asc', label: t('sortRatingLow'), icon: <Star size={15} /> },
    { value: 'name_asc', label: t('sortNameAsc'), icon: <ArrowDownAZ size={15} /> },
    { value: 'name_desc', label: t('sortNameDesc'), icon: <ArrowUpZA size={15} /> },
    { value: 'abv_desc', label: t('sortAbv'), icon: <Flame size={15} /> },
  ];

  return (
    <SortDropdown
      value={value}
      options={sortOptions}
      onChange={onChange}
      ariaLabel={t('sortNotes')}
      className={className}
      labelClassName="max-w-[175px] sm:max-w-none"
    />
  );
}
