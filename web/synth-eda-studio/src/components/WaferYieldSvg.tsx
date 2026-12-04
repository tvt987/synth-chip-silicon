import React, { useState } from 'react';
import {
  EFFECTIVE_WAFER_RADIUS_MM,
  WAFER_RADIUS_MM,
  type WaferDieCell,
  type WaferYieldAnalysis,
} from '../engines/siliconEngine';
import type { EdaTranslations } from '../i18n/translations';

interface WaferYieldSvgProps {
  wafer: WaferYieldAnalysis;
  t: EdaTranslations;
}

export const WaferYieldSvg: React.FC<WaferYieldSvgProps> = ({ wafer, t }) => {
  const [hoveredDie, setHoveredDie] = useState<WaferDieCell | null>(null);
  const { wafer_map: wm, selected } = wafer;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'center', position: 'relative' }}>
        <svg
          viewBox="-166 -168 332 336"
          width="100%"
          style={{ maxWidth: '410px', height: 'auto', display: 'block' }}
          role="img"
          aria-label="300mm Silicon Wafer Die-Map with Good and Defect-Hit Dies"
        >
          <defs>
            <radialGradient id="waferSubstrateGrad" cx="42%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#162036" />
              <stop offset="72%" stopColor="#0C1220" />
              <stop offset="100%" stopColor="#070B14" />
            </radialGradient>
            <clipPath id="waferClip">
              <circle cx="0" cy="0" r={WAFER_RADIUS_MM} />
            </clipPath>
          </defs>

          {/* Outer 300mm Silicon Wafer Plate */}
          <circle
            cx="0"
            cy="0"
            r={WAFER_RADIUS_MM}
            fill="url(#waferSubstrateGrad)"
            stroke="#334161"
            strokeWidth="1.5"
          />

          {/* 3mm Edge Exclusion Keep-Out Ring (R_eff = 147mm) */}
          <circle
            cx="0"
            cy="0"
            r={EFFECTIVE_WAFER_RADIUS_MM}
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="0.9"
            strokeDasharray="3.2 2.4"
            opacity="0.7"
          />

          {/* Crosshair Reticle Reference Axes */}
          <line
            x1={-WAFER_RADIUS_MM}
            y1="0"
            x2={WAFER_RADIUS_MM}
            y2="0"
            stroke="#222B3F"
            strokeWidth="0.6"
          />
          <line
            x1="0"
            y1={-WAFER_RADIUS_MM}
            x2="0"
            y2={WAFER_RADIUS_MM}
            stroke="#222B3F"
            strokeWidth="0.6"
          />

          {/* Stepped Silicon Dies */}
          <g clipPath="url(#waferClip)">
            {wm.dies.map((die) => {
              const x = die.cx_mm - wm.die_width_mm / 2;
              const y = -die.cy_mm - wm.die_height_mm / 2;
              const isGood = die.status === 'good';
              const isHover = hoveredDie?.id === die.id;
              return (
                <rect
                  key={die.id}
                  x={x}
                  y={y}
                  width={wm.die_width_mm}
                  height={wm.die_height_mm}
                  fill={isGood ? '#10B981' : '#EF4444'}
                  fillOpacity={isHover ? 0.92 : isGood ? 0.56 : 0.68}
                  stroke={isHover ? '#FFFFFF' : isGood ? '#064E3B' : '#7F1D1D'}
                  strokeWidth={isHover ? 1.2 : 0.45}
                  onMouseEnter={() => setHoveredDie(die)}
                  onMouseLeave={() => setHoveredDie(null)}
                  style={{ cursor: 'crosshair' }}
                />
              );
            })}

            {/* Clustered Spatial Defect Coordinates */}
            {wm.defects.map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x_mm}
                cy={-pt.y_mm}
                r="1.35"
                fill="#F97316"
                stroke="#07090F"
                strokeWidth="0.35"
                pointerEvents="none"
              />
            ))}
          </g>

          {/* SEMI 300mm Wafer Orientation Notch at 6 o'clock */}
          <path
            d={`M -4.2 ${WAFER_RADIUS_MM - 0.5} L 0 ${WAFER_RADIUS_MM - 5.2} L 4.2 ${WAFER_RADIUS_MM - 0.5} Z`}
            fill="#07090F"
            stroke="#334161"
            strokeWidth="0.9"
          />

          {/* Dimension Annotations */}
          <text
            x="0"
            y={-WAFER_RADIUS_MM - 7}
            textAnchor="middle"
            fill="#8292B2"
            fontSize="6.4"
            fontFamily="JetBrains Mono, monospace"
          >
            {t.waferBanner}
          </text>
        </svg>
      </div>

      <div className="kpi-grid-3">
        <div className="kpi-card">
          <span className="kpi-label">{t.kpiGoodKgd}</span>
          <span className="kpi-value text-emerald">{wm.simulated_good_dies}</span>
          <span className="kpi-sub">
            / {wm.total_dies} DPW ({wm.simulated_yield_pct.toFixed(1)}%)
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">{t.kpiDefectHit}</span>
          <span className="kpi-value text-crimson">{wm.simulated_defective_dies}</span>
          <span className="kpi-sub">{wm.defect_count} DEFECT HITS</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">
            {hoveredDie ? `${t.kpiDieProbe} #${hoveredDie.id}` : t.kpiSiliconUtil}
          </span>
          <span className="kpi-value text-cyan">
            {hoveredDie
              ? hoveredDie.status.toUpperCase()
              : `${selected.wafer_area_utilization_pct.toFixed(1)}%`}
          </span>
          <span className="kpi-sub">
            {hoveredDie
              ? `(${hoveredDie.cx_mm.toFixed(1)}, ${hoveredDie.cy_mm.toFixed(1)})mm | ${hoveredDie.defect_hits} hits`
              : `${selected.die_width_mm}x${selected.die_height_mm}mm (${selected.single_die_area_mm2}mm2)`}
          </span>
        </div>
      </div>
    </div>
  );
};
