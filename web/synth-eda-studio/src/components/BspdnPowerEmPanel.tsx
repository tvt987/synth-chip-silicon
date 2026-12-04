import React, { useState } from 'react';
import {
  EM_MTTF_TARGET_YEARS,
  IR_DROP_TIMING_LIMIT_PCT,
  PDN_ARCHITECTURES,
  type BspdnPowerSignoffResult,
  type PdnArchitectureId,
} from '../engines/siliconEngine';
import type { EdaTranslations } from '../i18n/translations';

interface BspdnPowerEmPanelProps {
  powerSignoff: BspdnPowerSignoffResult;
  pdnArch: PdnArchitectureId;
  onSelectPdnArch: (arch: PdnArchitectureId) => void;
  vddV: number;
  onChangeVddV: (vdd: number) => void;
  computeTdpW: number;
  onChangeComputeTdpW: (tdp: number) => void;
  syncFeaTj: boolean;
  onToggleSyncFeaTj: (sync: boolean) => void;
  feaTjMaxC: number;
  manualTjC: number;
  onChangeManualTjC: (tj: number) => void;
  diDtBurst: number;
  onChangeDiDtBurst: (burst: number) => void;
  onApplyPreset: (preset: 'fspdn_fail' | 'powervia_pass' | 'em_stress') => void;
  t: EdaTranslations;
}

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const BspdnPowerEmPanel: React.FC<BspdnPowerEmPanelProps> = ({
  powerSignoff,
  pdnArch,
  onSelectPdnArch,
  vddV,
  onChangeVddV,
  computeTdpW,
  onChangeComputeTdpW,
  syncFeaTj,
  onToggleSyncFeaTj,
  feaTjMaxC,
  manualTjC,
  onChangeManualTjC,
  diDtBurst,
  onChangeDiDtBurst,
  onApplyPreset,
  t,
}) => {
  const [exportView, setExportView] = useState<'json' | 'sdc'>('json');
  const [copyFeedback, setCopyFeedback] = useState<string>('');

  const { selected, comparisons, operating_point: op, limits } = powerSignoff;
  const fspdn = comparisons.fspdn_frontside;
  const powervia = comparisons.bspdn_powervia;

  const libertyJson = JSON.stringify(
    {
      schema: 'synth-chip-silicon.liberty-sdc-power-signoff.v2',
      operating_point: op,
      limits,
      selected_pdn: selected,
      architecture_comparison: comparisons,
      checks: powerSignoff.checks,
      liberty_sdc_signoff: powerSignoff.liberty_sdc_signoff,
    },
    null,
    2
  );

  const activeBuffer =
    exportView === 'json' ? libertyJson : powerSignoff.liberty_sdc_signoff.sdc_constraints;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeBuffer);
      setCopyFeedback(exportView === 'json' ? t.copiedLiberty : t.copiedSdc);
      window.setTimeout(() => setCopyFeedback(''), 2000);
    } catch {
      setCopyFeedback(t.clipboardBlocked);
      window.setTimeout(() => setCopyFeedback(''), 2000);
    }
  };

  const handleDownloadJson = () => {
    downloadTextFile(
      `synth_power_signoff_${op.node_id}_${pdnArch}.json`,
      libertyJson,
      'application/json;charset=utf-8'
    );
  };

  const handleDownloadSdc = () => {
    downloadTextFile(
      `synth_power_integrity_${op.node_id}_${pdnArch}.sdc`,
      powerSignoff.liberty_sdc_signoff.sdc_constraints,
      'text/plain;charset=utf-8'
    );
  };

  // --- SVG Chart 1: IR-Drop (% VDD) vs Core Current (400A -> 1600A) ---
  const irW = 560;
  const irH = 266;
  const irPadL = 54;
  const irPadR = 22;
  const irPadT = 24;
  const irPadB = 46;
  const irPlotW = irW - irPadL - irPadR;
  const irPlotH = irH - irPadT - irPadB;

  const cCurve = powerSignoff.current_sweep_curve;
  const minI = cCurve[0].current_a;
  const maxI = cCurve[cCurve.length - 1].current_a;
  const maxIrRaw = Math.max(...cCurve.map((p) => p.fspdn_ir_drop_pct), 10.0);
  const maxIrY = Math.ceil(maxIrRaw / 2.0) * 2.0;

  const irX = (currA: number) =>
    irPadL + ((Math.max(minI, Math.min(maxI, currA)) - minI) / Math.max(maxI - minI, 1)) * irPlotW;
  const irY = (pct: number) => irPadT + irPlotH - (Math.min(maxIrY, pct) / maxIrY) * irPlotH;

  const buildIrPath = (getter: (pt: (typeof cCurve)[number]) => number) =>
    cCurve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${irX(pt.current_a).toFixed(1)} ${irY(getter(pt)).toFixed(1)}`)
      .join(' ');

  const fspdnIrPath = buildIrPath((p) => p.fspdn_ir_drop_pct);
  const powerviaIrPath = buildIrPath((p) => p.bspdn_powervia_ir_drop_pct);
  const sprIrPath = buildIrPath((p) => p.bspdn_tsmc_spr_ir_drop_pct);

  const irSavingsArea = [
    ...cCurve.map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${irX(pt.current_a).toFixed(1)} ${irY(pt.fspdn_ir_drop_pct).toFixed(1)}`
    ),
    ...[...cCurve]
      .reverse()
      .map(
        (pt) =>
          `L ${irX(pt.current_a).toFixed(1)} ${irY(pt.bspdn_powervia_ir_drop_pct).toFixed(1)}`
      ),
    'Z',
  ].join(' ');

  const activeIrX = irX(op.core_current_a);
  const irLabelFlipLeft = activeIrX > irW - 180;
  const irTickStep = maxIrY <= 10 ? 2 : maxIrY <= 16 ? 4 : 5;
  const irYTicks: number[] = [];
  for (let v = 0; v <= maxIrY + 1e-6; v += irTickStep) {
    irYTicks.push(v);
  }

  // --- SVG Chart 2: Black's Equation EM MTTF (Log Years) vs Junction Temp Tj ---
  const emW = 560;
  const emH = 266;
  const emPadL = 56;
  const emPadR = 22;
  const emPadT = 24;
  const emPadB = 46;
  const emPlotW = emW - emPadL - emPadR;
  const emPlotH = emH - emPadT - emPadB;

  const tCurve = powerSignoff.temperature_mttf_curve;
  const minT = 55.0;
  const maxT = 130.0;
  const minLogY = Math.log10(0.5);
  const maxLogY = Math.log10(300.0);

  const emX = (tj: number) =>
    emPadL + ((Math.max(minT, Math.min(maxT, tj)) - minT) / (maxT - minT)) * emPlotW;
  const emY = (yrs: number) => {
    const clamped = Math.max(0.5, Math.min(300.0, yrs));
    const frac = (Math.log10(clamped) - minLogY) / (maxLogY - minLogY);
    return emPadT + emPlotH - frac * emPlotH;
  };

  const buildEmPath = (getter: (pt: (typeof tCurve)[number]) => number) =>
    tCurve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${emX(pt.tj_c).toFixed(1)} ${emY(getter(pt)).toFixed(1)}`)
      .join(' ');

  const fspdnEmPath = buildEmPath((p) => p.fspdn_mttf_years);
  const powerviaEmPath = buildEmPath((p) => p.bspdn_powervia_mttf_years);
  const sprEmPath = buildEmPath((p) => p.bspdn_tsmc_spr_mttf_years);

  const emLogTicks = [0.5, 1, 5, 10, 50, 200];
  const emXTicks = [55, 70, 85, 100, 115, 130];
  const activeEmX = emX(op.tj_c);
  const emLabelFlipLeft = activeEmX > emW - 180;

  const alarmClass =
    selected.pdn_verdict === 'POWER_SIGNOFF_PASS'
      ? 'alarm-emerald'
      : selected.pdn_verdict === 'CRITICAL_PDN_FAIL'
        ? 'alarm-crimson'
        : 'alarm-copper';

  const alarmTitle =
    selected.pdn_verdict === 'POWER_SIGNOFF_PASS'
      ? t.alarmPdnPassTitle
      : selected.pdn_verdict === 'IR_DROP_TIMING_FAIL'
        ? t.alarmPdnIrFailTitle
        : selected.pdn_verdict === 'EM_RELIABILITY_FAIL'
          ? t.alarmPdnEmFailTitle
          : t.alarmPdnCritTitle;

  const alarmBody =
    selected.pdn_verdict === 'POWER_SIGNOFF_PASS'
      ? t.alarmPdnPassBody
      : selected.pdn_verdict === 'IR_DROP_TIMING_FAIL'
        ? t.alarmPdnIrFailBody
        : selected.pdn_verdict === 'EM_RELIABILITY_FAIL'
          ? t.alarmPdnEmFailBody
          : t.alarmPdnCritBody;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Top Row: Controls + KPIs + Comparison Matrix */}
      <div className="workbench-grid-two">
        {/* Left Panel: BSPDN Control Deck & KPIs */}
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">{t.panelBspdnControlTitle}</h2>
            <span className="panel-meta">
              {op.node_label} | {op.core_current_a.toFixed(0)}A @ {op.vdd_nominal_v.toFixed(2)}V
            </span>
          </div>

          <div className="panel-body">
            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlPdnArch}</span>
                <span className="control-val">R_PDN = {selected.r_total_uohm.toFixed(1)} uOhm</span>
              </div>
              <div className="segmented-row">
                {(['fspdn_frontside', 'bspdn_powervia', 'bspdn_tsmc_spr'] as PdnArchitectureId[]).map(
                  (pid) => (
                    <button
                      key={pid}
                      type="button"
                      className={`seg-btn ${
                        pdnArch === pid
                          ? pid === 'fspdn_frontside'
                            ? 'active-copper'
                            : 'active'
                          : ''
                      }`}
                      onClick={() => onSelectPdnArch(pid)}
                    >
                      {PDN_ARCHITECTURES[pid].short_label}
                    </button>
                  )
                )}
              </div>
              <div className="mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {PDN_ARCHITECTURES[pdnArch].label}
              </div>
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlCorePowerCurrent}</span>
                <span className="control-val">
                  {computeTdpW}W // {op.core_current_a.toFixed(0)} A
                </span>
              </div>
              <input
                type="range"
                min={300}
                max={1200}
                step={25}
                value={computeTdpW}
                onChange={(e) => onChangeComputeTdpW(Number(e.target.value))}
                className="eda-slider"
                aria-label="Compute Core Power and Current Draw"
              />
              <div className="slider-ticks mono">
                <span>300W (400A)</span>
                <span>700W (933A)</span>
                <span>1000W (1333A)</span>
                <span>1200W (1600A)</span>
              </div>
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlVddSupply}</span>
                <span className="control-val">
                  VDD_MIN = {selected.effective_vdd_min_v.toFixed(3)} V
                </span>
              </div>
              <div className="segmented-row">
                {[0.65, 0.75, 0.85].map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`seg-btn ${Math.abs(vddV - v) < 0.005 ? 'active-euv' : ''}`}
                    onClick={() => onChangeVddV(v)}
                  >
                    {v.toFixed(2)} V {v === 0.75 ? '(NOM)' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlTjSource}</span>
                <span className="control-val">
                  TJ = {op.tj_c.toFixed(1)} C (AF {selected.arrhenius_af_vs_85c.toFixed(2)}x)
                </span>
              </div>
              <div className="segmented-row-2">
                <button
                  type="button"
                  className={`seg-btn ${syncFeaTj ? 'active' : ''}`}
                  onClick={() => onToggleSyncFeaTj(true)}
                >
                  {t.btnSyncFeaTj} ({feaTjMaxC.toFixed(1)} C)
                </button>
                <button
                  type="button"
                  className={`seg-btn ${!syncFeaTj ? 'active-copper' : ''}`}
                  onClick={() => onToggleSyncFeaTj(false)}
                >
                  {t.btnManualStressTj} ({manualTjC.toFixed(0)} C)
                </button>
              </div>
              {!syncFeaTj && (
                <input
                  type="range"
                  min={55}
                  max={130}
                  step={1}
                  value={manualTjC}
                  onChange={(e) => onChangeManualTjC(Number(e.target.value))}
                  className="eda-slider"
                  aria-label="Manual Junction Temperature for Arrhenius EM Stress"
                />
              )}
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlBurstFactor}</span>
                <span className="control-val">{diDtBurst.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={60}
                max={160}
                step={5}
                value={Math.round(diDtBurst * 100)}
                onChange={(e) => onChangeDiDtBurst(Number(e.target.value) / 100)}
                className="eda-slider"
                aria-label="Dynamic di/dt Tensor Switching Burst Factor"
              />
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlPowerPresets}</span>
                <span className="panel-meta">1-CLICK</span>
              </div>
              <div className="segmented-row">
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => onApplyPreset('fspdn_fail')}
                >
                  {t.presetFspdnFail}
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => onApplyPreset('powervia_pass')}
                >
                  {t.presetPowerviaPass}
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => onApplyPreset('em_stress')}
                >
                  {t.presetEmThermalStress}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right Panel: KPI Summary + Verdict + Comparison Table */}
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">FSPDN VS BSPDN // IR-DROP &amp; EM SIGN-OFF MATRIX</h2>
            <span className="panel-meta text-emerald">
              POWERVIA: -{powerSignoff.bspdn_powervia_ir_reduction_pct.toFixed(1)}% IR
            </span>
          </div>

          <div className="panel-body">
            <div className="kpi-grid-2">
              <div className="kpi-card">
                <span className="kpi-label">{t.kpiTotalIrDrop}</span>
                <span
                  className={`kpi-value ${
                    selected.timing_closure_violated ? 'text-crimson' : 'text-emerald'
                  }`}
                >
                  {selected.total_ir_drop_mv.toFixed(1)} mV ({selected.total_ir_drop_pct.toFixed(2)}%)
                </span>
                <span className="kpi-sub">
                  STAT {selected.static_ir_drop_mv.toFixed(1)}mV + DYN{' '}
                  {selected.dynamic_ir_drop_mv.toFixed(1)}mV (LIMIT {IR_DROP_TIMING_LIMIT_PCT.toFixed(1)}%)
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">{t.kpiBlacksMttf}</span>
                <span
                  className={`kpi-value ${selected.em_10yr_passed ? 'text-cyan' : 'text-crimson'}`}
                >
                  {selected.em_mttf_years >= 100
                    ? `${selected.em_mttf_years.toFixed(0)} YRS`
                    : `${selected.em_mttf_years.toFixed(2)} YRS`}
                </span>
                <span className="kpi-sub">
                  TARGET &gt;= {EM_MTTF_TARGET_YEARS.toFixed(0)} YR | {selected.em_mttf_gain_vs_fspdn_x.toFixed(1)}x VS FSPDN
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">{t.kpiCurrentDensity}</span>
                <span
                  className={`kpi-value ${selected.j_rule_violated ? 'text-copper' : 'text-euv'}`}
                >
                  {selected.m1_m2_current_density_ma_cm2.toFixed(3)} MA/cm2
                </span>
                <span className="kpi-sub">
                  EM RULE: {limits.em_current_density_limit_ma_cm2.toFixed(2)} MA/cm2 | Ea={selected.activation_energy_ev}eV
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">{t.kpiIrReduction}</span>
                <span className="kpi-value text-emerald">
                  -{powerSignoff.bspdn_powervia_ir_reduction_pct.toFixed(1)}% / -
                  {powerSignoff.bspdn_tsmc_spr_ir_reduction_pct.toFixed(1)}%
                </span>
                <span className="kpi-sub">
                  POWERVIA / TSMC SPR | +{selected.metal_routing_freed_pct.toFixed(0)}% M1-M3 ROUTING
                </span>
              </div>
            </div>

            <div className={`alarm-banner ${alarmClass}`}>
              <strong>
                {alarmTitle} // {selected.short_label}
              </strong>
              <span>{alarmBody}</span>
            </div>

            <div className="table-scroll-wrap">
              <table className="eda-table">
                <thead>
                  <tr>
                    <th>{t.tblPdnArch}</th>
                    <th className="num-right">{t.tblRpdn}</th>
                    <th className="num-right">{t.tblStaticDyn}</th>
                    <th className="num-right">{t.tblTotalIr}</th>
                    <th className="num-right">{t.tblCurrentJ}</th>
                    <th className="num-right">{t.tblEmMttf}</th>
                    <th className="num-right">{t.tblPdnSignoff}</th>
                  </tr>
                </thead>
                <tbody>
                  {(['fspdn_frontside', 'bspdn_powervia', 'bspdn_tsmc_spr'] as PdnArchitectureId[]).map(
                    (pid) => {
                      const row = comparisons[pid];
                      const isPass = row.pdn_verdict === 'POWER_SIGNOFF_PASS';
                      return (
                        <tr
                          key={pid}
                          className={pid === pdnArch ? 'row-highlight' : ''}
                          onClick={() => onSelectPdnArch(pid)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td>{row.short_label}</td>
                          <td className="num-right">{row.r_total_uohm.toFixed(1)} uO</td>
                          <td className="num-right">
                            {row.static_ir_drop_mv.toFixed(1)} / {row.dynamic_ir_drop_mv.toFixed(1)}
                          </td>
                          <td
                            className={`num-right ${
                              row.timing_closure_violated ? 'text-crimson' : 'text-emerald'
                            }`}
                          >
                            {row.total_ir_drop_pct.toFixed(2)}%
                          </td>
                          <td
                            className={`num-right ${row.j_rule_violated ? 'text-copper' : 'text-cyan'}`}
                          >
                            {row.m1_m2_current_density_ma_cm2.toFixed(2)}
                          </td>
                          <td
                            className={`num-right ${row.em_10yr_passed ? 'text-emerald' : 'text-crimson'}`}
                          >
                            {row.em_mttf_years.toFixed(1)}y
                          </td>
                          <td
                            className={`num-right ${
                              isPass
                                ? 'text-emerald'
                                : row.pdn_verdict === 'CRITICAL_PDN_FAIL'
                                  ? 'text-crimson'
                                  : 'text-copper'
                            }`}
                          >
                            {isPass
                              ? 'PASS'
                              : row.pdn_verdict === 'CRITICAL_PDN_FAIL'
                                ? 'CRIT FAIL'
                                : row.pdn_verdict === 'IR_DROP_TIMING_FAIL'
                                  ? 'IR FAIL'
                                  : 'EM FAIL'}
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {/* Middle Row: Crisp Dual Interactive SVG Charts */}
      <div className="workbench-grid-two">
        {/* SVG Chart A: IR-Drop (% VDD) across 400A -> 1600A */}
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">{t.panelIrChartTitle}</h2>
            <span className="panel-meta">
              LIMIT: {IR_DROP_TIMING_LIMIT_PCT.toFixed(1)}% ({limits.ir_drop_timing_limit_mv.toFixed(1)} mV)
            </span>
          </div>
          <div className="panel-body">
            <svg
              viewBox={`0 0 ${irW} ${irH}`}
              width="100%"
              style={{ display: 'block', background: '#090D16', border: '1px solid #222B3F' }}
              role="img"
              aria-label="FSPDN versus BSPDN Static and Dynamic IR-Drop across 400A to 1600A Core Current"
            >
              {/* Horizontal gridlines */}
              {irYTicks.map((tick) => {
                const y = irY(tick);
                return (
                  <g key={tick}>
                    <line x1={irPadL} y1={y} x2={irW - irPadR} y2={y} stroke="#1E273B" strokeWidth="1" />
                    <text
                      x={irPadL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#8292B2"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {tick.toFixed(0)}%
                    </text>
                  </g>
                );
              })}

              {/* X ticks */}
              {cCurve
                .filter((_, idx) => idx % 2 === 0 || idx === cCurve.length - 1)
                .map((pt) => {
                  const x = irX(pt.current_a);
                  return (
                    <g key={pt.current_a}>
                      <line x1={x} y1={irPadT} x2={x} y2={irPadT + irPlotH} stroke="#161E30" strokeWidth="1" />
                      <text
                        x={x}
                        y={irH - 22}
                        textAnchor="middle"
                        fill="#8292B2"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pt.current_a.toFixed(0)}A
                      </text>
                    </g>
                  );
                })}

              {/* 5.0% Timing Closure Violation Region + Threshold Line */}
              <rect
                x={irPadL}
                y={irPadT}
                width={irPlotW}
                height={Math.max(0, irY(IR_DROP_TIMING_LIMIT_PCT) - irPadT)}
                fill="#EF4444"
                fillOpacity="0.06"
              />
              <line
                x1={irPadL}
                y1={irY(IR_DROP_TIMING_LIMIT_PCT)}
                x2={irW - irPadR}
                y2={irY(IR_DROP_TIMING_LIMIT_PCT)}
                stroke="#F97316"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <text
                x={irPadL + 6}
                y={irY(IR_DROP_TIMING_LIMIT_PCT) - 5}
                fill="#F97316"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {t.chartIrLimit} ({limits.ir_drop_timing_limit_mv.toFixed(1)} mV)
              </text>

              {/* BSPDN IR-drop savings shaded envelope */}
              <path d={irSavingsArea} fill="#06B6D4" fillOpacity="0.10" />

              {/* Curves */}
              <path d={fspdnIrPath} fill="none" stroke="#EF4444" strokeWidth="2.3" />
              <path d={powerviaIrPath} fill="none" stroke="#06B6D4" strokeWidth="2.3" />
              <path d={sprIrPath} fill="none" stroke="#10B981" strokeWidth="1.9" strokeDasharray="5 3" />

              {/* Active Current Vertical Cursor */}
              <line
                x1={activeIrX}
                y1={irPadT}
                x2={activeIrX}
                y2={irPadT + irPlotH}
                stroke="#8B5CF6"
                strokeWidth="1.3"
                strokeDasharray="3 3"
              />

              {/* Operating Point Dots */}
              <circle
                cx={activeIrX}
                cy={irY(fspdn.total_ir_drop_pct)}
                r="4.5"
                fill="#EF4444"
                stroke="#07090F"
                strokeWidth="1.5"
              />
              <circle
                cx={activeIrX}
                cy={irY(powervia.total_ir_drop_pct)}
                r="4.5"
                fill="#06B6D4"
                stroke="#07090F"
                strokeWidth="1.5"
              />

              {/* Callout badge */}
              <g>
                <rect
                  x={irLabelFlipLeft ? activeIrX - 134 : activeIrX + 8}
                  y={irY((fspdn.total_ir_drop_pct + powervia.total_ir_drop_pct) / 2) - 11}
                  width="126"
                  height="18"
                  rx="2"
                  fill="#07090F"
                  fillOpacity="0.88"
                  stroke="#06B6D4"
                  strokeWidth="0.8"
                />
                <text
                  x={irLabelFlipLeft ? activeIrX - 71 : activeIrX + 71}
                  y={irY((fspdn.total_ir_drop_pct + powervia.total_ir_drop_pct) / 2) + 1.5}
                  textAnchor="middle"
                  fill="#06B6D4"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  -{powerSignoff.bspdn_powervia_ir_reduction_pct.toFixed(1)}% BSPDN IR
                </text>
              </g>

              {/* Axis Titles */}
              <text
                x={irPadL}
                y={14}
                fill="#9AA7C2"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {t.chartIrYAxis}
              </text>
              <text
                x={irPadL + irPlotW / 2}
                y={irH - 6}
                textAnchor="middle"
                fill="#9AA7C2"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {t.chartIrXAxis}
              </text>
            </svg>

            <div className="chart-legend-row mono">
              <span style={{ color: '#EF4444' }}>
                --- FSPDN: {fspdn.total_ir_drop_pct.toFixed(2)}% ({fspdn.total_ir_drop_mv.toFixed(1)}mV)
              </span>
              <span style={{ color: '#06B6D4' }}>
                --- POWERVIA: {powervia.total_ir_drop_pct.toFixed(2)}% ({powervia.total_ir_drop_mv.toFixed(1)}mV)
              </span>
              <span style={{ color: '#10B981' }}>
                - - TSMC SPR: {comparisons.bspdn_tsmc_spr.total_ir_drop_pct.toFixed(2)}%
              </span>
            </div>
          </div>
        </section>

        {/* SVG Chart B: Black's Equation Electromigration MTTF (Log Years) vs Tj */}
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">{t.panelEmChartTitle}</h2>
            <span className="panel-meta">MTTF = A * J^-1.8 * exp(Ea/kT)</span>
          </div>
          <div className="panel-body">
            <svg
              viewBox={`0 0 ${emW} ${emH}`}
              width="100%"
              style={{ display: 'block', background: '#090D16', border: '1px solid #222B3F' }}
              role="img"
              aria-label="Black Equation Electromigration MTTF in Years across Junction Temperature Tj"
            >
              {/* Log Y gridlines */}
              {emLogTicks.map((yr) => {
                const y = emY(yr);
                return (
                  <g key={yr}>
                    <line x1={emPadL} y1={y} x2={emW - emPadR} y2={y} stroke="#1E273B" strokeWidth="1" />
                    <text
                      x={emPadL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#8292B2"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {yr}y
                    </text>
                  </g>
                );
              })}

              {/* X temperature ticks */}
              {emXTicks.map((temp) => {
                const x = emX(temp);
                return (
                  <g key={temp}>
                    <line x1={x} y1={emPadT} x2={x} y2={emPadT + emPlotH} stroke="#161E30" strokeWidth="1" />
                    <text
                      x={x}
                      y={emH - 22}
                      textAnchor="middle"
                      fill="#8292B2"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {temp}C
                    </text>
                  </g>
                );
              })}

              {/* < 10 Year Fail Zone Shading + Threshold Line */}
              <rect
                x={emPadL}
                y={emY(EM_MTTF_TARGET_YEARS)}
                width={emPlotW}
                height={Math.max(0, emPadT + emPlotH - emY(EM_MTTF_TARGET_YEARS))}
                fill="#EF4444"
                fillOpacity="0.07"
              />
              <line
                x1={emPadL}
                y1={emY(EM_MTTF_TARGET_YEARS)}
                x2={emW - emPadR}
                y2={emY(EM_MTTF_TARGET_YEARS)}
                stroke="#F97316"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <text
                x={emPadL + 6}
                y={emY(EM_MTTF_TARGET_YEARS) + 12}
                textAnchor="start"
                fill="#F97316"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {t.chartEmFloor}
              </text>

              {/* MTTF Curves */}
              <path d={fspdnEmPath} fill="none" stroke="#EF4444" strokeWidth="2.3" />
              <path d={powerviaEmPath} fill="none" stroke="#06B6D4" strokeWidth="2.3" />
              <path d={sprEmPath} fill="none" stroke="#10B981" strokeWidth="1.9" strokeDasharray="5 3" />

              {/* Active Tj Cursor */}
              <line
                x1={activeEmX}
                y1={emPadT}
                x2={activeEmX}
                y2={emPadT + emPlotH}
                stroke="#8B5CF6"
                strokeWidth="1.3"
                strokeDasharray="3 3"
              />

              {/* Active Tj Operating Dots */}
              <circle
                cx={activeEmX}
                cy={emY(fspdn.em_mttf_years)}
                r="4.5"
                fill="#EF4444"
                stroke="#07090F"
                strokeWidth="1.5"
              />
              <circle
                cx={activeEmX}
                cy={emY(powervia.em_mttf_years)}
                r="4.5"
                fill="#06B6D4"
                stroke="#07090F"
                strokeWidth="1.5"
              />

              {/* MTTF Gain Callout */}
              <g>
                <rect
                  x={emLabelFlipLeft ? activeEmX - 134 : activeEmX + 8}
                  y={Math.max(emPadT + 4, Math.min(emPadT + emPlotH - 22, emY(powervia.em_mttf_years) - 9))}
                  width="126"
                  height="18"
                  rx="2"
                  fill="#07090F"
                  fillOpacity="0.88"
                  stroke="#10B981"
                  strokeWidth="0.8"
                />
                <text
                  x={emLabelFlipLeft ? activeEmX - 71 : activeEmX + 71}
                  y={Math.max(emPadT + 16, Math.min(emPadT + emPlotH - 10, emY(powervia.em_mttf_years) + 3.5))}
                  textAnchor="middle"
                  fill="#10B981"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {powervia.em_mttf_gain_vs_fspdn_x.toFixed(1)}x EM LIFE
                </text>
              </g>

              {/* Axis Titles */}
              <text
                x={emPadL}
                y={14}
                fill="#9AA7C2"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {t.chartEmYAxis}
              </text>
              <text
                x={emPadL + emPlotW / 2}
                y={emH - 6}
                textAnchor="middle"
                fill="#9AA7C2"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {t.chartEmXAxis}
              </text>
            </svg>

            <div className="chart-legend-row mono">
              <span style={{ color: '#EF4444' }}>--- FSPDN: {fspdn.em_mttf_years.toFixed(1)} yr</span>
              <span style={{ color: '#06B6D4' }}>
                --- POWERVIA: {powervia.em_mttf_years.toFixed(1)} yr
              </span>
              <span style={{ color: '#10B981' }}>
                - - TSMC SPR: {comparisons.bspdn_tsmc_spr.em_mttf_years.toFixed(1)} yr
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: 1-Click Liberty / SDC Power Sign-Off JSON & SDC Artifact Panel */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">{t.panelLibertyTitle}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            <button
              type="button"
              className={`hud-btn ${exportView === 'json' ? 'active-cyan' : ''}`}
              onClick={() => setExportView('json')}
            >
              LIBERTY/SDC JSON
            </button>
            <button
              type="button"
              className={`hud-btn ${exportView === 'sdc' ? 'active-cyan' : ''}`}
              onClick={() => setExportView('sdc')}
            >
              SDC 2.1 CONSTRAINTS
            </button>
          </div>
        </div>
        <div className="panel-body">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button type="button" className="action-btn" onClick={handleDownloadJson}>
              {t.btnExportLibertyJson}
            </button>
            <button type="button" className="action-btn" onClick={handleDownloadSdc}>
              {t.btnExportSdc}
            </button>
            <button type="button" className="action-btn secondary" onClick={handleCopy}>
              {copyFeedback || t.btnCopyActive}
            </button>
          </div>

          <pre
            className="code-block"
            style={{ maxHeight: '260px' }}
            aria-label="Liberty and SDC Power Sign-Off Export Output"
          >
            {activeBuffer}
          </pre>
        </div>
      </section>
    </div>
  );
};
