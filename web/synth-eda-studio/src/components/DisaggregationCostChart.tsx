import React from 'react';
import type { WaferYieldAnalysis } from '../engines/siliconEngine';
import type { EdaTranslations } from '../i18n/translations';

interface DisaggregationCostChartProps {
  wafer: WaferYieldAnalysis;
  t: EdaTranslations;
}

export const DisaggregationCostChart: React.FC<DisaggregationCostChartProps> = ({ wafer, t }) => {
  const curve = wafer.d0_sweep_curve;
  const activeD0 = wafer.process_node.d0_per_cm2;

  const width = 560;
  const height = 272;
  const padL = 62;
  const padR = 22;
  const padT = 26;
  const padB = 46;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxCostRaw = Math.max(...curve.map((pt) => pt.monolithic_cost_usd), 1200);
  const maxY = Math.ceil(maxCostRaw / 500) * 500;
  const minD0 = 0.05;
  const maxD0 = 0.45;

  const xScale = (d0: number) =>
    padL + ((Math.max(minD0, Math.min(maxD0, d0)) - minD0) / (maxD0 - minD0)) * plotW;
  const yScale = (usd: number) => padT + plotH - (Math.min(maxY, usd) / maxY) * plotH;

  const buildPath = (getter: (pt: (typeof curve)[number]) => number) =>
    curve
      .map(
        (pt, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${xScale(pt.d0_per_cm2).toFixed(1)} ${yScale(getter(pt)).toFixed(1)}`
      )
      .join(' ');

  const monoPath = buildPath((p) => p.monolithic_cost_usd);
  const dualPath = buildPath((p) => p.dual_chiplet_cost_usd);
  const quadPath = buildPath((p) => p.quad_chiplet_cost_usd);

  const savingsAreaPath = [
    ...curve.map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${xScale(pt.d0_per_cm2).toFixed(1)} ${yScale(pt.monolithic_cost_usd).toFixed(1)}`
    ),
    ...[...curve]
      .reverse()
      .map(
        (pt) =>
          `L ${xScale(pt.d0_per_cm2).toFixed(1)} ${yScale(pt.quad_chiplet_cost_usd).toFixed(1)}`
      ),
    'Z',
  ].join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1.0].map((frac) => Math.round(maxY * frac));
  const activeX = xScale(activeD0);
  const flipLeft = activeX > width - 175;
  const monoNow = wafer.comparisons.monolithic_814.total_cost_per_good_package_usd;
  const quadNow = wafer.comparisons.quad_205.total_cost_per_good_package_usd;
  const midY = yScale((monoNow + quadNow) / 2);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        style={{
          display: 'block',
          background: '#090D16',
          border: '1px solid #222B3F',
        }}
        role="img"
        aria-label="Monolithic versus Chiplet Cost Per Good Package Curve across Defect Density D0"
      >
        {/* Horizontal Y gridlines */}
        {yTicks.map((tick) => {
          const y = yScale(tick);
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#1E273B" strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="#8292B2"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                ${tick}
              </text>
            </g>
          );
        })}

        {/* Vertical X ticks */}
        {curve.map((pt) => {
          const x = xScale(pt.d0_per_cm2);
          return (
            <g key={pt.d0_per_cm2}>
              <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#161E30" strokeWidth="1" />
              <text
                x={x}
                y={height - 22}
                textAnchor="middle"
                fill="#8292B2"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {pt.d0_per_cm2.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Disaggregation Savings Envelope */}
        <path d={savingsAreaPath} fill="#10B981" fillOpacity="0.10" />

        {/* Curves */}
        <path d={monoPath} fill="none" stroke="#EF4444" strokeWidth="2.2" />
        <path d={dualPath} fill="none" stroke="#8B5CF6" strokeWidth="1.8" strokeDasharray="5 3" />
        <path d={quadPath} fill="none" stroke="#10B981" strokeWidth="2.4" />

        {/* Active D0 Vertical Cursor */}
        <line
          x1={activeX}
          y1={padT}
          x2={activeX}
          y2={padT + plotH}
          stroke="#06B6D4"
          strokeWidth="1.4"
          strokeDasharray="3 3"
        />

        {/* Active Operating Points */}
        <circle
          cx={activeX}
          cy={yScale(monoNow)}
          r="4.5"
          fill="#EF4444"
          stroke="#07090F"
          strokeWidth="1.5"
        />
        <circle
          cx={activeX}
          cy={yScale(quadNow)}
          r="4.5"
          fill="#10B981"
          stroke="#07090F"
          strokeWidth="1.5"
        />

        {/* Savings Delta Badge with high-contrast pill background */}
        <g>
          <rect
            x={flipLeft ? activeX - 134 : activeX + 8}
            y={Math.max(padT + 4, Math.min(padT + plotH - 22, midY - 10))}
            width="126"
            height="18"
            rx="2"
            fill="#07090F"
            fillOpacity="0.88"
            stroke="#10B981"
            strokeWidth="0.8"
          />
          <text
            x={flipLeft ? activeX - 71 : activeX + 71}
            y={Math.max(padT + 16, Math.min(padT + plotH - 10, midY + 2.5))}
            textAnchor="middle"
            fill="#10B981"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            -{wafer.quad_disaggregation_savings_pct.toFixed(1)}% PKG COST
          </text>
        </g>

        {/* Axis Titles */}
        <text x={padL} y={15} fill="#9AA7C2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          {t.chartPkgCost}
        </text>
        <text
          x={padL + plotW / 2}
          y={height - 6}
          textAnchor="middle"
          fill="#9AA7C2"
          fontSize="9.5"
          fontFamily="JetBrains Mono, monospace"
        >
          {t.chartD0Axis}
        </text>
      </svg>

      <div className="chart-legend-row mono">
        <span style={{ color: '#EF4444' }}>--- MONO 814mm2: ${monoNow.toFixed(0)}/PKG</span>
        <span style={{ color: '#8B5CF6' }}>
          - - 2x 410mm2: ${wafer.comparisons.dual_410.total_cost_per_good_package_usd.toFixed(0)}/PKG
        </span>
        <span style={{ color: '#10B981' }}>--- 4x 205mm2: ${quadNow.toFixed(0)}/PKG</span>
      </div>
    </div>
  );
};
