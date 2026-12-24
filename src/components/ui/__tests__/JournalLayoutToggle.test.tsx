import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { JournalLayoutToggle } from '../JournalLayoutToggle';

describe('JournalLayoutToggle UI Component', () => {
  it('renders Open Manuscript View and Hardcover Books View buttons', () => {
    render(<JournalLayoutToggle value="manuscript" onChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: /Manuscript/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hardcover/i })).toBeInTheDocument();
  });

  it('triggers onChange with "bookshelf" when hardcover button is clicked', () => {
    const onChange = vi.fn();
    render(<JournalLayoutToggle value="manuscript" onChange={onChange} />);

    const bookshelfBtn = screen.getByRole('button', { name: /Hardcover/i });
    fireEvent.click(bookshelfBtn);

    expect(onChange).toHaveBeenCalledWith('bookshelf');
  });

  it('triggers onChange with "manuscript" when manuscript button is clicked', () => {
    const onChange = vi.fn();
    render(<JournalLayoutToggle value="bookshelf" onChange={onChange} />);

    const manuscriptBtn = screen.getByRole('button', { name: /Manuscript/i });
    fireEvent.click(manuscriptBtn);

    expect(onChange).toHaveBeenCalledWith('manuscript');
  });
});
