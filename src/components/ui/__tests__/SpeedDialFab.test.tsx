import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SpeedDialFab, type SpeedDialItem } from '../SpeedDialFab';

const makeItems = (onExport = vi.fn(), onDelete = vi.fn()): SpeedDialItem[] => [
  { id: 'export', label: 'Export', icon: <span>E</span>, onClick: onExport },
  { id: 'delete', label: 'Delete', icon: <span>D</span>, onClick: onDelete, destructive: true },
];

describe('SpeedDialFab', () => {
  it('expands a labelled menu, runs the chosen action and collapses again', () => {
    const onExport = vi.fn();
    render(<SpeedDialFab variant="mobile" items={makeItems(onExport)} triggerLabel="Actions" closeLabel="Close" />);

    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));

    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('menuitem', { name: 'Export' }));
    expect(onExport).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes on Escape and when toggled again', () => {
    render(<SpeedDialFab variant="desktop" items={makeItems()} triggerLabel="Actions" closeLabel="Close" />);

    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('collapses the menu while the mobile FAB is hidden by scrolling', () => {
    const { rerender } = render(
      <SpeedDialFab variant="mobile" items={makeItems()} triggerLabel="Actions" closeLabel="Close" />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();

    rerender(<SpeedDialFab variant="mobile" visible={false} items={makeItems()} triggerLabel="Actions" closeLabel="Close" />);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
