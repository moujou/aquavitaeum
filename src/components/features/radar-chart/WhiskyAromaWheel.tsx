'use client';

import { useMemo, useCallback, useId, type MouseEvent as ReactMouseEvent } from 'react';
import { PieChart } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useFlavorTaxonomy } from '@/hooks/useFlavorTaxonomy';
import {
  useAromaPinState,
  isTouchOrMobileViewport,
  type SensoryFilterMode,
  type HoveredAromaNode,
} from '@/hooks/useAromaPinState';
import { cn } from '@/lib/utils';
import {
  WHEEL_GEOMETRY,
  polarToCartesian,
  CATEGORY_WHEEL_COLORS,
  getCategoryWheelColorConfig,
  computeActiveCategoriesData,
  mergeSensoryProfile,
  computeWheelTotalStats,
  buildWheelSlices,
  type ActiveCategoryData,
} from './wheel-data';
import {
  SommelierCategoryLegendAndInspector,
  type SommelierCategoryLegendProps,
} from './SommelierCategoryLegend';
import { WheelCenterHub } from './WheelCenterHub';

export type { SensoryFilterMode, HoveredAromaNode, ActiveCategoryData, SommelierCategoryLegendProps };
export {
  CATEGORY_WHEEL_COLORS,
  getCategoryWheelColorConfig,
  computeActiveCategoriesData,
  isTouchOrMobileViewport,
  SommelierCategoryLegendAndInspector,
};

const EMPTY_TAGS: string[] = [];
const EMPTY_INTENSITIES: Record<string, number> = {};

interface WhiskyAromaWheelProps {
  noseFlavorTags?: string[];
  tasteFlavorTags?: string[];
  noseTagIntensities?: Record<string, number>;
  tasteTagIntensities?: Record<string, number>;
  sensoryMode?: SensoryFilterMode;
  onSelectTag?: (tagName: string) => void;
  pinnedNode?: HoveredAromaNode | null;
  hoveredNode?: HoveredAromaNode | null;
  onTogglePin?: (node: HoveredAromaNode, e?: ReactMouseEvent) => void;
  onHoverNode?: (node: HoveredAromaNode | null) => void;
  onClearSelection?: () => void;
  className?: string;
}

export function WhiskyAromaWheel({
  noseFlavorTags = EMPTY_TAGS,
  tasteFlavorTags = EMPTY_TAGS,
  noseTagIntensities = EMPTY_INTENSITIES,
  tasteTagIntensities = EMPTY_INTENSITIES,
  sensoryMode = 'both',
  onSelectTag,
  pinnedNode: externalPinnedNode,
  hoveredNode: externalHoveredNode,
  onTogglePin: externalTogglePin,
  onHoverNode: externalHoverNode,
  onClearSelection: externalClearSelection,
  className,
}: WhiskyAromaWheelProps) {
  const { language } = useLanguage();
  const taxonomy = useFlavorTaxonomy();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const hubGradId = `wheel-hub-grad-${uid}`;
  const wheelBackingId = `wheel-backing-grad-${uid}`;
  const activeGlowId = `wheel-active-glow-${uid}`;

  const {
    pinnedNode: internalPinnedNode,
    hoveredNode: internalHoveredNode,
    togglePin: internalTogglePin,
    setHoveredNode: internalSetHoveredNode,
    clearSelection: internalClearSelection,
  } = useAromaPinState();

  const pinnedNode = externalPinnedNode !== undefined ? externalPinnedNode : internalPinnedNode;
  const hoveredNode = externalHoveredNode !== undefined ? externalHoveredNode : internalHoveredNode;
  const activeNode = hoveredNode || pinnedNode;
  const togglePin = externalTogglePin ?? internalTogglePin;
  const clearSelection = externalClearSelection ?? internalClearSelection;

  const setHoveredNode = useCallback(
    (node: HoveredAromaNode | null) => {
      if (node !== null && isTouchOrMobileViewport()) return;
      if (externalHoverNode) {
        externalHoverNode(node);
      } else {
        internalSetHoveredNode(node);
      }
    },
    [externalHoverNode, internalSetHoveredNode]
  );

  const { activeTags, tagIntensities } = useMemo(
    () =>
      mergeSensoryProfile(
        sensoryMode,
        noseFlavorTags,
        tasteFlavorTags,
        noseTagIntensities,
        tasteTagIntensities
      ),
    [sensoryMode, noseFlavorTags, tasteFlavorTags, noseTagIntensities, tasteTagIntensities]
  );

  const activeCategoriesData = useMemo(
    () => computeActiveCategoriesData(activeTags, tagIntensities, undefined, taxonomy),
    [activeTags, tagIntensities, taxonomy]
  );

  const totalStats = useMemo(
    () => computeWheelTotalStats(activeCategoriesData),
    [activeCategoriesData]
  );

  const renderedSlices = useMemo(
    () => buildWheelSlices(activeCategoriesData),
    [activeCategoriesData]
  );

  const { cx, cy, rCenter, rInnerStart, rInnerEnd, rMidEnd, rOuterMax, rMidGuide } = WHEEL_GEOMETRY;

  if (activeCategoriesData.length === 0) {
    return (
      <div
        className={cn(
          'relative flex flex-col items-center justify-center select-none w-full h-[400px] sm:h-[480px] lg:h-[520px] text-center p-6 gap-3',
          className
        )}
      >
        <div className="w-16 h-16 rounded-full bg-[var(--pub-bg-alt)] border border-[var(--parchment-border)] flex items-center justify-center text-[var(--brass-accent)] shadow-xs">
          <PieChart size={32} className="opacity-75" />
        </div>
        <p className="font-display font-bold text-base sm:text-lg text-[var(--sepia-text)]">
          {language === 'DE' ? 'Keine Aromen ausgewählt' : 'No aromas selected'}
        </p>
        <p className="font-body text-xs sm:text-sm text-[var(--sepia-muted)] max-w-sm">
          {language === 'DE'
            ? 'Wähle Aromen unter Nase oder Geschmack aus, um dein dynamisches Aromenrad aufzubauen.'
            : 'Select aroma notes for nose or palate to dynamically build your custom aroma wheel.'}
        </p>
      </div>
    );
  }

  return (
    <div className={cn('relative flex flex-col items-center select-none w-full gap-3', className)}>
      {/* ─── Grand Sunburst SVG Visualizer (Purely Visual, Controlled via Legend Below) ─── */}
      <div className="relative w-full max-w-[440px] sm:max-w-[500px] lg:max-w-[540px] aspect-square flex items-center justify-center pointer-events-none select-none">
        <svg
          viewBox="0 0 440 440"
          className="w-full h-full drop-shadow-[0_6px_20px_rgba(43,30,20,0.14)] transition-all duration-300 outline-none"
        >
          <defs>
            <radialGradient id={hubGradId} cx="45%" cy="40%" r="60%">
              <stop offset="0%" stopColor="var(--parchment-bg)" />
              <stop offset="75%" stopColor="var(--parchment-bg-alt)" />
              <stop offset="100%" stopColor="var(--parchment-border)" />
            </radialGradient>

            <radialGradient id={wheelBackingId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--parchment-bg-alt)" stopOpacity="0.45" />
              <stop offset="70%" stopColor="var(--parchment-bg)" stopOpacity="0.2" />
              <stop offset="100%" stopColor="transparent" stopOpacity="0" />
            </radialGradient>

            <filter id={activeGlowId} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1" stdDeviation="3" floodColor="rgba(201, 122, 30, 0.45)" />
            </filter>
          </defs>

          {/* Canvas Ambient Backing & Concentric Guide Tracks */}
          <circle cx={cx} cy={cy} r={rOuterMax + 4} fill={`url(#${wheelBackingId})`} />
          <circle cx={cx} cy={cy} r={rInnerEnd} fill="none" stroke="var(--parchment-border)" strokeWidth="0.75" opacity="0.35" />
          <circle cx={cx} cy={cy} r={rMidEnd} fill="none" stroke="var(--parchment-border)" strokeWidth="0.75" opacity="0.35" />
          <circle cx={cx} cy={cy} r={rMidGuide} fill="none" stroke="var(--brass-accent)" strokeWidth="0.85" strokeDasharray="3,3" opacity="0.4" />
          <circle cx={cx} cy={cy} r={rOuterMax} fill="none" stroke="var(--parchment-border)" strokeWidth="1" strokeDasharray="4,5" opacity="0.35" />

          {/* ─── Layer 1: Inner Category Ring (Floating Slices) ─── */}
          {renderedSlices.map((slice) => {
            const isCatActive = activeNode?.categoryId === slice.category.id;
            const isDimmed = activeNode !== null && !isCatActive;
            const midAngle = (slice.startAngle + slice.endAngle) / 2;
            const iconPos = polarToCartesian(cx, cy, (rInnerStart + rInnerEnd) / 2, midAngle);

            const catNodeData: HoveredAromaNode = {
              type: 'category',
              categoryId: slice.category.id,
              categoryName: slice.category.name[language],
              categoryEmoji: slice.category.emoji,
              score: slice.maxIntensity,
              tagCount: slice.activeCount,
              color: slice.colorConfig.base,
            };

            return (
              <g
                key={slice.category.id}
                className="cursor-pointer transition-all duration-200"
                opacity={isDimmed ? 0.38 : 1}
                onClick={(e) => togglePin(catNodeData, e)}
                onMouseEnter={() => setHoveredNode(catNodeData)}
                onMouseLeave={() => setHoveredNode(null)}
              >
                <path
                  d={slice.innerPath}
                  fill={slice.colorConfig.base}
                  fillOpacity={isCatActive ? 0.98 : 0.88}
                  stroke={isCatActive ? 'var(--brass-accent)' : slice.colorConfig.stroke}
                  strokeWidth={isCatActive ? '2.5' : '1'}
                  strokeLinejoin="round"
                  filter={isCatActive ? `url(#${activeGlowId})` : undefined}
                  className="transition-all duration-200 hover:brightness-115"
                />
                <text
                  x={iconPos.x}
                  y={iconPos.y + 6}
                  textAnchor="middle"
                  fontSize="17"
                  className="select-none pointer-events-none drop-shadow-xs transition-transform duration-200"
                >
                  {slice.category.emoji}
                </text>
              </g>
            );
          })}

          {/* ─── Layer 2: Middle Subcategory Ring (Floating Slices) ─── */}
          {renderedSlices.map((slice) =>
            slice.midSlices.map((subSlice, subIdx) => {
              const isSubActive = activeNode?.subcategoryName === subSlice.subcategory.name[language];
              const isCatActive = activeNode?.categoryId === slice.category.id;
              const isDimmed = activeNode !== null && !isCatActive;

              const subNodeData: HoveredAromaNode = {
                type: 'subcategory',
                categoryId: slice.category.id,
                categoryName: slice.category.name[language],
                categoryEmoji: slice.category.emoji,
                subcategoryName: subSlice.subcategory.name[language],
                tagCount: subSlice.activeDescriptors.length,
                color: slice.colorConfig.base,
              };

              return (
                <path
                  key={`${slice.category.id}_${subSlice.subcategory.id}_${subIdx}`}
                  d={subSlice.path}
                  fill={slice.colorConfig.light}
                  fillOpacity={isSubActive ? 0.95 : 0.76}
                  stroke={isSubActive ? 'var(--brass-accent)' : slice.colorConfig.stroke}
                  strokeWidth={isSubActive ? '2.2' : '0.8'}
                  strokeLinejoin="round"
                  opacity={isDimmed ? 0.38 : 1}
                  className="cursor-pointer transition-all duration-200 hover:brightness-115"
                  onClick={(e) => togglePin(subNodeData, e)}
                  onMouseEnter={() => setHoveredNode(subNodeData)}
                  onMouseLeave={() => setHoveredNode(null)}
                />
              );
            })
          )}

          {/* ─── Layer 3: Outer Active Aroma Descriptors (Floating Petals with Intensity) ─── */}
          {renderedSlices.map((slice) =>
            slice.outerPetals.map((petal, petalIdx) => {
              const desc = petal.descriptor;
              const tagName = desc.name[language] ?? desc.name.EN;
              const isPetalActive = activeNode?.tagName === tagName;
              const isCatActive = activeNode?.categoryId === slice.category.id;
              const isDimmed = activeNode !== null && !isCatActive;

              const petalNodeData: HoveredAromaNode = {
                type: 'descriptor',
                categoryId: slice.category.id,
                categoryName: slice.category.name[language],
                categoryEmoji: slice.category.emoji,
                subcategoryName: petal.subcategory.name[language],
                tagName,
                score: petal.intensity,
                tagCount: slice.activeCount,
                color: slice.colorConfig.base,
              };

              return (
                <g
                  key={`${slice.category.id}_${petal.subcategory.id}_${desc.id}_${petalIdx}`}
                  className="cursor-pointer transition-all duration-200"
                  opacity={isDimmed ? 0.38 : 1}
                  onClick={(e) => {
                    togglePin(petalNodeData, e);
                    onSelectTag?.(desc.name.EN);
                  }}
                  onMouseEnter={() => setHoveredNode(petalNodeData)}
                  onMouseLeave={() => setHoveredNode(null)}
                >
                  <path
                    d={petal.path}
                    fill={slice.colorConfig.base}
                    fillOpacity={isPetalActive ? 1 : 0.92}
                    stroke={isPetalActive ? 'var(--brass-accent)' : slice.colorConfig.stroke}
                    strokeWidth={isPetalActive ? '2.5' : '1.2'}
                    strokeLinejoin="round"
                    filter={isPetalActive ? `url(#${activeGlowId})` : undefined}
                    className="hover:brightness-125 transition-all duration-150"
                  />
                  <circle
                    cx={petal.tipPoint.x}
                    cy={petal.tipPoint.y}
                    r={isPetalActive ? 4.5 : 2.5}
                    fill={isPetalActive ? 'var(--brass-accent)' : '#FFFFFF'}
                    stroke={isPetalActive ? 'var(--brass-accent)' : slice.colorConfig.stroke}
                    strokeWidth={isPetalActive ? '2' : '1'}
                    className="pointer-events-none drop-shadow-xs"
                  />
                  {petal.itemAngleSpan >= 10 && (
                    <text
                      x={petal.labelPoint.x}
                      y={petal.labelPoint.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={petal.itemAngleSpan >= 16 ? '11.5' : '9.5'}
                      fontWeight="900"
                      fontFamily="'Inter', system-ui, sans-serif"
                      fill="#FFFFFF"
                      className="pointer-events-none select-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] tabular-nums"
                    >
                      {petal.intensity}
                    </text>
                  )}
                </g>
              );
            })
          )}

          {/* ─── Center Hub (Luxury Embossed Tasting Medallion) ─── */}
          <WheelCenterHub
            cx={cx}
            cy={cy}
            rCenter={rCenter}
            hubGradId={hubGradId}
            activeNode={activeNode}
            totalStats={totalStats}
            language={language}
            onClearSelection={clearSelection}
          />
        </svg>
      </div>

      {/* ─── Level 2 & 3: Shared Category Legend and Sommelier Inspector ─── */}
      <SommelierCategoryLegendAndInspector
        activeCategoriesData={activeCategoriesData}
        activeNode={activeNode}
        pinnedNode={pinnedNode}
        language={language}
        togglePin={togglePin}
        setHoveredNode={setHoveredNode}
        clearSelection={clearSelection}
        onSelectTag={onSelectTag}
      />
    </div>
  );
}
