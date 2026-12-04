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
      'SYNTH-CHIP-SILICON v3.0 // REACT.LAZY TS TWIN + PYTHON 3.12 FASTAPI EDA BACKEND (OWASP CSP)',
    footerRight:
      '300mm WAFER // COWOS-L FEA // UCIE 2.0 // BSPDN EM // 0.55 NA HIGH-NA EUV & GLASS CORE WARPAGE',
  },

  vi: {
    brandKicker: 'SYNTH-CHIP-SILICON // PHONG SACH QUANG KHAC TSMC EDA STUDIO v3.0',
    brandTitle:
      'San Chiplet 3nm/2nm/A14, FEA CoWoS-L, Nguon BSPDN & Quang khac High-NA EUV / Cong venh',
    pillNode: 'TIEN TRINH',
    pillTjMax: 'NHIET TJ_MAX',
    pillHbm4Max: 'NHIET HBM4',
    pillPkgSavings: 'TIET KIEM 4x',
    pillIrDrop: 'SUT AP IR',
    langToggleLabel: 'Chuyen doi ngon ngu Anh / Viet',

    tab01Title: '01 // 3D COWOS & FEA NHIET',
    tab01Sub: 'LUOI 16x16 GAUSS-SEIDEL',
    tab02Title: '02 // HIEU SUAT WAFER 300MM',
    tab02Sub: 'NHI THUC AM / MURPHY',
    tab03Title: '03 // UCIE 2.0 & XUAT DEF 5.8',
    tab03Sub: 'CAU LSI + BAN VE SAN',
    tab04Title: '04 // SUT AP IR (BSPDN) & EM',
    tab04Sub: 'POWERVIA / PHUONG TRINH BLACK',
    tab05Title: '05 // HIGH-NA EUV & CONG VENH',
    tab05Sub: '0.55 NA / LOI THUY TINH',
    skeletonLoading: 'DANG NAP PHAN HE QUANG KHAC PHONG SACH...',
    skeletonSub: 'TACH MA BAO MAT REACT.LAZY // CHUAN OWASP CSP',

    panel3dTitle: 'GOI SILICON 2.5D COWOS-L // TRUONG KHUYET TAN NHIET 3D THOI GIAN THUC',
    totalSuffix: 'TONG',
    kpiTjMax: 'NHIET DO DINH TJ_MAX',
    kpiHbm4Temp: 'NHIET DO KHOP HBM4',
    kpiTotalPower: 'TONG CONG SUAT GOI',
    kpiHeatFlux: 'MAT DO NHIET TINH TOAN',
    marginLabel: 'BIEN AN TOAN',
    refreshLabel: 'LAM TUOI',
    limitLabel: 'NGUONG',
    logicLabel: 'LOGIC',
    sorItersLabel: 'VONG LAP SOR',
    alarmThrottleTitle: 'CANH BAO GIAM XUNG NHIET',
    alarmThrottleDesc:
      'Nhiet do vuot nguong 105 C kich hoat ha xung nhip. Chuyen sang Lam mat Chat long Truc tiep (0.065 C/W) hoac Ngam Hai Pha (0.038 C/W) de giu xung boost.',
    alarmHbmTitle: 'CANH BAO KHOP NHIET HBM4 // VUOT NGUONG 85.0 C JEDEC',
    alarmHbmDesc:
      'Nhiet lan truyen ngang qua lop interposer CoWoS-L buoc tang gap doi tan suat lam tuoi 2x tREFI, suy giam bang thong bo nho hieu dung.',
    alarmClearTitle: 'BIEN DO NHIET AN TOAN DAT CHUAN',
    alarmClearDesc:
      'Bo giai Gauss-Seidel FEA xac nhan xung boost on dinh voi tan suat lam tuoi HBM4 tieu chuan 1x tren ca 8 thap bo nho.',
    tblCoolingArch: 'KIEN TRUC TAN NHIET',
    tblVerdict: 'KET LUAN',
    verdictThrottle: 'HA XUNG',
    verdictHbm2x: 'HBM 2x REF',
    verdictPass: 'DAT',
    panelControlDeck: 'BANG DIEU KHIEN NHIET & SAN CHIPLET',
    ctrlFloorplanTopo: 'CAU TRUC PHAN TACH CHIPLET',
    ctrlComputeTdp: 'CONG SUAT TINH TOAN (TDP)',
    ctrlCoolingArch: 'KIEN TRUC LAM MAT',
    ctrlQuickScenarios: 'KICH BAN THU TAI NHANH',
    panelHeatmapTitle: 'BAN DO NHIET FEA 16x16 & KHOP NHIET HBM4',
    heatmapCellProbe: 'DO O LUOI FEA',
    heatmapPeakProbe: 'DIEM NONG DINH',
    heatmapZone: 'VUNG',
    heatmapFlux: 'CONG SUAT',
    heatmapHbmCoupling: 'KHOP NHIET 8 THAP HBM4',

    hudIso: 'TRUC DO 3D',
    hudTop: 'NHIN TU TREN',
    hudSide: 'MAT CAT INTERPOSER',
    hudPillarsOn: 'COT NHIET FEA: BAT',
    hudPillarsOff: 'COT NHIET FEA: TAT',
    hudOrbitAuto: 'XOAY: TU DONG',
    hudOrbitManual: 'XOAY: THU CONG',
    hudPause: 'TAM DUNG',
    hudResume: 'CHAY',
    hudResetCam: 'DAT LAI',
    hudPausedGpu: 'TAM DUNG | 0 GPU',
    hudReducedGpu: 'GIAM CHUYEN DONG | 0 GPU',
    hudDragZoom: 'KEO DE XOAY / CUON PHONG TO',
    hudComputeSilicon: 'CHIPLET TINH TOAN',
    hudUcieBridges: 'CAU UCIE 2.0 LSI',
    hudHbmStacks: '8 THAP HBM4 16-HI',

    shortcutsBtn: 'PHIM TAT',
    shortcutsTitle: 'PHIM TAT STUDIO EDA',
    shortcutTabs: 'Chuyen tab phong sach EDA',
    shortcutPlayPause: 'Tam dung / tiep tuc mo phong 3D',
    shortcutResetCam: 'Dat lai goc quay camera 3D',
    shortcutLocale: 'Chuyen doi ngon ngu EN / VI',
    shortcutLegend: 'Bat / tat bang phim tat',
    shortcutClose: 'Dong bang phim tat',

    panelWaferMapTitle: 'BAN DO DIE WAFER 300MM // XEP LUOI TRON CHINH XAC',
    btnCycleSeed: 'DOI MA LO WAFER',
    ctrlFoundryNode: 'TIEN TRINH CHE TAO BAN DAN',
    ctrlInspectedDie: 'KICH THUOC DIE PHAN TICH',
    ctrlDefectDensity: 'MAT DO KHUYET TAT D0 (LOI / CM2)',
    kpiGoodKgd: 'SO DIE TOT KGD',
    kpiDefectHit: 'SO DIE BI LOI',
    kpiSiliconUtil: 'TY LE TAN DUNG SILICON',
    kpiDieProbe: 'KIEM TRA DIE',
    panelFinopsTitle: 'SO SANH CHI PHI GOI TOT: MONOLITHIC VS CHIPLET FINOPS',
    kpiNbYield: 'HIEU SUAT NHI THUC AM',
    kpiCostPerDie: 'CHI PHI / DIE TOT',
    kpiGoodPkgCost: 'CHI PHI / GOI TOT',
    tblTopology: 'CAU TRUC',
    tblNbYield: 'YIELD NB',
    tblMurphy: 'MURPHY',
    tblGoodPkg: '$/GOI TOT',
    tblVsMono: 'SO VOI MONO',
    baselineLabel: 'GOC',
    verdictDisaggTitle: 'KET LUAN PHAN TACH CHIPLET',
    verdictDisaggBody:
      'Chia nho die nguyen khoi 814mm2 thanh 4 chiplet GAA 205mm2 giup tang vot hieu suat die tot KGD va cat giam manh chi phi moi goi xu ly.',
    chartD0Axis: 'MAT DO KHUYET TAT D0 (KHUYET TAT / CM2)',
    chartPkgCost: '$/GOI TOT',
    waferBanner: 'WAFER 300.0mm // LOAI TRU VIEN 3.0mm // RANH CAT 80um',

    panelUcieTitle: 'LIEN KET DIE-TO-DIE UCIE 2.0 & DINH TUYEN INTERPOSER',
    ctrlPackageTier: 'CAP DO DONG GOI LIEN KET',
    ctrlActiveProfile: 'CAU HINH DANG DUNG',
    ctrlLaneRate: 'TOC DO KENH UCIE 2.0',
    ctrlTrafficUtil: 'HE SO TAI LUU LUONG',
    kpiShorelineBw: 'BANG THONG BO (2 CHIEU)',
    kpiLinkEnergy: 'NANG LUONG LIEN KET',
    kpiBridgePower: 'CONG SUAT CAU',
    tblInterconnectParam: 'THONG SO LIEN KET',
    tblValue: 'GIA TRI',
    tblBudgetUnit: 'NGUONG / DON VI',
    rowActiveShoreline: 'Chieu dai bo D2D hoat dong',
    rowBisectionBw: 'Tong bang thong cat doi D2D',
    rowHbm4Bw: 'Bang thong bo nho 8x HBM4',
    rowPhyArea: 'Dien tich mat tien PHY UCIe',
    rowRdlUtil: 'Ty le dung lop dinh tuyen RDL',
    verdictSignoffPrefix: 'KET LUAN KY DUYET SILICON',
    panelDefExportTitle: 'BAN VE SAN LEF/DEF 5.8 & HO SO KY DUYET EDA',
    btnExportDef: 'XUAT TEP .DEF',
    btnExportJson: 'XUAT .JSON KY DUYET',
    btnCopyActive: 'SAO CHEP NOI DUNG',
    copiedDef: 'DA CHEP DEF 5.8',
    copiedJson: 'DA CHEP JSON',
    clipboardBlocked: 'TRINH DUYET CHAN CHEP',
    checkFeaEnergy: 'BAO TOAN NHIET',
    checkConserved: 'BAO TOAN',
    checkDrift: 'SAI LECH',
    checkUcieRdl: 'LOP RDL UCIE',
    checkClean: 'DAT CHUAN',
    checkOverflow: 'QUA TAI',

    panelBspdnControlTitle: 'DIEU KHIEN MANG CAP NGUON BSPDN & DIEN DI KIM LOAI EM',
    ctrlPdnArch: 'KIEN TRUC MANG CAP NGUON (PDN)',
    ctrlVddSupply: 'DIEN AP NGUON LOI (VDD)',
    ctrlCorePowerCurrent: 'CONG SUAT & DONG DIEN TIEU THU',
    ctrlTjSource: 'NHIET DO TIEP GIAP TJ (GIA TOC ARRHENIUS)',
    btnSyncFeaTj: 'DONG BO FEA TJ_MAX',
    btnManualStressTj: 'THU TAI THU CONG',
    ctrlBurstFactor: 'HE SO XUNG DONG di/dt TENSOR',
    ctrlPowerPresets: 'KICH BAN THU TAI NGUON DIEN',
    presetFspdnFail: '700W FSPDN LOI',
    presetPowerviaPass: '1200W POWERVIA DAT',
    presetEmThermalStress: '1200W 125C LOI EM',
    kpiTotalIrDrop: 'TONG SUT AP IR (TINH+DONG)',
    kpiIrReduction: 'GIAM SUT AP NHO BSPDN',
    kpiCurrentDensity: 'MAT DO DONG M1/M2 (J)',
    kpiBlacksMttf: 'TUOI THO EM BLACK MTTF',
    panelIrChartTitle: 'DO THI SUT AP IR TINH + DONG (400A -> 1,600A @ VDD)',
    panelEmChartTitle: 'PHUONG TRINH BLACK: TUOI THO EM MTTF THEO NHIET DO TJ',
    chartIrXAxis: 'DONG DIEN LOI I_CORE (AMPE)',
    chartIrYAxis: 'SUT AP IR (% VDD)',
    chartIrLimit: 'NGUONG DONG TIMING 5.0%',
    chartEmXAxis: 'NHIET DO TIEP GIAP TJ (DO C)',
    chartEmYAxis: 'MTTF EM (NAM, LOG)',
    chartEmFloor: 'SAN DO BEN 10.0 NAM DATACENTER',
    tblPdnArch: 'KIEN TRUC NGUON PDN',
    tblRpdn: 'R_PDN',
    tblStaticDyn: 'TINH / DONG',
    tblTotalIr: 'IR (% VDD)',
    tblCurrentJ: 'J (MA/cm2)',
    tblEmMttf: 'MTTF (NAM)',
    tblPdnSignoff: 'KY DUYET',
    panelLibertyTitle: 'HO SO KY DUYET NGUON LIBERTY / SDC 2.1',
    btnExportLibertyJson: 'XUAT LIBERTY/SDC .JSON',
    btnExportSdc: 'XUAT TEP .SDC',
    copiedSdc: 'DA CHEP RANGBUOC SDC',
    copiedLiberty: 'DA CHEP LIBERTY JSON',
    alarmPdnPassTitle: 'DAT CHUAN KY DUYET NGUON BSPDN & DIEN DI EM',
    alarmPdnPassBody:
      'Thanh nguon mat sau giu tong sut ap IR duoi nguong 5.0% VDD de dong timing an toan, dong thoi duy tri tuoi tho dien di EM >= 10 nam cho trung tam du lieu.',
    alarmPdnIrFailTitle: 'VI PHAM DONG TIMING DO SUT AP IR (> 5.0% VDD)',
    alarmPdnIrFailBody:
      'Tac nghen lop kim loai mat truoc M1-M15 khien sut ap vuot 5.0% VDD, gay tre xung setup nghiem trong. Bat buoc chuyen sang BSPDN PowerVia hoac TSMC Super Power Rail.',
    alarmPdnEmFailTitle: 'VI PHAM DO BEN DIEN DI KIM LOAI EM (< 10.0 NAM)',
    alarmPdnEmFailBody:
      'Hieu ung gia toc nhiet Arrhenius o Tj cao keo tuoi tho Black MTTF xuong duoi 10 nam. Can ha nhiet do Tj bang lam mat ngam hoac mo rong tiet dien thanh nguon.',
    alarmPdnCritTitle: 'LOI NGUON NGHIEM TRONG // CA SUT AP IR (>5%) VA EM (<10 NAM) DEU TRUOT',
    alarmPdnCritBody:
      'Chip AI cong suat kilowatt khong the dong timing hoac dat do ben 10 nam tren mang cap nguon mat truoc FSPDN. Kien truc cap nguon mat sau BSPDN la bat buoc.',

    panelHighNaCtrlTitle: 'DIEU KHIEN QUANG KHAC HIGH-NA EUV (0.55 NA) & CONG VENH COWOS-L',
    ctrlLithoNode: 'TIEN TRINH QUANG KHAC EUV (NGUON 13.5nm)',
    ctrlWaferVolume: 'SAN LUONG WAFER (KHAU HAO CHI PHI MAT NA NRE)',
    ctrlEuvDose: 'LIEU CHIEU PHOTON EUV (SAI SO EPE NGAU NHIEN)',
    ctrlReticleMult: 'HE SO BOI KICH THUOC RETICLE COWOS-L',
    ctrlSubstrateArch: 'LOI DE DONG GOI / INTERPOSER',
    ctrlReflowTemp: 'NHIET DO HAN CHAY C4 REFLOW',
    ctrlTapeoutPresets: 'KICH BAN KY DUYET TAPE-OUT NHANH',
    presetA14OrganicFail: '5.5x HUU CO LOI',
    presetA14GlassPass: 'A14 5.5x THUY TINH DAT',
    preset3nmCrossover: '3nm DIEM HOA VON',
    panelHighNaMatrixTitle: 'SO SANH 0.33 NA VS 0.55 NA HIGH-NA & DO CONG VENH',
    kpiRayleighCd: 'DO PHAN GIAI RAYLEIGH',
    kpiMaskReduction: 'GIAM SO MAT NA HIGH-NA',
    kpiStochasticEpe: 'SAI SO EPE (HIGH-NA)',
    kpiReflowWarpage: 'CONG VENH HAN 260C',
    panelHighNaChartTitle: 'DIEM GIAO CHI PHI WAFER: 0.55 NA HIGH-NA VS 0.33 NA',
    panelWarpageChartTitle: 'CONG VENH NHIET COWOS-L THEO CO RETICLE (1.0x -> 5.5x)',
    chartHighNaXAxis: 'SAN LUONG SAN XUAT (NGHIN WAFER)',
    chartHighNaYAxis: 'CHI PHI $/WAFER',
    chartWarpageXAxis: 'BOI SO RETICLE COWOS-L (1.0x -> 5.5x)',
    chartWarpageYAxis: 'CONG VENH (MICROMET)',
    chartJedecLimit: 'NGUONG JEDEC 150 um (LOI MOI HAN LANH / NWO)',
    tblLithoNode: 'TIEN TRINH',
    tblPitch: 'BUOC KIM LOAI',
    tblMasks: 'MAT NA 0.33->0.55',
    tblEpe: 'EPE (nm)',
    tblWaferCost: '$/WAFER (0.55)',
    tblWinner: 'QUANG HOC TOI UU',
    panelTapeoutExportTitle: 'HO SO KY DUYET TAPE-OUT HIGH-NA EUV & CONG VENH',
    btnExportTapeoutJson: 'XUAT TAPE-OUT .JSON',
    copiedTapeoutJson: 'DA CHEP TAPE-OUT JSON',
    alarmTapeoutPassTitle: 'SAN SANG TAPE-OUT // DAT QUANG KHAC HIGH-NA & DO PHANG JEDEC',
    alarmTapeoutPassBody:
      'Chieu don 0.55 NA dat nguong EPE (< 2.0 nm) va de dong goi giu cong venh han 260 C duoi nguong 150 um JEDEC an toan cho moi han C4.',
    alarmWarpageFailTitle: 'NGUY CO MOI HAN LANH / HO MACH C4 (> 150 um JEDEC)',
    alarmWarpageFailBody:
      'Chenh lech CTE de huu co ABF (15.5 vs 2.6 ppm/C Si) lam cong venh goi da reticle vuot 150 um khi han chay 260 C. Chuyen sang De Loi Thuy Tinh TGV de giam ~82% cong venh.',
    alarmEpeWarnTitle: 'CANH BAO SAI SO DAT CANH NGAU NHIEN EPE (> 2.0 nm)',
    alarmEpeWarnBody:
      'Lieu chieu EUV thap lam tang nhieu hat photon EPE vuot 2.0 nm o buoc A14. Tang lieu chieu >= 45 mJ/cm2 de chong dinh mach.',
    alarmTapeoutCritTitle: 'CHAN TAPE-OUT NGHIEM TRONG // CA EPE (>2nm) & CONG VENH (>150um) TRUOT',
    alarmTapeoutCritBody:
      'Sai so EPE cao va cong venh han chay nghiem trong chan quy trinh tape-out. Can tang lieu chieu EUV va chuyen sang De Loi Thuy Tinh TGV.',

    footerLeft:
      'SYNTH-CHIP-SILICON v3.0 // REACT.LAZY TS TWIN + PYTHON 3.12 FASTAPI EDA (CHUAN OWASP CSP)',
    footerRight:
      'WAFER 300mm // FEA COWOS-L // UCIE 2.0 // BSPDN EM // QUANG KHAC 0.55 NA & CONG VENH THUY TINH',
  },
};
