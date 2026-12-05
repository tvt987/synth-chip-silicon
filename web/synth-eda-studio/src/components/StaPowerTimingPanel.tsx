import React from 'react';
import {
  type CmosPowerBreakdownResult,
  type ElmoreStaTimingResult,
  type RentsRuleWirelengthResult,
  type ThermalGridResult,
} from '../engines/siliconEngine';
import { ThermalHeatmap2D } from './ThermalHeatmap2D';
import type { EdaTranslations } from '../i18n/translations';

export interface StaPowerTimingPanelProps {
  thermal: ThermalGridResult;
  rent: RentsRuleWirelengthResult;
  sta: ElmoreStaTimingResult;
  cmos: CmosPowerBreakdownResult;
  clockFreqGhz: number;
  onChangeClockFreqGhz: (ghz: number) => void;
  rentExponentP: number;
  onChangeRentExponentP: (p: number) => void;
  activityAlpha: number;
  onChangeActivityAlpha: (alpha: number) => void;
  t: EdaTranslations;
}

export const StaPowerTimingPanel: React.FC<StaPowerTimingPanelProps> = ({
  thermal,
  rent,
  sta,
  cmos,
  clockFreqGhz,
  onChangeClockFreqGhz,
  rentExponentP,
  onChangeRentExponentP,
  activityAlpha,
  onChangeActivityAlpha,
  t,
}) => {
  const maxAbsSlack = Math.max(
    40,
    ...sta.endpoint_slacks_ps.map((s) => Math.abs(s))
  );
  const dynPct = Math.min(100, Math.max(0, (cmos.p_dynamic_w / Math.max(cmos.p_total_w, 1)) * 100));
  const leakPct = Math.max(0, 100 - dynPct);

  return (
    <div className="workbench-grid-two">
      {/* Left: 16x16 Thermal Contour + HBM4 Coupling */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">{t.panelHeatmapTitle}</h2>
          <span className="panel-meta">
            SOR {thermal.solver_convergence.iterations} ITERS | ERR{' '}
            {thermal.solver_convergence.energy_balance_error_w.toExponential(1)}W
          </span>
        </div>
        <div className="panel-body">
          <ThermalHeatmap2D thermal={thermal} t={t} />
        </div>
      </section>

      {/* Right: Rent's Rule Wirelength, Elmore RC STA Slack (WNS/TNS) & CMOS Dynamic+Leakage Power */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">{t.panelStaPowerTitle}</h2>
          <span className={`panel-meta ${sta.timing_met ? 'text-emerald' : 'text-crimson'}`}>
            {sta.timing_met ? 'STA CLOSURE PASS' : `WNS ${sta.wns_ps.toFixed(1)} ps`}
          </span>
        </div>

        <div className="panel-body">
          <div className="kpi-grid-3">
            <div className="kpi-card">
              <span className="kpi-label">{t.kpiRentWire}</span>
              <span className="kpi-value text-amber">{rent.avg_wirelength_um.toFixed(2)} um</span>
              <span className="kpi-sub">
                {rent.avg_wirelength_pitches.toFixed(1)} pitches | {rent.total_wirelength_km.toFixed(2)} km
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">{t.kpiElmoreWns}</span>
              <span className={`kpi-value ${sta.timing_met ? 'text-emerald' : 'text-crimson'}`}>
                {sta.wns_ps.toFixed(1)} ps
              </span>
              <span className="kpi-sub">
                RC {sta.elmore_rc_delay_ps.toFixed(1)}ps | TNS {sta.tns_ps.toFixed(1)}ps | Fmax {sta.fmax_ghz.toFixed(2)}GHz
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">{t.kpiCmosPower}</span>
              <span className="kpi-value text-cyan">{cmos.p_total_w.toFixed(1)} W</span>
              <span className="kpi-sub">
                Dyn {cmos.p_dynamic_w.toFixed(0)}W + Leak {cmos.p_leakage_w.toFixed(0)}W ({cmos.leakage_share_pct.toFixed(1)}%)
              </span>
            </div>
          </div>

          <div className="sta-sliders-row">
            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlClockFreq}</span>
                <span className="control-val">{clockFreqGhz.toFixed(2)} GHz ({sta.clock_period_ps.toFixed(0)} ps)</span>
              </div>
              <input
                type="range"
                min={180}
                max={520}
                step={10}
                value={Math.round(clockFreqGhz * 100)}
                onChange={(e) => onChangeClockFreqGhz(Number(e.target.value) / 100)}
                className="eda-slider"
                aria-label="Core Clock Frequency GHz"
              />
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlRentExponent}</span>
                <span className="control-val">p = {rentExponentP.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={45}
                max={78}
                step={1}
                value={Math.round(rentExponentP * 100)}
                onChange={(e) => onChangeRentExponentP(Number(e.target.value) / 100)}
                className="eda-slider"
                aria-label="Rent Rule Exponent p"
              />
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlActivityAlpha}</span>
                <span className="control-val">alpha = {activityAlpha.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={10}
                max={65}
                step={1}
                value={Math.round(activityAlpha * 100)}
                onChange={(e) => onChangeActivityAlpha(Number(e.target.value) / 100)}
                className="eda-slider"
                aria-label="Switching Activity Factor Alpha"
              />
            </div>
          </div>

          {/* CMOS Dynamic vs Subthreshold Leakage Power Split Bar */}
          <div className="power-split-box">
            <div className="control-label-row">
              <span>CMOS POWER: alpha*C*V^2*f + I_leak*V</span>
              <span className="control-val">
                COUPLED TJ = {cmos.steady_state_tj_c.toFixed(1)} C
              </span>
            </div>
            <div className="power-split-track">
              <div className="power-split-dyn" style={{ width: `${dynPct.toFixed(1)}%` }} />
              <div className="power-split-leak" style={{ width: `${leakPct.toFixed(1)}%` }} />
            </div>
            <div className="chart-legend-row mono">
              <span className="text-amber">DYNAMIC: {cmos.p_dynamic_w.toFixed(1)} W</span>
              <span className="text-crimson">LEAKAGE: {cmos.p_leakage_w.toFixed(1)} W ({cmos.i_leak_a.toFixed(1)} A)</span>
              <span className="text-emerald">R_WIRE: {sta.r_wire_total_ohm.toFixed(1)} Ohm | C: {sta.c_wire_total_ff.toFixed(1)} fF</span>
            </div>
          </div>

          {/* 8-Endpoint Static Timing Slack Histogram */}
          <div className="sta-endpoints-box">
            <div className="control-label-row">
              <span>CRITICAL ENDPOINT SETUP SLACK (8 PATHS)</span>
              <span className={sta.failing_endpoints > 0 ? 'text-crimson mono' : 'text-emerald mono'}>
                {sta.failing_endpoints} FAIL / 8 PATHS
              </span>
            </div>
            <div className="sta-bars">
              {sta.endpoint_slacks_ps.map((slack, idx) => {
                const pct = Math.min(100, Math.max(8, (Math.abs(slack) / maxAbsSlack) * 100));
                const neg = slack < 0;
                return (
                  <div key={idx} className="sta-bar-row mono">
                    <span className="sta-path-id">P{idx + 1}</span>
                    <div className="sta-bar-track">
                      <div
                        className={neg ? 'sta-bar-fill-neg' : 'sta-bar-fill-pos'}
                        style={{ width: `${pct.toFixed(1)}%` }}
                      />
                    </div>
                    <span className={neg ? 'text-crimson' : 'text-emerald'}>
                      {slack >= 0 ? `+${slack.toFixed(1)}` : slack.toFixed(1)}ps
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
