import React, {
  Suspense,
  lazy,
  startTransition,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
  analyzeElmoreStaTiming,
  analyzeWaferYield,
  buildSiliconSignoff,
  computeCmosPowerBreakdown,
  computeRentsRuleWirelength,
  evaluateHighNaAndWarpage,
  solveThermalGrid,
} from './engines/siliconEngine';
import type {
  SelectedStageTarget,
  StageCameraPresetId,
  StageInspectionModeId,
} from './components/SiliconCleanroomStage3D';
import type { DeepLabSectionId } from './components/WorkbenchDeepLab';
import { TRANSLATIONS, type Locale } from './i18n/translations';
import { resolveStudioShortcut } from './utils/studioMotion';

const SiliconCleanroomStage3D = lazy(() =>
  import('./components/SiliconCleanroomStage3D').then((m) => ({
    default: m.SiliconCleanroomStage3D,
  }))
);

// Rule 5: Single lazy workbench-deep chunk grouping all below-the-fold engineering modules
const WorkbenchDeepLab = lazy(() =>
  import('./components/WorkbenchDeepLab').then((m) => ({
    default: m.WorkbenchDeepLab,
  }))
);

const ProjectDocsDrawer = lazy(() =>
  import('./components/ProjectDocsDrawer').then((m) => ({
    default: m.ProjectDocsDrawer,
  }))
);

const DEEP_SECTIONS: DeepLabSectionId[] = [
  'sta_thermal',
  'wafer_finops',
  'bspdn_em',
  'highna_warpage',
  'ucie_export',
];
const WAFER_SEEDS = [42031337, 88104219, 13379001];

const StageSkeleton: React.FC<{ title: string; subtitle: string }> = ({ title, subtitle }) => (
  <div className="stage-skeleton" role="status" aria-live="polite">
    <div className="stage-scan-line" />
    <span className="stage-skel-title mono">{title}</span>
    <span className="stage-skel-sub mono">{subtitle}</span>
  </div>
);

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>('en');
  const [deepSection, setDeepSection] = useState<DeepLabSectionId>('sta_thermal');
  const [deepMounted, setDeepMounted] = useState<boolean>(false);
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(false);
  const [rightCollapsed, setRightCollapsed] = useState<boolean>(false);
  const [simPaused, setSimPaused] = useState<boolean>(false);
  const [cameraResetSeq, setCameraResetSeq] = useState<number>(0);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const [docsChunkMounted, setDocsChunkMounted] = useState<boolean>(false);

  // Interactive 3D Stage Modes & Direct Selection
  const [inspectionMode, setInspectionMode] = useState<StageInspectionModeId>('floorplan');
  const [cameraPreset, setCameraPreset] = useState<StageCameraPresetId>('cowos_iso');
  const [coldplateCutaway, setColdplateCutaway] = useState<boolean>(false);
  const [powerVirusActive, setPowerVirusActive] = useState<boolean>(false);
  const [selectedTarget, setSelectedTarget] = useState<SelectedStageTarget>({
    id: 'chiplet-0',
    kind: 'chiplet',
    label: 'CHIPLET-NW (205mm2)',
    dieIndex: 0,
    cellCoord: [4, 4],
  });

  // Shared Silicon & Packaging State
  const [topologyId, setTopologyId] = useState<TopologyId>('quad_205');
  const [nodeId, setNodeId] = useState<ProcessNodeId>('3nm_gaa');
  const [d0PerCm2, setD0PerCm2] = useState<number>(0.2);
  const [waferSeedIdx, setWaferSeedIdx] = useState<number>(0);

  // Thermal FEA State
  const [computeTdpW, setComputeTdpW] = useState<number>(700);
  const [coolingMode, setCoolingMode] = useState<CoolingModeId>('liquid_coldplate');

  // Rent's Rule, Elmore STA & CMOS Power State
  const [clockFreqGhz, setClockFreqGhz] = useState<number>(3.2);
  const [rentExponentP, setRentExponentP] = useState<number>(0.62);
  const [activityAlpha, setActivityAlpha] = useState<number>(0.28);

  // UCIe 2.0 Interconnect State
  const [ucieTier, setUcieTier] = useState<UciePackageTierId>('advanced_cowos_l');
  const [ucieDataRate, setUcieDataRate] = useState<number>(32);
  const [ucieUtilization, setUcieUtilization] = useState<number>(0.75);

  // BSPDN Power Delivery & Electromigration State
  const [pdnArch, setPdnArch] = useState<PdnArchitectureId>('bspdn_powervia');
  const [vddV, setVddV] = useState<number>(VDD_NOMINAL_V);
  const [syncFeaTj, setSyncFeaTj] = useState<boolean>(true);
  const [manualTjC, setManualTjC] = useState<number>(98);
  const [diDtBurst, setDiDtBurst] = useState<number>(1.0);

  // High-NA EUV (0.55 NA) & CoWoS-L Thermal Warpage State
  const [lithoNodeId, setLithoNodeId] = useState<LithoNodeId>('2nm_n2');
  const [waferVolumeK, setWaferVolumeK] = useState<number>(25);
  const [doseMjCm2, setDoseMjCm2] = useState<number>(55);
  const [reticleMult, setReticleMult] = useState<number>(4.5);
  const [substrateType, setSubstrateType] = useState<SubstrateTypeId>('organic_cowos_l');
  const [reflowTempC, setReflowTempC] = useState<number>(DEFAULT_REFLOW_TEMP_C);

  const deepAnchorRef = useRef<HTMLDivElement | null>(null);

  // Mount single workbench-deep chunk strictly on scroll or click (guarantees <= 5 T=0 JS chunks, Rule 5!)
  useEffect(() => {
    if (deepMounted || typeof window === 'undefined') return;
    const onScroll = () => {
      if (window.scrollY > 25) {
        setDeepMounted(true);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [deepMounted]);

  // Keyboard shortcuts (1-5 deep labs, Space play/pause, R reset cam, L EN/VI, ? legend)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const action = resolveStudioShortcut(ev, DEEP_SECTIONS.length);
      if (!action) return;
      if (action.type === 'tab') {
        setDeepMounted(true);
        setDeepSection(DEEP_SECTIONS[action.index]);
      } else if (action.type === 'togglePlay') {
        ev.preventDefault();
        setSimPaused((prev) => !prev);
      } else if (action.type === 'resetCamera') {
        setCameraPreset('cowos_iso');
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

  const t = TRANSLATIONS[locale];
  const powerVirusW = powerVirusActive ? 300.0 : 0.0;
  const virusDieIdx = selectedTarget.kind === 'chiplet' ? (selectedTarget.dieIndex ?? 0) : 0;

  // Wave 19A Zero-Lag INP Hardening: defer heavy physics solver inputs so slider drags never stutter (<16ms INP)
  const deferredD0PerCm2 = useDeferredValue(d0PerCm2);
  const deferredWaferSeedIdx = useDeferredValue(waferSeedIdx);
  const deferredComputeTdpW = useDeferredValue(computeTdpW);
  const deferredClockFreqGhz = useDeferredValue(clockFreqGhz);
  const deferredRentExponentP = useDeferredValue(rentExponentP);
  const deferredActivityAlpha = useDeferredValue(activityAlpha);
  const deferredUcieDataRate = useDeferredValue(ucieDataRate);
  const deferredUcieUtilization = useDeferredValue(ucieUtilization);
  const deferredVddV = useDeferredValue(vddV);
  const deferredManualTjC = useDeferredValue(manualTjC);
  const deferredDiDtBurst = useDeferredValue(diDtBurst);
  const deferredWaferVolumeK = useDeferredValue(waferVolumeK);
  const deferredDoseMjCm2 = useDeferredValue(doseMjCm2);
  const deferredReticleMult = useDeferredValue(reticleMult);
  const deferredReflowTempC = useDeferredValue(reflowTempC);

  const waferAnalysis = useMemo(
    () =>
      analyzeWaferYield(
        nodeId,
        topologyId,
        deferredD0PerCm2,
        WAFER_SEEDS[deferredWaferSeedIdx]
      ),
    [nodeId, topologyId, deferredD0PerCm2, deferredWaferSeedIdx]
  );

  const thermalResult = useMemo(
    () =>
      solveThermalGrid(
        topologyId,
        deferredComputeTdpW,
        coolingMode,
        DEFAULT_HBM4_POWER_PER_STACK_W,
        deferredUcieDataRate,
        undefined,
        powerVirusW,
        virusDieIdx
      ),
    [topologyId, deferredComputeTdpW, coolingMode, deferredUcieDataRate, powerVirusW, virusDieIdx]
  );

  const signoffReport = useMemo(
    () =>
      buildSiliconSignoff(
        nodeId,
        topologyId,
        deferredD0PerCm2,
        deferredComputeTdpW,
        coolingMode,
        DEFAULT_HBM4_POWER_PER_STACK_W,
        ucieTier,
        deferredUcieDataRate,
        deferredUcieUtilization
      ),
    [
      nodeId,
      topologyId,
      deferredD0PerCm2,
      deferredComputeTdpW,
      coolingMode,
      ucieTier,
      deferredUcieDataRate,
      deferredUcieUtilization,
    ]
  );

  const effectivePowerTjC = useMemo(() => {
    const raw = syncFeaTj ? thermalResult.telemetry.tj_max_c : deferredManualTjC;
    return Math.max(25.0, Math.min(150.0, raw));
  }, [syncFeaTj, thermalResult.telemetry.tj_max_c, deferredManualTjC]);

  const powerSignoff = useMemo(
    () =>
      analyzeBspdnPowerSignoff(
        nodeId,
        topologyId,
        pdnArch,
        deferredComputeTdpW + powerVirusW,
        deferredVddV,
        effectivePowerTjC,
        deferredDiDtBurst
      ),
    [
      nodeId,
      topologyId,
      pdnArch,
      deferredComputeTdpW,
      powerVirusW,
      deferredVddV,
      effectivePowerTjC,
      deferredDiDtBurst,
    ]
  );

  const highNaResult = useMemo(
    () =>
      evaluateHighNaAndWarpage(
        lithoNodeId,
        deferredWaferVolumeK,
        deferredDoseMjCm2,
        deferredReticleMult,
        substrateType,
        deferredReflowTempC
      ),
    [
      lithoNodeId,
      deferredWaferVolumeK,
      deferredDoseMjCm2,
      deferredReticleMult,
      substrateType,
      deferredReflowTempC,
    ]
  );

  const gateCountM = useMemo(() => {
    const topo = TOPOLOGIES[topologyId];
    return Math.max(40, Math.min(1800, Math.round(topo.single_die_area_mm2 * 0.58)));
  }, [topologyId]);

  const rentWirelength = useMemo(
    () => computeRentsRuleWirelength(nodeId, gateCountM, deferredRentExponentP, 3.8, 3.2),
    [nodeId, gateCountM, deferredRentExponentP]
  );

  const staTiming = useMemo(
    () =>
      analyzeElmoreStaTiming(
        nodeId,
        Math.min(4800, rentWirelength.critical_net_length_um),
        deferredClockFreqGhz,
        deferredVddV,
        effectivePowerTjC,
        powerSignoff.selected.total_ir_drop_pct,
        14
      ),
    [
      nodeId,
      rentWirelength.critical_net_length_um,
      deferredClockFreqGhz,
      deferredVddV,
      effectivePowerTjC,
      powerSignoff.selected.total_ir_drop_pct,
    ]
  );

  const cmosPower = useMemo(
    () =>
      computeCmosPowerBreakdown(
        nodeId,
        deferredVddV,
        deferredClockFreqGhz,
        deferredActivityAlpha,
        920.0,
        effectivePowerTjC,
        coolingMode
      ),
    [
      nodeId,
      deferredVddV,
      deferredClockFreqGhz,
      deferredActivityAlpha,
      effectivePowerTjC,
      coolingMode,
    ]
  );

  const handleNodeChange = (nextNode: ProcessNodeId) => {
    startTransition(() => {
      setNodeId(nextNode);
      setD0PerCm2(PROCESS_NODES[nextNode].default_d0);
    });
  };

  const handleSelectTopology = (nextTopo: TopologyId) => {
    startTransition(() => {
      setTopologyId(nextTopo);
      setSelectedTarget({
        id: 'chiplet-0',
        kind: 'chiplet',
        label:
          nextTopo === 'monolithic_814'
            ? 'MONOLITHIC 814mm2'
            : nextTopo === 'dual_410'
              ? 'CHIPLET-N (410mm2)'
              : 'CHIPLET-NW (205mm2)',
        dieIndex: 0,
        cellCoord: nextTopo === 'monolithic_814' ? [7, 7] : [4, 4],
      });
    });
  };

  const handleChangeCameraPreset = (preset: StageCameraPresetId) => {
    setCameraPreset(preset);
    if (preset === 'coldplate_cutaway') {
      setColdplateCutaway(true);
    }
  };

  const handleTogglePowerVirus = () => {
    startTransition(() => {
      setPowerVirusActive((prev) => {
        const next = !prev;
        if (next && inspectionMode === 'floorplan') {
          setInspectionMode('thermal_ir');
        }
        return next;
      });
    });
  };

  const openDeepLab = (section: DeepLabSectionId, scroll = false) => {
    startTransition(() => {
      setDeepMounted(true);
      setDeepSection(section);
    });
    if (scroll) {
      deepAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const applyPowerPreset = (preset: 'fspdn_fail' | 'powervia_pass' | 'em_stress') => {
    startTransition(() => {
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
        handleSelectTopology('quad_205');
        setSyncFeaTj(true);
      } else {
        setPdnArch('bspdn_powervia');
        setComputeTdpW(1200);
        setVddV(0.75);
        setDiDtBurst(1.25);
        setSyncFeaTj(false);
        setManualTjC(125);
      }
    });
  };

  const applyHighNaPreset = (preset: 'a14_organic_fail' | 'a14_glass_pass' | 'n3_crossover') => {
    startTransition(() => {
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
    });
  };

  const dieTreeItems: SelectedStageTarget[] = useMemo(() => {
    if (topologyId === 'monolithic_814') {
      return [
        { id: 'chiplet-0', kind: 'chiplet', label: 'MONO 814mm2', dieIndex: 0, cellCoord: [7, 7] },
      ];
    }
    if (topologyId === 'dual_410') {
      return [
        { id: 'chiplet-0', kind: 'chiplet', label: 'DIE-N 410mm2', dieIndex: 0, cellCoord: [4, 7] },
        { id: 'chiplet-1', kind: 'chiplet', label: 'DIE-S 410mm2', dieIndex: 1, cellCoord: [11, 7] },
        { id: 'ucie-0', kind: 'ucie', label: 'UCIE-LSI-NS' },
      ];
    }
    return [
      { id: 'chiplet-0', kind: 'chiplet', label: 'DIE-NW 205mm2', dieIndex: 0, cellCoord: [4, 4] },
      { id: 'chiplet-1', kind: 'chiplet', label: 'DIE-NE 205mm2', dieIndex: 1, cellCoord: [4, 10] },
      { id: 'chiplet-2', kind: 'chiplet', label: 'DIE-SW 205mm2', dieIndex: 2, cellCoord: [11, 4] },
      { id: 'chiplet-3', kind: 'chiplet', label: 'DIE-SE 205mm2', dieIndex: 3, cellCoord: [11, 10] },
      { id: 'ucie-0', kind: 'ucie', label: 'UCIE-LSI-N' },
    ];
  }, [topologyId]);

  const { telemetry } = thermalResult;
  const verdictClass = telemetry.thermal_throttling_tripped
    ? 'verdict-fail'
    : telemetry.hbm4_refresh_penalty_active
      ? 'verdict-warn'
      : 'verdict-pass';
  const verdictText = telemetry.thermal_throttling_tripped
    ? 'THERMAL FAIL'
    : telemetry.hbm4_refresh_penalty_active
      ? 'HBM 2x WARN'
      : 'SIGNOFF PASS';

  const cockpitClass = [
    'cockpit-grid',
    leftCollapsed ? 'left-collapsed' : '',
    rightCollapsed ? 'right-collapsed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="cleanroom-shell">
      {/* Compact Single-Row ISO-1 Cleanroom Top Bar */}
      <header className="studio-topbar">
        <div className="topbar-brand">
          <span className="brand-mark" aria-hidden="true">
            Si
          </span>
          <div className="brand-copy">
            <span className="brand-name">SYNTH-CHIP-SILICON</span>
            <span className="brand-tag mono">v4.0 ISO-1 CLEANROOM</span>
          </div>
          <span className="twin-pill mono">{t.twinBadge}</span>
        </div>

        <div className="topbar-kpis mono">
          <div className="top-metric">
            <span className="m-k">{t.pillTjMax}</span>
            <span
              className={`m-v ${
                telemetry.thermal_throttling_tripped
                  ? 'text-crimson'
                  : telemetry.tj_max_c > 90
                    ? 'text-amber'
                    : 'text-emerald'
              }`}
            >
              {telemetry.tj_max_c.toFixed(1)}C
            </span>
          </div>
          <div className="top-metric">
            <span className="m-k">{t.pillHbm4Max}</span>
            <span
              className={`m-v ${telemetry.hbm4_refresh_penalty_active ? 'text-amber' : 'text-cyan'}`}
            >
              {telemetry.hbm4_max_c.toFixed(1)}C
            </span>
          </div>
          <div className="top-metric">
            <span className="m-k">WNS</span>
            <span className={`m-v ${staTiming.timing_met ? 'text-emerald' : 'text-crimson'}`}>
              {staTiming.wns_ps.toFixed(1)}ps
            </span>
          </div>
          <div className="top-metric">
            <span className="m-k">{t.pillIrDrop}</span>
            <span
              className={`m-v ${powerSignoff.selected.timing_closure_violated ? 'text-crimson' : 'text-cyan'}`}
            >
              {powerSignoff.selected.total_ir_drop_pct.toFixed(2)}%
            </span>
          </div>
          <div className="top-metric">
            <span className="m-k">4x FINOPS</span>
            <span className="m-v text-emerald">
              -{waferAnalysis.quad_disaggregation_savings_pct.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="topbar-actions">
          <span className={`verdict-badge ${verdictClass}`}>{verdictText}</span>
          {docsChunkMounted ? (
            <Suspense
              fallback={
                <button
                  type="button"
                  data-testid="project-docs-launcher"
                  className="docs-launcher-btn mono active"
                  aria-haspopup="dialog"
                  aria-expanded="true"
                >
                  <span className="docs-launcher-dot" aria-hidden="true" />
                  <span>{locale === 'vi' ? 'Tài Liệu Dự Án' : 'Docs & Tech'}</span>
                </button>
              }
            >
              <ProjectDocsDrawer locale={locale} defaultOpen />
            </Suspense>
          ) : (
            <button
              type="button"
              data-testid="project-docs-launcher"
              className="docs-launcher-btn mono"
              aria-haspopup="dialog"
              aria-expanded={false}
              onClick={() => startTransition(() => setDocsChunkMounted(true))}
            >
              <span className="docs-launcher-dot" aria-hidden="true" />
              <span>{locale === 'vi' ? 'Tài Liệu Dự Án' : 'Docs & Tech'}</span>
            </button>
          )}
          <button
            type="button"
            className={`util-btn mono ${showShortcuts ? 'active' : ''}`}
            aria-expanded={showShortcuts}
            onClick={() => setShowShortcuts((v) => !v)}
          >
            {t.shortcutsBtn} (?)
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
      </header>

      {/* Persistent Above-the-Fold A2 3D Cockpit (Hero Canvas >= 63% x 648px) */}
      <main className={cockpitClass}>
        {/* Left Navigation & 3D Silicon Hierarchy Rail (Zero-Ellipsis EN/VI) */}
        <aside className="rail-panel rail-left" aria-label="Silicon Package Tree">
          <div className="rail-head">
            <span className="rail-title mono">{t.railTopologyTitle}</span>
            <button
              type="button"
              className="rail-collapse-btn mono"
              aria-label="Toggle Left Rail"
              onClick={() => setLeftCollapsed((v) => !v)}
            >
              {leftCollapsed ? '>' : '<'}
            </button>
          </div>

          {!leftCollapsed && (
            <div className="rail-body">
              <div className="rail-section">
                <div className="rail-btn-stack">
                  {(
                    [
                      ['quad_205', '4x 205mm2'],
                      ['dual_410', '2x 410mm2'],
                      ['monolithic_814', 'Mono 814mm2'],
                    ] as const
                  ).map(([tid, label]) => (
                    <button
                      key={tid}
                      type="button"
                      className={`rail-item-btn mono ${topologyId === tid ? 'active' : ''}`}
                      onClick={() => handleSelectTopology(tid)}
                    >
                      <span>{label}</span>
                      <span className="rail-tag">
                        {waferAnalysis.comparisons[tid].gross_dies_per_wafer} DPW
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rail-section">
                <div className="rail-subhead mono">FOUNDRY NODE</div>
                <div className="node-row">
                  {(
                    [
                      ['5nm_finfet', '5nm'],
                      ['3nm_gaa', '3nm'],
                      ['2nm_gaa', '2nm'],
                    ] as const
                  ).map(([nid, lbl]) => (
                    <button
                      key={nid}
                      type="button"
                      className={`mini-chip-btn mono ${nodeId === nid ? 'active' : ''}`}
                      onClick={() => handleNodeChange(nid)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rail-section">
                <div className="rail-subhead mono">{t.railDieTreeTitle}</div>
                <div className="rail-btn-stack">
                  {dieTreeItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`rail-item-btn mono ${selectedTarget.id === item.id ? 'active-copper' : ''}`}
                      onClick={() => setSelectedTarget(item)}
                    >
                      <span>{item.label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`rail-item-btn mono ${selectedTarget.id === 'HBM4_W1' ? 'active-copper' : ''}`}
                    onClick={() =>
                      setSelectedTarget({ id: 'HBM4_W1', kind: 'hbm4', label: 'HBM4_W1' })
                    }
                  >
                    <span>HBM4_W1</span>
                    <span className="rail-tag">{telemetry.hbm4_max_c.toFixed(0)}C</span>
                  </button>
                  <button
                    type="button"
                    className={`rail-item-btn mono ${selectedTarget.id === 'wafer-300mm' ? 'active-copper' : ''}`}
                    onClick={() =>
                      setSelectedTarget({
                        id: 'wafer-300mm',
                        kind: 'wafer',
                        label: '300mm EUV Wafer',
                      })
                    }
                  >
                    <span>300mm Wafer</span>
                    <span className="rail-tag">0.55NA</span>
                  </button>
                </div>
              </div>

              <div className="rail-section">
                <div className="rail-subhead mono">{t.railLabsTitle}</div>
                <div className="rail-btn-stack">
                  {(
                    [
                      ['sta_thermal', t.labStaThermal],
                      ['wafer_finops', t.labWaferFinops],
                      ['bspdn_em', t.labBspdnEm],
                      ['highna_warpage', t.labHighNaWarp],
                      ['ucie_export', t.labUcieExport],
                    ] as const
                  ).map(([sec, label]) => (
                    <button
                      key={sec}
                      type="button"
                      className={`rail-item-btn mono ${deepSection === sec ? 'active' : ''}`}
                      onClick={() => openDeepLab(sec, true)}
                    >
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Center Persistent 3D Cleanroom Hero Viewport */}
        <section className="stage-center-pane">
          <Suspense
            fallback={<StageSkeleton title={t.skeletonLoading} subtitle={t.skeletonSub} />}
          >
            <SiliconCleanroomStage3D
              thermal={thermalResult}
              wafer={waferAnalysis}
              powerSignoff={powerSignoff}
              highNa={highNaResult}
              staTiming={staTiming}
              topologyId={topologyId}
              coolingMode={coolingMode}
              inspectionMode={inspectionMode}
              cameraPreset={cameraPreset}
              coldplateCutaway={coldplateCutaway}
              powerVirusActive={powerVirusActive}
              selectedTarget={selectedTarget}
              paused={simPaused}
              resetSignal={cameraResetSeq}
              onChangeInspectionMode={setInspectionMode}
              onChangeCameraPreset={handleChangeCameraPreset}
              onToggleColdplateCutaway={() => setColdplateCutaway((v) => !v)}
              onTogglePowerVirus={handleTogglePowerVirus}
              onSelectTarget={setSelectedTarget}
              onTogglePause={() => setSimPaused((v) => !v)}
              onResetCamera={() => {
                setCameraPreset('cowos_iso');
                setCameraResetSeq((n) => n + 1);
              }}
              locale={locale}
              t={t}
            />
          </Suspense>
        </section>

        {/* Right Hardware Inspector & Live Control Rail */}
        <aside className="rail-panel rail-right" aria-label="Hardware Inspector">
          <div className="rail-head">
            <span className="rail-title mono">{t.railInspectorTitle}</span>
            <button
              type="button"
              className="rail-collapse-btn mono"
              aria-label="Toggle Right Rail"
              onClick={() => setRightCollapsed((v) => !v)}
            >
              {rightCollapsed ? '<' : '>'}
            </button>
          </div>

          {!rightCollapsed && (
            <div className="rail-body">
              {/* Inspected 3D Component Live Telemetry */}
              <div className="inspector-card">
                <div className="inspector-head mono">
                  <span className="text-amber">{selectedTarget.label}</span>
                  <span className={powerVirusActive ? 'text-crimson' : 'text-emerald'}>
                    {powerVirusActive ? '+300W VIRUS' : 'LIVE FEA'}
                  </span>
                </div>
                <div className="inspector-grid mono">
                  <div>
                    <span className="ik">Peak Tj</span>
                    <span className={`iv ${telemetry.thermal_throttling_tripped ? 'text-crimson' : 'text-emerald'}`}>
                      {telemetry.tj_max_c.toFixed(1)} C
                    </span>
                  </div>
                  <div>
                    <span className="ik">HBM4 Max</span>
                    <span className={`iv ${telemetry.hbm4_refresh_penalty_active ? 'text-amber' : 'text-cyan'}`}>
                      {telemetry.hbm4_max_c.toFixed(1)} C
                    </span>
                  </div>
                  <div>
                    <span className="ik">IR-Drop</span>
                    <span className="iv text-amber">
                      {powerSignoff.selected.total_ir_drop_mv.toFixed(1)} mV
                    </span>
                  </div>
                  <div>
                    <span className="ik">EM MTTF</span>
                    <span className={`iv ${powerSignoff.selected.em_10yr_passed ? 'text-emerald' : 'text-crimson'}`}>
                      {powerSignoff.selected.em_mttf_years.toFixed(1)} yr
                    </span>
                  </div>
                  <div>
                    <span className="ik">Elmore RC</span>
                    <span className="iv text-cyan">{staTiming.elmore_rc_delay_ps.toFixed(1)} ps</span>
                  </div>
                  <div>
                    <span className="ik">CMOS Power</span>
                    <span className="iv text-amber">{cmosPower.p_total_w.toFixed(0)} W</span>
                  </div>
                </div>
              </div>

              {/* Power Virus Chaos Injector & Coldplate Cutaway */}
              <div className="rail-section">
                <div className="dual-toggle-row">
                  <button
                    type="button"
                    className={`chaos-btn mono ${powerVirusActive ? 'active-crimson' : ''}`}
                    onClick={handleTogglePowerVirus}
                  >
                    {powerVirusActive ? t.btnVirusActive : t.btnVirusInject}
                  </button>
                  <button
                    type="button"
                    className={`chaos-btn mono ${coldplateCutaway ? 'active-emerald' : ''}`}
                    onClick={() => setColdplateCutaway((v) => !v)}
                  >
                    {coldplateCutaway ? t.btnCutawayOn : t.btnCutawayOff}
                  </button>
                </div>
              </div>

              {/* Compute TDP Slider */}
              <div className="rail-section">
                <div className="control-label-row">
                  <span>{t.ctrlComputeTdp}</span>
                  <span className="control-val">{computeTdpW}W</span>
                </div>
                <input
                  type="range"
                  min={300}
                  max={1200}
                  step={25}
                  value={computeTdpW}
                  onChange={(e) => setComputeTdpW(Number(e.target.value))}
                  className="eda-slider"
                  aria-label="Compute Silicon TDP Watts"
                />
              </div>

              {/* Cooling Mode */}
              <div className="rail-section">
                <div className="control-label-row">
                  <span>{t.ctrlCoolingArch}</span>
                  <span className="control-val">{COOLING_MODES[coolingMode].r_th_c_per_w} C/W</span>
                </div>
                <div className="node-row">
                  {(
                    [
                      ['air_heatsink', 'Air'],
                      ['liquid_coldplate', 'Liquid'],
                      ['two_phase_immersion', 'Immersion'],
                    ] as const
                  ).map(([cid, lbl]) => (
                    <button
                      key={cid}
                      type="button"
                      className={`mini-chip-btn mono ${coolingMode === cid ? 'active' : ''}`}
                      onClick={() => startTransition(() => setCoolingMode(cid))}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Core Clock & VDD */}
              <div className="rail-section">
                <div className="control-label-row">
                  <span>{t.ctrlClockFreq}</span>
                  <span className="control-val">
                    {clockFreqGhz.toFixed(1)}GHz / {vddV.toFixed(2)}V
                  </span>
                </div>
                <input
                  type="range"
                  min={180}
                  max={520}
                  step={10}
                  value={Math.round(clockFreqGhz * 100)}
                  onChange={(e) => setClockFreqGhz(Number(e.target.value) / 100)}
                  className="eda-slider"
                  aria-label="Core Clock GHz"
                />
                <div className="node-row">
                  {[0.65, 0.75, 0.85].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`mini-chip-btn mono ${Math.abs(vddV - v) < 0.005 ? 'active' : ''}`}
                      onClick={() => setVddV(v)}
                    >
                      {v.toFixed(2)}V
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick 1-Click EDA Scenarios */}
              <div className="rail-section">
                <div className="rail-subhead mono">{t.ctrlQuickScenarios}</div>
                <div className="rail-btn-stack">
                  <button
                    type="button"
                    className="rail-item-btn mono"
                    onClick={() => {
                      startTransition(() => {
                        handleSelectTopology('quad_205');
                        setComputeTdpW(1200);
                        setCoolingMode('two_phase_immersion');
                        setPowerVirusActive(false);
                        setInspectionMode('floorplan');
                      });
                    }}
                  >
                    <span>1200W Immersion Pass</span>
                    <span className="rail-tag text-emerald">94.9C</span>
                  </button>
                  <button
                    type="button"
                    className="rail-item-btn mono"
                    onClick={() => {
                      startTransition(() => {
                        handleSelectTopology('monolithic_814');
                        setComputeTdpW(1200);
                        setCoolingMode('two_phase_immersion');
                        setPowerVirusActive(false);
                        setInspectionMode('thermal_ir');
                      });
                    }}
                  >
                    <span>Mono 1200W Throttle</span>
                    <span className="rail-tag text-crimson">114C</span>
                  </button>
                  <button
                    type="button"
                    className="rail-item-btn mono"
                    onClick={() => openDeepLab('wafer_finops', true)}
                  >
                    <span>Open Wafer FinOps</span>
                    <span className="rail-tag text-amber">Lab</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </aside>
      </main>

      {/* Below-the-Fold Deep Engineering Workbench Deck (Single Lazy workbench-deep Chunk!) */}
      <div ref={deepAnchorRef} id="deep-workbench-section" className="deep-workbench-deck">
        <div className="deep-deck-banner">
          <div className="deep-deck-copy">
            <span className="brand-kicker mono">DEEP EDA ENGINEERING WORKBENCH // 6 MODULES</span>
            <h2 className="deep-deck-title">
              Rent&apos;s Rule, Elmore STA, 300mm Wafer FinOps, BSPDN EM &amp; High-NA EUV Warpage
            </h2>
          </div>
          {!deepMounted && (
            <button
              type="button"
              className="action-btn mono"
              onClick={() => setDeepMounted(true)}
            >
              OPEN WORKBENCH LAB
            </button>
          )}
        </div>

        {deepMounted ? (
          <Suspense
            fallback={<StageSkeleton title={t.skeletonLoading} subtitle={t.skeletonSub} />}
          >
            <WorkbenchDeepLab
              activeSection={deepSection}
              onSelectSection={(sec) => startTransition(() => setDeepSection(sec))}
              thermal={thermalResult}
              waferAnalysis={waferAnalysis}
              signoffReport={signoffReport}
              powerSignoff={powerSignoff}
              highNaResult={highNaResult}
              rentWirelength={rentWirelength}
              staTiming={staTiming}
              cmosPower={cmosPower}
              nodeId={nodeId}
              onChangeNode={handleNodeChange}
              topologyId={topologyId}
              onSelectTopology={handleSelectTopology}
              d0PerCm2={d0PerCm2}
              onChangeD0={setD0PerCm2}
              waferSeedIdx={waferSeedIdx}
              onCycleSeed={() =>
                startTransition(() => setWaferSeedIdx((i) => (i + 1) % WAFER_SEEDS.length))
              }
              ucieTier={ucieTier}
              onSelectUcieTier={(tier) => startTransition(() => setUcieTier(tier))}
              ucieDataRate={ucieDataRate}
              onChangeUcieDataRate={setUcieDataRate}
              ucieUtilization={ucieUtilization}
              onChangeUcieUtilization={setUcieUtilization}
              pdnArch={pdnArch}
              onSelectPdnArch={(arch) => startTransition(() => setPdnArch(arch))}
              vddV={vddV}
              onChangeVddV={setVddV}
              computeTdpW={computeTdpW}
              onChangeComputeTdpW={setComputeTdpW}
              syncFeaTj={syncFeaTj}
              onToggleSyncFeaTj={(sync) => startTransition(() => setSyncFeaTj(sync))}
              manualTjC={manualTjC}
              onChangeManualTjC={setManualTjC}
              diDtBurst={diDtBurst}
              onChangeDiDtBurst={setDiDtBurst}
              onApplyPowerPreset={applyPowerPreset}
              lithoNodeId={lithoNodeId}
              onSelectLithoNode={(node) => startTransition(() => setLithoNodeId(node))}
              waferVolumeK={waferVolumeK}
              onChangeWaferVolumeK={setWaferVolumeK}
              doseMjCm2={doseMjCm2}
              onChangeDoseMjCm2={setDoseMjCm2}
              reticleMult={reticleMult}
              onChangeReticleMult={setReticleMult}
              substrateType={substrateType}
              onSelectSubstrate={(sub) => startTransition(() => setSubstrateType(sub))}
              reflowTempC={reflowTempC}
              onChangeReflowTempC={setReflowTempC}
              onApplyHighNaPreset={applyHighNaPreset}
              clockFreqGhz={clockFreqGhz}
              onChangeClockFreqGhz={setClockFreqGhz}
              rentExponentP={rentExponentP}
              onChangeRentExponentP={setRentExponentP}
              activityAlpha={activityAlpha}
              onChangeActivityAlpha={setActivityAlpha}
              t={t}
            />
          </Suspense>
        ) : (
          <div className="deep-deferred-preview">
            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">{t.kpiRentWire}</span>
                <span className="kpi-value text-amber">
                  {rentWirelength.avg_wirelength_um.toFixed(2)} um
                </span>
                <span className="kpi-sub">
                  {rentWirelength.total_wirelength_km.toFixed(2)} km total BEOL
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">{t.kpiElmoreWns}</span>
                <span className={`kpi-value ${staTiming.timing_met ? 'text-emerald' : 'text-crimson'}`}>
                  {staTiming.wns_ps.toFixed(1)} ps
                </span>
                <span className="kpi-sub">
                  TNS {staTiming.tns_ps.toFixed(1)} ps | Fmax {staTiming.fmax_ghz.toFixed(2)} GHz
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">{t.kpiCmosPower}</span>
                <span className="kpi-value text-cyan">{cmosPower.p_total_w.toFixed(1)} W</span>
                <span className="kpi-sub">
                  Dyn {cmosPower.p_dynamic_w.toFixed(0)}W + Leak {cmosPower.p_leakage_w.toFixed(0)}W
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">{t.kpiReflowWarpage}</span>
                <span
                  className={`kpi-value ${highNaResult.warpage_summary.cold_joint_nwo_risk ? 'text-crimson' : 'text-emerald'}`}
                >
                  {highNaResult.warpage_summary.selected_warpage_um.toFixed(1)} um
                </span>
                <span className="kpi-sub">
                  Glass TGV: {highNaResult.warpage_summary.glass_core_warpage_um.toFixed(1)} um
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Keyboard Shortcuts Modal (Mounted strictly on-demand!) */}
      {showShortcuts && (
        <div
          className="shortcut-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t.shortcutsTitle}
          onClick={() => setShowShortcuts(false)}
        >
          <div className="shortcut-card scroll-contain" onClick={(e) => e.stopPropagation()}>
            <div className="shortcut-card-header">
              <span className="mono shortcut-card-title">{t.shortcutsTitle}</span>
              <button
                type="button"
                className="stage-hud-btn"
                onClick={() => setShowShortcuts(false)}
              >
                {t.shortcutClose}
              </button>
            </div>
            <div className="shortcut-list mono">
              <div className="shortcut-row">
                <kbd>1 - 5</kbd>
                <span>{t.shortcutTabs}</span>
              </div>
              <div className="shortcut-row">
                <kbd>Space</kbd>
                <span>{t.shortcutPlayPause}</span>
              </div>
              <div className="shortcut-row">
                <kbd>R</kbd>
                <span>{t.shortcutResetCam}</span>
              </div>
              <div className="shortcut-row">
                <kbd>L</kbd>
                <span>{t.shortcutLocale}</span>
              </div>
              <div className="shortcut-row">
                <kbd>?</kbd>
                <span>{t.shortcutLegend}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="studio-footer mono">
        <span>{t.footerLeft}</span>
        <span>{t.footerRight}</span>
      </footer>
    </div>
  );
};

export default App;
