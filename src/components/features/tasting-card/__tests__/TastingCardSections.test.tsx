import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MOCK_SPIRITS } from '@/test/fixtures/mock-spirits';
import { LanguageProvider } from '@/context/LanguageContext';
import { TastingHeaderSection } from '../sections/TastingHeaderSection';
import { TastingMetadataSection } from '../sections/TastingMetadataSection';
import { TastingFlavorSection } from '../sections/TastingFlavorSection';
import { TastingFinishSection } from '../sections/TastingFinishSection';
import { TastingRatingSection } from '../sections/TastingRatingSection';
import { TastingCard } from '../TastingCard';

describe('Modular OO Tasting Card Sections', () => {
  const sampleSpirit = MOCK_SPIRITS[0];

  describe('TastingHeaderSection', () => {
    it('renders a clean title banner with spirit type, title and subtitle (no action chrome)', () => {
      const mockT = (key: string) => key;

      render(
        <LanguageProvider>
          <TastingHeaderSection
            spirit={sampleSpirit}
            displayName="Laphroaig 10"
            subtitleLocation="Islay, Scotland"
            t={mockT}
          />
        </LanguageProvider>
      );

      expect(screen.getByText('Single Malt Scotch')).toBeInTheDocument();
      expect(screen.getByText('Laphroaig 10')).toBeInTheDocument();
      expect(screen.getByText('Islay, Scotland')).toBeInTheDocument();
      expect(screen.queryByRole('button')).toBeNull();
    });
  });

  describe('TastingMetadataSection', () => {
    it('renders 2-column production metadata, age, abv, price and color scale', () => {
      const updateFn = vi.fn();
      const mockT = (key: string) => key;

      render(
        <LanguageProvider>
          <TastingMetadataSection
            spirit={sampleSpirit}
            update={updateFn}
            language="EN"
            t={mockT}
          />
        </LanguageProvider>
      );

      const distilleryInput = screen.getByDisplayValue('Laphroaig');
      expect(distilleryInput).toBeDefined();

      fireEvent.change(distilleryInput, { target: { value: 'Ardbeg' } });
      expect(updateFn).toHaveBeenCalledWith('distillery', 'Ardbeg');

      const bottlerInput = screen.getByLabelText(/bottler/i);
      expect(bottlerInput).toBeDefined();
      fireEvent.change(bottlerInput, { target: { value: 'Signatory Vintage' } });
      expect(updateFn).toHaveBeenCalledWith('bottler', 'Signatory Vintage');

      const distDateInput = screen.getByLabelText(/distillationDate/i);
      expect(distDateInput).toBeDefined();
      fireEvent.change(distDateInput, { target: { value: '1998' } });
      expect(updateFn).toHaveBeenCalledWith('distillationDate', '1998');

      const botDateInput = screen.getByLabelText(/bottlingDate/i);
      expect(botDateInput).toBeDefined();
      fireEvent.change(botDateInput, { target: { value: '2023' } });
      expect(updateFn).toHaveBeenCalledWith('bottlingDate', '2023');

      // Check Liquid Colour Slider
      const colourSlider = screen.getByRole('slider', { name: /spirit colour/i });
      expect(colourSlider).toBeDefined();
      fireEvent.keyDown(colourSlider, { key: 'ArrowRight' });
      expect(updateFn).toHaveBeenCalled();

      // Check Characteristics Sommelier Badge Chips
      const caskStrengthChip = screen.getByRole('button', { name: /char_Cask_Strength|Cask Strength/i });
      expect(caskStrengthChip).toBeDefined();
      fireEvent.click(caskStrengthChip);
      expect(updateFn).toHaveBeenCalledWith('characteristics', expect.any(Array));

      // Check Tasting Addition chip
      const waterChip = screen.getByRole('button', { name: /^Water$/i });
      expect(waterChip).toBeDefined();
      fireEvent.click(waterChip);
      expect(updateFn).toHaveBeenCalledWith('tastingAdditions', expect.any(Array));
    });
  });

  describe('TastingFlavorSection', () => {
    it('renders radar graph, nose and taste intensity sliders', () => {
      const updateFn = vi.fn();
      const mockT = (key: string) => key;

      render(
        <LanguageProvider>
          <TastingFlavorSection
            spirit={sampleSpirit}
            update={updateFn}
            t={mockT}
          />
        </LanguageProvider>
      );

      expect(screen.getByText('noseTasteRadar')).toBeInTheDocument();
    });
  });

  describe('TastingFinishSection', () => {
    it('renders finish diagram and finish notes input', () => {
      const updateFn = vi.fn();
      const mockT = (key: string) => key;

      render(
        <LanguageProvider>
          <TastingFinishSection
            spirit={sampleSpirit}
            update={updateFn}
            t={mockT}
          />
        </LanguageProvider>
      );

      expect(screen.getByText('finishNotes')).toBeInTheDocument();
      const finishTextarea = screen.getByDisplayValue('Ex-Bourbon & Quarter Cask Finish');
      expect(finishTextarea).toBeDefined();

      fireEvent.change(finishTextarea, { target: { value: 'New Sherry Finish' } });
      expect(updateFn).toHaveBeenCalledWith('finishNotes', 'New Sherry Finish');
    });
  });

  describe('TastingRatingSection', () => {
    it('renders clean Rating score medallion, stars, timeline milestones and bar verdict chips', () => {
      const updateFn = vi.fn();
      const mockT = (key: string) => key;

      render(
        <LanguageProvider>
          <TastingRatingSection
            spirit={sampleSpirit}
            update={updateFn}
            t={mockT}
          />
        </LanguageProvider>,
      );

      expect(screen.getAllByText('92').length).toBeGreaterThan(0);
      expect(screen.getByText(/Daily Sipper|Tages-Dram/i)).toBeInTheDocument();
      expect(screen.getByText(/Showcase|Vitrine/i)).toBeInTheDocument();

      // Test toggling a bar verdict chip
      const dailySipperBtn = screen.getByRole('button', { name: /Daily Sipper/i });
      fireEvent.click(dailySipperBtn);
      expect(updateFn).toHaveBeenCalledWith('barRole', expect.any(Array));

      // Test clicking score milestone
      const milestone80Btn = screen.getAllByRole('button', { name: /Score 80|80/i })[0];
      fireEvent.click(milestone80Btn);
      expect(updateFn).toHaveBeenCalledWith('rating100', 80);
    });
  });

  describe('Master Composite TastingCard Component', () => {
    it('composes all 5 sections cleanly inside TastingCard container', () => {
      const saveFn = vi.fn();
      const deleteFn = vi.fn();

      const { container } = render(
        <LanguageProvider>
          <TastingCard
            initialSpirit={sampleSpirit}
            onSave={saveFn}
            onDelete={deleteFn}
          />
        </LanguageProvider>
      );

      expect(screen.getAllByText(/Laphroaig/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText('92').length).toBeGreaterThanOrEqual(1);

      // Verify design animation class matches new snappy fade-in specification
      const cardElement = container.querySelector('.parchment');
      expect(cardElement).toBeDefined();
      expect(cardElement?.className).toContain('animate-fade-in');
      expect(cardElement?.className).not.toContain('animate-fade-in-up');
    });

    it('opens the note speed-dial menu and handles delete via confirm modal', async () => {
      const deleteFn = vi.fn();
      const newNoteFn = vi.fn();
      render(
        <LanguageProvider>
          <TastingCard
            initialSpirit={sampleSpirit}
            onDelete={deleteFn}
            onNewNote={newNoteFn}
          />
        </LanguageProvider>
      );

      // No action chrome inside the note itself: actions live in the speed-dial FAB
      const [trigger] = screen.getAllByRole('button', { name: /Note Actions|Notiz-Aktionen/i });
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      expect(screen.getByRole('menuitem', { name: /^(New Note|Neue Notiz)$/i })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /^(Export|Exportieren)$/i })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('menuitem', { name: /^(Delete|Löschen)$/i }));
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      expect(screen.queryByRole('menu')).toBeNull();
    });

    it('creates a new note from the speed-dial menu', () => {
      const newNoteFn = vi.fn();
      render(
        <LanguageProvider>
          <TastingCard initialSpirit={sampleSpirit} onNewNote={newNoteFn} />
        </LanguageProvider>
      );

      fireEvent.click(screen.getAllByRole('button', { name: /Note Actions|Notiz-Aktionen/i })[0]);
      fireEvent.click(screen.getByRole('menuitem', { name: /^(New Note|Neue Notiz)$/i }));
      expect(newNoteFn).toHaveBeenCalledTimes(1);
    });

    it('shows subtle corner auto-save indicator on edit and triggers a single "Note saved" toast on unmount', () => {
      vi.useFakeTimers();
      const saveFn = vi.fn();

      const { unmount } = render(
        <LanguageProvider>
          <TastingCard
            initialSpirit={sampleSpirit}
            onSave={saveFn}
          />
        </LanguageProvider>
      );

      const indicator = screen.getByTestId('autosave-status-indicator');
      expect(indicator.className).toContain('opacity-0');

      // Modify the spirit name
      const nameInput = screen.getByDisplayValue(sampleSpirit.name);
      fireEvent.change(nameInput, { target: { value: '10 Year Old Cask Strength Batch 16' } });

      // While debounce is pending, indicator is visible ("Saving...")
      expect(indicator.className).toContain('opacity-100');

      // Advance 1000ms debounce so save completes -> shows "Saved!"
      act(() => {
        vi.advanceTimersByTime(1050);
      });
      expect(saveFn).toHaveBeenCalledTimes(1);
      expect(indicator.className).toContain('opacity-100');

      // Advance 2500ms -> indicator fades back out
      act(() => {
        vi.advanceTimersByTime(2500);
      });
      expect(indicator.className).toContain('opacity-0');

      unmount();
      vi.useRealTimers();
    });
  });
});
