'use client';

import { useState, useMemo, useId } from 'react';
import {
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Customized,
} from 'recharts';
import { Compass, PieChart } from 'lucide-react';
import type { FlavorProfile } from '@/types/spirit.types';
import { useLanguage } from '@/context/LanguageContext';
import { t as translate } from '@/lib/i18n/translations';
import { useFlavorTaxonomy } from '@/hooks/useFlavorTaxonomy';
import {
  useAromaPinState,
  useIsMobileViewport,
  type SensoryFilterMode,
} from '@/hooks/useAromaPinState';
import { cn } from '@/lib/utils';
import {
  CANONICAL_RADAR_CATEGORIES,
  getDynamicRadarCategories,
  computeRadarDimensionScore,
  getPrecisionRoundedPolygonPath,
  buildRadarChartData,
} from './radar-scoring';
import { computeActiveCategoriesData, mergeSensoryProfile } from './wheel-data';
import { SommelierCategoryLegendAndInspector } from './SommelierCategoryLegend';
import { RadarAxisTick } from './RadarAxisTick';
import {
  ActiveSensoryShape,
  RadarHubMedallion,
  RadarGradientDefs,
} from './ActiveSensoryShape';
import { WhiskyAromaWheel } from './WhiskyAromaWheel';
import { DynamicProfileSliders } from './DynamicProfileSliders';

// Re-export all public scoring helpers & sliders so callers/tests remain 100% compatible
export {
  CANONICAL_RADAR_CATEGORIES,
  getDynamicRadarCategories,
  computeRadarDimensionScore,
  getPrecisionRoundedPolygonPath,
  DynamicProfileSliders,
};

// ─── Types & Stable Defaults ──────────────────────────────────────────────────

export type VisualizerViewMode = 'wheel' | 'radar';

interface FlavorRadarChartProps {
  noseProfile: FlavorProfile;
  tasteProfile: FlavorProfile;
  noseFlavorTags?: string[];
  tasteFlavorTags?: string[];
  noseTagIntensities?: Record<string, number>;
  tasteTagIntensities?: Record<string, number>;
  onSelectTag?: (tagName: string) => void;
  className?: string;
}

const EMPTY_TAGS: string[] = [];
const EMPTY_INTENSITIES: Record<string, number> = {};

const SENSORY_FILTER_OPTIONS = [
  {
    mode: 'both' as const,
    labelKey: 'sensoryFilter_all' as const,
    activeDotClass: null,
    inactiveDotClass: null,
  },
  {
    mode: 'nose' as const,
    labelKey: 'sensoryFilter_nose' as const,
    activeDotClass:
      'bg-[var(--sensory-nose)] shadow-[0_0_6px_var(--sensory-nose)] ring-1 ring-white/60',
    inactiveDotClass: 'bg-[var(--sensory-nose)]/60',
  },
  {
    mode: 'taste' as const,
    labelKey: 'sensoryFilter_taste' as const,
    activeDotClass:
      'bg-[var(--sensory-taste)] shadow-[0_0_6px_var(--sensory-taste)] ring-1 ring-white/60',
    inactiveDotClass: 'bg-[var(--sensory-taste)]/60',
  },
] as const;

// ─── Main Component: Visualizer Toolbar + Dual Chart Engine ────────────────────

export function FlavorRadarChart({
  noseFlavorTags = EMPTY_TAGS,
  tasteFlavorTags = EMPTY_TAGS,
  noseTagIntensities = EMPTY_INTENSITIES,
  tasteTagIntensities = EMPTY_INTENSITIES,
  onSelectTag,
  className,
}: FlavorRadarChartProps) {
  const { language } = useLanguage();
  const taxonomy = useFlavorTaxonomy();
  const [viewMode, setViewMode] = useState<VisualizerViewMode>('radar');
  const [sensoryMode, setSensoryMode] = useState<SensoryFilterMode>('both');
  const isMobile = useIsMobileViewport();

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const noseGradId = `radar-nose-grad-${uid}`;
  const tasteGradId = `radar-taste-grad-${uid}`;
  const hubGradId = `radar-hub-grad-${uid}`;

  const {
    pinnedNode,
    hoveredNode,
    activeNode,
    togglePin,
    setHoveredNode,
    clearSelection,
  } = useAromaPinState();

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

  // Memoized dynamic Radar categories & chart data keyed on tags, intensities, taxonomy & language
  const dynamicRadarCategories = useMemo(
    () => getDynamicRadarCategories(taxonomy),
    [taxonomy]
  );

  const chartData = useMemo(
    () =>
      buildRadarChartData(
        dynamicRadarCategories,
        noseFlavorTags,
        tasteFlavorTags,
        noseTagIntensities,
        tasteTagIntensities,
        language
      ),
    [
      dynamicRadarCategories,
      noseFlavorTags,
      tasteFlavorTags,
      noseTagIntensities,
      tasteTagIntensities,
      language,
    ]
  );

  const noseLegend = language === 'DE' ? 'Nase' : 'Nose';
  const tasteLegend = language === 'DE' ? 'Geschmack' : 'Taste';

  return (
    <div
      className={cn(
        'flex flex-col w-full bg-[var(--parchment-bg)] border border-[var(--parchment-border)] rounded-xl shadow-xs overflow-hidden select-none',
        className
      )}
    >
      {/* ─── 1. Full-Width 2-Tab Bar (Netzdiagramm | Aromenrad) ─── */}
      <div className="px-3 sm:px-5 py-2.5 bg-[var(--parchment-bg-alt)]/60 border-b border-[var(--parchment-border)]/60 flex items-center shrink-0">
        <div className="grid grid-cols-2 gap-2 w-full p-1 rounded-xl bg-black/5 border border-[var(--parchment-border)]/40">
          <button
            type="button"
            onClick={() => {
              clearSelection();
              setViewMode('radar');
            }}
            className={cn(
              'flex items-center justify-center gap-2 py-2 px-3 rounded-lg font-display font-bold text-xs sm:text-sm tracking-wide transition-all duration-150 cursor-pointer truncate',
              viewMode === 'radar'
                ? 'bg-[var(--wood-selection)] text-white shadow-xs'
                : 'text-[var(--sepia-muted)] hover:text-[var(--foreground)] hover:bg-[var(--pub-bg-panel)]'
            )}
            title={language === 'DE' ? 'Netzdiagramm (Spider)' : 'Radar Chart (Spider)'}
          >
            <Compass size={15} className={viewMode === 'radar' ? 'text-white shrink-0' : 'text-[var(--sepia-muted)] shrink-0'} />
            <span>{translate('visualizerMode_radar', language)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              clearSelection();
              setViewMode('wheel');
            }}
            className={cn(
              'flex items-center justify-center gap-2 py-2 px-3 rounded-lg font-display font-bold text-xs sm:text-sm tracking-wide transition-all duration-150 cursor-pointer truncate',
              viewMode === 'wheel'
                ? 'bg-[var(--wood-selection)] text-white shadow-xs'
                : 'text-[var(--sepia-muted)] hover:text-[var(--foreground)] hover:bg-[var(--pub-bg-panel)]'
            )}
            title={language === 'DE' ? 'Aromenrad (Sunburst)' : 'Aroma Wheel (Sunburst)'}
          >
            <PieChart size={15} className={viewMode === 'wheel' ? 'text-white shrink-0' : 'text-[var(--sepia-muted)] shrink-0'} />
            <span>{translate('visualizerMode_wheel', language)}</span>
          </button>
        </div>
      </div>

      {/* ─── 2. Centered 3-Way Sensory Filter (Beide | Nase | Geschmack) ─── */}
      <div className="pt-3 pb-1 px-3 flex items-center justify-center">
        <div className="inline-flex rounded-full p-1 bg-[var(--pub-bg-alt)]/80 border border-[var(--parchment-border)] gap-1 select-none items-center shadow-2xs">
          {SENSORY_FILTER_OPTIONS.map(({ mode, labelKey, activeDotClass, inactiveDotClass }) => {
            const isActiveMode = sensoryMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  clearSelection();
                  setSensoryMode(mode);
                }}
                className={cn(
                  'flex items-center justify-center gap-1.5 px-3.5 py-1 rounded-full font-display font-bold text-xs tracking-wide transition-all duration-150 cursor-pointer min-h-[28px]',
                  isActiveMode
                    ? 'bg-[var(--wood-selection)] text-white shadow-xs'
                    : 'text-[var(--sepia-muted)] hover:text-[var(--foreground)] hover:bg-[var(--pub-bg-panel)]'
                )}
              >
                {activeDotClass && (
                  <span
                    className={cn(
                      'w-2 h-2 rounded-full shrink-0 transition-all',
                      isActiveMode ? activeDotClass : inactiveDotClass
                    )}
                  />
                )}
                <span>{translate(labelKey, language)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── 3. Visualizer Canvas & Legend ─── */}
      <div className="w-full flex justify-center p-1 sm:p-3 lg:p-4">
        {viewMode === 'wheel' ? (
          <WhiskyAromaWheel
            noseFlavorTags={noseFlavorTags}
            tasteFlavorTags={tasteFlavorTags}
            noseTagIntensities={noseTagIntensities}
            tasteTagIntensities={tasteTagIntensities}
            sensoryMode={sensoryMode}
            onSelectTag={onSelectTag}
            pinnedNode={pinnedNode}
            hoveredNode={hoveredNode}
            onTogglePin={togglePin}
            onHoverNode={setHoveredNode}
            onClearSelection={clearSelection}
          />
        ) : (
          <div className="w-full flex flex-col items-center gap-3">
            <div className="w-full h-[380px] xs:h-[400px] sm:h-[500px] md:h-[580px] lg:h-[640px] flex items-center justify-center relative pointer-events-none select-none">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 500, height: 500 }}>
                <RadarChart
                  data={chartData}
                  innerRadius={isMobile ? 32 : 40}
                  outerRadius={isMobile ? '92%' : '88%'}
                  margin={
                    isMobile
                      ? { top: 8, right: 8, bottom: 8, left: 8 }
                      : { top: 12, right: 45, bottom: 12, left: 45 }
                  }
                  style={{ outline: 'none' }}
                >
                  <RadarGradientDefs
                    noseGradId={noseGradId}
                    tasteGradId={tasteGradId}
                    hubGradId={hubGradId}
                  />

                  <PolarGrid
                    stroke="var(--parchment-border)"
                    strokeOpacity={activeNode ? 0.3 : 0.8}
                    strokeWidth={1.2}
                  />
                  <PolarAngleAxis
                    dataKey="shortDimension"
                    tick={
                      <RadarAxisTick
                        chartData={chartData}
                        activeCategoryId={activeNode?.categoryId ?? null}
                        sensoryMode={sensoryMode}
                      />
                    }
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 10]}
                    ticks={[0, 2.5, 5, 7.5, 10]}
                    tick={false}
                    axisLine={false}
                  />

                  {(sensoryMode === 'both' || sensoryMode === 'nose') && (
                    <Radar
                      name={noseLegend}
                      dataKey="Nose"
                      stroke="var(--sensory-nose)"
                      fill={`url(#${noseGradId})`}
                      fillOpacity={activeNode ? 0.08 : 0.85}
                      shape={
                        <ActiveSensoryShape
                          activeCategoryId={activeNode?.categoryId}
                          sensoryType="nose"
                          noseGradId={noseGradId}
                          tasteGradId={tasteGradId}
                        />
                      }
                      isAnimationActive={false}
                    />
                  )}

                  {(sensoryMode === 'both' || sensoryMode === 'taste') && (
                    <Radar
                      name={tasteLegend}
                      dataKey="Taste"
                      stroke="var(--sensory-taste)"
                      fill={`url(#${tasteGradId})`}
                      fillOpacity={activeNode ? 0.08 : 0.85}
                      shape={
                        <ActiveSensoryShape
                          activeCategoryId={activeNode?.categoryId}
                          sensoryType="taste"
                          noseGradId={noseGradId}
                          tasteGradId={tasteGradId}
                        />
                      }
                      isAnimationActive={false}
                    />
                  )}

                  <Customized component={RadarHubMedallion} hubGradId={hubGradId} />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            {/* ─── Level 2 & 3: Shared Interactive Category Legend and Sommelier Inspector ─── */}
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
        )}
      </div>
    </div>
  );
}
