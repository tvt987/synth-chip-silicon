import React, { useMemo, useState } from 'react';
import { CowosPackage3D } from './components/CowosPackage3D';
import { DisaggregationCostChart } from './components/DisaggregationCostChart';
import { ThermalHeatmap2D } from './components/ThermalHeatmap2D';
import { UcieDefExportPanel } from './components/UcieDefExportPanel';
import { WaferYieldSvg } from './components/WaferYieldSvg';
import {
  COOLING_MODES,
  DEFAULT_HBM4_POWER_PER_STACK_W,
  PROCESS_NODES,
  TOPOLOGIES,
  type CoolingModeId,
  type ProcessNodeId,
  type TopologyId,
  type UciePackageTierId,
  analyzeWaferYield,
  buildSiliconSignoff,
  solveThermalGrid,
} from './engines/siliconEngine';

type WorkbenchTab = 'thermal' | 'wafer' | 'ucie';

const WAFER_SEEDS = [42031337, 88104219, 13379001];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('thermal');

  // Shared Silicon & Packaging State
  const [topologyId, setTopologyId] = useState<TopologyId>('quad_205');
  const [nodeId, setNodeId] = useState<ProcessNodeId>('3nm_gaa');
  const [d0PerCm2, setD0PerCm2] = useState<number>(0.2);
  const [waferSeedIdx, setWaferSeedIdx] = useState<number>(0);

  // Thermal FEA State
  const [computeTdpW, setComputeTdpW] = useState<number>(700);
  const [coolingMode, setCoolingMode] = useState<CoolingModeId>('liquid_coldplate');

  // UCIe 2.0 Interconnect State
  const [ucieTier, setUcieTier] = useState<UciePackageTierId>('advanced_cowos_l');
  const [ucieDataRate, setUcieDataRate] = useState<number>(32);
  const [ucieUtilization, setUcieUtilization] = useState<number>(0.75);

  const waferAnalysis = useMemo(
    () => analyzeWaferYield(nodeId, topologyId, d0PerCm2, WAFER_SEEDS[waferSeedIdx]),
    [nodeId, topologyId, d0PerCm2, waferSeedIdx]
  );

  const thermalResult = useMemo(
    () =>
      solveThermalGrid(
        topologyId,
        computeTdpW,
        coolingMode,
        DEFAULT_HBM4_POWER_PER_STACK_W,
        ucieDataRate
      ),
    [topologyId, computeTdpW, coolingMode, ucieDataRate]
  );

  const signoffReport = useMemo(
    () =>
      buildSiliconSignoff(
        nodeId,
        topologyId,
        d0PerCm2,
        computeTdpW,
        coolingMode,
        DEFAULT_HBM4_POWER_PER_STACK_W,
        ucieTier,
        ucieDataRate,
        ucieUtilization
      ),
    [
      nodeId,
      topologyId,
      d0PerCm2,
      computeTdpW,
      coolingMode,
      ucieTier,
      ucieDataRate,
      ucieUtilization,
    ]
  );

  const handleNodeChange = (nextNode: ProcessNodeId) => {
    setNodeId(nextNode);
    setD0PerCm2(PROCESS_NODES[nextNode].default_d0);
  };

  const applyThermalPreset = (
    topo: TopologyId,
    tdp: number,
    cool: CoolingModeId
  ) => {
    setTopologyId(topo);
    setComputeTdpW(tdp);
    setCoolingMode(cool);
  };

  const verdictClass =
    signoffReport.signoff_verdict === 'SIGNOFF_PASS'
      ? 'verdict-pass'
      : signoffReport.signoff_verdict === 'CONDITIONAL_WARNING'
        ? 'verdict-warn'
        : 'verdict-fail';

  const { telemetry, power_breakdown: pb, solver_convergence: conv } = thermalResult;

  return (
    <div className="app-shell">
      {/* Top Architectural Header */}
      <header className="top-header">
        <div className="brand-block">
          <span className="brand-kicker">
            SYNTH-CHIP-SILICON // TSMC CLEANROOM LITHOGRAPHY EDA STUDIO v1.0
          </span>
          <h1 className="brand-title">
            3nm GAA Chiplet Floorplan, 2.5D CoWoS-L Thermal FEA &amp; 300mm Wafer Yield Studio
          </h1>
        </div>

        <div className="header-status-strip">
          <div className="telemetry-pill">
            <span className="label">NODE</span>
            <span className="value text-euv">{PROCESS_NODES[nodeId].label}</span>
          </div>
          <div className="telemetry-pill">
            <span className="label">TJ_MAX</span>
            <span
              className={`value ${
                telemetry.thermal_throttling_tripped
                  ? 'text-crimson'
                  : telemetry.tj_max_c > 90
                    ? 'text-copper'
                    : 'text-emerald'
              }`}
            >
              {telemetry.tj_max_c.toFixed(1)} C
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="label">HBM4_MAX</span>
            <span
              className={`value ${
                telemetry.hbm4_refresh_penalty_active ? 'text-copper' : 'text-cyan'
              }`}
            >
              {telemetry.hbm4_max_c.toFixed(1)} C
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="label">4x PKG SAVINGS</span>
            <span className="value text-emerald">
              -{waferAnalysis.quad_disaggregation_savings_pct.toFixed(1)}%
            </span>
          </div>
          <span className={`verdict-badge ${verdictClass}`}>{signoffReport.signoff_verdict}</span>
        </div>
      </header>

      {/* 3 Workbench Tabs */}
      <nav className="tab-bar" aria-label="EDA Studio Workbenches">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'thermal' ? 'active' : ''}`}
          onClick={() => setActiveTab('thermal')}
        >
          <span>01 // 3D COWOS CHIPLET PACKAGE &amp; THERMAL FEA</span>
          <span className="tab-subtag">16x16 GAUSS-SEIDEL</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'wafer' ? 'active' : ''}`}
          onClick={() => setActiveTab('wafer')}
        >
          <span>02 // 300MM WAFER YIELD &amp; DISAGGREGATION FINOPS</span>
          <span className="tab-subtag">NEG-BINOMIAL / MURPHY</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'ucie' ? 'active' : ''}`}
          onClick={() => setActiveTab('ucie')}
        >
          <span>03 // UCIE 2.0 INTERCONNECT &amp; DEF FLOORPLAN EXPORT</span>
          <span className="tab-subtag">DEF 5.8 + SIGN-OFF</span>
        </button>
      </nav>

      {/* TAB 01: 3D COWOS CHIPLET PACKAGE & THERMAL FEA */}
      {activeTab === 'thermal' && (
        <main className="workbench-grid-main">
          {/* Left Column: 3D Viewport + Thermal Telemetry + Cooling Comparison */}
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">
                2.5D COWOS-L SILICON PACKAGE // LIVE 3D THERMAL DIFFUSION FIELD
              </h2>
              <span className="panel-meta">
                {TOPOLOGIES[topologyId].label} | {COOLING_MODES[coolingMode].short_label} |{' '}
                {pb.total_package_power_w.toFixed(0)}W TOTAL
              </span>
            </div>

            <CowosPackage3D
              thermal={thermalResult}
              topologyId={topologyId}
              onSelectTopology={setTopologyId}
            />

            <div className="panel-body">
              <div className="kpi-grid">
                <div className="kpi-card">
                  <span className="kpi-label">PEAK JUNCTION TJ_MAX</span>
                  <span
                    className={`kpi-value ${
                      telemetry.thermal_throttling_tripped ? 'text-crimson' : 'text-emerald'
                    }`}
                  >
                    {telemetry.tj_max_c.toFixed(1)} C
                  </span>
                  <span className="kpi-sub">
                    MARGIN:{' '}
                    {telemetry.thermal_margin_c >= 0
                      ? `+${telemetry.thermal_margin_c.toFixed(1)}C`
                      : `${telemetry.thermal_margin_c.toFixed(1)}C`}{' '}
                    vs 105C
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">HBM4 PEAK COUPLED TEMP</span>
                  <span
                    className={`kpi-value ${
                      telemetry.hbm4_refresh_penalty_active ? 'text-copper' : 'text-cyan'
                    }`}
                  >
                    {telemetry.hbm4_max_c.toFixed(1)} C
                  </span>
                  <span className="kpi-sub">
                    REFRESH: {telemetry.hbm4_refresh_rate_multiplier.toFixed(0)}x (LIMIT 85C)
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">TOTAL PACKAGE POWER</span>
                  <span className="kpi-value text-euv">
                    {pb.total_package_power_w.toFixed(0)} W
                  </span>
                  <span className="kpi-sub">
                    {pb.compute_tdp_w.toFixed(0)}W LOGIC + {pb.hbm4_total_w.toFixed(0)}W HBM4 +{' '}
                    {pb.ucie_bridges_w.toFixed(1)}W UCIE
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">COMPUTE HEAT FLUX</span>
                  <span className="kpi-value text-copper">
                    {pb.compute_power_density_w_cm2.toFixed(1)}
                  </span>
                  <span className="kpi-sub">
                    W/cm2 | {conv.iterations} SOR ITERS (ERR {conv.energy_balance_error_w.toExponential(1)}W)
                  </span>
                </div>
              </div>

              {/* Dynamic Thermal & HBM4 Coupling Alarms */}
              {telemetry.thermal_throttling_tripped && (
                <div className="alarm-banner alarm-crimson">
                  <strong>
                    THERMAL THROTTLING ALARM TRIPPED // TJ_MAX = {telemetry.tj_max_c.toFixed(2)} C
                    EXCEEDS 105.0 C SILICON LIMIT
                  </strong>
                  <span>
                    Clock frequency and voltage guardband tripped by{' '}
                    {Math.abs(telemetry.thermal_margin_c).toFixed(2)} C. Switch to Direct-to-Chip
                    Liquid (0.065 C/W) or Two-Phase Immersion (0.038 C/W) to restore boost clocks.
                  </span>
                </div>
              )}

              {telemetry.hbm4_refresh_penalty_active && (
                <div className="alarm-banner alarm-copper">
                  <strong>
                    HBM4 THERMAL COUPLING WARNING // PEAK STACK {telemetry.hbm4_max_c.toFixed(2)} C
                    &gt; 85.0 C JEDEC THRESHOLD
                  </strong>
                  <span>
                    Lateral CoWoS-L interposer heat flow forces 2x tREFI refresh rate across hot
                    HBM4 stacks, imposing -{telemetry.hbm4_bandwidth_derating_pct.toFixed(1)}%
                    effective memory bandwidth derating.
                  </span>
                </div>
              )}

              {!telemetry.thermal_throttling_tripped && !telemetry.hbm4_refresh_penalty_active && (
                <div className="alarm-banner alarm-emerald">
                  <strong>
                    THERMAL ENVELOPE CLEAR // TJ_MAX {telemetry.tj_max_c.toFixed(2)} C | HBM4_MAX{' '}
                    {telemetry.hbm4_max_c.toFixed(2)} C
                  </strong>
                  <span>
                    Steady-state Gauss-Seidel FEA confirms full boost residency with 1x nominal HBM4
                    refresh rate across all 8 stacks.
                  </span>
                </div>
              )}

              {/* Cooling Mode Comparison Matrix */}
              <table className="eda-table">
                <thead>
                  <tr>
                    <th>COOLING ARCHITECTURE</th>
                    <th className="num-right">R_TH</th>
                    <th className="num-right">TJ_MAX</th>
                    <th className="num-right">HBM4_MAX</th>
                    <th className="num-right">VERDICT</th>
                  </tr>
                </thead>
                <tbody>
                  {thermalResult.cooling_comparison.map((row) => (
                    <tr
                      key={row.cooling_mode}
                      className={row.cooling_mode === coolingMode ? 'row-highlight' : ''}
                    >
                      <td>{row.label}</td>
                      <td className="num-right">{row.r_th_c_per_w.toFixed(3)} C/W</td>
                      <td
                        className={`num-right ${
                          row.throttling_tripped ? 'text-crimson' : 'text-emerald'
                        }`}
                      >
                        {row.tj_max_c.toFixed(1)} C
                      </td>
                      <td
                        className={`num-right ${
                          row.hbm4_refresh_penalty ? 'text-copper' : 'text-cyan'
                        }`}
                      >
                        {row.hbm4_max_c.toFixed(1)} C
                      </td>
                      <td
                        className={`num-right ${
                          row.throttling_tripped
                            ? 'text-crimson'
                            : row.hbm4_refresh_penalty
                              ? 'text-copper'
                              : 'text-emerald'
                        }`}
                      >
                        {row.throttling_tripped
                          ? 'THROTTLE'
                          : row.hbm4_refresh_penalty
                            ? 'HBM 2x REF'
                            : 'PASS'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Right Column: Controls + 16x16 FEA Contour Probe */}
          <aside style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <section className="panel">
              <div className="panel-header">
                <h2 className="panel-title">THERMAL &amp; FLOORPLAN CONTROL DECK</h2>
                <span className="panel-meta">T_AMB: 25.0 C</span>
              </div>

              <div className="panel-body">
                <div className="control-group">
                  <div className="control-label-row">
                    <span>FLOORPLAN DISAGGREGATION TOPOLOGY</span>
                    <span className="control-val">
                      {TOPOLOGIES[topologyId].total_silicon_area_mm2} mm2
                    </span>
                  </div>
                  <div className="segmented-row">
                    {(['monolithic_814', 'dual_410', 'quad_205'] as TopologyId[]).map((tid) => (
                      <button
                        key={tid}
                        type="button"
                        className={`seg-btn ${topologyId === tid ? 'active-euv' : ''}`}
                        onClick={() => setTopologyId(tid)}
                      >
                        {TOPOLOGIES[tid].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>COMPUTE SILICON TDP</span>
                    <span className="control-val">{computeTdpW} W</span>
                  </div>
                  <input
                    type="range"
                    min={300}
                    max={1200}
                    step={25}
                    value={computeTdpW}
                    onChange={(e) => setComputeTdpW(Number(e.target.value))}
                    className="eda-slider"
                    aria-label="Compute Chiplet TDP Watts"
                  />
                  <div
                    className="mono"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '10px',
                      color: '#647494',
                    }}
                  >
                    <span>300W (PCIe)</span>
                    <span>700W (SXM)</span>
                    <span>1000W (AI RACK)</span>
                    <span>1200W (NEXT-GEN)</span>
                  </div>
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>THERMAL COOLING ARCHITECTURE</span>
                    <span className="control-val">
                      R_TH = {COOLING_MODES[coolingMode].r_th_c_per_w} C/W
                    </span>
                  </div>
                  <div className="segmented-row">
                    {(
                      ['air_heatsink', 'liquid_coldplate', 'two_phase_immersion'] as CoolingModeId[]
                    ).map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        className={`seg-btn ${coolingMode === cid ? 'active' : ''}`}
                        onClick={() => setCoolingMode(cid)}
                      >
                        {COOLING_MODES[cid].short_label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>QUICK EDA STRESS SCENARIOS</span>
                    <span className="panel-meta">1-CLICK</span>
                  </div>
                  <div className="segmented-row">
                    <button
                      type="button"
                      className="seg-btn"
                      onClick={() => applyThermalPreset('quad_205', 700, 'liquid_coldplate')}
                    >
                      700W LIQUID
                    </button>
                    <button
                      type="button"
                      className="seg-btn"
                      onClick={() => applyThermalPreset('monolithic_814', 1000, 'air_heatsink')}
                    >
                      1000W AIR TRIP
                    </button>
                    <button
                      type="button"
                      className="seg-btn"
                      onClick={() => applyThermalPreset('quad_205', 1200, 'two_phase_immersion')}
                    >
                      1200W IMMERSION
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="panel">
              <div className="panel-header">
                <h2 className="panel-title">16x16 FEA THERMAL CONTOUR &amp; HBM4 COUPLING</h2>
                <span className="panel-meta">4.0mm / CELL</span>
              </div>
              <div className="panel-body">
                <ThermalHeatmap2D thermal={thermalResult} />
              </div>
            </section>
          </aside>
        </main>
      )}

      {/* TAB 02: 300MM WAFER YIELD & DISAGGREGATION FINOPS */}
      {activeTab === 'wafer' && (
        <main className="workbench-grid-two">
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">300MM WAFER DIE-MAP // EXACT CIRCULAR STEPPING</h2>
              <button
                type="button"
                className="hud-btn active-cyan"
                onClick={() => setWaferSeedIdx((i) => (i + 1) % WAFER_SEEDS.length)}
              >
                CYCLE LOT SEED #{waferSeedIdx + 1}
              </button>
            </div>

            <div className="panel-body">
              <div className="control-group">
                <div className="control-label-row">
                  <span>FOUNDRY PROCESS NODE</span>
                  <span className="control-val">
                    WAFER: ${PROCESS_NODES[nodeId].wafer_cost_usd.toLocaleString()} | ALPHA ={' '}
                    {PROCESS_NODES[nodeId].clustering_alpha}
                  </span>
                </div>
                <div className="segmented-row">
                  {(['5nm_finfet', '3nm_gaa', '2nm_gaa'] as ProcessNodeId[]).map((nid) => (
                    <button
                      key={nid}
                      type="button"
                      className={`seg-btn ${nodeId === nid ? 'active-euv' : ''}`}
                      onClick={() => handleNodeChange(nid)}
                    >
                      {PROCESS_NODES[nid].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span>INSPECTED WAFER DIE FLOORPLAN</span>
                  <span className="control-val">
                    {TOPOLOGIES[topologyId].single_die_area_mm2} mm2 / DIE
                  </span>
                </div>
                <div className="segmented-row">
                  {(['monolithic_814', 'dual_410', 'quad_205'] as TopologyId[]).map((tid) => (
                    <button
                      key={tid}
                      type="button"
                      className={`seg-btn ${topologyId === tid ? 'active' : ''}`}
                      onClick={() => setTopologyId(tid)}
                    >
                      {TOPOLOGIES[tid].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span>DEFECT DENSITY D0 (DEFECTS / CM2)</span>
                  <span className="control-val">{d0PerCm2.toFixed(2)} def/cm2</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={45}
                  step={1}
                  value={Math.round(d0PerCm2 * 100)}
                  onChange={(e) => setD0PerCm2(Number(e.target.value) / 100)}
                  className="eda-slider"
                  aria-label="Wafer Defect Density D0"
                />
                <div
                  className="mono"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '10px',
                    color: '#647494',
                  }}
                >
                  <span>0.05 (MATURE)</span>
                  <span>0.14 (3nm HVM)</span>
                  <span>0.24 (2nm RAMP)</span>
                  <span>0.45 (EARLY RISK)</span>
                </div>
              </div>

              <WaferYieldSvg wafer={waferAnalysis} />
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">MONOLITHIC VS CHIPLET COST-PER-GOOD-PACKAGE FINOPS</h2>
              <span className="panel-meta text-emerald">
                4x SAVINGS: -{waferAnalysis.quad_disaggregation_savings_pct.toFixed(1)}%
              </span>
            </div>

            <div className="panel-body">
              <div className="kpi-grid-3">
                <div className="kpi-card">
                  <span className="kpi-label">NEG-BINOMIAL YIELD</span>
                  <span className="kpi-value text-emerald">
                    {(waferAnalysis.selected.negative_binomial_yield * 100).toFixed(1)}%
                  </span>
                  <span className="kpi-sub">
                    MURPHY: {(waferAnalysis.selected.murphy_yield * 100).toFixed(1)}%
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">COST / GOOD DIE</span>
                  <span className="kpi-value text-cyan">
                    ${waferAnalysis.selected.cost_per_good_die_usd.toFixed(0)}
                  </span>
                  <span className="kpi-sub">
                    {waferAnalysis.selected.expected_good_dies_per_wafer.toFixed(1)} KGD / WAFER
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">GOOD PKG COST</span>
                  <span className="kpi-value text-euv">
                    ${waferAnalysis.selected.total_cost_per_good_package_usd.toFixed(0)}
                  </span>
                  <span className="kpi-sub">
                    {waferAnalysis.selected.transistor_count_billions.toFixed(1)}B TRANSISTORS
                  </span>
                </div>
              </div>

              <DisaggregationCostChart wafer={waferAnalysis} />

              <table className="eda-table">
                <thead>
                  <tr>
                    <th>TOPOLOGY</th>
                    <th className="num-right">DPW</th>
                    <th className="num-right">NB YIELD</th>
                    <th className="num-right">MURPHY</th>
                    <th className="num-right">$/GOOD PKG</th>
                    <th className="num-right">VS MONO</th>
                  </tr>
                </thead>
                <tbody>
                  {(['monolithic_814', 'dual_410', 'quad_205'] as TopologyId[]).map((tid) => {
                    const row = waferAnalysis.comparisons[tid];
                    return (
                      <tr
                        key={tid}
                        className={tid === topologyId ? 'row-highlight' : ''}
                        onClick={() => setTopologyId(tid)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td>{row.label}</td>
                        <td className="num-right">{row.gross_dies_per_wafer}</td>
                        <td className="num-right">
                          {(row.negative_binomial_yield * 100).toFixed(1)}%
                        </td>
                        <td className="num-right">{(row.murphy_yield * 100).toFixed(1)}%</td>
                        <td className="num-right">
                          ${row.total_cost_per_good_package_usd.toFixed(2)}
                        </td>
                        <td
                          className={`num-right ${
                            row.cost_reduction_vs_monolithic_pct > 0
                              ? 'text-emerald'
                              : 'text-crimson'
                          }`}
                        >
                          {row.cost_reduction_vs_monolithic_pct > 0
                            ? `-${row.cost_reduction_vs_monolithic_pct.toFixed(1)}%`
                            : 'BASELINE'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="alarm-banner alarm-emerald">
                <strong>
                  CHIPLET DISAGGREGATION VERDICT // {PROCESS_NODES[nodeId].label} @ D0=
                  {d0PerCm2.toFixed(2)} def/cm2
                </strong>
                <span>
                  Partitioning an 814mm2 reticle-limit die into 4x 205mm2 GAA chiplets increases
                  KGD yield from{' '}
                  {(waferAnalysis.comparisons.monolithic_814.negative_binomial_yield * 100).toFixed(
                    1
                  )}
                  % to{' '}
                  {(waferAnalysis.comparisons.quad_205.negative_binomial_yield * 100).toFixed(1)}%
                  and cuts packaged compute cost by{' '}
                  {waferAnalysis.quad_disaggregation_savings_pct.toFixed(1)}% ($
                  {waferAnalysis.comparisons.monolithic_814.total_cost_per_good_package_usd.toFixed(
                    0
                  )}{' '}
                  to $
                  {waferAnalysis.comparisons.quad_205.total_cost_per_good_package_usd.toFixed(0)}).
                </span>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* TAB 03: UCIE 2.0 INTERCONNECT & DEF FLOORPLAN EXPORT */}
      {activeTab === 'ucie' && (
        <main>
          <UcieDefExportPanel
            signoff={signoffReport}
            ucieTier={ucieTier}
            onSelectUcieTier={setUcieTier}
            ucieDataRate={ucieDataRate}
            onChangeUcieDataRate={setUcieDataRate}
            ucieUtilization={ucieUtilization}
            onChangeUcieUtilization={setUcieUtilization}
          />
        </main>
      )}

      <footer className="footer-strip">
        <span>
          SYNTH-CHIP-SILICON // DETERMINISTIC TS BROWSER TWIN + PYTHON 3.12 FASTAPI EDA BACKEND
        </span>
        <span>
          300mm WAFER (3mm EXCLUSION, 80um SCRIBE) // 2.5D COWOS-L 16x16 GAUSS-SEIDEL FEA // UCIE 2.0
        </span>
      </footer>
    </div>
  );
};

export default App;
