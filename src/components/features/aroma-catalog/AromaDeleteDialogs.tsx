'use client';

import type { CustomFlavorSubcategory } from '@/types/spirit.types';
import type { FlavorCategory } from '@/lib/taxonomy/flavor-taxonomy-service';
import { useLanguage } from '@/context/LanguageContext';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { UnifiedAromaRow } from './aroma-catalog.types';

interface AromaDeleteDialogsProps {
  confirmBulkDelete: boolean;
  selectedAromaRows: UnifiedAromaRow[];
  affectedSpiritsCount: number;
  onConfirmBulkDelete: () => void;
  onCancelBulkDelete: () => void;
  subcategoryPendingDelete: CustomFlavorSubcategory | null;
  onConfirmDeleteSubcategory: () => void;
  onCancelDeleteSubcategory: () => void;
  categoryPendingDelete: FlavorCategory | null;
  onConfirmDeleteCategory: () => void;
  onCancelDeleteCategory: () => void;
}

export function AromaDeleteDialogs({
  confirmBulkDelete,
  selectedAromaRows,
  affectedSpiritsCount,
  onConfirmBulkDelete,
  onCancelBulkDelete,
  subcategoryPendingDelete,
  onConfirmDeleteSubcategory,
  onCancelDeleteSubcategory,
  categoryPendingDelete,
  onConfirmDeleteCategory,
  onCancelDeleteCategory,
}: AromaDeleteDialogsProps) {
  const { language, t } = useLanguage();
  const isDE = language === 'DE';
  const count = selectedAromaRows.length;

  return (
    <>
      {/* Bulk Aroma Delete Confirmation */}
      <ConfirmDialog
        isOpen={confirmBulkDelete}
        title={
          count === 1
            ? isDE
              ? 'Aroma löschen?'
              : 'Delete Aroma?'
            : isDE
              ? `${count} Aromen löschen?`
              : `Delete ${count} Aromas?`
        }
        subtitle={
          affectedSpiritsCount > 0
            ? isDE
              ? `Wird aktuell in ${affectedSpiritsCount} Tasting-Notiz${affectedSpiritsCount === 1 ? '' : 'en'} verwendet.`
              : `Currently used in ${affectedSpiritsCount} tasting note${affectedSpiritsCount === 1 ? '' : 's'}.`
            : isDE
              ? 'Diese Aktion entfernt die Auswahl aus dem Aromakatalog.'
              : 'This action removes the selection from the aroma catalog.'
        }
        message={
          count === 1 ? (
            isDE ? (
              <>
                Möchtest du das Aroma{' '}
                <strong className="font-semibold text-[var(--foreground)]">
                  {selectedAromaRows[0]?.emoji} {selectedAromaRows[0]?.name}
                </strong>{' '}
                wirklich löschen?
                {affectedSpiritsCount > 0 && (
                  <>
                    {' '}
                    Es wird aktuell in{' '}
                    <strong className="font-semibold text-[var(--brass-accent)]">
                      {affectedSpiritsCount} Tasting-Notiz{affectedSpiritsCount === 1 ? '' : 'en'}
                    </strong>{' '}
                    verwendet und beim Löschen auch sauber aus diesen Notizen entfernt.
                  </>
                )}
              </>
            ) : (
              <>
                Are you sure you want to delete the aroma{' '}
                <strong className="font-semibold text-[var(--foreground)]">
                  {selectedAromaRows[0]?.emoji} {selectedAromaRows[0]?.name}
                </strong>
                ?
                {affectedSpiritsCount > 0 && (
                  <>
                    {' '}
                    It is currently used in{' '}
                    <strong className="font-semibold text-[var(--brass-accent)]">
                      {affectedSpiritsCount} tasting note{affectedSpiritsCount === 1 ? '' : 's'}
                    </strong>{' '}
                    and will be cleanly removed from those notes as well.
                  </>
                )}
              </>
            )
          ) : isDE ? (
            <>
              Möchtest du die{' '}
              <strong className="font-semibold text-[var(--foreground)]">
                {count} ausgewählten Aromen
              </strong>{' '}
              wirklich löschen?
              {affectedSpiritsCount > 0 && (
                <>
                  {' '}
                  Sie werden aktuell in{' '}
                  <strong className="font-semibold text-[var(--brass-accent)]">
                    {affectedSpiritsCount} Tasting-Notiz{affectedSpiritsCount === 1 ? '' : 'en'}
                  </strong>{' '}
                  verwendet und beim Löschen auch sauber aus diesen Notizen entfernt.
                </>
              )}
            </>
          ) : (
            <>
              Are you sure you want to delete the{' '}
              <strong className="font-semibold text-[var(--foreground)]">
                {count} selected aromas
              </strong>
              ?
              {affectedSpiritsCount > 0 && (
                <>
                  {' '}
                  They are currently used in{' '}
                  <strong className="font-semibold text-[var(--brass-accent)]">
                    {affectedSpiritsCount} tasting note{affectedSpiritsCount === 1 ? '' : 's'}
                  </strong>{' '}
                  and will be cleanly removed from those notes as well.
                </>
              )}
            </>
          )
        }
        confirmLabel={t('deleteAction')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        onConfirm={onConfirmBulkDelete}
        onCancel={onCancelBulkDelete}
      />

      {/* Subcategory Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(subcategoryPendingDelete)}
        title={isDE ? 'Unterkategorie löschen?' : 'Delete Subcategory?'}
        subtitle={
          isDE
            ? 'Die enthaltenen Aromen bleiben erhalten.'
            : 'All aromas inside will be preserved.'
        }
        message={
          isDE ? (
            <>
              Möchtest du die Unterkategorie{' '}
              <strong className="font-semibold text-[var(--foreground)]">
                {subcategoryPendingDelete?.emoji} {subcategoryPendingDelete?.name}
              </strong>{' '}
              wirklich entfernen? Alle darin enthaltenen Aromen bleiben erhalten und werden automatisch unter{' '}
              <strong className="font-semibold text-[var(--foreground)]">Allgemein</strong> einsortiert.
            </>
          ) : (
            <>
              Are you sure you want to remove the subcategory{' '}
              <strong className="font-semibold text-[var(--foreground)]">
                {subcategoryPendingDelete?.emoji} {subcategoryPendingDelete?.name}
              </strong>
              ? All aromas inside will be preserved and moved to{' '}
              <strong className="font-semibold text-[var(--foreground)]">General</strong>.
            </>
          )
        }
        confirmLabel={t('deleteAction')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        onConfirm={onConfirmDeleteSubcategory}
        onCancel={onCancelDeleteSubcategory}
      />

      {/* Main Category Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(categoryPendingDelete)}
        title={isDE ? 'Hauptkategorie löschen?' : 'Delete Main Category?'}
        subtitle={
          isDE
            ? 'Entfernt die Kategorie samt zugehörigen Unterkategorien und Aromen.'
            : 'Removes the category along with its subcategories and aromas.'
        }
        message={
          isDE ? (
            <>
              Möchtest du die Hauptkategorie{' '}
              <strong className="font-semibold text-[var(--foreground)]">
                {categoryPendingDelete?.emoji}{' '}
                {categoryPendingDelete?.name[language] ?? categoryPendingDelete?.name.DE}
              </strong>{' '}
              wirklich löschen? Alle darin enthaltenen Unterkategorien und Aromen werden aus dem Katalog sowie aus bestehenden Tasting-Notizen entfernt.
            </>
          ) : (
            <>
              Are you sure you want to delete the main category{' '}
              <strong className="font-semibold text-[var(--foreground)]">
                {categoryPendingDelete?.emoji}{' '}
                {categoryPendingDelete?.name[language] ?? categoryPendingDelete?.name.EN}
              </strong>
              ? All subcategories and aromas inside will be removed from the catalog and from existing tasting notes.
            </>
          )
        }
        confirmLabel={t('deleteAction')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        onConfirm={onConfirmDeleteCategory}
        onCancel={onCancelDeleteCategory}
      />
    </>
  );
}
