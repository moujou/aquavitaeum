import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SpiritPhotoCarousel } from '../SpiritPhotoCarousel';
import { LanguageProvider } from '@/context/LanguageContext';

describe('SpiritPhotoCarousel Component', () => {
  it('renders empty placeholder state with Camera and Upload Photo buttons and no redundant AI button', () => {
    render(
      <LanguageProvider>
        <SpiritPhotoCarousel images={[]} />
      </LanguageProvider>,
    );

    expect(screen.getByText('No Photos Added')).toBeInTheDocument();
    expect(
      screen.getByText(/Add photos of your bottle or label|Füge Fotos deiner Flasche/i),
    ).toBeDefined();
    expect(screen.queryByRole('button', { name: /AI Bottle Analysis|KI-Flaschenanalyse/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Camera|Kamera/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload|Hochladen/i })).toBeInTheDocument();
  });

  it('renders populated carousel when images are present with media toolbar controls', () => {
    localStorage.setItem('aqua_gemini_api_key', 'test_key');
    const images = ['data:image/png;base64,img1', 'data:image/png;base64,img2'];
    render(
      <LanguageProvider>
        <SpiritPhotoCarousel images={images} />
      </LanguageProvider>,
    );

    expect(screen.getByAltText('Spirit photo 1')).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Set Cover|Als Cover|Thumbnail/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete photo|Foto löschen/i })).toBeInTheDocument();
  });

  it('triggers onSetThumbnail with image URL when Set Cover is clicked', () => {
    const handleSetThumbnail = vi.fn();
    const images = ['data:image/png;base64,img1', 'data:image/png;base64,img2'];

    render(
      <LanguageProvider>
        <SpiritPhotoCarousel
          images={images}
          thumbnailImage={undefined}
          onSetThumbnail={handleSetThumbnail}
        />
      </LanguageProvider>,
    );

    const setCoverBtn = screen.getByRole('button', { name: /Set Cover|Als Cover/i });
    fireEvent.click(setCoverBtn);

    expect(handleSetThumbnail).toHaveBeenCalledWith('data:image/png;base64,img1');
  });

  it('triggers onSetThumbnail with undefined when clicking active cover button again', () => {
    const handleSetThumbnail = vi.fn();
    const images = ['data:image/png;base64,img1'];

    render(
      <LanguageProvider>
        <SpiritPhotoCarousel
          images={images}
          thumbnailImage="data:image/png;base64,img1"
          onSetThumbnail={handleSetThumbnail}
        />
      </LanguageProvider>,
    );

    const activeCoverBtn = screen.getByRole('button', { name: /^Cover$/i });
    fireEvent.click(activeCoverBtn);

    expect(handleSetThumbnail).toHaveBeenCalledWith(undefined);
  });

  it('triggers onChange with remaining images when delete button is clicked', () => {
    const handleChange = vi.fn();
    const images = ['data:image/png;base64,img1', 'data:image/png;base64,img2'];

    render(
      <LanguageProvider>
        <SpiritPhotoCarousel
          images={images}
          onChange={handleChange}
        />
      </LanguageProvider>,
    );

    const deleteBtn = screen.getByRole('button', { name: /Delete photo/i });
    fireEvent.click(deleteBtn);

    expect(handleChange).toHaveBeenCalledWith(['data:image/png;base64,img2']);
  });

  it('allows navigating between photos with chevrons', () => {
    const images = ['data:image/png;base64,img1', 'data:image/png;base64,img2'];

    render(
      <LanguageProvider>
        <SpiritPhotoCarousel images={images} />
      </LanguageProvider>,
    );

    expect(screen.getByAltText('Spirit photo 1')).toBeInTheDocument();

    const nextBtn = screen.getByRole('button', { name: /Next photo/i });
    fireEvent.click(nextBtn);

    expect(screen.getByAltText('Spirit photo 2')).toBeInTheDocument();
  });
});
