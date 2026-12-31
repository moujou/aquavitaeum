'use client';

import { getPrecisionRoundedPolygonPath } from './radar-scoring';

interface SensoryRadarPoint {
  x: number;
  y: number;
  value?: number;
  cx?: number;
  cy?: number;
  angle?: number;
  payload?: {
    taxonomyId?: string;
    dimension?: string;
    [key: string]: unknown;
  };
}

interface ActiveSensoryShapeProps {
  points?: SensoryRadarPoint[];
  stroke?: string;
  fill?: string;
  fillOpacity?: number;
  activeCategoryId?: string | null;
  sensoryType?: 'nose' | 'taste';
  noseGradId?: string;
  tasteGradId?: string;
}

// True 9-Axis Center-Anchored Polygon + Jewel Glass Nodes + Precision Pills
export function ActiveSensoryShape({
  points = [],
  stroke,
  fill,
  fillOpacity,
  activeCategoryId,
  sensoryType,
  noseGradId,
  tasteGradId,
}: ActiveSensoryShapeProps) {
  if (!points || !points.length) return null;

  const hasActiveData = points.some((p) => p && typeof p.value === 'number' && p.value > 0);
  if (!hasActiveData) return null;

  const polyPath = getPrecisionRoundedPolygonPath(points, 5);
  const isFocusMode = Boolean(activeCategoryId);
  const gradientFill =
    sensoryType === 'nose' && noseGradId
      ? `url(#${noseGradId})`
      : sensoryType === 'taste' && tasteGradId
        ? `url(#${tasteGradId})`
        : fill;

  const activePoints = points.filter((p) => p && typeof p.value === 'number' && p.value > 0);

  return (
    <g className="pointer-events-none transition-all duration-300">
      {/* 1. Full 9-Axis Polygon dipping to center (0) for inactive dimensions */}
      <path
        d={polyPath}
        fill={gradientFill}
        fillOpacity={isFocusMode ? 0.08 : (fillOpacity ?? 0.85)}
        stroke={stroke}
        strokeWidth={isFocusMode ? 1.8 : 3.2}
        strokeOpacity={isFocusMode ? 0.25 : 1}
        strokeLinejoin="round"
        strokeLinecap="round"
        className="transition-all duration-300 drop-shadow-md"
      />

      {/* 2. Jewel Glass Vertex Nodes ONLY on active points (> 0) */}
      {activePoints.map((pt, idx) => {
        const isPointActive = pt.payload?.taxonomyId === activeCategoryId;

        return (
          <g key={`node-${idx}`} className="transition-all duration-300">
            {/* Pulsing Double Breathing Halo Ring for active category point */}
            {isPointActive && (
              <>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={16}
                  fill="none"
                  stroke="var(--brass-accent)"
                  strokeWidth={1.8}
                  opacity={0.65}
                  strokeDasharray="3,3"
                  className="animate-spin-slow"
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={11}
                  fill="none"
                  stroke="var(--brass-accent)"
                  strokeWidth={2}
                  opacity={0.9}
                  className="animate-pulse"
                />
              </>
            )}

            {/* Jewel Glass Node */}
            <circle
              cx={pt.x}
              cy={pt.y}
              r={isPointActive ? 7.5 : 5}
              fill={isPointActive ? 'var(--brass-accent)' : stroke}
              stroke="#FFFFFF"
              strokeWidth={isPointActive ? 2.5 : 1.8}
              opacity={isFocusMode && !isPointActive ? 0.15 : 1}
              className="drop-shadow-sm transition-all duration-300"
            />

            {/* Specular White Highlight inside node */}
            <circle
              cx={pt.x - (isPointActive ? 2 : 1.2)}
              cy={pt.y - (isPointActive ? 2 : 1.2)}
              r={isPointActive ? 2.2 : 1.4}
              fill="#FFFFFF"
              opacity={isFocusMode && !isPointActive ? 0.15 : 0.85}
              className="transition-all duration-300"
            />

            {/* Score Value Pill for active point */}
            {isPointActive && (
              <g className="drop-shadow-md">
                <rect
                  x={pt.x - 22}
                  y={pt.y - 26}
                  width={44}
                  height={20}
                  rx={10}
                  fill="var(--pub-bg-panel)"
                  stroke="var(--brass-accent)"
                  strokeWidth={2}
                />
                <text
                  x={pt.x}
                  y={pt.y - 15.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10"
                  fontWeight="900"
                  fontFamily="'Inter', system-ui, sans-serif"
                  fill="var(--brass-accent)"
                  className="tabular-nums select-none tracking-tight"
                >
                  Ø {pt.value}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

interface RadarHubMedallionProps {
  cx?: number;
  cy?: number;
  hubGradId: string;
}

export function RadarHubMedallion({ cx, cy, hubGradId }: RadarHubMedallionProps) {
  if (typeof cx !== 'number' || typeof cy !== 'number') return null;

  return (
    <g className="pointer-events-none select-none transition-all duration-300">
      <circle
        cx={cx}
        cy={cy}
        r={24}
        fill="none"
        stroke="var(--brass-accent)"
        strokeWidth={1}
        strokeDasharray="2,2"
        opacity={0.5}
      />
      <circle
        cx={cx}
        cy={cy}
        r={18}
        fill={`url(#${hubGradId})`}
        stroke="var(--parchment-border)"
        strokeWidth={1.6}
        className="drop-shadow-sm"
      />
      <line
        x1={cx - 9}
        y1={cy}
        x2={cx + 9}
        y2={cy}
        stroke="var(--brass-accent)"
        strokeWidth={1}
        opacity={0.7}
      />
      <line
        x1={cx}
        y1={cy - 9}
        x2={cx}
        y2={cy + 9}
        stroke="var(--brass-accent)"
        strokeWidth={1}
        opacity={0.7}
      />
      <circle
        cx={cx}
        cy={cy}
        r={2.8}
        fill="var(--brass-accent)"
        stroke="var(--parchment-bg)"
        strokeWidth={0.8}
      />
    </g>
  );
}

interface RadarGradientDefsProps {
  noseGradId: string;
  tasteGradId: string;
  hubGradId: string;
}

export function RadarGradientDefs({ noseGradId, tasteGradId, hubGradId }: RadarGradientDefsProps) {
  return (
    <defs>
      <radialGradient id={noseGradId} cx="50%" cy="50%" r="65%">
        <stop offset="0%" stopColor="var(--chart-nose-start)" stopOpacity="0.45" />
        <stop offset="55%" stopColor="var(--chart-nose-mid)" stopOpacity="0.30" />
        <stop offset="100%" stopColor="var(--chart-nose-end)" stopOpacity="0.14" />
      </radialGradient>

      <radialGradient id={tasteGradId} cx="50%" cy="50%" r="65%">
        <stop offset="0%" stopColor="var(--chart-taste-start)" stopOpacity="0.45" />
        <stop offset="55%" stopColor="var(--chart-taste-mid)" stopOpacity="0.30" />
        <stop offset="100%" stopColor="var(--chart-taste-end)" stopOpacity="0.14" />
      </radialGradient>

      <radialGradient id={hubGradId} cx="45%" cy="40%" r="60%">
        <stop offset="0%" stopColor="var(--parchment-bg)" />
        <stop offset="75%" stopColor="var(--parchment-bg-alt)" />
        <stop offset="100%" stopColor="var(--parchment-border)" />
      </radialGradient>
    </defs>
  );
}
