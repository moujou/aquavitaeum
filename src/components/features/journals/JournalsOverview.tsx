'use client';

import { useState, useCallback, useRef, type ChangeEvent } from 'react';
import { Trash2, Edit3, X, CheckCircle2, BookOpen, Download, Upload, AlertCircle, CheckSquare } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useToastActions } from '@/context/ToastContext';
import type { JournalWithStats } from '@/hooks/useJournals';
import type { JournalShelfLayout } from '@/hooks/useLayoutPreference';
import type { JournalSortOption } from '@/types/spirit.types';
import { useMultiSelect } from '@/hooks/useMultiSelect';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PageActionsDropdown } from '@/components/ui/PageActionsDropdown';
import { exportJournalsToFile } from '@/lib/backup/backup-io';
import { importJournalFile } from '@/lib/backup/backup-codec';
import { formatSyncOrImportError } from '@/lib/google-drive-sync';
import { cn } from '@/lib/utils';
import { JournalSortDropdown } from './JournalSortDropdown';
import { JournalBookshelfView } from './bookshelf/JournalBookshelfView';
import { useJournalSort } from './overview/useJournalSort';
import { JournalManuscriptCard } from './overview/JournalManuscriptCard';
import { JournalEditModal, type JournalEditValues } from './overview/JournalEditForm';
import { CreateJournalModal, type CreateJournalInput } from './overview/CreateJournalModal';

export type { JournalSortOption };

interface JournalsOverviewProps {
  journals: JournalWithStats[];
  journalLayout?: JournalShelfLayout;
  onCreateJournal: (name: string, description?: string, coverImage?: string, color?: string) => Promise<unknown>;
  onRenameJournal: (id: string, name: string, description?: string, coverImage?: string, color?: string) => Promise<unknown>;
  onDeleteJournal: (id: string) => Promise<unknown>;
  onSelectJournal: (id: string) => void;
  isCreateOpen?: boolean;
  onOpenCreate?: () => void;
  onCloseCreate?: () => void;
  onSelectModeChange?: (active: boolean) => void;
}

export function JournalsOverview({
  journals,
  journalLayout = 'manuscript',
  onCreateJournal,
  onRenameJournal,
  onDeleteJournal,
  onSelectJournal,
  isCreateOpen,
  onOpenCreate,
  onCloseCreate,
  onSelectModeChange,
}: JournalsOverviewProps) {
  const { t, language } = useLanguage();
  const { showToast } = useToastActions();
  const isDE = language === 'DE';

  const { sortBy, setSortBy, sortedJournals } = useJournalSort(journals);

  const [isCreateOpenLocal, setIsCreateOpenLocal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const journalFileInputRef = useRef<HTMLInputElement>(null);

  const isCreateVisible = Boolean(isCreateOpen) || isCreateOpenLocal;
  const triggerCloseCreate = useCallback(() => { setIsCreateOpenLocal(false); onCloseCreate?.(); }, [onCloseCreate]);
  const triggerOpenCreate = useCallback(() => { setIsCreateOpenLocal(true); onOpenCreate?.(); }, [onOpenCreate]);
  const handleCancelEdit = useCallback(() => setEditingId(null), []);

  useLockBodyScroll(Boolean(editingId), handleCancelEdit);

  const {
    isSelectMode, selectedIds, confirmBulkDelete, setConfirmBulkDelete,
    enterSelectMode, exitSelectMode, toggleSelection,
    handleTouchStart, cancelLongPress, handleTouchEnd, handleBulkDelete: execBulkDelete,
  } = useMultiSelect(onSelectModeChange);

  const handleCardClick = useCallback(
    (journalId: string, isEditing: boolean) => {
      if (isSelectMode) { toggleSelection(journalId); return; }
      if (!isEditing) onSelectJournal(journalId);
    },
    [isSelectMode, toggleSelection, onSelectJournal],
  );

  const handleImportJournal = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImportStatus(null);
      const result = await importJournalFile(file);
      setImportStatus({
        type: 'success',
        message: isDE
          ? `${result.journalCount} Journal(e) & ${result.spiritCount} Notiz(en) erfolgreich importiert!`
          : `Successfully imported ${result.journalCount} journal(s) & ${result.spiritCount} note(s)!`,
      });
      setTimeout(() => { setImportStatus(null); window.location.reload(); }, 1500);
    } catch (err: unknown) {
      setImportStatus({ type: 'error', message: formatSyncOrImportError(err, language) });
      setTimeout(() => setImportStatus(null), 4000);
    } finally {
      if (journalFileInputRef.current) journalFileInputRef.current.value = '';
    }
  };

  const handleBulkDelete = () => {
    const count = selectedIds.size;
    execBulkDelete(async (id) => { await onDeleteJournal(id); });
    if (count > 0) {
      const msg = isDE
        ? count === 1 ? 'Journal gelöscht' : `${count} Journale gelöscht`
        : count === 1 ? 'Journal deleted' : `${count} journals deleted`;
      showToast(msg, 'info');
    }
  };

  const handleEditFromSelectMode = () => {
    const [id] = selectedIds;
    const journal = journals.find((j) => j.id === id);
    if (!journal) return;
    exitSelectMode();
    setEditingId(journal.id);
  };

  const handleCreate = useCallback(
    async (input: CreateJournalInput): Promise<boolean> => {
      try {
        await onCreateJournal(input.name, input.description, input.coverImage, input.color);
        showToast(isDE ? 'Journal erstellt' : 'Journal created', 'success');
        return true;
      } catch (err) {
        console.error(err);
        showToast(isDE ? 'Fehler beim Erstellen' : 'Failed to create journal', 'error');
        return false;
      }
    },
    [onCreateJournal, showToast, isDE],
  );

  const handleRename = useCallback(
    async (id: string, values: JournalEditValues) => {
      try {
        await onRenameJournal(id, values.name, values.description, values.coverImage, values.color);
        setEditingId(null);
        showToast(isDE ? 'Journal gespeichert' : 'Journal saved', 'success');
      } catch (err) {
        console.error(err);
        showToast(isDE ? 'Fehler beim Speichern' : 'Failed to save journal', 'error');
      }
    },
    [onRenameJournal, showToast, isDE],
  );

  const handleDelete = async (id: string) => {
    try {
      await onDeleteJournal(id);
      setConfirmDeleteId(null);
      showToast(isDE ? 'Journal gelöscht' : 'Journal deleted', 'info');
    } catch (err) {
      console.error(err);
      showToast(isDE ? 'Fehler beim Löschen' : 'Failed to delete journal', 'error');
    }
  };

  const deletableSelected = [...selectedIds];
  const canDelete = deletableSelected.length > 0;
  const canEdit = selectedIds.size === 1;
  const editingJournal = editingId ? journals.find((j) => j.id === editingId) ?? null : null;

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-2 sm:pt-4 pb-6 animate-fade-in">
      {/* Shelf Header & Action / Sort Bar */}
      <div className="pb-1 w-full relative z-30">
        <div className="flex items-start justify-between gap-2 w-full min-h-[36px]">
          {isSelectMode ? (
            <div className="flex items-center gap-1.5 min-w-0">
              {selectedIds.size > 0 && (
                <span className="text-xs font-body text-[var(--brass-accent)] font-semibold tabular-nums shrink-0 bg-[var(--brass-accent)]/10 px-2.5 py-1 rounded-full border border-[var(--brass-accent)]/30">
                  {selectedIds.size} {isDE ? 'ausgewählt' : 'selected'}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <JournalSortDropdown value={sortBy} onChange={setSortBy} />
            </div>
          )}

          {isSelectMode ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!canDelete}
                onClick={() => canDelete && setConfirmBulkDelete(true)}
                title={isDE ? 'Auswahl entfernen' : 'Remove selected'}
                aria-label={isDE ? 'Auswahl entfernen' : 'Remove selected'}
                className={cn(
                  'w-9 h-9 rounded-lg border transition-all flex items-center justify-center shadow-xs select-none min-h-[36px]',
                  canDelete
                    ? 'border-red-500/40 bg-red-500/10 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white active:scale-95 cursor-pointer'
                    : 'border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] text-[var(--sepia-muted)] opacity-40 cursor-not-allowed',
                )}
              >
                <Trash2 className="w-4 h-4 shrink-0" />
              </button>

              <PageActionsDropdown
                title={isDE ? 'Aktionen' : 'Actions'}
                items={[
                  { id: 'edit-selected', label: isDE ? 'Bearbeiten' : 'Edit', icon: <Edit3 size={16} />, onClick: handleEditFromSelectMode, disabled: !canEdit },
                  { id: 'export-selected', label: `${t('exportJournals')}${selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}`, icon: <Download size={16} />, onClick: () => exportJournalsToFile([...selectedIds]), disabled: selectedIds.size === 0 },
                  { id: 'delete-selected', label: `${isDE ? 'Löschen' : 'Delete'}${deletableSelected.length > 0 ? ` (${deletableSelected.length})` : ''}`, icon: <Trash2 size={16} />, onClick: () => canDelete && setConfirmBulkDelete(true), disabled: !canDelete, destructive: true },
                ]}
              />

              <button
                type="button"
                onClick={exitSelectMode}
                title={isDE ? 'Fertig' : 'Done'}
                aria-label={isDE ? 'Fertig' : 'Done'}
                className="w-9 h-9 rounded-lg border border-[var(--parchment-border)] bg-[var(--pub-bg-panel)] hover:bg-[var(--pub-bg-alt)] text-[var(--foreground)] transition-all flex items-center justify-center shadow-xs active:scale-95 cursor-pointer select-none min-h-[36px]"
              >
                <X className="w-4 h-4 shrink-0" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <PageActionsDropdown
                title={isDE ? 'Aktionen' : 'Actions'}
                items={[
                  { id: 'select-mode', label: isDE ? 'Journale auswählen' : 'Select Journals', icon: <CheckSquare size={16} />, onClick: () => enterSelectMode() },
                  { id: 'import-journal', label: t('importJournal'), icon: <Upload size={16} />, onClick: () => journalFileInputRef.current?.click() },
                ]}
              />
              <input
                type="file"
                ref={journalFileInputRef}
                onChange={handleImportJournal}
                accept=".json,application/json"
                className="hidden"
              />
            </div>
          )}
        </div>

        {importStatus && (
          <div
            className={cn(
              'mt-2 flex items-center gap-2 text-xs px-3 py-1.5 rounded-md border animate-fade-in font-medium z-10 w-fit',
              importStatus.type === 'success'
                ? 'bg-[var(--forest-green)]/15 text-[var(--forest-green)] border-[var(--forest-green)]/40 dark:text-emerald-300'
                : 'bg-red-950/40 text-red-700 dark:text-red-300 border-red-500/40',
            )}
          >
            {importStatus.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
            <span>{importStatus.message}</span>
          </div>
        )}

        <div className="divider-clover-glow mt-1.5 mb-2.5" />
      </div>

      {/* Empty State vs Bookshelf View vs Open Manuscript Grid */}
      {sortedJournals.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-[var(--parchment-bg)] border border-[var(--parchment-border)] rounded-2xl shadow-inner max-w-md mx-auto my-8 animate-fade-in">
          <BookOpen className="w-12 h-12 text-[var(--brass-accent)] mb-3 opacity-80" />
          <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--foreground)] tracking-wide mb-2">
            {isDE ? 'Keine Journale vorhanden' : 'No Journals Found'}
          </h3>
          <p className="font-body text-xs sm:text-sm text-[var(--sepia-muted)] max-w-xs mb-5 leading-relaxed">
            {isDE
              ? 'Erstelle dein erstes Verkostungs-Journal, um deine Whiskys und Drams festzuhalten.'
              : 'Create your first tasting journal to record your whiskies and drams.'}
          </p>
          <button
            type="button"
            onClick={triggerOpenCreate}
            className="min-h-[44px] px-5 rounded-lg bg-[var(--fab-bg)] hover:bg-[var(--fab-bg-hover)] border border-[var(--fab-border)] text-[var(--fab-text)] font-bold text-sm transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center"
          >
            <span>{t('createJournalBtn')}</span>
          </button>
        </div>
      ) : journalLayout === 'bookshelf' ? (
        <JournalBookshelfView
          journals={sortedJournals}
          selectedIds={selectedIds}
          isSelectMode={isSelectMode}
          editingId={editingId}
          onCardClick={handleCardClick}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onCancelLongPress={cancelLongPress}
          onStartEdit={(journal) => setEditingId(journal.id)}
          onStartDelete={setConfirmDeleteId}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-7">
          {sortedJournals.map((journal) => (
            <JournalManuscriptCard
              key={journal.id}
              journal={journal}
              isEditing={editingId === journal.id}
              isSelected={selectedIds.has(journal.id)}
              isSelectMode={isSelectMode}
              onCardClick={handleCardClick}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              onCancelLongPress={cancelLongPress}
              onStartEdit={setEditingId}
              onCancelEdit={handleCancelEdit}
              onSaveEdit={handleRename}
              onStartDelete={setConfirmDeleteId}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmBulkDelete}
        title={t('warningTitle')}
        subtitle={t('deleteModalSubtitle')}
        message={
          deletableSelected.length === 1
            ? <>{t('deleteJournalConfirm')}</>
            : <>{deletableSelected.length} {t('deleteBulkJournalsConfirm')}</>
        }
        confirmLabel={t('deleteAction')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        onConfirm={handleBulkDelete}
        onCancel={() => setConfirmBulkDelete(false)}
      />

      <CreateJournalModal isOpen={isCreateVisible} onClose={triggerCloseCreate} onCreate={handleCreate} />

      {journalLayout === 'bookshelf' && (
        <JournalEditModal
          journal={editingJournal}
          onClose={handleCancelEdit}
          onSubmit={handleRename}
          onRequestDelete={setConfirmDeleteId}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteId)}
        title={t('warningTitle')}
        subtitle={t('deleteModalSubtitle')}
        message={<>{t('deleteJournalConfirm')}</>}
        confirmLabel={t('deleteAction')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        onConfirm={() => confirmDeleteId && handleDelete(confirmDeleteId)}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
