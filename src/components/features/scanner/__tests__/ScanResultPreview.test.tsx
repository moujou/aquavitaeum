import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ScanResultPreview } from '../subcomponents/ScanResultPreview';
import { SpiritAnalysisResult } from '@/services/ai-assistant-service';

const mockResult: SpiritAnalysisResult = {
  name: 'Highland Park 18',
  distillery: 'Highland Park',
  spiritType: 'Single Malt Scotch',
  region: 'Islands / Orkney',
  abv: 43,
  age: 18,
  volumeMl: 700,
  caskTypes: ['Sherry Oak Casks'],
  characteristics: ['Natural Colour'],
  colour: 'Old Gold',
  barRole: ['Connoisseur Choice'],
  suggestedNoseTags: ['Heather Honey', 'Peat Smoke'],
  suggestedTasteTags: ['Dried Fruit', 'Dark Chocolate'],
};

describe('ScanResultPreview', () => {
  it('renders spirit specifications and detected badges in German', () => {
    render(
      <ScanResultPreview
        language="DE"
        analysisResult={mockResult}
        applyMode="facts-only"
        onApplyModeChange={vi.fn()}
      />
    );

    expect(screen.getByText('Highland Park 18')).toBeInTheDocument();
    expect(screen.getByText(/Islands \/ Orkney/)).toBeInTheDocument();
    expect(screen.getByText('43% vol')).toBeInTheDocument();
    expect(screen.getByText(/18\s+Jahre/)).toBeInTheDocument();
    expect(screen.getByText(/Sherry Oak Casks/)).toBeInTheDocument();
    expect(screen.getByText(/Ohne Farbstoff/)).toBeInTheDocument();
    expect(screen.getByText(/Altgold/)).toBeInTheDocument();
  });

  it('renders spirit specifications and detected badges in English', () => {
    render(
      <ScanResultPreview
        language="EN"
        analysisResult={mockResult}
        applyMode="facts-only"
        onApplyModeChange={vi.fn()}
      />
    );

    expect(screen.getByText('Highland Park 18')).toBeInTheDocument();
    expect(screen.getByText(/18\s+Years/)).toBeInTheDocument();
    expect(screen.getByText(/Natural Colour/)).toBeInTheDocument();
    expect(screen.getByText(/Old Gold/)).toBeInTheDocument();
  });

  it('allows switching between facts-only and full tasting notes modes', () => {
    const onApplyModeChange = vi.fn();
    const { rerender } = render(
      <ScanResultPreview
        language="DE"
        analysisResult={mockResult}
        applyMode="facts-only"
        onApplyModeChange={onApplyModeChange}
      />
    );

    const fullOption = screen.getByText('Mit Tasting-Notizen');
    fireEvent.click(fullOption);
    expect(onApplyModeChange).toHaveBeenCalledWith('full');

    rerender(
      <ScanResultPreview
        language="DE"
        analysisResult={{
          ...mockResult,
          noseNotes: 'Torf und Honig',
          noseTagIntensities: { 'Peat Smoke': 9 },
        }}
        applyMode="full"
        onApplyModeChange={onApplyModeChange}
      />
    );

    expect(screen.getByText('Vorschau')).toBeInTheDocument();
    expect(screen.getByText(/Torf und Honig/)).toBeInTheDocument();
    expect(screen.getByText('(9/10)')).toBeInTheDocument();
  });
});
