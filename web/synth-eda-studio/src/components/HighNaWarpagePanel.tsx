import React, { useState } from 'react';
import {
  JEDEC_WARPAGE_LIMIT_UM,
  LITHO_NODES,
  SUBSTRATE_SPECS,
  type HighNaWarpageResult,
  type LithoNodeId,
  type SubstrateTypeId,
} from '../engines/siliconEngine';
import type { EdaTranslations } from '../i18n/translations';

interface HighNaWarpagePanelProps {
  result: HighNaWarpageResult;
  lithoNodeId: LithoNodeId;
  onSelectLithoNode: (node: LithoNodeId) => void;
  waferVolumeK: number;
  onChangeWaferVolumeK: (vol: number) => void;
  doseMjCm2: number;
  onChangeDoseMjCm2: (dose: number) => void;
  reticleMult: number;
  onChangeReticleMult: (mult: number) => void;
  substrateType: SubstrateTypeId;
  onSelectSubstrate: (sub: SubstrateTypeId) => void;
  reflowTempC: number;
  onChangeReflowTempC: (temp: number) => void;
  onApplyPreset: (preset: 'a14_organic_fail' | 'a14_glass_pass' | 'n3_crossover') => void;
  t: EdaTranslations;
}

function downloadJsonFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const HighNaWarpagePanel: React.FC<HighNaWarpagePanelProps> = ({
  result,
  lithoNodeId,
  onSelectLithoNode,
  waferVolumeK,
  onChangeWaferVolumeK,
  doseMjCm2,
  onChangeDoseMjCm2,
  reticleMult,
  onChangeReticleMult,
  substrateType,
  onSelectSubstrate,
  reflowTempC,
  onChangeReflowTempC,
  onApplyPreset,
  t,
}) => {
  const [copyFeedback, setCopyFeedback] = useState<string>('');

  const {
    operating_point: op,
    selected_litho: litho,
    litho_node_comparisons: nodeComps,
    warpage_summary: warp,
    volume_crossover_curve: volCurve,
    warpage_reticle_curve: warpCurve,
  } = result;

  const tapeoutJson = JSON.stringify(
    {
      schema: 'synth-chip-silicon.tapeout-highna-warpage-signoff.v3',
      tapeout_verdict: result.tapeout_verdict,
      operating_point: op,
      constants: result.constants,
      high_na_euv_economics: litho,
      warpage_coplanarity: warp,
      checks: result.checks,
    },
    null,
    2
  );

  const handleDownloadJson = () => {
    downloadJsonFile(
      `synth_tapeout_signoff_${lithoNodeId}_${substrateType}.json`,
      tapeoutJson
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(tapeoutJson);
      setCopyFeedback(t.copiedTapeoutJson);
      window.setTimeout(() => setCopyFeedback(''), 2000);
    } catch {
      setCopyFeedback(t.clipboardBlocked);
      window.setTimeout(() => setCopyFeedback(''), 2000);
    }
  };

  // --- SVG Chart 1: High-NA vs Low-NA Amortized Wafer Cost Crossover ---
  const cW = 560;
  const cH = 266;
  const cPadL = 62;
  const cPadR = 22;
  const cPadT = 26;
  const cPadB = 46;
  const cPlotW = cW - cPadL - cPadR;
  const cPlotH = cH - cPadT - cPadB;

  const allCosts = volCurve.flatMap((pt) => [pt.low_na_wafer_cost_usd, pt.high_na_wafer_cost_usd]);
  const minCostY = Math.floor((Math.min(...allCosts) - 1000) / 2000) * 2000;
  const maxCostY = Math.ceil((Math.max(...allCosts) + 1000) / 2000) * 2000;
  const minVol = 5.0;
  const maxVol = 100.0;

  const costX = (vol: number) =>
    cPadL + ((Math.max(minVol, Math.min(maxVol, vol)) - minVol) / (maxVol - minVol)) * cPlotW;
  const costY = (usd: number) =>
    cPadT + cPlotH - ((Math.max(minCostY, Math.min(maxCostY, usd)) - minCostY) / Math.max(maxCostY - minCostY, 1)) * cPlotH;

  const buildCostPath = (getter: (pt: (typeof volCurve)[number]) => number) =>
    volCurve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${costX(pt.wafer_volume_k).toFixed(1)} ${costY(getter(pt)).toFixed(1)}`)
      .join(' ');

  const lowNaCostPath = buildCostPath((p) => p.low_na_wafer_cost_usd);
  const highNaCostPath = buildCostPath((p) => p.high_na_wafer_cost_usd);

  const costTickStep = maxCostY - minCostY <= 8000 ? 2000 : 4000;
  const costYTicks: number[] = [];
  for (let v = minCostY; v <= maxCostY + 1; v += costTickStep) {
    costYTicks.push(v);
  }
  const activeVolX = costX(op.wafer_volume_k);
  const costLabelFlipLeft = activeVolX > cW - 185;

  // --- SVG Chart 2: CoWoS-L Organic vs Glass Core Warpage (1.0x -> 5.5x Reticle) ---
  const wW = 560;
  const wH = 266;
  const wPadL = 54;
  const wPadR = 22;
  const wPadT = 26;
  const wPadB = 46;
  const wPlotW = wW - wPadL - wPadR;
  const wPlotH = wH - wPadT - wPadB;

  const maxWarpRaw = Math.max(...warpCurve.map((p) => p.organic_warpage_um), 260);
  const maxWarpY = Math.ceil(maxWarpRaw / 50) * 50;
  const warpX = (mult: number) => wPadL + ((mult - 1.0) / 4.5) * wPlotW;
  const warpY = (um: number) => wPadT + wPlotH - (Math.min(maxWarpY, um) / maxWarpY) * wPlotH;

  const organicWarpPath = warpCurve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${warpX(pt.reticle_multiplier).toFixed(1)} ${warpY(pt.organic_warpage_um).toFixed(1)}`)
    .join(' ');
  const glassWarpPath = warpCurve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${warpX(pt.reticle_multiplier).toFixed(1)} ${warpY(pt.glass_core_warpage_um).toFixed(1)}`)
    .join(' ');

  const warpSavingsArea = [
    ...warpCurve.map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${warpX(pt.reticle_multiplier).toFixed(1)} ${warpY(pt.organic_warpage_um).toFixed(1)}`
    ),
    ...[...warpCurve]
      .reverse()
      .map(
        (pt) =>
          `L ${warpX(pt.reticle_multiplier).toFixed(1)} ${warpY(pt.glass_core_warpage_um).toFixed(1)}`
      ),
    'Z',
  ].join(' ');

  const warpYTicks: number[] = [];
  for (let u = 0; u <= maxWarpY + 1; u += 50) {
    warpYTicks.push(u);
  }
  const activeWarpX = warpX(op.reticle_multiplier);
  const warpLabelFlipLeft = activeWarpX > wW - 185;

  const alarmClass =
    result.tapeout_verdict === 'TAPEOUT_READY'
      ? 'alarm-emerald'
      : result.tapeout_verdict === 'CRITICAL_TAPEOUT_BLOCK'
        ? 'alarm-crimson'
        : 'alarm-copper';

  const alarmTitle =
    result.tapeout_verdict === 'TAPEOUT_READY'
      ? t.alarmTapeoutPassTitle
      : result.tapeout_verdict === 'SUBSTRATE_WARPAGE_FAIL'
        ? t.alarmWarpageFailTitle
        : result.tapeout_verdict === 'STOCHASTIC_EPE_WARNING'
          ? t.alarmEpeWarnTitle
          : t.alarmTapeoutCritTitle;

  const alarmBody =
    result.tapeout_verdict === 'TAPEOUT_READY'
      ? t.alarmTapeoutPassBody
      : result.tapeout_verdict === 'SUBSTRATE_WARPAGE_FAIL'
        ? t.alarmWarpageFailBody
        : result.tapeout_verdict === 'STOCHASTIC_EPE_WARNING'
          ? t.alarmEpeWarnBody
          : t.alarmTapeoutCritBody;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Top Row: Control Deck + KPI & Node Comparison Matrix */}
      <div className="workbench-grid-two">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">{t.panelHighNaCtrlTitle}</h2>
            <span className="panel-meta">
              13.5nm EUV | {op.package_width_mm}x{op.package_height_mm}mm
            </span>
          </div>

          <div className="panel-body">
            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlLithoNode}</span>
                <span className="control-val">
                  PITCH: {litho.target_metal_pitch_nm}nm (CD {litho.target_half_pitch_cd_nm}nm)
                </span>
              </div>
              <div className="segmented-row">
                {(['3nm_n3e', '2nm_n2', 'a14_1p4nm'] as LithoNodeId[]).map((nid) => (
                  <button
                    key={nid}
                    type="button"
                    className={`seg-btn ${lithoNodeId === nid ? 'active-euv' : ''}`}
                    onClick={() => onSelectLithoNode(nid)}
                  >
                    {LITHO_NODES[nid].short_label}
                  </button>
                ))}
              </div>
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlWaferVolume}</span>
                <span className="control-val">{waferVolumeK}k WAFERS</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                step={5}
                value={waferVolumeK}
                onChange={(e) => onChangeWaferVolumeK(Number(e.target.value))}
                className="eda-slider"
                aria-label="Wafer Production Volume in Thousands"
              />
              <div className="slider-ticks mono">
                <span>5k (NRE HEAVY)</span>
                <span>25k (RAMP)</span>
                <span>60k (HVM)</span>
                <span>100k (SCALE)</span>
              </div>
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlEuvDose}</span>
                <span className="control-val">{doseMjCm2} mJ/cm2</span>
              </div>
              <input
                type="range"
                min={30}
                max={90}
                step={5}
                value={doseMjCm2}
                onChange={(e) => onChangeDoseMjCm2(Number(e.target.value))}
                className="eda-slider"
                aria-label="EUV Exposure Dose mJ per cm2"
              />
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlReticleMult}</span>
                <span className="control-val">
                  {reticleMult.toFixed(1)}x ({op.package_width_mm}x{op.package_height_mm}mm)
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={55}
                step={5}
                value={Math.round(reticleMult * 10)}
                onChange={(e) => onChangeReticleMult(Number(e.target.value) / 10)}
                className="eda-slider"
                aria-label="CoWoS-L Reticle Package Multiplier"
              />
              <div className="slider-ticks mono">
                <span>1.0x (26x33mm)</span>
                <span>3.0x (59x72mm)</span>
                <span>4.5x (84x101mm)</span>
                <span>5.5x (100x120mm)</span>
              </div>
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlSubstrateArch}</span>
                <span className="control-val">
                  CTE = {SUBSTRATE_SPECS[substrateType].effective_cte_ppm_c} ppm/C
                </span>
              </div>
              <div className="segmented-row-2">
                {(['organic_cowos_l', 'glass_core_substrate'] as SubstrateTypeId[]).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    className={`seg-btn ${
                      substrateType === sid
                        ? sid === 'organic_cowos_l'
                          ? 'active-copper'
                          : 'active'
                        : ''
                    }`}
                    onClick={() => onSelectSubstrate(sid)}
                  >
                    {SUBSTRATE_SPECS[sid].short_label}
                  </button>
                ))}
              </div>
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlReflowTemp}</span>
                <span className="control-val">{reflowTempC} C</span>
              </div>
              <input
                type="range"
                min={180}
                max={280}
                step={5}
                value={reflowTempC}
                onChange={(e) => onChangeReflowTempC(Number(e.target.value))}
                className="eda-slider"
                aria-label="C4 Solder Reflow Peak Temperature Celsius"
              />
            </div>

            <div className="control-group">
              <div className="control-label-row">
                <span>{t.ctrlTapeoutPresets}</span>
                <span className="panel-meta">1-CLICK</span>
              </div>
              <div className="segmented-row">
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => onApplyPreset('a14_organic_fail')}
                >
                  {t.presetA14OrganicFail}
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => onApplyPreset('a14_glass_pass')}
                >
                  {t.presetA14GlassPass}
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => onApplyPreset('n3_crossover')}
                >
                  {t.preset3nmCrossover}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right Panel: KPIs + Tape-Out Verdict + Node Matrix */}
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">{t.panelHighNaMatrixTitle}</h2>
            <span className="panel-meta text-emerald">
              GLASS: -{warp.glass_core_warpage_reduction_pct.toFixed(1)}% WARP
            </span>
          </div>

          <div className="panel-body">
            <div className="kpi-grid-2">
              <div className="kpi-card">
                <span className="kpi-label">{t.kpiRayleighCd}</span>
                <span className="kpi-value text-euv">
                  {litho.high_na_rayleigh_cd_prod_nm.toFixed(2)} nm
                </span>
                <span className="kpi-sub">
                  0.55 NA vs {litho.low_na_rayleigh_cd_prod_nm.toFixed(2)} nm (0.33 NA) | -40.0% CD
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">{t.kpiMaskReduction}</span>
                <span className="kpi-value text-emerald">
                  -{litho.mask_reduction_pct.toFixed(1)}% ({litho.low_na_euv_masks} -&gt;{' '}
                  {litho.high_na_euv_masks})
                </span>
                <span className="kpi-sub">
                  -{litho.masks_saved} MASKS | -${litho.mask_nre_savings_musd.toFixed(2)}M NRE
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">{t.kpiStochasticEpe}</span>
                <span
                  className={`kpi-value ${
                    result.checks.high_na_epe_under_2nm ? 'text-cyan' : 'text-copper'
                  }`}
                >
                  {litho.high_na_epe_nm.toFixed(2)} nm
                </span>
                <span className="kpi-sub">
                  vs {litho.low_na_epe_nm.toFixed(2)} nm LOW-NA (-{litho.epe_reduction_pct.toFixed(1)}%)
                </span>
              </div>

              <div className="kpi-card">
                <span className="kpi-label">{t.kpiReflowWarpage}</span>
                <span
                  className={`kpi-value ${
                    warp.cold_joint_nwo_risk ? 'text-crimson' : 'text-emerald'
                  }`}
                >
                  {warp.selected_warpage_um.toFixed(1)} um
                </span>
                <span className="kpi-sub">
                  JEDEC LIMIT: {JEDEC_WARPAGE_LIMIT_UM.toFixed(0)} um (GLASS: {warp.glass_core_warpage_um.toFixed(1)} um)
                </span>
              </div>
            </div>

            <div className={`alarm-banner ${alarmClass}`}>
              <strong>
                {alarmTitle} // {result.tapeout_verdict}
              </strong>
              <span>{alarmBody}</span>
            </div>

            <div className="table-scroll-wrap">
              <table className="eda-table">
                <thead>
                  <tr>
                    <th>{t.tblLithoNode}</th>
                    <th className="num-right">{t.tblPitch}</th>
                    <th className="num-right">{t.tblMasks}</th>
                    <th className="num-right">{t.tblEpe}</th>
                    <th className="num-right">{t.tblWaferCost}</th>
                    <th className="num-right">{t.tblWinner}</th>
                  </tr>
                </thead>
                <tbody>
                  {(['3nm_n3e', '2nm_n2', 'a14_1p4nm'] as LithoNodeId[]).map((nid) => {
                    const row = nodeComps[nid];
                    return (
                      <tr
                        key={nid}
                        className={nid === lithoNodeId ? 'row-highlight' : ''}
                        onClick={() => onSelectLithoNode(nid)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td>{row.short_label}</td>
                        <td className="num-right">{row.target_metal_pitch_nm}nm</td>
                        <td className="num-right">
                          {row.low_na_euv_masks} -&gt; {row.high_na_euv_masks} (-{row.mask_reduction_pct.toFixed(0)}%)
                        </td>
                        <td className="num-right text-cyan">
                          {row.high_na_epe_nm.toFixed(2)}
                        </td>
                        <td className="num-right">
                          ${row.high_na_wafer_cost_usd.toFixed(0)}
                        </td>
                        <td
                          className={`num-right ${
                            row.high_na_economically_favored ? 'text-emerald' : 'text-copper'
                          }`}
                        >
                          {row.high_na_economically_favored ? '0.55 NA' : '0.33 NA'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {/* Middle Row: Dual Interactive SVG Charts */}
      <div className="workbench-grid-two">
        {/* SVG Chart A: High-NA vs Low-NA Amortized Wafer Cost Crossover */}
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">{t.panelHighNaChartTitle}</h2>
            <span className="panel-meta">
              {litho.short_label} | -{litho.mask_reduction_pct.toFixed(1)}% MASKS
            </span>
          </div>
          <div className="panel-body">
            <svg
              viewBox={`0 0 ${cW} ${cH}`}
              width="100%"
              style={{ display: 'block', background: '#090D16', border: '1px solid #222B3F' }}
              role="img"
              aria-label="0.55 NA High-NA EUV versus 0.33 NA Low-NA Amortized Wafer Cost Crossover Curve"
            >
              {costYTicks.map((tick) => {
                const y = costY(tick);
                return (
                  <g key={tick}>
                    <line x1={cPadL} y1={y} x2={cW - cPadR} y2={y} stroke="#1E273B" strokeWidth="1" />
                    <text
                      x={cPadL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#8292B2"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      ${(tick / 1000).toFixed(0)}k
                    </text>
                  </g>
                );
              })}

              {[5, 25, 40, 60, 80, 100].map((vol) => {
                const x = costX(vol);
                return (
                  <g key={vol}>
                    <line x1={x} y1={cPadT} x2={x} y2={cPadT + cPlotH} stroke="#161E30" strokeWidth="1" />
                    <text
                      x={x}
                      y={cH - 22}
                      textAnchor="middle"
                      fill="#8292B2"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {vol}k
                    </text>
                  </g>
                );
              })}

              <path d={lowNaCostPath} fill="none" stroke="#EF4444" strokeWidth="2.3" />
              <path d={highNaCostPath} fill="none" stroke="#8B5CF6" strokeWidth="2.4" />

              {/* Active Volume Cursor */}
              <line
                x1={activeVolX}
                y1={cPadT}
                x2={activeVolX}
                y2={cPadT + cPlotH}
                stroke="#06B6D4"
                strokeWidth="1.3"
                strokeDasharray="3 3"
              />

              <circle
                cx={activeVolX}
                cy={costY(litho.low_na_wafer_cost_usd)}
                r="4.5"
                fill="#EF4444"
                stroke="#07090F"
                strokeWidth="1.5"
              />
              <circle
                cx={activeVolX}
                cy={costY(litho.high_na_wafer_cost_usd)}
                r="4.5"
                fill="#8B5CF6"
                stroke="#07090F"
                strokeWidth="1.5"
              />

              <g>
                <rect
                  x={costLabelFlipLeft ? activeVolX - 138 : activeVolX + 8}
                  y={Math.max(cPadT + 4, Math.min(cPadT + cPlotH - 22, costY(litho.high_na_wafer_cost_usd) - 10))}
                  width="130"
                  height="18"
                  rx="2"
                  fill="#07090F"
                  fillOpacity="0.9"
                  stroke={litho.high_na_economically_favored ? '#10B981' : '#F97316'}
                  strokeWidth="0.8"
                />
                <text
                  x={costLabelFlipLeft ? activeVolX - 73 : activeVolX + 73}
                  y={Math.max(cPadT + 16, Math.min(cPadT + cPlotH - 10, costY(litho.high_na_wafer_cost_usd) + 2.5))}
                  textAnchor="middle"
                  fill={litho.high_na_economically_favored ? '#10B981' : '#F97316'}
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {litho.high_na_cost_delta_usd <= 0
                    ? `-$${Math.abs(litho.high_na_cost_delta_usd).toFixed(0)}/WAFER`
                    : `+$${litho.high_na_cost_delta_usd.toFixed(0)}/WAFER`}
                </text>
              </g>

              <text x={cPadL} y={15} fill="#9AA7C2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                {t.chartHighNaYAxis}
              </text>
              <text
                x={cPadL + cPlotW / 2}
                y={cH - 6}
                textAnchor="middle"
                fill="#9AA7C2"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {t.chartHighNaXAxis}
              </text>
            </svg>

            <div className="chart-legend-row mono">
              <span style={{ color: '#EF4444' }}>
                --- 0.33 NA LOW-NA: ${litho.low_na_wafer_cost_usd.toFixed(0)}/WAF
              </span>
              <span style={{ color: '#8B5CF6' }}>
                --- 0.55 NA HIGH-NA: ${litho.high_na_wafer_cost_usd.toFixed(0)}/WAF
              </span>
              <span style={{ color: '#06B6D4' }}>
                EPE: {litho.low_na_epe_nm.toFixed(2)} -&gt; {litho.high_na_epe_nm.toFixed(2)}nm
              </span>
            </div>
          </div>
        </section>

        {/* SVG Chart B: CoWoS-L CTE Reflow Warpage vs Reticle Size */}
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">{t.panelWarpageChartTitle}</h2>
            <span className="panel-meta">REFLOW: {reflowTempC} C | JEDEC 150 um</span>
          </div>
          <div className="panel-body">
            <svg
              viewBox={`0 0 ${wW} ${wH}`}
              width="100%"
              style={{ display: 'block', background: '#090D16', border: '1px solid #222B3F' }}
              role="img"
              aria-label="CoWoS-L Organic Interposer versus Glass Core Thermal Warpage across Reticle Size"
            >
              {warpYTicks.map((um) => {
                const y = warpY(um);
                return (
                  <g key={um}>
                    <line x1={wPadL} y1={y} x2={wW - wPadR} y2={y} stroke="#1E273B" strokeWidth="1" />
                    <text
                      x={wPadL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#8292B2"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {um}
                    </text>
                  </g>
                );
              })}

              {[1.0, 2.0, 3.0, 4.0, 5.0, 5.5].map((m) => {
                const x = warpX(m);
                return (
                  <g key={m}>
                    <line x1={x} y1={wPadT} x2={x} y2={wPadT + wPlotH} stroke="#161E30" strokeWidth="1" />
                    <text
                      x={x}
                      y={wH - 22}
                      textAnchor="middle"
                      fill="#8292B2"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {m.toFixed(1)}x
                    </text>
                  </g>
                );
              })}

              {/* JEDEC 150 um Cold-Joint Violation Zone */}
              <rect
                x={wPadL}
                y={wPadT}
                width={wPlotW}
                height={Math.max(0, warpY(JEDEC_WARPAGE_LIMIT_UM) - wPadT)}
                fill="#EF4444"
                fillOpacity="0.07"
              />
              <line
                x1={wPadL}
                y1={warpY(JEDEC_WARPAGE_LIMIT_UM)}
                x2={wW - wPadR}
                y2={warpY(JEDEC_WARPAGE_LIMIT_UM)}
                stroke="#F97316"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <text
                x={wPadL + 6}
                y={warpY(JEDEC_WARPAGE_LIMIT_UM) - 5}
                textAnchor="start"
                fill="#F97316"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {t.chartJedecLimit}
              </text>

              {/* Shaded Glass Core Warpage Suppression Area */}
              <path d={warpSavingsArea} fill="#10B981" fillOpacity="0.10" />

              {/* Curves */}
              <path d={organicWarpPath} fill="none" stroke="#EF4444" strokeWidth="2.3" />
              <path d={glassWarpPath} fill="none" stroke="#10B981" strokeWidth="2.4" />

              {/* Active Reticle Cursor */}
              <line
                x1={activeWarpX}
                y1={wPadT}
                x2={activeWarpX}
                y2={wPadT + wPlotH}
                stroke="#06B6D4"
                strokeWidth="1.3"
                strokeDasharray="3 3"
              />

              <circle
                cx={activeWarpX}
                cy={warpY(warp.organic_warpage_um)}
                r="4.5"
                fill="#EF4444"
                stroke="#07090F"
                strokeWidth="1.5"
              />
              <circle
                cx={activeWarpX}
                cy={warpY(warp.glass_core_warpage_um)}
                r="4.5"
                fill="#10B981"
                stroke="#07090F"
                strokeWidth="1.5"
              />

              <g>
                <rect
                  x={warpLabelFlipLeft ? activeWarpX - 134 : activeWarpX + 8}
                  y={warpY((warp.organic_warpage_um + warp.glass_core_warpage_um) / 2) - 10}
                  width="126"
                  height="18"
                  rx="2"
                  fill="#07090F"
                  fillOpacity="0.9"
                  stroke="#10B981"
                  strokeWidth="0.8"
                />
                <text
                  x={warpLabelFlipLeft ? activeWarpX - 71 : activeWarpX + 71}
                  y={warpY((warp.organic_warpage_um + warp.glass_core_warpage_um) / 2) + 2.5}
                  textAnchor="middle"
                  fill="#10B981"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  -{warp.glass_core_warpage_reduction_pct.toFixed(1)}% GLASS
                </text>
              </g>

              <text x={wPadL} y={15} fill="#9AA7C2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                {t.chartWarpageYAxis}
              </text>
              <text
                x={wPadL + wPlotW / 2}
                y={wH - 6}
                textAnchor="middle"
                fill="#9AA7C2"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {t.chartWarpageXAxis}
              </text>
            </svg>

            <div className="chart-legend-row mono">
              <span style={{ color: '#EF4444' }}>
                --- ORGANIC ABF: {warp.organic_warpage_um.toFixed(1)} um
              </span>
              <span style={{ color: '#10B981' }}>
                --- GLASS CORE TGV: {warp.glass_core_warpage_um.toFixed(1)} um
              </span>
              <span style={{ color: '#F97316' }}>
                JEDEC LIMIT: {JEDEC_WARPAGE_LIMIT_UM.toFixed(0)} um
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: 1-Click Tape-Out Sign-Off JSON Artifact */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">{t.panelTapeoutExportTitle}</h2>
          <span className="panel-meta">{result.tapeout_verdict}</span>
        </div>
        <div className="panel-body">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button type="button" className="action-btn" onClick={handleDownloadJson}>
              {t.btnExportTapeoutJson}
            </button>
            <button type="button" className="action-btn secondary" onClick={handleCopy}>
              {copyFeedback || t.btnCopyActive}
            </button>
          </div>
          <pre
            className="code-block"
            style={{ maxHeight: '250px' }}
            aria-label="Tape-Out High-NA EUV and Warpage Sign-Off JSON"
          >
            {tapeoutJson}
          </pre>
        </div>
      </section>
    </div>
  );
};

export default HighNaWarpagePanel;
