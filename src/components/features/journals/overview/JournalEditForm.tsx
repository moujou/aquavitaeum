'use client';

import { useState, useId, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Edit3, Trash2, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import type { JournalWithStats } from '@/hooks/useJournals';
import { JournalCoverPicker } from '../JournalCoverPicker';
import { JournalColorPicker } from '../JournalColorPicker';

export interface JournalEditValues {
  name: string;
  description: string;
  coverImage?: string;
  color: string;
}

export interface JournalEditFormProps {
  journal: JournalWithStats;
  variant?: 'inline' | 'modal';
  onSubmit: (values: JournalEditValues) => Promise<void> | void;
  onCancel: () => void;
  onRequestDelete: () => void;
}

export function JournalEditForm({
  journal,
  variant = 'inline',
  onSubmit,
  onCancel,
  onRequestDelete,
}: JournalEditFormProps) {
  const { t } = useLanguage();
  const nameId = useId();
  const descriptionId = useId();

  const [name, setName] = useState(journal.name);
  const [description, setDescription] = useState(journal.description || '');
  const [coverImage, setCoverImage] = useState<string | undefined>(journal.coverImage);
  const [color, setColor] = useState<string>(journal.color || 'green');

  const isModal = variant === 'modal';

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const savedName = name.trim();
    if (!savedName) return;
    void onSubmit({ name: savedName, description, coverImage, color });
  };

  const labelClass = isModal
    ? 'block text-xs font-body text-[var(--sepia-muted)] mb-1.5 tracking-wider'
    : 'text-[10px] font-body text-[var(--sepia-muted)] tracking-wider';

  const inputClass = isModal
    ? 'w-full h-11 px-3 rounded-lg bg-[var(--pub-bg)] border border-[var(--parchment-border)] text-[var(--foreground)] placeholder:text-[var(--placeholder-text)] font-body text-sm focus:outline-none focus:border-[var(--brass-accent)]'
    : 'w-full h-9 px-2.5 rounded-md bg-[var(--pub-bg)] border border-[var(--parchment-border)] text-[var(--foreground)] placeholder:text-[var(--placeholder-text)] font-body text-xs focus:outline-none focus:border-[var(--brass-accent)]';

  return (
    <form
      onSubmit={handleSubmit}
      onClick={(e) => e.stopPropagation()}
      className={isModal ? 'space-y-4' : 'flex flex-col gap-3 w-full'}
    >
      <div className={isModal ? undefined : 'flex flex-col gap-1'}>
        <label htmlFor={nameId} className={labelClass}>
          {t('journalNameLabel')}
        </label>
        <input
          id={nameId}
          type="text"
          required
          autoFocus={isModal}
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className={isModal ? undefined : 'flex flex-col gap-1'}>
        <label htmlFor={descriptionId} className={labelClass}>
          {t('descriptionOptionalLabel')}
        </label>
        <input
          id={descriptionId}
          type="text"
          maxLength={120}
          placeholder={t('descriptionPlaceholder')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={inputClass}
        />
      </div>

      <div onClick={(e) => e.stopPropagation()} className={isModal ? 'space-y-4' : 'flex flex-col gap-2.5'}>
        <JournalCoverPicker currentCoverImage={coverImage} onChange={setCoverImage} />
        <JournalColorPicker selectedColor={color} onChange={setColor} />
      </div>

      <div className={isModal ? 'flex items-center justify-between gap-2.5 pt-2' : 'flex items-center justify-between gap-2 mt-1'}>
        <button
          type="button"
          onClick={onRequestDelete}
          title={t('deleteAction')}
          aria-label={t('deleteAction')}
          className={`${isModal ? 'w-11 h-11' : 'w-9 h-9'} rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white transition-all flex items-center justify-center shadow-2xs active:scale-95 cursor-pointer shrink-0`}
        >
          <Trash2 className="w-4 h-4 shrink-0" />
        </button>

        <div className={isModal ? 'flex items-center gap-2.5' : 'flex items-center gap-2'}>
          <button
            type="button"
            onClick={onCancel}
            className={`${isModal ? 'min-h-[44px] px-4 text-sm' : 'min-h-[36px] px-3 text-xs'} rounded-lg bg-[var(--pub-bg-alt)] hover:bg-[var(--pub-bg-panel)] border border-[var(--parchment-border)] text-[var(--sepia-muted)] hover:text-[var(--foreground)] font-semibold transition-colors cursor-pointer`}
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            className={`${isModal ? 'min-h-[44px] px-5 text-sm shadow-md' : 'min-h-[36px] px-3.5 text-xs'} rounded-lg bg-[var(--fab-bg)] hover:bg-[var(--fab-bg-hover)] border border-[var(--fab-border)] text-[var(--fab-text)] font-bold transition-all active:scale-95 cursor-pointer`}
          >
            {t('saveAction')}
          </button>
        </div>
      </div>
    </form>
  );
}

export interface JournalEditModalProps {
  journal: JournalWithStats | null;
  onClose: () => void;
  onSubmit: (journalId: string, values: JournalEditValues) => Promise<void> | void;
  onRequestDelete: (journalId: string) => void;
}

export function JournalEditModal({
  journal,
  onClose,
  onSubmit,
  onRequestDelete,
}: JournalEditModalProps) {
  const { t } = useLanguage();
  const titleId = useId();

  if (!journal || typeof window === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-[var(--parchment-bg)] border border-[var(--parchment-border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-[var(--wood-dark)] text-white border-b border-black/10 shadow-sm shrink-0 gap-3">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <Edit3 className="w-5 h-5 text-amber-200 shrink-0" aria-hidden="true" />
            <h3
              id={titleId}
              className="font-display font-bold text-base sm:text-lg tracking-wide text-white drop-shadow-xs truncate uppercase"
            >
              {t('renameAction')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-white/80 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-all cursor-pointer shadow-xs flex items-center justify-center active:scale-95 shrink-0"
            title={t('cancel')}
            aria-label={t('cancel')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          <JournalEditForm
            key={journal.id}
            journal={journal}
            variant="modal"
            onSubmit={(values) => onSubmit(journal.id, values)}
            onCancel={onClose}
            onRequestDelete={() => {
              const targetId = journal.id;
              onClose();
              onRequestDelete(targetId);
            }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
