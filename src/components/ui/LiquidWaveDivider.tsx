import { cn } from '@/lib/utils';

interface LiquidWaveDividerProps {
  /** Fill colour of the liquid (hex, CSS variable or any valid CSS colour). */
  color: string;
  title?: string;
  className?: string;
}

/**
 * Signature animated liquid wave separator shared by SpiritCard and the journal book cover.
 */
export function LiquidWaveDivider({ color, title, className }: LiquidWaveDividerProps) {
  return (
    <div
      aria-hidden={title ? undefined : true}
      title={title}
      className={cn(
        'w-full h-[11px] sm:h-[13px] shrink-0 relative overflow-hidden pointer-events-none bg-transparent border-b border-[var(--parchment-border)] animate-fluid-flow',
        className
      )}
    >
      <svg
        viewBox="0 0 200 12"
        preserveAspectRatio="none"
        className="absolute inset-y-0 left-0 w-[200%] h-full animate-liquid-wave-x-rev opacity-55"
      >
        <path d="M 0 4.5 Q 25 1, 50 4.5 T 100 4.5 T 150 4.5 T 200 4.5 V 12 H 0 Z" fill={color} />
      </svg>
      <svg
        viewBox="0 0 200 12"
        preserveAspectRatio="none"
        className="absolute inset-y-0 left-0 w-[200%] h-full animate-liquid-wave-x"
      >
        <path d="M 0 5.5 Q 25 2, 50 5.5 T 100 5.5 T 150 5.5 T 200 5.5 V 12 H 0 Z" fill={color} />
      </svg>
    </div>
  );
}
