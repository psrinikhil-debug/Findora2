import React, { useMemo } from 'react';
import { Crosshair, MapPin, RotateCcw } from 'lucide-react';
import {
  CAMPUS_ZONES,
  CAMPUS_ZONE_LIST,
  type CampusZoneId,
  type PublicCaseView,
} from '../lib/schemas';

interface SpatialRadarMapProps {
  cases: PublicCaseView[];
  selectedZone: CampusZoneId | null;
  onSelectZone: (zone: CampusZoneId | null) => void;
  selectedCaseId: string | null;
  onSelectCase: (caseId: string) => void;
}

export const SpatialRadarMap: React.FC<SpatialRadarMapProps> = ({
  cases,
  selectedZone,
  onSelectZone,
  selectedCaseId,
  onSelectCase,
}) => {
  // Unique undirected adjacency corridors for campus spatial graph
  const graphEdges = useMemo(() => {
    const seen = new Set<string>();
    const edges: Array<{ from: CampusZoneId; to: CampusZoneId }> = [];
    for (const zone of CAMPUS_ZONE_LIST) {
      for (const neighbor of zone.adjacent) {
        const key = [zone.id, neighbor].sort().join('--');
        if (!seen.has(key)) {
          seen.add(key);
          edges.push({ from: zone.id, to: neighbor });
        }
      }
    }
    return edges;
  }, []);

  // Group cases per sector for pin offsets and sector counts
  const casesByZone = useMemo(() => {
    const map = new Map<CampusZoneId, PublicCaseView[]>();
    for (const zone of CAMPUS_ZONE_LIST) {
      map.set(zone.id, []);
    }
    for (const c of cases) {
      map.get(c.zone)?.push(c);
    }
    return map;
  }, [cases]);

  // Dashed AI match vector lines linking matched pairs across sectors
  const matchVectors = useMemo(() => {
    return cases
      .filter(
        (c) =>
          c.matchedCounterpartZone &&
          c.matchConfidence &&
          c.status !== 'reported'
      )
      .map((c) => {
        const from = CAMPUS_ZONES[c.zone];
        const to = CAMPUS_ZONES[c.matchedCounterpartZone!];
        const sameZone = c.zone === c.matchedCounterpartZone;
        return {
          id: c.id,
          fromX: from.x,
          fromY: from.y,
          toX: sameZone ? to.x + 28 : to.x,
          toY: sameZone ? to.y - 22 : to.y,
          confidence: c.matchConfidence!,
          isSelected: c.id === selectedCaseId,
          isNearMiss: c.matchConfidence! < 78,
        };
      });
  }, [cases, selectedCaseId]);

  return (
    <section
      aria-label="Campus Spatial Radar Map"
      className="rounded-xl border border-[#E5E0D5] dark:border-[#242B37] bg-white dark:bg-[#151A22] flex flex-col"
    >
      <div className="px-5 py-4 border-b border-[#EFECE4] dark:border-[#242B37] flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#12151C] dark:text-[#F4F2ED]">
            Campus Spatial Radar
          </h2>
          <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
            Click a sector node to filter investigations
          </p>
        </div>
        {selectedZone && (
          <button
            type="button"
            onClick={() => onSelectZone(null)}
            className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            All sectors
          </button>
        )}
      </div>

      {/* Interactive SVG Campus Sector Graph */}
      <div className="p-4">
        <div className="rounded-lg border border-[#EAE5DA] dark:border-[#202734] bg-[#FAF8F3] dark:bg-[#0F141B] overflow-hidden">
          <svg
            viewBox="0 0 474 334"
            className="w-full h-auto block select-none"
            role="img"
            aria-label="Interactive campus radar showing 6 sectors, Lost and Found pins, and AI match vectors"
          >
            {/* Subtle Architectural Grid & Radar Rings */}
            <defs>
              <pattern
                id="radar-grid"
                width="32"
                height="32"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  className="stroke-stone-200/80 dark:stroke-slate-800/70"
                  strokeWidth="0.75"
                />
              </pattern>
            </defs>
            <rect width="474" height="334" fill="url(#radar-grid)" />

            {/* Concentric Radar Range Circles centered on Student Union */}
            <circle
              cx="248"
              cy="168"
              r="76"
              fill="none"
              className="stroke-stone-300/60 dark:stroke-slate-700/50"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            <circle
              cx="248"
              cy="168"
              r="142"
              fill="none"
              className="stroke-stone-300/50 dark:stroke-slate-700/40"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
            <circle
              cx="248"
              cy="168"
              r="204"
              fill="none"
              className="stroke-stone-300/40 dark:stroke-slate-800/60"
              strokeWidth="1"
            />

            {/* Spatial Adjacency Corridors (78% adjacent zone graph edges) */}
            {graphEdges.map(({ from, to }) => {
              const z1 = CAMPUS_ZONES[from];
              const z2 = CAMPUS_ZONES[to];
              const highlighted = selectedZone === from || selectedZone === to;
              return (
                <line
                  key={`${from}-${to}`}
                  x1={z1.x}
                  y1={z1.y}
                  x2={z2.x}
                  y2={z2.y}
                  className={
                    highlighted
                      ? 'stroke-amber-500/70 dark:stroke-amber-400/60'
                      : 'stroke-stone-300 dark:stroke-slate-700'
                  }
                  strokeWidth={highlighted ? 1.8 : 1.1}
                />
              );
            })}

            {/* Dashed AI Match Vector Lines */}
            {matchVectors.map((vec) => (
              <g key={`vec-${vec.id}`}>
                <line
                  x1={vec.fromX}
                  y1={vec.fromY}
                  x2={vec.toX}
                  y2={vec.toY}
                  className={
                    vec.isSelected
                      ? 'stroke-emerald-500 dark:stroke-emerald-400'
                      : vec.isNearMiss
                      ? 'stroke-amber-500/80'
                      : 'stroke-emerald-600/75 dark:stroke-emerald-400/70'
                  }
                  strokeWidth={vec.isSelected ? 2.6 : 1.75}
                  strokeDasharray="5 4"
                />
                {/* Midpoint confidence tag */}
                <g
                  transform={`translate(${(vec.fromX + vec.toX) / 2}, ${(vec.fromY + vec.toY) / 2 - 6})`}
                >
                  <rect
                    x="-17"
                    y="-8"
                    width="34"
                    height="15"
                    rx="4"
                    className="fill-[#12151C] dark:fill-[#0D1015] stroke-amber-500/50"
                    strokeWidth="0.75"
                  />
                  <text
                    textAnchor="middle"
                    y="3"
                    className="fill-amber-300 font-mono text-[9px] font-semibold"
                  >
                    {vec.confidence}%
                  </text>
                </g>
              </g>
            ))}

            {/* Clickable Sector Nodes + Pulsing Lost (Coral) / Found (Amber) Pins */}
            {CAMPUS_ZONE_LIST.map((zone) => {
              const zoneCases = casesByZone.get(zone.id) ?? [];
              const isSelected = selectedZone === zone.id;
              const hasLost = zoneCases.some((c) => c.type === 'lost');
              const hasFound = zoneCases.some((c) => c.type === 'found');
              const hasActiveCase = zoneCases.some((c) => c.id === selectedCaseId);

              return (
                <g
                  key={zone.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`${zone.name} sector, ${zoneCases.length} case${zoneCases.length === 1 ? '' : 's'}`}
                  onClick={() => onSelectZone(isSelected ? null : zone.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectZone(isSelected ? null : zone.id);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Subtle sector footprint */}
                  <circle
                    cx={zone.x}
                    cy={zone.y}
                    r={isSelected ? 27 : 22}
                    className={
                      isSelected
                        ? 'fill-amber-500/15 stroke-amber-500 dark:fill-amber-400/15 dark:stroke-amber-400'
                        : hasActiveCase
                        ? 'fill-emerald-500/12 stroke-emerald-600/70 dark:stroke-emerald-400/70'
                        : 'fill-white/95 dark:fill-[#161C26] stroke-stone-300 dark:stroke-slate-700 hover:stroke-amber-500'
                    }
                    strokeWidth={isSelected || hasActiveCase ? 2 : 1.25}
                  />

                  {/* Pulsing Radar Ring for active Lost / Found pins */}
                  {(hasLost || hasFound) && (
                    <circle
                      cx={zone.x}
                      cy={zone.y}
                      r={24}
                      fill="none"
                      className={`radar-ping ${
                        hasLost && !hasFound ? 'stroke-rose-500' : 'stroke-amber-500'
                      }`}
                      strokeWidth="1.5"
                    />
                  )}

                  {/* Case Pins around the sector */}
                  {zoneCases.map((c, idx) => {
                    const angle = (idx / Math.max(1, zoneCases.length)) * Math.PI * 2 - Math.PI / 4;
                    const offset = zoneCases.length === 1 ? 0 : 9;
                    const px = zone.x + Math.cos(angle) * offset;
                    const py = zone.y + Math.sin(angle) * offset;
                    const isCaseSelected = c.id === selectedCaseId;
                    const pinFill =
                      c.status === 'recovered'
                        ? 'fill-emerald-500'
                        : c.type === 'lost'
                        ? 'fill-rose-500'
                        : 'fill-amber-500';

                    return (
                      <circle
                        key={c.id}
                        cx={px}
                        cy={py}
                        r={isCaseSelected ? 6 : 4.8}
                        className={`${pinFill} stroke-white dark:stroke-[#0F141B]`}
                        strokeWidth={isCaseSelected ? 2 : 1.2}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onSelectCase(c.id);
                        }}
                      >
                        <title>{`${c.id} · ${c.title} (${c.type.toUpperCase()})`}</title>
                      </circle>
                    );
                  })}

                  {/* Empty sector center dot */}
                  {zoneCases.length === 0 && (
                    <circle
                      cx={zone.x}
                      cy={zone.y}
                      r={3.5}
                      className="fill-stone-400 dark:fill-slate-600"
                    />
                  )}

                  {/* Sector label */}
                  <text
                    x={zone.x}
                    y={zone.y + 36}
                    textAnchor="middle"
                    className={`font-display text-[11px] font-semibold ${
                      isSelected
                        ? 'fill-amber-700 dark:fill-amber-300'
                        : 'fill-[#12151C] dark:fill-[#E5E7EB]'
                    }`}
                  >
                    {zone.name}
                  </text>
                  <text
                    x={zone.x}
                    y={zone.y + 48}
                    textAnchor="middle"
                    className="fill-stone-500 dark:fill-slate-400 font-mono text-[9.5px]"
                  >
                    {zoneCases.length} {zoneCases.length === 1 ? 'case' : 'cases'}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Clean Unboxed Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden="true" />
              Lost Pin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
              Found Pin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Recovered
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
            <span
              className="w-4 border-t-2 border-dashed border-emerald-500 inline-block"
              aria-hidden="true"
            />
            AI Vector
          </span>
        </div>
      </div>

      {/* Sector Directory & Adjacency Quick Filter */}
      <div className="px-5 py-3.5 border-t border-[#EFECE4] dark:border-[#242B37] space-y-2">
        <div className="flex items-center justify-between text-xs font-medium text-stone-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <Crosshair className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            Sector Nodes (Graph Weight 25%)
          </span>
          <span className="font-mono text-[11px]">96% / 78% / 35%</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {CAMPUS_ZONE_LIST.map((zone) => {
            const count = casesByZone.get(zone.id)?.length ?? 0;
            const active = selectedZone === zone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => onSelectZone(active ? null : zone.id)}
                className={`px-2.5 py-2 rounded-lg text-left text-xs transition-colors flex items-center justify-between gap-1 cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200 font-semibold border border-amber-500/40'
                    : 'bg-[#FAF8F3] dark:bg-[#10151D] text-stone-700 dark:text-slate-300 border border-transparent hover:border-[#DDD7C9] dark:hover:border-[#2A3241]'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <MapPin className="h-3 w-3 shrink-0 text-stone-400" aria-hidden="true" />
                  <span className="truncate">{zone.name}</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-slate-400 shrink-0">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
