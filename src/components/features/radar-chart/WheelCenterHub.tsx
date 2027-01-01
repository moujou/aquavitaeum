'use client';

import type { HoveredAromaNode } from '@/hooks/useAromaPinState';

interface WheelCenterHubProps {
  cx: number;
  cy: number;
  rCenter: number;
  hubGradId: string;
  activeNode: HoveredAromaNode | null;
  totalStats: { count: number; avg: string };
  language: 'DE' | 'EN';
  onClearSelection: () => void;
}

export function WheelCenterHub({
  cx,
  cy,
  rCenter,
  hubGradId,
  activeNode,
  totalStats,
  language,
  onClearSelection,
}: WheelCenterHubProps) {
  return (
    <>
      <circle
        cx={cx}
        cy={cy}
        r={rCenter + 2}
        fill="none"
        stroke="var(--parchment-border)"
        strokeWidth="0.8"
        opacity="0.5"
        className="pointer-events-none"
      />
      <circle
        cx={cx}
        cy={cy}
        r={rCenter}
        fill={`url(#${hubGradId})`}
        stroke="var(--brass-accent)"
        strokeWidth="1.8"
        className="drop-shadow-md cursor-pointer transition-all duration-200 hover:brightness-105"
        onClick={(e) => {
          e.stopPropagation();
          onClearSelection();
        }}
      />
      <circle
        cx={cx}
        cy={cy}
        r={rCenter - 3.5}
        fill="none"
        stroke="var(--parchment-border)"
        strokeWidth="0.8"
        strokeDasharray="3,2"
        opacity="0.6"
        className="pointer-events-none"
      />

      {/* Center Hub Content: Noble Sommelier Summary */}
      <g className="pointer-events-none">
        {activeNode ? (
          <>
            <text
              x={cx}
              y={cy - 6}
              textAnchor="middle"
              fontSize="21"
              className="select-none drop-shadow-xs"
            >
              {activeNode.categoryEmoji}
            </text>
            <text
              x={cx}
              y={cy + 14}
              textAnchor="middle"
              fontFamily="'Inter', system-ui, sans-serif"
              fontWeight="900"
              fontSize="13.5"
              fill={activeNode.color || 'var(--brass-accent)'}
              className="tabular-nums select-none tracking-tight"
            >
              {activeNode.score !== undefined ? (
                <>
                  {activeNode.score}{' '}
                  <tspan fontSize="9.5" fontWeight="bold" fill="var(--sepia-muted)">
                    / 10
                  </tspan>
                </>
              ) : (
                `${activeNode.tagCount ?? 0} ${language === 'DE' ? 'Noten' : 'Notes'}`
              )}
            </text>
          </>
        ) : (
          <>
            <text
              x={cx}
              y={cy - 12}
              textAnchor="middle"
              fontFamily="var(--font-inter), 'Inter', system-ui, sans-serif"
              fontWeight="bold"
              fontSize="9"
              fill="var(--sepia-muted)"
              className="tracking-widest uppercase select-none"
            >
              {language === 'DE' ? 'Aromen' : 'Aroma'}
            </text>
            <text
              x={cx}
              y={cy + 5}
              textAnchor="middle"
              fontFamily="'Inter', system-ui, sans-serif"
              fontWeight="900"
              fontSize="15.5"
              fill="var(--brass-accent)"
              className="tabular-nums select-none tracking-tight"
            >
              Ø {totalStats.avg}
            </text>
            <text
              x={cx}
              y={cy + 19}
              textAnchor="middle"
              fontFamily="'Inter', system-ui, sans-serif"
              fontWeight="bold"
              fontSize="9.5"
              fill="var(--sepia-text)"
              className="tabular-nums select-none"
            >
              {totalStats.count} {language === 'DE' ? 'Noten' : 'Notes'}
            </text>
          </>
        )}
      </g>
    </>
  );
}
