'use client';

import type { SensoryFilterMode } from '@/hooks/useAromaPinState';
import type { RadarChartDataPoint } from './radar-scoring';

interface RadarAxisTickProps {
  payload?: { value?: unknown };
  x?: string | number;
  y?: string | number;
  cx?: number;
  cy?: number;
  chartData: RadarChartDataPoint[];
  activeCategoryId: string | null;
  sensoryMode: SensoryFilterMode;
}

export function RadarAxisTick({
  payload,
  x: rawX,
  y: rawY,
  cx: rawCx,
  cy: rawCy,
  chartData,
  activeCategoryId,
  sensoryMode,
}: RadarAxisTickProps) {
  const displayVal = String(payload?.value ?? '');
  const item = chartData.find(
    (d) => d.shortDimension === displayVal || d.dimension === displayVal
  );
  const hasActiveSelection = activeCategoryId !== null;
  const isSelected = hasActiveSelection && activeCategoryId === item?.taxonomyId;
  const isActive =
    sensoryMode === 'both'
      ? (item?.Nose ?? 0) > 0 || (item?.Taste ?? 0) > 0
      : sensoryMode === 'nose'
        ? (item?.Nose ?? 0) > 0
        : (item?.Taste ?? 0) > 0;

  const x = Number(rawX ?? 0);
  const y = Number(rawY ?? 0);
  const cx = rawCx ?? 0;
  const cy = rawCy ?? 0;

  const dx = x - cx;
  const dy = y - cy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  // Push text outward along the radial spoke vector by 4px
  const offsetX = ux * 4;
  const offsetY = uy * 4;

  // Determine optimal text-anchor so text expands away from the chart center
  let anchor: 'start' | 'middle' | 'end' = 'middle';
  if (ux > 0.25) anchor = 'start';
  else if (ux < -0.25) anchor = 'end';

  // Vertical baseline adjustment
  let baseline: 'auto' | 'middle' | 'hanging' = 'middle';
  if (uy < -0.25) baseline = 'auto';
  else if (uy > 0.25) baseline = 'hanging';

  return (
    <g
      transform={`translate(${x + offsetX},${y + offsetY})`}
      className="pointer-events-none select-none transition-all duration-200"
    >
      {/* Mobile: Category Emoji or Short Text Fallback if No Icon */}
      <g className="sm:hidden">
        <text
          x={0}
          y={item?.emoji ? 4 : 0}
          textAnchor={item?.emoji ? 'middle' : anchor}
          dominantBaseline={item?.emoji ? 'central' : baseline}
          fontSize={item?.emoji ? (isSelected ? '24' : isActive ? '20' : '16') : '10'}
          fontWeight={item?.emoji ? undefined : '700'}
          fill={
            item?.emoji
              ? undefined
              : isSelected
                ? 'var(--brass-accent)'
                : isActive
                  ? 'var(--foreground)'
                  : 'var(--sepia-muted)'
          }
          opacity={isSelected ? 1 : hasActiveSelection ? 0.15 : isActive ? 0.95 : 0.35}
          className="select-none transition-all duration-200"
        >
          {item?.emoji || displayVal.slice(0, 10)}
        </text>
      </g>

      {/* Tablet & Desktop (>= sm): Crisp Typography Label */}
      <text
        x={0}
        y={0}
        textAnchor={anchor}
        dominantBaseline={baseline}
        fill={isSelected ? 'var(--brass-accent)' : isActive ? 'var(--foreground)' : 'var(--sepia-muted)'}
        opacity={isSelected ? 1 : hasActiveSelection ? 0.15 : isActive ? 1 : 0.35}
        fontSize={isSelected ? '13' : isActive ? '12' : '10.5'}
        fontFamily="'Inter', system-ui, sans-serif"
        fontWeight={isSelected ? '900' : isActive ? '800' : '500'}
        className="hidden sm:block select-none transition-all duration-200"
      >
        {displayVal}
      </text>
    </g>
  );
}
