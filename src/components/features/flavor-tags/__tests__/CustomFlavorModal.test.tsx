import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CustomFlavorModal } from '../CustomFlavorModal';
import { LanguageProvider } from '@/context/LanguageContext';
import type { CustomFlavorDescriptor } from '@/types/spirit.types';

describe('CustomFlavorModal Component', () => {
  it('renders nothing when closed and renders an accessible dialog when open', () => {
    const { rerender } = render(
      <LanguageProvider>
        <CustomFlavorModal isOpen={false} onClose={vi.fn()} onSave={vi.fn()} />
      </LanguageProvider>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <LanguageProvider>
        <CustomFlavorModal isOpen={true} onClose={vi.fn()} onSave={vi.fn()} />
      </LanguageProvider>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('heading', { name: /Add Aroma|Aroma hinzufügen/i })).toBeInTheDocument();
  });

  it('creates an aroma with a selected emoji and invokes onSave and onClose', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(
      <LanguageProvider>
        <CustomFlavorModal
          isOpen={true}
          onClose={onClose}
          onSave={onSave}
          initialDimension="peaty"
        />
      </LanguageProvider>
    );

    const nameInput = screen.getByPlaceholderText(/Honeycrisp Apple|Boskoop Apfel/i);
    fireEvent.change(nameInput, { target: { value: 'Smoked Heather' } });

    const fireEmojiBtn = screen.getByRole('button', { name: '🔥' });
    fireEvent.click(fireEmojiBtn);

    fireEvent.click(screen.getByRole('button', { name: /^Save$|^Speichern$/i }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Smoked Heather',
        emoji: '🔥',
        radarDimension: 'peaty',
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('creates an aroma without an emoji when "No Icon" is selected', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(
      <LanguageProvider>
        <CustomFlavorModal isOpen={true} onClose={onClose} onSave={onSave} />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /^No Icon$|^Kein Icon$/i }));
    fireEvent.change(screen.getByPlaceholderText(/Honeycrisp Apple|Boskoop Apfel/i), {
      target: { value: 'Pure Spirit Note' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$|^Speichern$/i }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Pure Spirit Note',
        emoji: '',
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('switches between Aroma, Category, and Subcategory tabs and saves each entity type', () => {
    const onSave = vi.fn();
    const onSaveCategory = vi.fn();
    const onSaveSubcategory = vi.fn();
    const onClose = vi.fn();

    render(
      <LanguageProvider>
        <CustomFlavorModal
          isOpen={true}
          onClose={onClose}
          onSave={onSave}
          onSaveCategory={onSaveCategory}
          onSaveSubcategory={onSaveSubcategory}
        />
      </LanguageProvider>
    );

    // Switch to Category tab
    fireEvent.click(screen.getByRole('button', { name: /^Category$|^Kategorie$/i }));
    expect(
      screen.getByRole('heading', { name: /Create Category|Kategorie erstellen/i })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Roast & Coffee|Röstaromen & Kaffee/i), {
      target: { value: 'Roast & Espresso' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$|^Speichern$/i }));

    expect(onSaveCategory).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Roast & Espresso',
      })
    );

    // Switch to Subcategory tab
    fireEvent.click(screen.getByRole('button', { name: /^Subcategory$|^Unterkategorie$/i }));
    expect(
      screen.getByRole('heading', { name: /Create Subcategory|Unterkategorie erstellen/i })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Citrus, Tropical|Zitrus, Tropisch/i), {
      target: { value: 'Dark Berries' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$|^Speichern$/i }));

    expect(onSaveSubcategory).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Dark Berries',
      })
    );
  });

  it('edits an existing aroma and invokes onDeleteFlavor from the split-footer delete button', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    const onDeleteFlavor = vi.fn();
    const editingFlavor: CustomFlavorDescriptor = {
      id: 'custom_salted_toffee',
      name: 'Salted Toffee',
      emoji: '🍮',
      radarDimension: 'cereal',
      categoryId: 'suesse',
      color: '#C59B27',
      description: 'Warm butterscotch',
    };

    render(
      <LanguageProvider>
        <CustomFlavorModal
          isOpen={true}
          onClose={onClose}
          onSave={onSave}
          onDeleteFlavor={onDeleteFlavor}
          editingFlavor={editingFlavor}
        />
      </LanguageProvider>
    );

    expect(
      screen.getByRole('heading', { name: /Edit Aroma|Aroma bearbeiten/i })
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('Salted Toffee')).toBeInTheDocument();

    // Trigger split-footer delete callback
    fireEvent.click(screen.getByRole('button', { name: /^Delete$|^Löschen$/i }));
    expect(onDeleteFlavor).toHaveBeenCalledTimes(1);

    // Update name and submit
    fireEvent.change(screen.getByDisplayValue('Salted Toffee'), {
      target: { value: 'Burnt Toffee' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Save$|^Speichern$/i }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'custom_salted_toffee',
        name: 'Burnt Toffee',
      })
    );
  });

  it('closes the modal when the Escape key is pressed', () => {
    const onClose = vi.fn();

    render(
      <LanguageProvider>
        <CustomFlavorModal isOpen={true} onClose={onClose} onSave={vi.fn()} />
      </LanguageProvider>
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
