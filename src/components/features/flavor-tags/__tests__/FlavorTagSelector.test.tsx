import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FlavorTagSelector, isTagSelected } from '../FlavorTagSelector';
import { SPIRIT_FLAVOR_TAXONOMY } from '@/lib/taxonomy/flavor-taxonomy-service';
import { MOCK_SPIRITS } from '@/test/fixtures/mock-spirits';
import { LanguageProvider } from '@/context/LanguageContext';

describe('FlavorTagSelector Component', () => {
  it('correctly maps all SWRI flavour taxonomy categories', () => {
    expect(SPIRIT_FLAVOR_TAXONOMY).toHaveLength(9);

    const categoryIds = SPIRIT_FLAVOR_TAXONOMY.map((c) => c.id);
    expect(categoryIds).toEqual([
      'torf',
      'feinty',
      'maritim',
      'pflanzlich',
      'wuerzig',
      'holzig',
      'fruchtig',
      'weinartig',
      'suesse',
    ]);
  });

  it('correctly checks isTagSelected with aliases and multilingual names', () => {
    const peatDescriptor = SPIRIT_FLAVOR_TAXONOMY[0].subcategories[0].descriptors[0]; // Peat Smoke

    // Exact English name
    expect(isTagSelected(peatDescriptor, ['Peat Smoke'])).toBe(true);

    // Exact German name
    expect(isTagSelected(peatDescriptor, ['Torfrauch'])).toBe(true);

    // Descriptor ID
    expect(isTagSelected(peatDescriptor, ['peat_smoke'])).toBe(true);

    // Partial/Unmatched
    expect(isTagSelected(peatDescriptor, ['Apple'])).toBe(false);
    expect(isTagSelected(peatDescriptor, [])).toBe(false);
  });

  it('correctly associates mock spirits flavor tags with taxonomy descriptors', () => {
    const lagavulin = MOCK_SPIRITS.find((s) => s.id === 'lagavulin-16')!;
    expect(lagavulin.flavorTags).toEqual([
      'Peat Smoke',
      'Dried Fig',
      'Dark Chocolate',
      'Sea Salt',
      'Raisin',
      'Sherry Cask',
    ]);

    const allDescriptors = SPIRIT_FLAVOR_TAXONOMY.flatMap((cat) =>
      cat.subcategories.flatMap((sub) => sub.descriptors),
    );

    const peatDesc = allDescriptors.find((d) => d.id === 'peat_smoke')!;
    const figDesc = allDescriptors.find((d) => d.id === 'dried_fig')!;
    const chocolateDesc = allDescriptors.find((d) => d.id === 'dark_chocolate')!;
    const saltDesc = allDescriptors.find((d) => d.id === 'sea_salt')!;
    const raisinDesc = allDescriptors.find((d) => d.id === 'raisin')!;
    const sherryDesc = allDescriptors.find((d) => d.id === 'sherry_cask')!;

    expect(isTagSelected(peatDesc, lagavulin.flavorTags)).toBe(true);
    expect(isTagSelected(figDesc, lagavulin.flavorTags)).toBe(true);
    expect(isTagSelected(chocolateDesc, lagavulin.flavorTags)).toBe(true);
    expect(isTagSelected(saltDesc, lagavulin.flavorTags)).toBe(true);
    expect(isTagSelected(raisinDesc, lagavulin.flavorTags)).toBe(true);
    expect(isTagSelected(sherryDesc, lagavulin.flavorTags)).toBe(true);
  });

  it('renders active flavor tags and allows removing via the (x) button', () => {
    const lagavulin = MOCK_SPIRITS.find((s) => s.id === 'lagavulin-16')!;
    const handleChange = vi.fn();

    render(
      <LanguageProvider>
        <FlavorTagSelector noseFlavorTags={lagavulin.flavorTags} onNoseTagsChange={handleChange} />
      </LanguageProvider>,
    );

    expect(screen.getByText(/Peat|Torf/i)).toBeInTheDocument();

    // Remove Peat
    const removeBtns = screen.getAllByRole('button', { name: /Remove aroma/i });
    expect(removeBtns.length).toBeGreaterThan(0);
    fireEvent.click(removeBtns[0]);

    expect(handleChange).toHaveBeenCalled();
  });

  it('renders both Nose and Taste sections simultaneously without hidden tabs', () => {
    const handleNoseChange = vi.fn();
    const handleTasteChange = vi.fn();

    render(
      <LanguageProvider>
        <FlavorTagSelector
          noseFlavorTags={['Peat Smoke']}
          tasteFlavorTags={['Vanilla']}
          onNoseTagsChange={handleNoseChange}
          onTasteTagsChange={handleTasteChange}
        />
      </LanguageProvider>,
    );

    // Both section titles and active tags are visible at once
    expect(screen.getByText(/Nose Aromas|Nase Aromen/i)).toBeInTheDocument();
    expect(screen.getByText(/Taste Aromas|Geschmack Aromen/i)).toBeInTheDocument();

    expect(screen.getByText(/Peat|Torf/i)).toBeInTheDocument();
    expect(screen.getByText(/Vanilla|Vanille/i)).toBeInTheDocument();
  });

  it('renders dedicated Spotlight search inputs and adds autocomplete suggestions', () => {
    const handleNoseChange = vi.fn();
    const handleTasteChange = vi.fn();

    render(
      <LanguageProvider>
        <FlavorTagSelector
          noseFlavorTags={[]}
          tasteFlavorTags={[]}
          onNoseTagsChange={handleNoseChange}
          onTasteTagsChange={handleTasteChange}
        />
      </LanguageProvider>,
    );

    const noseSearchInput = screen.getByPlaceholderText(/Search aroma for Nose|Aroma für Nase suchen/i);
    expect(noseSearchInput).toBeDefined();

    // Type "Peat" into Nose search
    fireEvent.change(noseSearchInput, { target: { value: 'Peat' } });

    // Autocomplete dropdown should show Peat / Torf
    const suggestionBtn = screen.getByRole('button', { name: /Peat|Torf/i });
    expect(suggestionBtn).toBeDefined();

    // Click suggestion
    fireEvent.click(suggestionBtn);
    expect(handleNoseChange).toHaveBeenCalled();
  });

  it('allows opening the Sensory Compass Drawer and selecting aroma descriptors (Pure Search & Pick)', () => {
    const handleChange = vi.fn();

    render(
      <LanguageProvider>
        <FlavorTagSelector noseFlavorTags={[]} onNoseTagsChange={handleChange} />
      </LanguageProvider>,
    );

    const openCompassBtns = screen.getAllByRole('button', { name: /Aromas|Aromen/i });
    expect(openCompassBtns.length).toBeGreaterThan(0);

    // Does not render a "+ Custom Aroma" creation button inside the Tasting Card toolbar
    expect(screen.queryByRole('button', { name: /Custom Aroma|Eigenes Aroma/i })).toBeNull();

    fireEvent.click(openCompassBtns[0]);

    // Drawer should be open
    expect(screen.getByRole('heading', { name: /Aromas|Aromen/i })).toBeInTheDocument();

    // Search for Peat in drawer
    const searchInput = screen.getByPlaceholderText(/Search aromas|Aromen durchsuchen/i);
    fireEvent.change(searchInput, { target: { value: 'Peat Smoke' } });

    // Select Peat in drawer
    const peatButtons = screen.getAllByRole('button', { name: /Peat|Torf/i });
    const peatSmokeBtn = peatButtons.find((btn) => btn.hasAttribute('aria-pressed')) ?? peatButtons[0];
    fireEvent.click(peatSmokeBtn);

    expect(handleChange).toHaveBeenCalled();
  });

  it('correctly maps custom flavors into both the custom list and their designated taxonomy category', async () => {
    const { isCustomFlavorInCategory } = await import('../SensoryCompassDrawer');
    const customFruityDesc = {
      id: 'custom_honeycrisp',
      name: 'Honeycrisp Apple',
      radarDimension: 'fruity' as const,
    };
    const customPeatyDesc = {
      id: 'custom_campfire',
      name: 'Mesquite Smoke',
      radarDimension: 'peaty' as const,
    };

    expect(isCustomFlavorInCategory(customFruityDesc, 'fruchtig')).toBe(true);
    expect(isCustomFlavorInCategory(customFruityDesc, 'torf')).toBe(false);

    expect(isCustomFlavorInCategory(customPeatyDesc, 'torf')).toBe(true);
    expect(isCustomFlavorInCategory(customPeatyDesc, 'fruchtig')).toBe(false);
  });
});
