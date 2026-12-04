import React, { useMemo, useState } from 'react';
import { BspdnPowerEmPanel } from './components/BspdnPowerEmPanel';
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
  VDD_NOMINAL_V,
  type CoolingModeId,
  type PdnArchitectureId,
  type ProcessNodeId,
  type TopologyId,
  type UciePackageTierId,
  analyzeBspdnPowerSignoff,
  analyzeWaferYield,
  buildSiliconSignoff,
  solveThermalGrid,
} from './engines/siliconEngine';
import { TRANSLATIONS, type Locale } from './i18n/translations';

type WorkbenchTab = 'thermal' | 'wafer' | 'ucie' | 'power';

const WAFER_SEEDS = [42031337, 88104219, 13379001];

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>('en');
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

  // v2.0 BSPDN Power Delivery & Electromigration State
  const [pdnArch, setPdnArch] = useState<PdnArchitectureId>('bspdn_powervia');
  const [vddV, setVddV] = useState<number>(VDD_NOMINAL_V);
  const [syncFeaTj, setSyncFeaTj] = useState<boolean>(true);
  const [manualTjC, setManualTjC] = useState<number>(98);
  const [diDtBurst, setDiDtBurst] = useState<number>(1.0);

  const t = TRANSLATIONS[locale];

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

  const effectivePowerTjC = useMemo(() => {
    const raw = syncFeaTj ? thermalResult.telemetry.tj_max_c : manualTjC;
    return Math.max(25.0, Math.min(150.0, raw));
  }, [syncFeaTj, thermalResult.telemetry.tj_max_c, manualTjC]);

  const powerSignoff = useMemo(
    () =>
      analyzeBspdnPowerSignoff(
        nodeId,
        topologyId,
        pdnArch,
        computeTdpW,
        vddV,
        effectivePowerTjC,
        diDtBurst
      ),
    [nodeId, topologyId, pdnArch, computeTdpW, vddV, effectivePowerTjC, diDtBurst]
  );

  const handleNodeChange = (nextNode: ProcessNodeId) => {
    setNodeId(nextNode);
    setD0PerCm2(PROCESS_NODES[nextNode].default_d0);
  };

  const applyThermalPreset = (topo: TopologyId, tdp: number, cool: CoolingModeId) => {
    setTopologyId(topo);
    setComputeTdpW(tdp);
    setCoolingMode(cool);
  };

  const applyPowerPreset = (preset: 'fspdn_fail' | 'powervia_pass' | 'em_stress') => {
    if (preset === 'fspdn_fail') {
      setPdnArch('fspdn_frontside');
      setComputeTdpW(700);
      setVddV(0.75);
      setDiDtBurst(1.0);
      setSyncFeaTj(false);
      setManualTjC(98);
    } else if (preset === 'powervia_pass') {
      setPdnArch('bspdn_powervia');
      setComputeTdpW(1200);
      setVddV(0.75);
      setDiDtBurst(1.0);
      setCoolingMode('two_phase_immersion');
      setTopologyId('quad_205');
      setSyncFeaTj(true);
    } else {
      setPdnArch('bspdn_powervia');
      setComputeTdpW(1200);
      setVddV(0.75);
      setDiDtBurst(1.25);
      setSyncFeaTj(false);
      setManualTjC(125);
    }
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
        <div className="brand-row">
          <div className="brand-block">
            <span className="brand-kicker">{t.brandKicker}</span>
            <h1 className="brand-title">{t.brandTitle}</h1>
          </div>

          <div
            className="lang-toggle-group"
            role="group"
            aria-label={t.langToggleLabel}
          >
            <button
              type="button"
              className={`lang-btn ${locale === 'en' ? 'active' : ''}`}
              aria-pressed={locale === 'en'}
              onClick={() => setLocale('en')}
            >
              EN
            </button>
            <button
              type="button"
              className={`lang-btn ${locale === 'vi' ? 'active' : ''}`}
              aria-pressed={locale === 'vi'}
              onClick={() => setLocale('vi')}
            >
              VI
            </button>
          </div>
        </div>

        <div className="header-status-strip">
          <div className="telemetry-pill">
            <span className="label">{t.pillNode}</span>
            <span className="value text-euv">{PROCESS_NODES[nodeId].label}</span>
          </div>
          <div className="telemetry-pill">
            <span className="label">{t.pillTjMax}</span>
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
            <span className="label">{t.pillHbm4Max}</span>
            <span
              className={`value ${
                telemetry.hbm4_refresh_penalty_active ? 'text-copper' : 'text-cyan'
              }`}
            >
              {telemetry.hbm4_max_c.toFixed(1)} C
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="label">{t.pillPkgSavings}</span>
            <span className="value text-emerald">
              -{waferAnalysis.quad_disaggregation_savings_pct.toFixed(1)}%
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="label">{t.pillIrDrop}</span>
            <span
              className={`value ${
                powerSignoff.selected.timing_closure_violated ? 'text-crimson' : 'text-cyan'
              }`}
            >
              {powerSignoff.selected.total_ir_drop_pct.toFixed(2)}%
            </span>
          </div>
          <span className={`verdict-badge ${verdictClass}`}>{signoffReport.signoff_verdict}</span>
        </div>
      </header>

      {/* 4 Workbench Tabs */}
      <nav className="tab-bar" aria-label="EDA Studio Workbenches">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'thermal' ? 'active' : ''}`}
          onClick={() => setActiveTab('thermal')}
        >
          <span className="tab-title">{t.tab01Title}</span>
          <span className="tab-subtag">{t.tab01Sub}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'wafer' ? 'active' : ''}`}
          onClick={() => setActiveTab('wafer')}
        >
          <span className="tab-title">{t.tab02Title}</span>
          <span className="tab-subtag">{t.tab02Sub}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'ucie' ? 'active' : ''}`}
          onClick={() => setActiveTab('ucie')}
        >
          <span className="tab-title">{t.tab03Title}</span>
          <span className="tab-subtag">{t.tab03Sub}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'power' ? 'active' : ''}`}
          onClick={() => setActiveTab('power')}
        >
          <span className="tab-title">{t.tab04Title}</span>
          <span className="tab-subtag">{t.tab04Sub}</span>
        </button>
      </nav>

      {/* TAB 01: 3D COWOS CHIPLET PACKAGE & THERMAL FEA */}
      {activeTab === 'thermal' && (
        <main className="workbench-grid-main">
          {/* Left Column: 3D Viewport + Thermal Telemetry + Cooling Comparison */}
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">{t.panel3dTitle}</h2>
              <span className="panel-meta">
                {TOPOLOGIES[topologyId].label} | {COOLING_MODES[coolingMode].short_label} |{' '}
                {pb.total_package_power_w.toFixed(0)}W {t.totalSuffix}
              </span>
            </div>

            <CowosPackage3D
              thermal={thermalResult}
              topologyId={topologyId}
              onSelectTopology={setTopologyId}
              t={t}
            />

            <div className="panel-body">
              <div className="kpi-grid">
                <div className="kpi-card">
                  <span className="kpi-label">{t.kpiTjMax}</span>
                  <span
                    className={`kpi-value ${
                      telemetry.thermal_throttling_tripped ? 'text-crimson' : 'text-emerald'
                    }`}
                  >
                    {telemetry.tj_max_c.toFixed(1)} C
                  </span>
                  <span className="kpi-sub">
                    {t.marginLabel}:{' '}
                    {telemetry.thermal_margin_c >= 0
                      ? `+${telemetry.thermal_margin_c.toFixed(1)}C`
                      : `${telemetry.thermal_margin_c.toFixed(1)}C`}{' '}
                    vs 105C
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">{t.kpiHbm4Temp}</span>
                  <span
                    className={`kpi-value ${
                      telemetry.hbm4_refresh_penalty_active ? 'text-copper' : 'text-cyan'
                    }`}
                  >
                    {telemetry.hbm4_max_c.toFixed(1)} C
                  </span>
                  <span className="kpi-sub">
                    {t.refreshLabel}: {telemetry.hbm4_refresh_rate_multiplier.toFixed(0)}x ({t.limitLabel} 85C)
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">{t.kpiTotalPower}</span>
                  <span className="kpi-value text-euv">
                    {pb.total_package_power_w.toFixed(0)} W
                  </span>
                  <span className="kpi-sub">
                    {pb.compute_tdp_w.toFixed(0)}W {t.logicLabel} + {pb.hbm4_total_w.toFixed(0)}W HBM4 +{' '}
                    {pb.ucie_bridges_w.toFixed(1)}W UCIE
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">{t.kpiHeatFlux}</span>
                  <span className="kpi-value text-copper">
                    {pb.compute_power_density_w_cm2.toFixed(1)}
                  </span>
                  <span className="kpi-sub">
                    W/cm2 | {conv.iterations} {t.sorItersLabel} (ERR {conv.energy_balance_error_w.toExponential(1)}W)
                  </span>
                </div>
              </div>

              {/* Dynamic Thermal & HBM4 Coupling Alarms */}
              {telemetry.thermal_throttling_tripped && (
                <div className="alarm-banner alarm-crimson">
                  <strong>
                    {t.alarmThrottleTitle} // TJ_MAX = {telemetry.tj_max_c.toFixed(2)} C &gt; 105.0 C
                  </strong>
                  <span>{t.alarmThrottleDesc}</span>
                </div>
              )}

              {telemetry.hbm4_refresh_penalty_active && (
                <div className="alarm-banner alarm-copper">
                  <strong>
                    {t.alarmHbmTitle} ({telemetry.hbm4_max_c.toFixed(2)} C)
                  </strong>
                  <span>
                    {t.alarmHbmDesc} (-{telemetry.hbm4_bandwidth_derating_pct.toFixed(1)}% BW)
                  </span>
                </div>
              )}

              {!telemetry.thermal_throttling_tripped && !telemetry.hbm4_refresh_penalty_active && (
                <div className="alarm-banner alarm-emerald">
                  <strong>
                    {t.alarmClearTitle} // TJ_MAX {telemetry.tj_max_c.toFixed(2)} C | HBM4_MAX{' '}
                    {telemetry.hbm4_max_c.toFixed(2)} C
                  </strong>
                  <span>{t.alarmClearDesc}</span>
                </div>
              )}

              {/* Cooling Mode Comparison Matrix */}
              <div className="table-scroll-wrap">
                <table className="eda-table">
                  <thead>
                    <tr>
                      <th>{t.tblCoolingArch}</th>
                      <th className="num-right">R_TH</th>
                      <th className="num-right">TJ_MAX</th>
                      <th className="num-right">HBM4_MAX</th>
                      <th className="num-right">{t.tblVerdict}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {thermalResult.cooling_comparison.map((row) => (
                      <tr
                        key={row.cooling_mode}
                        className={row.cooling_mode === coolingMode ? 'row-highlight' : ''}
                        onClick={() => setCoolingMode(row.cooling_mode)}
                        style={{ cursor: 'pointer' }}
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
                            ? t.verdictThrottle
                            : row.hbm4_refresh_penalty
                              ? t.verdictHbm2x
                              : t.verdictPass}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Right Column: Controls + 16x16 FEA Contour Probe */}
          <aside className="side-column">
            <section className="panel">
              <div className="panel-header">
                <h2 className="panel-title">{t.panelControlDeck}</h2>
                <span className="panel-meta">T_AMB: 25.0 C</span>
              </div>

              <div className="panel-body">
                <div className="control-group">
                  <div className="control-label-row">
                    <span>{t.ctrlFloorplanTopo}</span>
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
                    <span>{t.ctrlComputeTdp}</span>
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
                  <div className="slider-ticks mono">
                    <span>300W (PCIe)</span>
                    <span>700W (SXM)</span>
                    <span>1000W (RACK)</span>
                    <span>1200W (NEXT)</span>
                  </div>
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>{t.ctrlCoolingArch}</span>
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
                    <span>{t.ctrlQuickScenarios}</span>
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
                <h2 className="panel-title">{t.panelHeatmapTitle}</h2>
                <span className="panel-meta">4.0mm / CELL</span>
              </div>
              <div className="panel-body">
                <ThermalHeatmap2D thermal={thermalResult} t={t} />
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
              <h2 className="panel-title">{t.panelWaferMapTitle}</h2>
              <button
                type="button"
                className="hud-btn active-cyan"
                onClick={() => setWaferSeedIdx((i) => (i + 1) % WAFER_SEEDS.length)}
              >
                {t.btnCycleSeed} #{waferSeedIdx + 1}
              </button>
            </div>

            <div className="panel-body">
              <div className="control-group">
                <div className="control-label-row">
                  <span>{t.ctrlFoundryNode}</span>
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
                  <span>{t.ctrlInspectedDie}</span>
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
                  <span>{t.ctrlDefectDensity}</span>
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
                <div className="slider-ticks mono">
                  <span>0.05 (MATURE)</span>
                  <span>0.14 (3nm HVM)</span>
                  <span>0.24 (2nm RAMP)</span>
                  <span>0.45 (RISK)</span>
                </div>
              </div>

              <WaferYieldSvg wafer={waferAnalysis} t={t} />
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">{t.panelFinopsTitle}</h2>
              <span className="panel-meta text-emerald">
                4x: -{waferAnalysis.quad_disaggregation_savings_pct.toFixed(1)}%
              </span>
            </div>

            <div className="panel-body">
              <div className="kpi-grid-3">
                <div className="kpi-card">
                  <span className="kpi-label">{t.kpiNbYield}</span>
                  <span className="kpi-value text-emerald">
                    {(waferAnalysis.selected.negative_binomial_yield * 100).toFixed(1)}%
                  </span>
                  <span className="kpi-sub">
                    MURPHY: {(waferAnalysis.selected.murphy_yield * 100).toFixed(1)}%
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">{t.kpiCostPerDie}</span>
                  <span className="kpi-value text-cyan">
                    ${waferAnalysis.selected.cost_per_good_die_usd.toFixed(0)}
                  </span>
                  <span className="kpi-sub">
                    {waferAnalysis.selected.expected_good_dies_per_wafer.toFixed(1)} KGD / WAFER
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">{t.kpiGoodPkgCost}</span>
                  <span className="kpi-value text-euv">
                    ${waferAnalysis.selected.total_cost_per_good_package_usd.toFixed(0)}
                  </span>
                  <span className="kpi-sub">
                    {waferAnalysis.selected.transistor_count_billions.toFixed(1)}B TR
                  </span>
                </div>
              </div>

              <DisaggregationCostChart wafer={waferAnalysis} t={t} />

              <div className="table-scroll-wrap">
                <table className="eda-table">
                  <thead>
                    <tr>
                      <th>{t.tblTopology}</th>
                      <th className="num-right">DPW</th>
                      <th className="num-right">{t.tblNbYield}</th>
                      <th className="num-right">{t.tblMurphy}</th>
                      <th className="num-right">{t.tblGoodPkg}</th>
                      <th className="num-right">{t.tblVsMono}</th>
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
                              : t.baselineLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="alarm-banner alarm-emerald">
                <strong>
                  {t.verdictDisaggTitle} // {PROCESS_NODES[nodeId].label} @ D0={d0PerCm2.toFixed(2)}
                </strong>
                <span>
                  {t.verdictDisaggBody} (
                  {(waferAnalysis.comparisons.monolithic_814.negative_binomial_yield * 100).toFixed(
                    1
                  )}
                  % -&gt;{' '}
                  {(waferAnalysis.comparisons.quad_205.negative_binomial_yield * 100).toFixed(1)}%,
                  ${waferAnalysis.comparisons.monolithic_814.total_cost_per_good_package_usd.toFixed(0)}{' '}
                  -&gt; ${waferAnalysis.comparisons.quad_205.total_cost_per_good_package_usd.toFixed(0)}
                  , -{waferAnalysis.quad_disaggregation_savings_pct.toFixed(1)}%).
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
            t={t}
          />
        </main>
      )}

      {/* TAB 04: IR-DROP POWER DELIVERY (BSPDN) & ELECTROMIGRATION (EM) SIGN-OFF */}
      {activeTab === 'power' && (
        <main>
          <BspdnPowerEmPanel
            powerSignoff={powerSignoff}
            pdnArch={pdnArch}
            onSelectPdnArch={setPdnArch}
            vddV={vddV}
            onChangeVddV={setVddV}
            computeTdpW={computeTdpW}
            onChangeComputeTdpW={setComputeTdpW}
            syncFeaTj={syncFeaTj}
            onToggleSyncFeaTj={setSyncFeaTj}
            feaTjMaxC={thermalResult.telemetry.tj_max_c}
            manualTjC={manualTjC}
            onChangeManualTjC={setManualTjC}
            diDtBurst={diDtBurst}
            onChangeDiDtBurst={setDiDtBurst}
            onApplyPreset={applyPowerPreset}
            t={t}
          />
        </main>
      )}

      <footer className="footer-strip">
        <span>{t.footerLeft}</span>
        <span>{t.footerRight}</span>
      </footer>
    </div>
  );
};

export default App;
