import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MOCK_SPIRITS } from '@/test/fixtures/mock-spirits';
import { LanguageProvider } from '@/context/LanguageContext';
import { NoteListItem } from '../NoteListItem';

describe('NoteListItem Component', () => {
  const sampleSpirit = MOCK_SPIRITS[0];

  it('renders spirit name, distillery, score medallion, category badges and full tasting quote cleanly', () => {
    const clickFn = vi.fn();

    render(
      <LanguageProvider>
        <NoteListItem
          spirit={sampleSpirit}
          isSelected={false}
          onClick={clickFn}
        />
      </LanguageProvider>
    );

    expect(screen.getByText('Laphroaig')).toBeInTheDocument();
    expect(screen.getByText('10 Year Old Original Cask Strength')).toBeInTheDocument();
    expect(screen.getByText('Islay')).toBeInTheDocument();
    expect(screen.getByText('10 Years')).toBeInTheDocument();
    expect(screen.getByText('40% vol')).toBeInTheDocument();

    // Verify Medallion Score and Star Rating
    expect(screen.getAllByText('92').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByLabelText(/92 \/ 100/i).length).toBeGreaterThanOrEqual(1);

    // Verify Tasting Quote Snippet
    expect(screen.getByText(/Ex-Bourbon & Quarter Cask Finish/)).toBeInTheDocument();

    // Verify click
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(clickFn).toHaveBeenCalled();
  });

  it('supports select mode and renders checkmark when selected', () => {
    const clickFn = vi.fn();

    render(
      <LanguageProvider>
        <NoteListItem
          spirit={sampleSpirit}
          isSelectMode={true}
          isSelected={true}
          onClick={clickFn}
        />
      </LanguageProvider>
    );

    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it('renders independent bottler when distinct from distillery in list view', () => {
    const independentBottling = {
      ...sampleSpirit,
      id: 'ib-list-test',
      distillery: 'Caol Ila',
      bottler: 'Signatory Vintage',
      region: 'Islay',
    };

    render(
      <LanguageProvider>
        <NoteListItem
          spirit={independentBottling}
          isSelected={false}
          onClick={vi.fn()}
        />
      </LanguageProvider>
    );

    expect(screen.getByText('Caol Ila')).toBeInTheDocument();
    expect(screen.getByText('Signatory Vintage')).toBeInTheDocument();
    expect(screen.getByText('Islay')).toBeInTheDocument();
  });
});
