export type Locale = 'en' | 'vi';

export interface EdaTranslations {
  // Header
  brandKicker: string;
  brandTitle: string;
  pillNode: string;
  pillTjMax: string;
  pillHbm4Max: string;
  pillPkgSavings: string;
  pillIrDrop: string;
  langToggleLabel: string;

  // Tabs
  tab01Title: string;
  tab01Sub: string;
  tab02Title: string;
  tab02Sub: string;
  tab03Title: string;
  tab03Sub: string;
  tab04Title: string;
  tab04Sub: string;
  tab05Title: string;
  tab05Sub: string;
  skeletonLoading: string;
  skeletonSub: string;

  // Tab 01: Thermal
  panel3dTitle: string;
  totalSuffix: string;
  kpiTjMax: string;
  kpiHbm4Temp: string;
  kpiTotalPower: string;
  kpiHeatFlux: string;
  marginLabel: string;
  refreshLabel: string;
  limitLabel: string;
  logicLabel: string;
  sorItersLabel: string;
  alarmThrottleTitle: string;
  alarmThrottleDesc: string;
  alarmHbmTitle: string;
  alarmHbmDesc: string;
  alarmClearTitle: string;
  alarmClearDesc: string;
  tblCoolingArch: string;
  tblVerdict: string;
  verdictThrottle: string;
  verdictHbm2x: string;
  verdictPass: string;
  panelControlDeck: string;
  ctrlFloorplanTopo: string;
  ctrlComputeTdp: string;
  ctrlCoolingArch: string;
  ctrlQuickScenarios: string;
  panelHeatmapTitle: string;
  heatmapCellProbe: string;
  heatmapPeakProbe: string;
  heatmapZone: string;
  heatmapFlux: string;
  heatmapHbmCoupling: string;

  // 3D HUD
  hudIso: string;
  hudTop: string;
  hudSide: string;
  hudPillarsOn: string;
  hudPillarsOff: string;
  hudOrbitAuto: string;
  hudOrbitManual: string;
  hudPause: string;
  hudResume: string;
  hudResetCam: string;
  hudPausedGpu: string;
  hudReducedGpu: string;
  hudDragZoom: string;
  hudComputeSilicon: string;
  hudUcieBridges: string;
  hudHbmStacks: string;

  // VIP Shortcuts
  shortcutsBtn: string;
  shortcutsTitle: string;
  shortcutTabs: string;
  shortcutPlayPause: string;
  shortcutResetCam: string;
  shortcutLocale: string;
  shortcutLegend: string;
  shortcutClose: string;

  // Tab 02: Wafer
  panelWaferMapTitle: string;
  btnCycleSeed: string;
  ctrlFoundryNode: string;
  ctrlInspectedDie: string;
  ctrlDefectDensity: string;
  kpiGoodKgd: string;
  kpiDefectHit: string;
  kpiSiliconUtil: string;
  kpiDieProbe: string;
  panelFinopsTitle: string;
  kpiNbYield: string;
  kpiCostPerDie: string;
  kpiGoodPkgCost: string;
  tblTopology: string;
  tblNbYield: string;
  tblMurphy: string;
  tblGoodPkg: string;
  tblVsMono: string;
  baselineLabel: string;
  verdictDisaggTitle: string;
  verdictDisaggBody: string;
  chartD0Axis: string;
  chartPkgCost: string;
  waferBanner: string;

  // Tab 03: UCIe
  panelUcieTitle: string;
  ctrlPackageTier: string;
  ctrlActiveProfile: string;
  ctrlLaneRate: string;
  ctrlTrafficUtil: string;
  kpiShorelineBw: string;
  kpiLinkEnergy: string;
  kpiBridgePower: string;
  tblInterconnectParam: string;
  tblValue: string;
  tblBudgetUnit: string;
  rowActiveShoreline: string;
  rowBisectionBw: string;
  rowHbm4Bw: string;
  rowPhyArea: string;
  rowRdlUtil: string;
  verdictSignoffPrefix: string;
  panelDefExportTitle: string;
  btnExportDef: string;
  btnExportJson: string;
  btnCopyActive: string;
  copiedDef: string;
  copiedJson: string;
  clipboardBlocked: string;
  checkFeaEnergy: string;
  checkConserved: string;
  checkDrift: string;
  checkUcieRdl: string;
  checkClean: string;
  checkOverflow: string;

  // Tab 04: BSPDN IR-Drop & Black's EM
  panelBspdnControlTitle: string;
  ctrlPdnArch: string;
  ctrlVddSupply: string;
  ctrlCorePowerCurrent: string;
  ctrlTjSource: string;
  btnSyncFeaTj: string;
  btnManualStressTj: string;
  ctrlBurstFactor: string;
  ctrlPowerPresets: string;
  presetFspdnFail: string;
  presetPowerviaPass: string;
  presetEmThermalStress: string;
  kpiTotalIrDrop: string;
  kpiIrReduction: string;
  kpiCurrentDensity: string;
  kpiBlacksMttf: string;
  panelIrChartTitle: string;
  panelEmChartTitle: string;
  chartIrXAxis: string;
  chartIrYAxis: string;
  chartIrLimit: string;
  chartEmXAxis: string;
  chartEmYAxis: string;
  chartEmFloor: string;
  tblPdnArch: string;
  tblRpdn: string;
  tblStaticDyn: string;
  tblTotalIr: string;
  tblCurrentJ: string;
  tblEmMttf: string;
  tblPdnSignoff: string;
  panelLibertyTitle: string;
  btnExportLibertyJson: string;
  btnExportSdc: string;
  copiedSdc: string;
  copiedLiberty: string;
  alarmPdnPassTitle: string;
  alarmPdnPassBody: string;
  alarmPdnIrFailTitle: string;
  alarmPdnIrFailBody: string;
  alarmPdnEmFailTitle: string;
  alarmPdnEmFailBody: string;
  alarmPdnCritTitle: string;
  alarmPdnCritBody: string;

  // Tab 05: High-NA EUV & CoWoS Warpage
  panelHighNaCtrlTitle: string;
  ctrlLithoNode: string;
  ctrlWaferVolume: string;
  ctrlEuvDose: string;
  ctrlReticleMult: string;
  ctrlSubstrateArch: string;
  ctrlReflowTemp: string;
  ctrlTapeoutPresets: string;
  presetA14OrganicFail: string;
  presetA14GlassPass: string;
  preset3nmCrossover: string;
  panelHighNaMatrixTitle: string;
  kpiRayleighCd: string;
  kpiMaskReduction: string;
  kpiStochasticEpe: string;
  kpiReflowWarpage: string;
  panelHighNaChartTitle: string;
  panelWarpageChartTitle: string;
  chartHighNaXAxis: string;
  chartHighNaYAxis: string;
  chartWarpageXAxis: string;
  chartWarpageYAxis: string;
  chartJedecLimit: string;
  tblLithoNode: string;
  tblPitch: string;
  tblMasks: string;
  tblEpe: string;
  tblWaferCost: string;
  tblWinner: string;
  panelTapeoutExportTitle: string;
  btnExportTapeoutJson: string;
  copiedTapeoutJson: string;
  alarmTapeoutPassTitle: string;
  alarmTapeoutPassBody: string;
  alarmWarpageFailTitle: string;
  alarmWarpageFailBody: string;
  alarmEpeWarnTitle: string;
  alarmEpeWarnBody: string;
  alarmTapeoutCritTitle: string;
  alarmTapeoutCritBody: string;

  // Footer
  footerLeft: string;
  footerRight: string;

  // Wave 11 A2 Cleanroom Cockpit, Camera Presets, Inspection Modes & STA/Power
  twinBadge: string;
  camCowosIso: string;
  camDieTop: string;
  camColdplate: string;
  camInterposer: string;
  modeFloorplan: string;
  modeEuvLitho: string;
  modeThermalIr: string;
  btnCutawayOn: string;
  btnCutawayOff: string;
  btnVirusInject: string;
  btnVirusActive: string;
  hudDragCtrlZoom: string;
  railTopologyTitle: string;
  railDieTreeTitle: string;
  railLabsTitle: string;
  railInspectorTitle: string;
  labStaThermal: string;
  labWaferFinops: string;
  labBspdnEm: string;
  labHighNaWarp: string;
  labUcieExport: string;
  panelStaPowerTitle: string;
  kpiRentWire: string;
  kpiElmoreWns: string;
  kpiCmosPower: string;
  ctrlClockFreq: string;
  ctrlRentExponent: string;
  ctrlActivityAlpha: string;
  btnExportOpenAccess: string;
  btnExportA4Pdf: string;
  exportedOpenAccess: string;
  exportedA4Pdf: string;

  // Wave 18 Living World Cleanroom Fab Sequence Bar
  livingFabSeqTitle: string;
  livingPhaseFoup: string;
  livingPhaseEuv: string;
  livingPhaseQc: string;
  livingPhaseYield: string;
  livingAutoOn: string;
  livingAutoOff: string;
  livingStatusFoup: string;
  livingStatusEuv: string;
  livingStatusQc: string;
  livingStatusYield: string;

  // Wave 19D Guided Cinematic Tour & Cleanroom Procedural Foley
  hudSoundOff: string;
  hudSoundOn: string;
  hudTour: string;
  hudTourStopPrefix: string;
  hudSoundAria: string;
  hudTourAria: string;
}

export const TRANSLATIONS: Record<Locale, EdaTranslations> = {
  en: {
    brandKicker: 'SYNTH-CHIP-SILICON // TSMC CLEANROOM LITHOGRAPHY EDA STUDIO v3.0',
    brandTitle:
      '3nm/2nm/A14 Chiplet Floorplan, CoWoS-L Thermal FEA, BSPDN & High-NA EUV Warpage Studio',
    pillNode: 'NODE',
    pillTjMax: 'TJ_MAX',
    pillHbm4Max: 'HBM4_MAX',
    pillPkgSavings: '4x PKG SAVINGS',
    pillIrDrop: 'IR-DROP',
    langToggleLabel: 'Toggle English / Vietnamese interface',

    tab01Title: '01 // 3D COWOS & THERMAL FEA',
    tab01Sub: '16x16 GAUSS-SEIDEL',
    tab02Title: '02 // 300MM WAFER FINOPS',
    tab02Sub: 'NEG-BINOMIAL / MURPHY',
    tab03Title: '03 // UCIE 2.0 & DEF 5.8',
    tab03Sub: 'LSI BRIDGE + FLOORPLAN',
    tab04Title: '04 // IR-DROP (BSPDN) & EM',
    tab04Sub: "POWERVIA / BLACK'S MTTF",
    tab05Title: '05 // HIGH-NA EUV & WARPAGE',
    tab05Sub: '0.55 NA / GLASS CORE',
    skeletonLoading: 'LOADING CLEANROOM LITHOGRAPHY MODULE...',
    skeletonSub: 'CODE-SPLIT ASYNC CHUNK // OWASP STRICT CSP VERIFIED',

    panel3dTitle: '2.5D COWOS-L SILICON PACKAGE // LIVE 3D THERMAL DIFFUSION FIELD',
    totalSuffix: 'TOTAL',
    kpiTjMax: 'PEAK JUNCTION TJ_MAX',
    kpiHbm4Temp: 'HBM4 PEAK COUPLED TEMP',
    kpiTotalPower: 'TOTAL PACKAGE POWER',
    kpiHeatFlux: 'COMPUTE HEAT FLUX',
    marginLabel: 'MARGIN',
    refreshLabel: 'REFRESH',
    limitLabel: 'LIMIT',
    logicLabel: 'LOGIC',
    sorItersLabel: 'SOR ITERS',
    alarmThrottleTitle: 'THERMAL THROTTLING ALARM TRIPPED',
    alarmThrottleDesc:
      'Clock frequency and voltage guardband tripped. Upgrade to Direct-to-Chip Liquid (0.065 C/W) or Two-Phase Immersion (0.038 C/W) to restore boost clocks.',
    alarmHbmTitle: 'HBM4 THERMAL COUPLING WARNING // > 85.0 C JEDEC THRESHOLD',
    alarmHbmDesc:
      'Lateral CoWoS-L interposer heat flow forces 2x tREFI refresh across hot HBM4 stacks, imposing effective memory bandwidth derating.',
    alarmClearTitle: 'THERMAL ENVELOPE CLEAR',
    alarmClearDesc:
      'Steady-state Gauss-Seidel FEA confirms full boost residency with 1x nominal HBM4 refresh rate across all 8 stacks.',
    tblCoolingArch: 'COOLING ARCHITECTURE',
    tblVerdict: 'VERDICT',
    verdictThrottle: 'THROTTLE',
    verdictHbm2x: 'HBM 2x REF',
    verdictPass: 'PASS',
    panelControlDeck: 'THERMAL & FLOORPLAN CONTROL DECK',
    ctrlFloorplanTopo: 'FLOORPLAN DISAGGREGATION TOPOLOGY',
    ctrlComputeTdp: 'COMPUTE SILICON TDP',
    ctrlCoolingArch: 'THERMAL COOLING ARCHITECTURE',
    ctrlQuickScenarios: 'QUICK EDA STRESS SCENARIOS',
    panelHeatmapTitle: '16x16 FEA THERMAL CONTOUR & HBM4 COUPLING',
    heatmapCellProbe: 'FEA CELL PROBE',
    heatmapPeakProbe: 'PEAK HOTSPOT PROBE',
    heatmapZone: 'ZONE',
    heatmapFlux: 'FLUX',
    heatmapHbmCoupling: '8x HBM4 STACK COUPLING',

    hudIso: 'ISOMETRIC',
    hudTop: 'DIE TOP',
    hudSide: 'INTERPOSER SIDE',
    hudPillarsOn: 'FEA PILLARS: ON',
    hudPillarsOff: 'FEA PILLARS: OFF',
    hudOrbitAuto: 'ORBIT: AUTO',
    hudOrbitManual: 'ORBIT: MANUAL',
    hudPause: 'PAUSE',
    hudResume: 'PLAY',
    hudResetCam: 'RESET',
    hudPausedGpu: 'PAUSED | 0 GPU',
    hudReducedGpu: 'REDUCED | 0 GPU',
    hudDragZoom: 'DRAG ORBIT / SCROLL ZOOM',
    hudComputeSilicon: 'COMPUTE SILICON',
    hudUcieBridges: 'UCIE 2.0 LSI BRIDGES',
    hudHbmStacks: '8x HBM4 16-HI',

    shortcutsBtn: 'KEYS',
    shortcutsTitle: 'STUDIO KEYBOARD SHORTCUTS',
    shortcutTabs: 'Switch EDA workbenches',
    shortcutPlayPause: 'Play / Pause 3D thermal loop',
    shortcutResetCam: 'Reset 3D camera smoothly',
    shortcutLocale: 'Toggle EN / VI language',
    shortcutLegend: 'Toggle shortcut legend',
    shortcutClose: 'Close legend',

    panelWaferMapTitle: '300MM WAFER DIE-MAP // EXACT CIRCULAR STEPPING',
    btnCycleSeed: 'CYCLE LOT SEED',
    ctrlFoundryNode: 'FOUNDRY PROCESS NODE',
    ctrlInspectedDie: 'INSPECTED WAFER DIE FLOORPLAN',
    ctrlDefectDensity: 'DEFECT DENSITY D0 (DEFECTS / CM2)',
    kpiGoodKgd: 'GOOD KGD DIES (MAP)',
    kpiDefectHit: 'DEFECT-HIT DIES',
    kpiSiliconUtil: 'SILICON UTILIZATION',
    kpiDieProbe: 'DIE PROBE',
    panelFinopsTitle: 'MONOLITHIC VS CHIPLET COST-PER-GOOD-PACKAGE FINOPS',
    kpiNbYield: 'NEG-BINOMIAL YIELD',
    kpiCostPerDie: 'COST / GOOD DIE',
    kpiGoodPkgCost: 'GOOD PKG COST',
    tblTopology: 'TOPOLOGY',
    tblNbYield: 'NB YIELD',
    tblMurphy: 'MURPHY',
    tblGoodPkg: '$/GOOD PKG',
    tblVsMono: 'VS MONO',
    baselineLabel: 'BASELINE',
    verdictDisaggTitle: 'CHIPLET DISAGGREGATION VERDICT',
    verdictDisaggBody:
      'Partitioning an 814mm2 reticle-limit die into 4x 205mm2 GAA chiplets sharply boosts Known-Good-Die yield and slashes packaged compute cost.',
    chartD0Axis: 'DEFECT DENSITY D0 (DEFECTS / CM2)',
    chartPkgCost: '$/GOOD PKG',
    waferBanner: '300.0mm WAFER // 3.0mm EDGE EXCLUSION // 80um SCRIBE LANE',

    panelUcieTitle: 'UCIE 2.0 DIE-TO-DIE INTERCONNECT & INTERPOSER ROUTING',
    ctrlPackageTier: 'PACKAGING INTERCONNECT TIER',
    ctrlActiveProfile: 'ACTIVE PROFILE',
    ctrlLaneRate: 'UCIE 2.0 LANE DATA RATE',
    ctrlTrafficUtil: 'TRAFFIC DUTY UTILIZATION',
    kpiShorelineBw: 'SHORELINE BW (BIDIR)',
    kpiLinkEnergy: 'LINK ENERGY',
    kpiBridgePower: 'BRIDGE POWER',
    tblInterconnectParam: 'INTERCONNECT PARAMETER',
    tblValue: 'VALUE',
    tblBudgetUnit: 'BUDGET / UNIT',
    rowActiveShoreline: 'Active D2D Shoreline',
    rowBisectionBw: 'Aggregate D2D Bisection BW',
    rowHbm4Bw: '8x HBM4 Memory Bandwidth',
    rowPhyArea: 'UCIe PHY Beachfront Area',
    rowRdlUtil: 'Interposer Routing Utilization',
    verdictSignoffPrefix: 'SILICON SIGN-OFF VERDICT',
    panelDefExportTitle: 'LEF/DEF 5.8 FLOORPLAN & EDA SIGN-OFF ARTIFACTS',
    btnExportDef: 'EXPORT .DEF FLOORPLAN',
    btnExportJson: 'EXPORT .JSON SIGN-OFF',
    btnCopyActive: 'COPY ACTIVE BUFFER',
    copiedDef: 'DEF 5.8 COPIED',
    copiedJson: 'SIGNOFF JSON COPIED',
    clipboardBlocked: 'CLIPBOARD BLOCKED',
    checkFeaEnergy: 'FEA ENERGY',
    checkConserved: 'CONSERVED',
    checkDrift: 'DRIFT',
    checkUcieRdl: 'UCIE RDL',
    checkClean: 'CLEAN',
    checkOverflow: 'OVERFLOW',

    panelBspdnControlTitle: 'BSPDN POWER DELIVERY & ELECTROMIGRATION CONTROL DECK',
    ctrlPdnArch: 'POWER DELIVERY NETWORK (PDN) ARCHITECTURE',
    ctrlVddSupply: 'CORE SUPPLY VOLTAGE (VDD)',
    ctrlCorePowerCurrent: 'COMPUTE POWER & CORE CURRENT DRAW',
    ctrlTjSource: 'JUNCTION TEMPERATURE TJ (ARRHENIUS COUPLING)',
    btnSyncFeaTj: 'SYNC FEA TJ_MAX',
    btnManualStressTj: 'MANUAL STRESS',
    ctrlBurstFactor: 'DYNAMIC di/dt TENSOR BURST FACTOR',
    ctrlPowerPresets: 'POWER INTEGRITY STRESS SCENARIOS',
    presetFspdnFail: '700W FSPDN FAIL',
    presetPowerviaPass: '1200W POWERVIA PASS',
    presetEmThermalStress: '1200W 125C EM TRIP',
    kpiTotalIrDrop: 'TOTAL IR-DROP (STATIC+DYN)',
    kpiIrReduction: 'BSPDN IR-DROP REDUCTION',
    kpiCurrentDensity: 'M1/M2 CURRENT DENSITY J',
    kpiBlacksMttf: "BLACK'S EM MTTF",
    panelIrChartTitle: 'STATIC + DYNAMIC IR-DROP SWEEP (400A -> 1,600A @ VDD)',
    panelEmChartTitle: "BLACK'S EQUATION ELECTROMIGRATION MTTF VS JUNCTION TEMP TJ",
    chartIrXAxis: 'CORE CURRENT DRAW I_CORE (AMPS)',
    chartIrYAxis: 'IR-DROP (% VDD)',
    chartIrLimit: '5.0% TIMING CLOSURE LIMIT',
    chartEmXAxis: 'JUNCTION TEMPERATURE TJ (CELSIUS)',
    chartEmYAxis: 'EM MTTF (YRS, LOG)',
    chartEmFloor: '10.0 YR DATACENTER FLOOR',
    tblPdnArch: 'PDN ARCHITECTURE',
    tblRpdn: 'R_PDN',
    tblStaticDyn: 'STAT / DYN',
    tblTotalIr: 'IR (% VDD)',
    tblCurrentJ: 'J (MA/cm2)',
    tblEmMttf: 'MTTF (YR)',
    tblPdnSignoff: 'SIGN-OFF',
    panelLibertyTitle: 'LIBERTY / SDC POWER INTEGRITY SIGN-OFF ARTIFACTS',
    btnExportLibertyJson: 'EXPORT LIBERTY/SDC .JSON',
    btnExportSdc: 'EXPORT .SDC FILE',
    copiedSdc: 'SDC CONSTRAINTS COPIED',
    copiedLiberty: 'LIBERTY JSON COPIED',
    alarmPdnPassTitle: 'POWER DELIVERY & EM SIGN-OFF PASSED',
    alarmPdnPassBody:
      'Backside power rails suppress static+dynamic IR-drop safely under the 5.0% VDD timing-closure limit while maintaining >= 10-year datacenter EM MTTF.',
    alarmPdnIrFailTitle: 'IR-DROP TIMING CLOSURE VIOLATION (> 5.0% VDD)',
    alarmPdnIrFailBody:
      'Frontside M1-M15 BEOL congestion exceeds 5.0% VDD droop, forcing excessive late timing derate and setup violations. Migrate to BSPDN PowerVia or TSMC Super Power Rail.',
    alarmPdnEmFailTitle: 'ELECTROMIGRATION RELIABILITY VIOLATION (< 10.0 YRS)',
    alarmPdnEmFailBody:
      'Arrhenius thermal acceleration at elevated Tj drives Black Equation MTTF below 10-year datacenter qualification. Reduce Tj via Immersion cooling or widen backside rails.',
    alarmPdnCritTitle: 'CRITICAL PDN FAILURE // BOTH IR-DROP (>5%) & EM (<10 YR) FAILED',
    alarmPdnCritBody:
      'High-current kilowatt compute silicon cannot close timing or survive 10-year EM on congested frontside BEOL. Backside Power Delivery (BSPDN) is mandatory.',

    panelHighNaCtrlTitle: 'HIGH-NA EUV (0.55 NA) & COWOS-L WARPAGE CONTROL DECK',
    ctrlLithoNode: 'EUV LITHOGRAPHY NODE (13.5nm SOURCE)',
    ctrlWaferVolume: 'WAFER PRODUCTION VOLUME (NRE AMORTIZATION)',
    ctrlEuvDose: 'EUV PHOTON EXPOSURE DOSE (STOCHASTIC EPE)',
    ctrlReticleMult: 'COWOS-L RETICLE PACKAGE MULTIPLIER',
    ctrlSubstrateArch: 'INTERPOSER / PACKAGE SUBSTRATE CORE',
    ctrlReflowTemp: 'C4 SOLDER REFLOW PEAK TEMPERATURE',
    ctrlTapeoutPresets: 'TAPE-OUT LITHO & WARPAGE SCENARIOS',
    presetA14OrganicFail: '5.5x ORGANIC FAIL',
    presetA14GlassPass: 'A14 5.5x GLASS PASS',
    preset3nmCrossover: '3nm LOW-VOL CROSS',
    panelHighNaMatrixTitle: '0.33 NA LOW-NA VS 0.55 NA HIGH-NA & WARPAGE MATRIX',
    kpiRayleighCd: 'RAYLEIGH CD (k1=0.32)',
    kpiMaskReduction: 'HIGH-NA MASK REDUCTION',
    kpiStochasticEpe: 'STOCHASTIC EPE (HIGH-NA)',
    kpiReflowWarpage: '260C REFLOW WARPAGE',
    panelHighNaChartTitle: 'HIGH-NA VS LOW-NA AMORTIZED WAFER COST CROSSOVER',
    panelWarpageChartTitle: 'COWOS-L THERMAL WARPAGE VS RETICLE SIZE (1.0x -> 5.5x)',
    chartHighNaXAxis: 'WAFER VOLUME (THOUSAND WAFERS)',
    chartHighNaYAxis: 'AMORTIZED $/WAFER',
    chartWarpageXAxis: 'COWOS-L RETICLE MULTIPLIER (1.0x -> 5.5x)',
    chartWarpageYAxis: 'WARPAGE (MICRONS)',
    chartJedecLimit: '150 um JEDEC COLD-JOINT / NWO LIMIT',
    tblLithoNode: 'NODE',
    tblPitch: 'PITCH',
    tblMasks: '0.33 -> 0.55 MASKS',
    tblEpe: 'EPE (nm)',
    tblWaferCost: '$/WAFER (0.55 NA)',
    tblWinner: 'OPTICS WINNER',
    panelTapeoutExportTitle: 'HIGH-NA EUV & WARPAGE TAPE-OUT SIGN-OFF ARTIFACT',
    btnExportTapeoutJson: 'EXPORT TAPE-OUT .JSON',
    copiedTapeoutJson: 'TAPE-OUT JSON COPIED',
    alarmTapeoutPassTitle: 'TAPE-OUT SIGN-OFF READY // HIGH-NA EUV + COPLANARITY PASS',
    alarmTapeoutPassBody:
      '0.55 NA single-expose clears stochastic EPE (< 2.0 nm) and selected substrate holds C4 reflow thermal warpage cleanly below the 150 um JEDEC cold-joint / non-wet open limit.',
    alarmWarpageFailTitle: 'C4 MICRO-BUMP COLD-JOINT / NON-WET OPEN RISK (> 150 um)',
    alarmWarpageFailBody:
      'Organic ABF CTE mismatch (15.5 vs 2.6 ppm/C Si) warps multi-reticle CoWoS-L interposers past the 150 um JEDEC limit during 260 C reflow. Switch to Glass Core TGV substrate to slash warpage by ~82%.',
    alarmEpeWarnTitle: 'STOCHASTIC EDGE-PLACEMENT-ERROR WARNING (> 2.0 nm)',
    alarmEpeWarnBody:
      'Low photon exposure dose elevates stochastic shot-noise EPE above 2.0 nm at A14 pitch. Raise EUV dose >= 45 mJ/cm2 to suppress bridging/pinching defects.',
    alarmTapeoutCritTitle: 'CRITICAL TAPE-OUT BLOCK // BOTH EPE (>2nm) & WARPAGE (>150um) FAILED',
    alarmTapeoutCritBody:
      'Unacceptable stochastic EPE and severe C4 solder reflow warpage block tape-out. Increase EUV exposure dose and migrate package core to Glass Core TGV substrate.',

    footerLeft:
      'SYNTH-CHIP-SILICON v4.0 // WAVE 11 ISO-1 CLEANROOM EDA + PYTHON 3.12 FASTAPI (OWASP CSP)',
    footerRight:
      '300mm WAFER // COWOS-L FEA // RENT & ELMORE STA // BSPDN EM // 0.55 NA EUV & GLASS CORE',

    twinBadge: 'DETERMINISTIC TWIN',
    camCowosIso: 'CoWoS Iso',
    camDieTop: 'Die Top FEA',
    camColdplate: 'Cutaway',
    camInterposer: 'BEOL Side',
    modeFloorplan: 'Die Floorplan',
    modeEuvLitho: 'EUV Darkroom',
    modeThermalIr: 'Thermal IR',
    btnCutawayOn: 'Coldplate: ON',
    btnCutawayOff: 'Coldplate',
    btnVirusInject: '+300W Virus',
    btnVirusActive: 'Virus +300W ON',
    hudDragCtrlZoom: 'DRAG ORBIT | CTRL+SCROLL ZOOM',
    railTopologyTitle: 'PACKAGE TOPOLOGY',
    railDieTreeTitle: '3D SILICON TREE',
    railLabsTitle: 'DEEP EDA LABS',
    railInspectorTitle: '3D HARDWARE INSPECTOR',
    labStaThermal: 'STA & Thermal FEA',
    labWaferFinops: '300mm Wafer Yield',
    labBspdnEm: 'BSPDN IR & EM',
    labHighNaWarp: 'High-NA & Warpage',
    labUcieExport: 'UCIe & DEF Export',
    panelStaPowerTitle: 'RENT WIRELENGTH, ELMORE STA & CMOS POWER',
    kpiRentWire: 'RENT AVG WIRE',
    kpiElmoreWns: 'ELMORE STA WNS',
    kpiCmosPower: 'CMOS P_DYN+LEAK',
    ctrlClockFreq: 'CORE CLOCK FREQ',
    ctrlRentExponent: 'RENT EXPONENT p',
    ctrlActivityAlpha: 'ACTIVITY ALPHA',
    btnExportOpenAccess: 'EXPORT OA .JSON',
    btnExportA4Pdf: 'A4 SIGNOFF PDF',
    exportedOpenAccess: 'OPENACCESS JSON EXPORTED',
    exportedA4Pdf: 'A4 PRINT REPORT READY',

    livingFabSeqTitle: 'FAB LIVE',
    livingPhaseFoup: 'FOUP Load',
    livingPhaseEuv: 'EUV 13.5nm',
    livingPhaseQc: 'Metrology QC',
    livingPhaseYield: 'Yield Bin',
    livingAutoOn: 'Auto: ON',
    livingAutoOff: 'Auto: OFF',
    livingStatusFoup: '6-DOF EFEM robot gliding 300mm wafer onto chuck',
    livingStatusEuv: 'EFEM retracted; 13.5nm High-NA reticle exposure',
    livingStatusQc: 'Dual-axis micro-probes & sapphire IR scan 4 dies',
    livingStatusYield: 'Laser fires emerald & amber KGD yield-bin markers',

    hudSoundOff: 'Sound: OFF',
    hudSoundOn: 'Sound: ON',
    hudTour: 'Tour',
    hudTourStopPrefix: 'Tour',
    hudSoundAria: 'Toggle procedural cleanroom HEPA and EUV audio foley',
    hudTourAria: 'Toggle 4-stop guided cinematic cleanroom camera tour',
  },

  vi: {
    brandKicker: 'SYNTH-CHIP-SILICON // PHÒNG SẠCH QUANG KHẮC TSMC EDA STUDIO v4.0',
    brandTitle:
      'Sàn Chiplet 3nm/2nm/A14, FEA CoWoS-L, Nguồn BSPDN & Quang khắc High-NA EUV / Cong vênh',
    pillNode: 'TIẾN TRÌNH',
    pillTjMax: 'NHIỆT TJ_MAX',
    pillHbm4Max: 'NHIỆT HBM4',
    pillPkgSavings: 'TIẾT KIỆM 4x',
    pillIrDrop: 'SỤT ÁP IR',
    langToggleLabel: 'Chuyển đổi ngôn ngữ Anh / Việt',

    tab01Title: '01 // 3D COWOS & FEA NHIỆT',
    tab01Sub: 'LƯỚI 16x16 GAUSS-SEIDEL',
    tab02Title: '02 // HIỆU SUẤT WAFER 300MM',
    tab02Sub: 'NHỊ THỨC ÂM / MURPHY',
    tab03Title: '03 // UCIE 2.0 & XUẤT DEF 5.8',
    tab03Sub: 'CẦU LSI + BẢN VẼ SÀN',
    tab04Title: '04 // SỤT ÁP IR (BSPDN) & EM',
    tab04Sub: 'POWERVIA / PHƯƠNG TRÌNH BLACK',
    tab05Title: '05 // HIGH-NA EUV & CONG VÊNH',
    tab05Sub: '0.55 NA / LÕI THỦY TINH',
    skeletonLoading: 'ĐANG NẠP PHÂN HỆ QUANG KHẮC PHÒNG SẠCH...',
    skeletonSub: 'TÁCH MÃ BẢO MẬT REACT.LAZY // CHUẨN OWASP CSP',

    panel3dTitle: 'GÓI SILICON 2.5D COWOS-L // TRƯỜNG KHUẾCH TÁN NHIỆT 3D THỜI GIAN THỰC',
    totalSuffix: 'TỔNG',
    kpiTjMax: 'NHIỆT ĐỘ ĐỈNH TJ_MAX',
    kpiHbm4Temp: 'NHIỆT ĐỘ KHỚP HBM4',
    kpiTotalPower: 'TỔNG CÔNG SUẤT GÓI',
    kpiHeatFlux: 'MẬT ĐỘ NHIỆT TÍNH TOÁN',
    marginLabel: 'BIÊN AN TOÀN',
    refreshLabel: 'LÀM TƯƠI',
    limitLabel: 'NGƯỠNG',
    logicLabel: 'LOGIC',
    sorItersLabel: 'VÒNG LẶP SOR',
    alarmThrottleTitle: 'CẢNH BÁO GIẢM XUNG NHIỆT',
    alarmThrottleDesc:
      'Nhiệt độ vượt ngưỡng 105 C kích hoạt hạ xung nhịp. Chuyển sang Làm mát Chất lỏng Trực tiếp (0.065 C/W) hoặc Ngâm Hai Pha (0.038 C/W) để giữ xung boost.',
    alarmHbmTitle: 'CẢNH BÁO KHỚP NHIỆT HBM4 // VƯỢT NGƯỠNG 85.0 C JEDEC',
    alarmHbmDesc:
      'Nhiệt lan truyền ngang qua lớp interposer CoWoS-L buộc tăng gấp đôi tần suất làm tươi 2x tREFI, suy giảm băng thông bộ nhớ hiệu dụng.',
    alarmClearTitle: 'BIÊN ĐỘ NHIỆT AN TOÀN ĐẠT CHUẨN',
    alarmClearDesc:
      'Bộ giải Gauss-Seidel FEA xác nhận xung boost ổn định với tần suất làm tươi HBM4 tiêu chuẩn 1x trên cả 8 tháp bộ nhớ.',
    tblCoolingArch: 'KIẾN TRÚC TẢN NHIỆT',
    tblVerdict: 'KẾT LUẬN',
    verdictThrottle: 'HẠ XUNG',
    verdictHbm2x: 'HBM 2x REF',
    verdictPass: 'ĐẠT',
    panelControlDeck: 'BẢNG ĐIỀU KHIỂN NHIỆT & SÀN CHIPLET',
    ctrlFloorplanTopo: 'CẤU TRÚC PHÂN TÁCH CHIPLET',
    ctrlComputeTdp: 'CÔNG SUẤT TÍNH TOÁN (TDP)',
    ctrlCoolingArch: 'KIẾN TRÚC LÀM MÁT',
    ctrlQuickScenarios: 'KỊCH BẢN THỬ TẢI NHANH',
    panelHeatmapTitle: 'BẢN ĐỒ NHIỆT FEA 16x16 & KHỚP NHIỆT HBM4',
    heatmapCellProbe: 'ĐO Ô LƯỚI FEA',
    heatmapPeakProbe: 'ĐIỂM NÓNG ĐỈNH',
    heatmapZone: 'VÙNG',
    heatmapFlux: 'CÔNG SUẤT',
    heatmapHbmCoupling: 'KHỚP NHIỆT 8 THÁP HBM4',

    hudIso: 'TRỰC ĐỒ 3D',
    hudTop: 'NHÌN TỪ TRÊN',
    hudSide: 'MẶT CẮT INTERPOSER',
    hudPillarsOn: 'CỘT NHIỆT FEA: BẬT',
    hudPillarsOff: 'CỘT NHIỆT FEA: TẮT',
    hudOrbitAuto: 'XOAY: TỰ ĐỘNG',
    hudOrbitManual: 'XOAY: THỦ CÔNG',
    hudPause: 'TẠM DỪNG',
    hudResume: 'CHẠY',
    hudResetCam: 'ĐẶT LẠI',
    hudPausedGpu: 'TẠM DỪNG | 0 GPU',
    hudReducedGpu: 'GIẢM CHUYỂN ĐỘNG | 0 GPU',
    hudDragZoom: 'KÉO ĐỂ XOAY / CUỘN PHÓNG TO',
    hudComputeSilicon: 'CHIPLET TÍNH TOÁN',
    hudUcieBridges: 'CẦU UCIE 2.0 LSI',
    hudHbmStacks: '8 THÁP HBM4 16-HI',

    shortcutsBtn: 'PHÍM TẮT',
    shortcutsTitle: 'PHÍM TẮT STUDIO EDA',
    shortcutTabs: 'Chuyển tab phòng sạch EDA',
    shortcutPlayPause: 'Tạm dừng / tiếp tục mô phỏng 3D',
    shortcutResetCam: 'Đặt lại góc quay camera 3D',
    shortcutLocale: 'Chuyển đổi ngôn ngữ EN / VI',
    shortcutLegend: 'Bật / tắt bảng phím tắt',
    shortcutClose: 'Đóng bảng phím tắt',

    panelWaferMapTitle: 'BẢN ĐỒ DIE WAFER 300MM // XẾP LƯỚI TRÒN CHÍNH XÁC',
    btnCycleSeed: 'ĐỔI MÃ LÔ WAFER',
    ctrlFoundryNode: 'TIẾN TRÌNH CHẾ TẠO',
    ctrlInspectedDie: 'KÍCH THƯỚC DIE PHÂN TÍCH',
    ctrlDefectDensity: 'MẬT ĐỘ KHUYẾT TẬT D0 (LỖI / CM2)',
    kpiGoodKgd: 'SỐ DIE TỐT KGD',
    kpiDefectHit: 'SỐ DIE BỊ LỖI',
    kpiSiliconUtil: 'TỶ LỆ TẬN DỤNG SILICON',
    kpiDieProbe: 'KIỂM TRA DIE',
    panelFinopsTitle: 'SO SÁNH CHI PHÍ GÓI TỐT: MONOLITHIC VS CHIPLET FINOPS',
    kpiNbYield: 'HIỆU SUẤT NHỊ THỨC ÂM',
    kpiCostPerDie: 'CHI PHÍ / DIE TỐT',
    kpiGoodPkgCost: 'CHI PHÍ / GÓI TỐT',
    tblTopology: 'CẤU TRÚC',
    tblNbYield: 'YIELD NB',
    tblMurphy: 'MURPHY',
    tblGoodPkg: '$/GÓI TỐT',
    tblVsMono: 'SO VỚI MONO',
    baselineLabel: 'GỐC',
    verdictDisaggTitle: 'KẾT LUẬN PHÂN TÁCH CHIPLET',
    verdictDisaggBody:
      'Chia nhỏ die nguyên khối 814mm2 thành 4 chiplet GAA 205mm2 giúp tăng vọt hiệu suất die tốt KGD và cắt giảm mạnh chi phí mỗi gói xử lý.',
    chartD0Axis: 'MẬT ĐỘ KHUYẾT TẬT D0 (KHUYẾT TẬT / CM2)',
    chartPkgCost: '$/GÓI TỐT',
    waferBanner: 'WAFER 300.0mm // LOẠI TRỪ VIỀN 3.0mm // RÃNH CẮT 80um',

    panelUcieTitle: 'LIÊN KẾT DIE-TO-DIE UCIE 2.0 & ĐỊNH TUYẾN INTERPOSER',
    ctrlPackageTier: 'CẤP ĐỘ ĐÓNG GÓI LIÊN KẾT',
    ctrlActiveProfile: 'CẤU HÌNH ĐANG DÙNG',
    ctrlLaneRate: 'TỐC ĐỘ KÊNH UCIE 2.0',
    ctrlTrafficUtil: 'HỆ SỐ TẢI LƯU LƯỢNG',
    kpiShorelineBw: 'BĂNG THÔNG BỜ (2 CHIỀU)',
    kpiLinkEnergy: 'NĂNG LƯỢNG LIÊN KẾT',
    kpiBridgePower: 'CÔNG SUẤT CẦU',
    tblInterconnectParam: 'THÔNG SỐ LIÊN KẾT',
    tblValue: 'GIÁ TRỊ',
    tblBudgetUnit: 'NGƯỠNG / ĐƠN VỊ',
    rowActiveShoreline: 'Chiều dài bờ D2D hoạt động',
    rowBisectionBw: 'Tổng băng thông cắt đôi D2D',
    rowHbm4Bw: 'Băng thông bộ nhớ 8x HBM4',
    rowPhyArea: 'Diện tích mặt tiền PHY UCIe',
    rowRdlUtil: 'Tỷ lệ dùng lớp định tuyến RDL',
    verdictSignoffPrefix: 'KẾT LUẬN KÝ DUYỆT SILICON',
    panelDefExportTitle: 'BẢN VẼ SÀN LEF/DEF 5.8 & HỒ SƠ KÝ DUYỆT EDA',
    btnExportDef: 'XUẤT TỆP .DEF',
    btnExportJson: 'XUẤT .JSON KÝ DUYỆT',
    btnCopyActive: 'SAO CHÉP NỘI DUNG',
    copiedDef: 'ĐÃ CHÉP DEF 5.8',
    copiedJson: 'ĐÃ CHÉP JSON',
    clipboardBlocked: 'TRÌNH DUYỆT CHẶN CHÉP',
    checkFeaEnergy: 'BẢO TOÀN NHIỆT',
    checkConserved: 'BẢO TOÀN',
    checkDrift: 'SAI LỆCH',
    checkUcieRdl: 'LỚP RDL UCIE',
    checkClean: 'ĐẠT CHUẨN',
    checkOverflow: 'QUÁ TẢI',

    panelBspdnControlTitle: 'ĐIỀU KHIỂN MẠNG CẤP NGUỒN BSPDN & ĐIỆN DI KIM LOẠI EM',
    ctrlPdnArch: 'KIẾN TRÚC MẠNG CẤP NGUỒN (PDN)',
    ctrlVddSupply: 'ĐIỆN ÁP NGUỒN LÕI (VDD)',
    ctrlCorePowerCurrent: 'CÔNG SUẤT & DÒNG ĐIỆN TIÊU THỤ',
    ctrlTjSource: 'NHIỆT ĐỘ TIẾP GIÁP TJ (GIA TỐC ARRHENIUS)',
    btnSyncFeaTj: 'ĐỒNG BỘ FEA TJ_MAX',
    btnManualStressTj: 'THỬ TẢI THỦ CÔNG',
    ctrlBurstFactor: 'HỆ SỐ XUNG DÒNG di/dt TENSOR',
    ctrlPowerPresets: 'KỊCH BẢN THỬ TẢI NGUỒN ĐIỆN',
    presetFspdnFail: '700W FSPDN LỖI',
    presetPowerviaPass: '1200W POWERVIA ĐẠT',
    presetEmThermalStress: '1200W 125C LỖI EM',
    kpiTotalIrDrop: 'TỔNG SỤT ÁP IR (TĨNH+ĐỘNG)',
    kpiIrReduction: 'GIẢM SỤT ÁP NHỜ BSPDN',
    kpiCurrentDensity: 'MẬT ĐỘ DÒNG M1/M2 (J)',
    kpiBlacksMttf: 'TUỔI THỌ EM BLACK MTTF',
    panelIrChartTitle: 'ĐỒ THỊ SỤT ÁP IR TĨNH + ĐỘNG (400A -> 1,600A @ VDD)',
    panelEmChartTitle: 'PHƯƠNG TRÌNH BLACK: TUỔI THỌ EM MTTF THEO NHIỆT ĐỘ TJ',
    chartIrXAxis: 'DÒNG ĐIỆN LÕI I_CORE (AMPE)',
    chartIrYAxis: 'SỤT ÁP IR (% VDD)',
    chartIrLimit: 'NGƯỠNG ĐÓNG TIMING 5.0%',
    chartEmXAxis: 'NHIỆT ĐỘ TIẾP GIÁP TJ (ĐỘ C)',
    chartEmYAxis: 'MTTF EM (NĂM, LOG)',
    chartEmFloor: 'SÀN ĐỘ BỀN 10.0 NĂM DATACENTER',
    tblPdnArch: 'KIẾN TRÚC NGUỒN PDN',
    tblRpdn: 'R_PDN',
    tblStaticDyn: 'TĨNH / ĐỘNG',
    tblTotalIr: 'IR (% VDD)',
    tblCurrentJ: 'J (MA/cm2)',
    tblEmMttf: 'MTTF (NĂM)',
    tblPdnSignoff: 'KÝ DUYỆT',
    panelLibertyTitle: 'HỒ SƠ KÝ DUYỆT NGUỒN LIBERTY / SDC 2.1',
    btnExportLibertyJson: 'XUẤT LIBERTY/SDC .JSON',
    btnExportSdc: 'XUẤT TỆP .SDC',
    copiedSdc: 'ĐÃ CHÉP RÀNG BUỘC SDC',
    copiedLiberty: 'ĐÃ CHÉP LIBERTY JSON',
    alarmPdnPassTitle: 'ĐẠT CHUẨN KÝ DUYỆT NGUỒN BSPDN & ĐIỆN DI EM',
    alarmPdnPassBody:
      'Thanh nguồn mặt sau giữ tổng sụt áp IR dưới ngưỡng 5.0% VDD để đóng timing an toàn, đồng thời duy trì tuổi thọ điện di EM >= 10 năm cho trung tâm dữ liệu.',
    alarmPdnIrFailTitle: 'VI PHẠM ĐÓNG TIMING DO SỤT ÁP IR (> 5.0% VDD)',
    alarmPdnIrFailBody:
      'Tắc nghẽn lớp kim loại mặt trước M1-M15 khiến sụt áp vượt 5.0% VDD, gây trễ xung setup nghiêm trọng. Bắt buộc chuyển sang BSPDN PowerVia hoặc TSMC Super Power Rail.',
    alarmPdnEmFailTitle: 'VI PHẠM ĐỘ BỀN ĐIỆN DI KIM LOẠI EM (< 10.0 NĂM)',
    alarmPdnEmFailBody:
      'Hiệu ứng gia tốc nhiệt Arrhenius ở Tj cao kéo tuổi thọ Black MTTF xuống dưới 10 năm. Cần hạ nhiệt độ Tj bằng làm mát ngâm hoặc mở rộng tiết diện thanh nguồn.',
    alarmPdnCritTitle: 'LỖI NGUỒN NGHIÊM TRỌNG // CẢ SỤT ÁP IR (>5%) VÀ EM (<10 NĂM) ĐỀU TRƯỢT',
    alarmPdnCritBody:
      'Chip AI công suất kilowatt không thể đóng timing hoặc đạt độ bền 10 năm trên mạng cấp nguồn mặt trước FSPDN. Kiến trúc cấp nguồn mặt sau BSPDN là bắt buộc.',

    panelHighNaCtrlTitle: 'ĐIỀU KHIỂN QUANG KHẮC HIGH-NA EUV (0.55 NA) & CONG VÊNH COWOS-L',
    ctrlLithoNode: 'TIẾN TRÌNH QUANG KHẮC EUV (NGUỒN 13.5nm)',
    ctrlWaferVolume: 'SẢN LƯỢNG WAFER (KHẤU HAO CHI PHÍ MẶT NẠ NRE)',
    ctrlEuvDose: 'LIỀU CHIẾU PHOTON EUV (SAI SỐ EPE NGẪU NHIÊN)',
    ctrlReticleMult: 'HỆ SỐ BỘI KÍCH THƯỚC RETICLE COWOS-L',
    ctrlSubstrateArch: 'LÕI ĐẾ ĐÓNG GÓI / INTERPOSER',
    ctrlReflowTemp: 'NHIỆT ĐỘ HÀN CHẢY C4 REFLOW',
    ctrlTapeoutPresets: 'KỊCH BẢN KÝ DUYỆT TAPE-OUT NHANH',
    presetA14OrganicFail: '5.5x HỮU CƠ LỖI',
    presetA14GlassPass: 'A14 5.5x THỦY TINH ĐẠT',
    preset3nmCrossover: '3nm ĐIỂM HÒA VỐN',
    panelHighNaMatrixTitle: 'SO SÁNH 0.33 NA VS 0.55 NA HIGH-NA & ĐỘ CONG VÊNH',
    kpiRayleighCd: 'ĐỘ PHÂN GIẢI RAYLEIGH',
    kpiMaskReduction: 'GIẢM SỐ MẶT NẠ HIGH-NA',
    kpiStochasticEpe: 'SAI SỐ EPE (HIGH-NA)',
    kpiReflowWarpage: 'CONG VÊNH HÀN 260C',
    panelHighNaChartTitle: 'ĐIỂM GIAO CHI PHÍ WAFER: 0.55 NA HIGH-NA VS 0.33 NA',
    panelWarpageChartTitle: 'CONG VÊNH NHIỆT COWOS-L THEO CỠ RETICLE (1.0x -> 5.5x)',
    chartHighNaXAxis: 'SẢN LƯỢNG SẢN XUẤT (NGHÌN WAFER)',
    chartHighNaYAxis: 'CHI PHÍ $/WAFER',
    chartWarpageXAxis: 'BỘI SỐ RETICLE COWOS-L (1.0x -> 5.5x)',
    chartWarpageYAxis: 'CONG VÊNH (MICROMÉT)',
    chartJedecLimit: 'NGƯỠNG JEDEC 150 um (LỖI MỐI HÀN LẠNH / NWO)',
    tblLithoNode: 'TIẾN TRÌNH',
    tblPitch: 'BƯỚC KIM LOẠI',
    tblMasks: 'MẶT NẠ 0.33->0.55',
    tblEpe: 'EPE (nm)',
    tblWaferCost: '$/WAFER (0.55)',
    tblWinner: 'QUANG HỌC TỐI ƯU',
    panelTapeoutExportTitle: 'HỒ SƠ KÝ DUYỆT TAPE-OUT HIGH-NA EUV & CONG VÊNH',
    btnExportTapeoutJson: 'XUẤT TAPE-OUT .JSON',
    copiedTapeoutJson: 'ĐÃ CHÉP TAPE-OUT JSON',
    alarmTapeoutPassTitle: 'SẴN SÀNG TAPE-OUT // ĐẠT QUANG KHẮC HIGH-NA & ĐỘ PHẲNG JEDEC',
    alarmTapeoutPassBody:
      'Chiếu đơn 0.55 NA đạt ngưỡng EPE (< 2.0 nm) và đế đóng gói giữ cong vênh hàn 260 C dưới ngưỡng 150 um JEDEC an toàn cho mối hàn C4.',
    alarmWarpageFailTitle: 'NGUY CƠ MỐI HÀN LẠNH / HỞ MẠCH C4 (> 150 um JEDEC)',
    alarmWarpageFailBody:
      'Chênh lệch CTE đế hữu cơ ABF (15.5 vs 2.6 ppm/C Si) làm cong vênh gói đa reticle vượt 150 um khi hàn chảy 260 C. Chuyển sang Đế Lõi Thủy Tinh TGV để giảm ~82% cong vênh.',
    alarmEpeWarnTitle: 'CẢNH BÁO SAI SỐ ĐẶT CẠNH NGẪU NHIÊN EPE (> 2.0 nm)',
    alarmEpeWarnBody:
      'Liều chiếu EUV thấp làm tăng nhiễu hạt photon EPE vượt 2.0 nm ở bước A14. Tăng liều chiếu >= 45 mJ/cm2 để chống dính mạch.',
    alarmTapeoutCritTitle: 'CHẶN TAPE-OUT NGHIÊM TRỌNG // CẢ EPE (>2nm) & CONG VÊNH (>150um) TRƯỢT',
    alarmTapeoutCritBody:
      'Sai số EPE cao và cong vênh hàn chảy nghiêm trọng chặn quy trình tape-out. Cần tăng liều chiếu EUV và chuyển sang Đế Lõi Thủy Tinh TGV.',

    footerLeft:
      'SYNTH-CHIP-SILICON v4.0 // PHÒNG SẠCH EDA WAVE 11 + PYTHON 3.12 FASTAPI (OWASP CSP)',
    footerRight:
      'WAFER 300mm // FEA COWOS-L // RENT & ELMORE STA // BSPDN EM // 0.55 NA EUV & THỦY TINH',

    twinBadge: 'BẢN SAO XÁC ĐỊNH',
    camCowosIso: 'Trực đồ',
    camDieTop: 'Mặt trên',
    camColdplate: 'Mặt cắt',
    camInterposer: 'Cạnh BEOL',
    modeFloorplan: 'Sàn Chiplet',
    modeEuvLitho: 'Phòng EUV',
    modeThermalIr: 'Nhiệt & IR',
    btnCutawayOn: 'Tản nhiệt: BẬT',
    btnCutawayOff: 'Tản nhiệt',
    btnVirusInject: '+300W Xung',
    btnVirusActive: 'Xung +300W',
    hudDragCtrlZoom: 'KÉO XOAY | CTRL+CUỘN PHÓNG TO',
    railTopologyTitle: 'CẤU TRÚC GÓI',
    railDieTreeTitle: 'CÂY SILICON 3D',
    railLabsTitle: 'PHÂN HỆ EDA',
    railInspectorTitle: 'KIỂM TRA PHẦN CỨNG 3D',
    labStaThermal: 'STA & Nhiệt FEA',
    labWaferFinops: 'Wafer 300mm',
    labBspdnEm: 'BSPDN IR & EM',
    labHighNaWarp: 'High-NA & Cong',
    labUcieExport: 'UCIe & Xuất DEF',
    panelStaPowerTitle: 'DÂY RENT, TRỄ ELMORE STA & CÔNG SUẤT CMOS',
    kpiRentWire: 'DÂY RENT TB',
    kpiElmoreWns: 'TRỄ STA WNS',
    kpiCmosPower: 'CÔNG SUẤT CMOS',
    ctrlClockFreq: 'XUNG NHỊP LÕI',
    ctrlRentExponent: 'MŨ RENT p',
    ctrlActivityAlpha: 'HỆ SỐ ALPHA',
    btnExportOpenAccess: 'XUẤT OA .JSON',
    btnExportA4Pdf: 'IN BÁO CÁO A4',
    exportedOpenAccess: 'ĐÃ XUẤT OPENACCESS JSON',
    exportedA4Pdf: 'SẴN SÀNG IN BÁO CÁO A4',

    livingFabSeqTitle: 'QUY TRÌNH FAB',
    livingPhaseFoup: 'Nạp Đĩa Wafer 300mm',
    livingPhaseEuv: 'Quang Khắc EUV',
    livingPhaseQc: 'Đo Kim & Quét Sapphire',
    livingPhaseYield: 'Phân Hạng Laser KGD',
    livingAutoOn: 'Tự động: BẬT',
    livingAutoOff: 'Tự động: TẮT',
    livingStatusFoup: 'Tay máy EFEM 6 bậc nạp đĩa wafer 300mm lên bàn EUV',
    livingStatusEuv: 'Tay máy thu gọn; quét tia quang khắc EUV 13.5nm',
    livingStatusQc: 'Kim đo 2 trục & đầu sapphire soi nhiệt 4 chiplet',
    livingStatusYield: 'Laser bắn dấu phân hạng KGD xanh ngọc & hổ phách',

    hudSoundOff: 'Âm: TẮT',
    hudSoundOn: 'Âm: BẬT',
    hudTour: 'Tham Quan',
    hudTourStopPrefix: 'Tham Quan',
    hudSoundAria: 'Bật hoặc tắt âm thanh phòng sạch HEPA và tia EUV',
    hudTourAria: 'Bật hoặc tắt hành trình camera 4 điểm phòng sạch',
  },
};
