'use client';

import { useState, useId, useCallback, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { JournalCoverPicker } from '../JournalCoverPicker';
import { JournalColorPicker } from '../JournalColorPicker';

const DEFAULT_JOURNAL_COLOR = 'green';

export interface CreateJournalInput {
  name: string;
  description: string;
  coverImage?: string;
  color: string;
}

export interface CreateJournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (input: CreateJournalInput) => Promise<boolean>;
}

interface CreateJournalModalContentProps {
  onClose: () => void;
  onCreate: (input: CreateJournalInput) => Promise<boolean>;
}

function CreateJournalModalContent({ onClose, onCreate }: CreateJournalModalContentProps) {
  const { t, language } = useLanguage();
  const titleId = useId();
  const nameId = useId();
  const descriptionId = useId();

  const [newJournalName, setNewJournalName] = useState('');
  const [newJournalDescription, setNewJournalDescription] = useState('');
  const [newJournalCoverImage, setNewJournalCoverImage] = useState<string | undefined>(undefined);
  const [newJournalColor, setNewJournalColor] = useState<string>(DEFAULT_JOURNAL_COLOR);

  const resetFields = useCallback(() => {
    setNewJournalName('');
    setNewJournalDescription('');
    setNewJournalCoverImage(undefined);
    setNewJournalColor(DEFAULT_JOURNAL_COLOR);
  }, []);

  const handleClose = useCallback(() => {
    resetFields();
    onClose();
  }, [resetFields, onClose]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const createdName = newJournalName.trim();
    if (!createdName) return;

    const succeeded = await onCreate({
      name: createdName,
      description: newJournalDescription,
      coverImage: newJournalCoverImage,
      color: newJournalColor,
    });

    if (succeeded) {
      resetFields();
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-md bg-[var(--parchment-bg)] border border-[var(--parchment-border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header (Unified Irish Pub Standard) */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[var(--wood-dark)] text-white border-b border-black/10 shadow-sm shrink-0 gap-3">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <BookOpen className="w-5 h-5 text-amber-200 shrink-0" aria-hidden="true" />
            <h3
              id={titleId}
              className="font-display font-bold text-base sm:text-lg tracking-wide text-white drop-shadow-xs truncate uppercase"
            >
              {t('createJournalBtn')}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-lg text-white/80 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-all cursor-pointer shadow-xs flex items-center justify-center active:scale-95 shrink-0"
            title={t('cancel')}
            aria-label={t('cancel')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor={nameId}
                className="block text-xs font-body text-[var(--sepia-muted)] mb-1.5 tracking-wider"
              >
                {t('journalNameLabel')}
              </label>
              <input
                id={nameId}
                type="text"
                required
                autoFocus
                maxLength={40}
                placeholder={t('journalNamePlaceholder')}
                value={newJournalName}
                onChange={(e) => setNewJournalName(e.target.value)}
                className="w-full h-11 px-3 rounded-lg bg-[var(--pub-bg)] border border-[var(--parchment-border)] text-[var(--foreground)] placeholder:text-[var(--placeholder-text)] font-body text-sm focus:outline-none focus:border-[var(--brass-accent)] mb-4"
              />
            </div>

            <div>
              <label
                htmlFor={descriptionId}
                className="block text-xs font-body text-[var(--sepia-muted)] mb-1.5 tracking-wider"
              >
                {t('descriptionOptionalLabel')}
              </label>
              <input
                id={descriptionId}
                type="text"
                maxLength={120}
                placeholder={t('descriptionPlaceholder')}
                value={newJournalDescription}
                onChange={(e) => setNewJournalDescription(e.target.value)}
                className="w-full h-11 px-3 rounded-lg bg-[var(--pub-bg)] border border-[var(--parchment-border)] text-[var(--foreground)] placeholder:text-[var(--placeholder-text)] font-body text-sm focus:outline-none focus:border-[var(--brass-accent)]"
              />
            </div>

            <JournalCoverPicker
              currentCoverImage={newJournalCoverImage}
              onChange={setNewJournalCoverImage}
            />
            <JournalColorPicker
              selectedColor={newJournalColor}
              onChange={setNewJournalColor}
            />

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 rounded-lg bg-[var(--pub-bg-alt)] hover:bg-[var(--pub-bg-panel)] border border-[var(--parchment-border)] text-[var(--sepia-muted)] hover:text-[var(--foreground)] text-sm font-semibold transition-colors cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-lg bg-[var(--fab-bg)] hover:bg-[var(--fab-bg-hover)] border border-[var(--fab-border)] text-[var(--fab-text)] font-bold text-sm transition-all cursor-pointer shadow-md active:scale-95"
              >
                {language === 'DE' ? 'Erstellen' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export function CreateJournalModal({ isOpen, onClose, onCreate }: CreateJournalModalProps) {
  useLockBodyScroll(isOpen, onClose);

  if (!isOpen || typeof window === 'undefined') return null;

  return createPortal(
    <CreateJournalModalContent onClose={onClose} onCreate={onCreate} />,
    document.body,
  );
}
