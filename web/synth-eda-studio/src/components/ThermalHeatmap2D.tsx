import React, { useState } from 'react';
import {
  HBM4_REFRESH_LIMIT_C,
  THERMAL_GRID_SIZE,
  type ThermalGridResult,
  temperatureToHex,
} from '../engines/siliconEngine';

interface ThermalHeatmap2DProps {
  thermal: ThermalGridResult;
}

export const ThermalHeatmap2D: React.FC<ThermalHeatmap2DProps> = ({ thermal }) => {
  const [hovered, setHovered] = useState<{ r: number; c: number } | null>(null);
  const [hotR, hotC] = thermal.telemetry.hotspot_cell;

  const activeR = hovered ? hovered.r : hotR;
  const activeC = hovered ? hovered.c : hotC;
  const probeTemp = thermal.temperature_grid_c[activeR][activeC];
  const probePower = thermal.power_grid_w[activeR][activeC];
  const probeZone = thermal.zone_grid[activeR][activeC];

  const cellPx = 19;
  const svgSize = THERMAL_GRID_SIZE * cellPx;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '14px',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ position: 'relative' }}>
          <svg
            viewBox={`0 0 ${svgSize} ${svgSize}`}
            width="100%"
            style={{
              maxWidth: '304px',
              display: 'block',
              border: '1px solid #222B3F',
              background: '#07090F',
            }}
            role="img"
            aria-label="16 by 16 CoWoS-L Finite-Difference Thermal Contour Grid"
          >
            {thermal.temperature_grid_c.map((row, r) =>
              row.map((tempC, c) => {
                const zone = thermal.zone_grid[r][c];
                const isHotspot = r === hotR && c === hotC;
                const isActive = r === activeR && c === activeC;
                const fill = temperatureToHex(tempC);
                const stroke = isHotspot
                  ? '#FFFFFF'
                  : isActive
                    ? '#06B6D4'
                    : zone === 'COMPUTE'
                      ? 'rgba(139, 92, 246, 0.45)'
                      : zone === 'HBM4'
                        ? 'rgba(6, 182, 212, 0.5)'
                        : zone === 'UCIE_BRIDGE'
                          ? 'rgba(249, 115, 22, 0.55)'
                          : 'rgba(15, 23, 42, 0.75)';
                return (
                  <g
                    key={`${r}-${c}`}
                    onMouseEnter={() => setHovered({ r, c })}
                    onMouseLeave={() => setHovered(null)}
                    style={{ cursor: 'crosshair' }}
                  >
                    <rect
                      x={c * cellPx}
                      y={r * cellPx}
                      width={cellPx - 0.5}
                      height={cellPx - 0.5}
                      fill={fill}
                      fillOpacity={zone === 'SUBSTRATE' ? 0.55 : 0.92}
                      stroke={stroke}
                      strokeWidth={isHotspot || isActive ? 1.6 : 0.6}
                    />
                    {isHotspot && (
                      <circle
                        cx={c * cellPx + cellPx / 2}
                        cy={r * cellPx + cellPx / 2}
                        r={3.2}
                        fill="#07090F"
                        stroke="#FFFFFF"
                        strokeWidth={1.2}
                      />
                    )}
                  </g>
                );
              })
            )}
          </svg>
        </div>

        <div
          style={{
            flex: '1 1 210px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div className="kpi-card">
            <span className="kpi-label">
              {hovered ? 'FEA CELL PROBE' : 'PEAK HOTSPOT PROBE'} // ({activeR}, {activeC})
            </span>
            <span
              className="kpi-value"
              style={{ color: temperatureToHex(probeTemp), fontSize: '18px' }}
            >
              {probeTemp.toFixed(2)} C
            </span>
            <span className="kpi-sub">
              ZONE: {probeZone} | FLUX: {probePower.toFixed(2)} W
            </span>
          </div>

          <div
            style={{
              background: '#090D16',
              border: '1px solid #222B3F',
              padding: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div
              className="mono"
              style={{
                fontSize: '10px',
                color: '#647494',
                letterSpacing: '0.07em',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>8x HBM4 STACK COUPLING</span>
              <span>LIMIT: {HBM4_REFRESH_LIMIT_C}C</span>
            </div>

            {thermal.hbm4_stacks.map((stack) => {
              const pct = Math.min(100, Math.max(8, ((stack.max_temp_c - 25) / 115) * 100));
              const barColor = stack.refresh_2x_triggered ? '#EF4444' : '#06B6D4';
              return (
                <div
                  key={stack.id}
                  className="mono"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '64px 1fr 56px',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '10px',
                  }}
                >
                  <span style={{ color: '#9AA7C2' }}>{stack.id}</span>
                  <div
                    style={{
                      height: '6px',
                      background: '#131A2C',
                      border: '1px solid #222B3F',
                      position: 'relative',
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        background: barColor,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      textAlign: 'right',
                      color: stack.refresh_2x_triggered ? '#EF4444' : '#E8EEFC',
                      fontWeight: stack.refresh_2x_triggered ? 700 : 500,
                    }}
                  >
                    {stack.max_temp_c.toFixed(1)}C
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
