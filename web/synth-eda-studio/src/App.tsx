import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ThermalHeatmap2D } from './components/ThermalHeatmap2D';
import {
  COOLING_MODES,
  DEFAULT_HBM4_POWER_PER_STACK_W,
  DEFAULT_REFLOW_TEMP_C,
  PROCESS_NODES,
  TOPOLOGIES,
  VDD_NOMINAL_V,
  type CoolingModeId,
  type LithoNodeId,
  type PdnArchitectureId,
  type ProcessNodeId,
  type SubstrateTypeId,
  type TopologyId,
  type UciePackageTierId,
  analyzeBspdnPowerSignoff,
  analyzeWaferYield,
  buildSiliconSignoff,
  evaluateHighNaAndWarpage,
  solveThermalGrid,
} from './engines/siliconEngine';
import { TRANSLATIONS, type Locale } from './i18n/translations';
import { resolveStudioShortcut } from './utils/studioMotion';

const CowosPackage3D = lazy(() =>
  import('./components/CowosPackage3D').then((m) => ({ default: m.CowosPackage3D }))
);
const WaferYieldPanel = lazy(() =>
  import('./components/WaferYieldPanel').then((m) => ({ default: m.WaferYieldPanel }))
);
const UcieDefExportPanel = lazy(() =>
  import('./components/UcieDefExportPanel').then((m) => ({ default: m.UcieDefExportPanel }))
);
const BspdnPowerEmPanel = lazy(() =>
  import('./components/BspdnPowerEmPanel').then((m) => ({ default: m.BspdnPowerEmPanel }))
);
const HighNaWarpagePanel = lazy(() =>
  import('./components/HighNaWarpagePanel').then((m) => ({ default: m.HighNaWarpagePanel }))
);

type WorkbenchTab = 'thermal' | 'wafer' | 'ucie' | 'power' | 'highna';

const WORKBENCH_TABS: WorkbenchTab[] = ['thermal', 'wafer', 'ucie', 'power', 'highna'];
const WAFER_SEEDS = [42031337, 88104219, 13379001];

interface LithoSkeletonProps {
  title: string;
  subtitle: string;
  compact?: boolean;
}

const LithographySkeleton: React.FC<LithoSkeletonProps> = ({ title, subtitle, compact }) => (
  <div
    className={`litho-skeleton ${compact ? 'litho-skeleton-3d' : ''}`}
    role="status"
    aria-live="polite"
  >
    <div className="litho-scan-bar" />
    <span className="litho-skel-title mono">{title}</span>
    <span className="litho-skel-sub mono">{subtitle}</span>
    <div className="litho-skel-grid">
      <div className="litho-skel-block" />
      <div className="litho-skel-block" />
      <div className="litho-skel-block" />
    </div>
  </div>
);

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>('en');
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('thermal');
  const [simPaused, setSimPaused] = useState<boolean>(false);
  const [cameraResetSeq, setCameraResetSeq] = useState<number>(0);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);

  // Wave 9 VIP Pro Studio Keyboard Shortcuts (1-5 tabs, Space play/pause, R reset camera, L EN/VI, ? legend)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const action = resolveStudioShortcut(ev, WORKBENCH_TABS.length);
      if (!action) return;
      if (action.type === 'tab') {
        setActiveTab(WORKBENCH_TABS[action.index]);
      } else if (action.type === 'togglePlay') {
        ev.preventDefault();
        setSimPaused((prev) => !prev);
      } else if (action.type === 'resetCamera') {
        setCameraResetSeq((n) => n + 1);
      } else if (action.type === 'toggleLocale') {
        setLocale((prev) => (prev === 'en' ? 'vi' : 'en'));
      } else if (action.type === 'toggleHelp') {
        ev.preventDefault();
        setShowShortcuts((prev) => !prev);
      } else if (action.type === 'closeHelp') {
        setShowShortcuts(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  // v3.0 High-NA EUV (0.55 NA) & CoWoS-L Thermal Warpage State
  const [lithoNodeId, setLithoNodeId] = useState<LithoNodeId>('2nm_n2');
  const [waferVolumeK, setWaferVolumeK] = useState<number>(25);
  const [doseMjCm2, setDoseMjCm2] = useState<number>(55);
  const [reticleMult, setReticleMult] = useState<number>(4.5);
  const [substrateType, setSubstrateType] = useState<SubstrateTypeId>('organic_cowos_l');
  const [reflowTempC, setReflowTempC] = useState<number>(DEFAULT_REFLOW_TEMP_C);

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

  const highNaResult = useMemo(
    () =>
      evaluateHighNaAndWarpage(
        lithoNodeId,
        waferVolumeK,
        doseMjCm2,
        reticleMult,
        substrateType,
        reflowTempC
      ),
    [lithoNodeId, waferVolumeK, doseMjCm2, reticleMult, substrateType, reflowTempC]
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

  const applyHighNaPreset = (preset: 'a14_organic_fail' | 'a14_glass_pass' | 'n3_crossover') => {
    if (preset === 'a14_organic_fail') {
      setLithoNodeId('a14_1p4nm');
      setWaferVolumeK(25);
      setDoseMjCm2(55);
      setReticleMult(5.5);
      setSubstrateType('organic_cowos_l');
      setReflowTempC(260);
    } else if (preset === 'a14_glass_pass') {
      setLithoNodeId('a14_1p4nm');
      setWaferVolumeK(30);
      setDoseMjCm2(60);
      setReticleMult(5.5);
      setSubstrateType('glass_core_substrate');
      setReflowTempC(260);
    } else {
      setLithoNodeId('3nm_n3e');
      setWaferVolumeK(10);
      setDoseMjCm2(55);
      setReticleMult(3.5);
      setSubstrateType('organic_cowos_l');
      setReflowTempC(260);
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

          <div className="header-utility-row">
            <button
              type="button"
              className={`shortcut-trigger-btn mono ${showShortcuts ? 'active' : ''}`}
              aria-expanded={showShortcuts}
              aria-label={t.shortcutsTitle}
              onClick={() => setShowShortcuts((v) => !v)}
              title="?"
            >
              <span className="shortcut-kbd">?</span>
              <span>{t.shortcutsBtn}</span>
            </button>

            <div className="lang-toggle-group" role="group" aria-label={t.langToggleLabel}>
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

      {/* 5 Workbench Tabs */}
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
        <button
          type="button"
          className={`tab-btn ${activeTab === 'highna' ? 'active' : ''}`}
          onClick={() => setActiveTab('highna')}
        >
          <span className="tab-title">{t.tab05Title}</span>
          <span className="tab-subtag">{t.tab05Sub}</span>
        </button>
      </nav>

      {/* TAB 01: 3D COWOS CHIPLET PACKAGE & THERMAL FEA */}
      {activeTab === 'thermal' && (
        <main className="workbench-grid-main">
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">{t.panel3dTitle}</h2>
              <span className="panel-meta">
                {TOPOLOGIES[topologyId].label} | {COOLING_MODES[coolingMode].short_label} |{' '}
                {pb.total_package_power_w.toFixed(0)}W {t.totalSuffix}
              </span>
            </div>

            <Suspense
              fallback={
                <LithographySkeleton title={t.skeletonLoading} subtitle={t.skeletonSub} compact />
              }
            >
              <CowosPackage3D
                thermal={thermalResult}
                topologyId={topologyId}
                onSelectTopology={setTopologyId}
                paused={simPaused}
                onTogglePause={() => setSimPaused((v) => !v)}
                resetSignal={cameraResetSeq}
                onResetCamera={() => setCameraResetSeq((n) => n + 1)}
                t={t}
              />
            </Suspense>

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
                    {t.refreshLabel}: {telemetry.hbm4_refresh_rate_multiplier.toFixed(0)}x (
                    {t.limitLabel} 85C)
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">{t.kpiTotalPower}</span>
                  <span className="kpi-value text-euv">
                    {pb.total_package_power_w.toFixed(0)} W
                  </span>
                  <span className="kpi-sub">
                    {pb.compute_tdp_w.toFixed(0)}W {t.logicLabel} + {pb.hbm4_total_w.toFixed(0)}W
                    HBM4 + {pb.ucie_bridges_w.toFixed(1)}W UCIE
                  </span>
                </div>

                <div className="kpi-card">
                  <span className="kpi-label">{t.kpiHeatFlux}</span>
                  <span className="kpi-value text-copper">
                    {pb.compute_power_density_w_cm2.toFixed(1)}
                  </span>
                  <span className="kpi-sub">
                    W/cm2 | {conv.iterations} {t.sorItersLabel} (ERR{' '}
                    {conv.energy_balance_error_w.toExponential(1)}W)
                  </span>
                </div>
              </div>

              {telemetry.thermal_throttling_tripped && (
                <div className="alarm-banner alarm-crimson">
                  <strong>
                    {t.alarmThrottleTitle} // TJ_MAX = {telemetry.tj_max_c.toFixed(2)} C &gt; 105.0
                    C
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

      {/* TAB 02: 300MM WAFER YIELD & DISAGGREGATION FINOPS (LAZY) */}
      {activeTab === 'wafer' && (
        <main>
          <Suspense
            fallback={<LithographySkeleton title={t.skeletonLoading} subtitle={t.skeletonSub} />}
          >
            <WaferYieldPanel
              waferAnalysis={waferAnalysis}
              nodeId={nodeId}
              onChangeNode={handleNodeChange}
              topologyId={topologyId}
              onSelectTopology={setTopologyId}
              d0PerCm2={d0PerCm2}
              onChangeD0={setD0PerCm2}
              waferSeedIdx={waferSeedIdx}
              onCycleSeed={() => setWaferSeedIdx((i) => (i + 1) % WAFER_SEEDS.length)}
              t={t}
            />
          </Suspense>
        </main>
      )}

      {/* TAB 03: UCIE 2.0 INTERCONNECT & DEF FLOORPLAN EXPORT (LAZY) */}
      {activeTab === 'ucie' && (
        <main>
          <Suspense
            fallback={<LithographySkeleton title={t.skeletonLoading} subtitle={t.skeletonSub} />}
          >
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
          </Suspense>
        </main>
      )}

      {/* TAB 04: IR-DROP POWER DELIVERY (BSPDN) & EM SIGN-OFF (LAZY) */}
      {activeTab === 'power' && (
        <main>
          <Suspense
            fallback={<LithographySkeleton title={t.skeletonLoading} subtitle={t.skeletonSub} />}
          >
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
          </Suspense>
        </main>
      )}

      {/* TAB 05: HIGH-NA EUV (0.55 NA) & COWOS-L CTE WARPAGE (LAZY) */}
      {activeTab === 'highna' && (
        <main>
          <Suspense
            fallback={<LithographySkeleton title={t.skeletonLoading} subtitle={t.skeletonSub} />}
          >
            <HighNaWarpagePanel
              result={highNaResult}
              lithoNodeId={lithoNodeId}
              onSelectLithoNode={setLithoNodeId}
              waferVolumeK={waferVolumeK}
              onChangeWaferVolumeK={setWaferVolumeK}
              doseMjCm2={doseMjCm2}
              onChangeDoseMjCm2={setDoseMjCm2}
              reticleMult={reticleMult}
              onChangeReticleMult={setReticleMult}
              substrateType={substrateType}
              onSelectSubstrate={setSubstrateType}
              reflowTempC={reflowTempC}
              onChangeReflowTempC={setReflowTempC}
              onApplyPreset={applyHighNaPreset}
              t={t}
            />
          </Suspense>
        </main>
      )}

      <footer className="footer-strip">
        <span>{t.footerLeft}</span>
        <span>{t.footerRight}</span>
      </footer>

      {showShortcuts && (
        <aside
          className="shortcut-legend-popover"
          role="dialog"
          aria-label={t.shortcutsTitle}
          data-testid="shortcut-legend"
        >
          <div className="shortcut-legend-head">
            <span className="mono">{t.shortcutsTitle}</span>
            <button
              type="button"
              className="shortcut-close-btn mono"
              onClick={() => setShowShortcuts(false)}
              aria-label={t.shortcutClose}
            >
              ESC
            </button>
          </div>
          <ul className="shortcut-legend-list">
            <li>
              <kbd className="shortcut-kbd">1-5</kbd>
              <span>{t.shortcutTabs}</span>
            </li>
            <li>
              <kbd className="shortcut-kbd">Space</kbd>
              <span>{t.shortcutPlayPause}</span>
            </li>
            <li>
              <kbd className="shortcut-kbd">R</kbd>
              <span>{t.shortcutResetCam}</span>
            </li>
            <li>
              <kbd className="shortcut-kbd">L</kbd>
              <span>{t.shortcutLocale}</span>
            </li>
            <li>
              <kbd className="shortcut-kbd">?</kbd>
              <span>{t.shortcutLegend}</span>
            </li>
          </ul>
        </aside>
      )}
    </div>
  );
};

export default App;
