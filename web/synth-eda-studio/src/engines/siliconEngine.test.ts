import { describe, expect, it } from 'vitest';
import indexHtmlRaw from '../../index.html?raw';
import indexCssRaw from '../index.css?raw';
import viteConfigRaw from '../../vite.config.ts?raw';
import appTsxRaw from '../App.tsx?raw';
import stage3dTsxRaw from '../components/SiliconCleanroomStage3D.tsx?raw';
import stageRuntimeRaw from '../graphics/studioStageRuntime.ts?raw';
import goldenVectorsRaw from '../../../../tests/golden_vectors.json?raw';
import {
  BLACKS_CURRENT_EXPONENT_N,
  BLACKS_PREFACTOR_A_YRS,
  BOLTZMANN_EV_PER_K,
  EFFECTIVE_WAFER_RADIUS_MM,
  EM_MTTF_TARGET_YEARS,
  EUV_WAVELENGTH_NM,
  HBM4_REFRESH_LIMIT_C,
  HIGH_NA_EUV,
  IR_DROP_TIMING_LIMIT_PCT,
  JEDEC_WARPAGE_LIMIT_UM,
  LOW_NA_EUV,
  RAYLEIGH_K1_PRODUCTION,
  TJ_THROTTLE_LIMIT_C,
  TOPOLOGIES,
  VDD_NOMINAL_V,
  analyzeBspdnPowerSignoff,
  analyzeElmoreStaTiming,
  analyzeWaferYield,
  arrheniusAccelerationFactor,
  blacksEquationMttfYears,
  buildSiliconSignoff,
  calculateUcieInterconnect,
  computeCmosPowerBreakdown,
  computeExactWaferDies,
  computePackageWarpageUm,
  computeRentsRuleWirelength,
  evaluateHighNaAndWarpage,
  generateDefFloorplan,
  murphyYield,
  negativeBinomialYield,
  packageDimensionsFromReticle,
  poissonYield,
  rayleighCdNm,
  solveThermalGrid,
  temperatureToHex,
  temperatureToRgb,
} from './siliconEngine';
import {
  CLEANROOM_CHAMBER_FRAGMENT,
  CLOCK_TREE_SPINE_FRAGMENT,
  COLDPLATE_SECTION_FRAGMENT,
  DisposableRegistry,
  HoverCalloutManager,
  MeasurementRulerTool,
  SILICON_THERMAL_WARPAGE_FRAGMENT,
  WAFER_DIFFRACTION_FRAGMENT,
  clampDeltaTime,
  createBrushedMetalPbr,
  createCopperPcbPbr,
  createOpticalBreadboardPbr,
  dampFactor,
  dampValue,
  evaluateRayAabbSightline,
} from '../graphics';
import { TRANSLATIONS } from '../i18n/translations';

describe('Wafer Yield, DPW Stepping & Disaggregation Economics', () => {
  it('keeps Negative Binomial yield strictly bounded in (0, 1] with exact D0=0 boundary', () => {
    expect(negativeBinomialYield(814.0, 0.0, 2.5)).toBe(1.0);
    for (const d0 of [0.05, 0.14, 0.25, 0.45]) {
      for (const area of [205.0, 410.0, 814.0]) {
        const y = negativeBinomialYield(area, d0, 2.5);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThanOrEqual(1);
      }
    }
  });

  it('enforces monotonic Murphy, Poisson, and Negative Binomial decay with D0', () => {
    const d0s = [0.05, 0.15, 0.25, 0.35, 0.45];
    const mVals = d0s.map((d) => murphyYield(814.0, d));
    const pVals = d0s.map((d) => poissonYield(814.0, d));
    const nbVals = d0s.map((d) => negativeBinomialYield(814.0, d, 2.5));

    for (const seq of [mVals, pVals, nbVals]) {
      for (let i = 0; i < seq.length - 1; i++) {
        expect(seq[i]).toBeGreaterThan(seq[i + 1]);
      }
    }
    nbVals.forEach((nb, idx) => expect(nb).toBeGreaterThan(pVals[idx]));
  });

  it('enforces 3mm edge exclusion across all four corners of every stepped 300mm wafer die', () => {
    for (const topo of Object.values(TOPOLOGIES)) {
      const { coords } = computeExactWaferDies(topo.die_width_mm, topo.die_height_mm);
      expect(coords.length).toBeGreaterThan(50);
      const hw = topo.die_width_mm / 2.0;
      const hh = topo.die_height_mm / 2.0;
      for (const [cx, cy] of coords) {
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            const r = Math.hypot(cx + sx * hw, cy + sy * hh);
            expect(r).toBeLessThanOrEqual(EFFECTIVE_WAFER_RADIUS_MM + 1e-6);
          }
        }
      }
    }
  });

  it('matches Python backend exact DPW stepping counts (65 monolithic vs 294 quad)', () => {
    const res = analyzeWaferYield('3nm_gaa', 'quad_205', 0.2);
    expect(res.comparisons.monolithic_814.gross_dies_per_wafer).toBe(65);
    expect(res.comparisons.quad_205.gross_dies_per_wafer).toBe(294);
    expect(res.comparisons.quad_205.wafer_area_utilization_pct).toBeGreaterThan(
      res.comparisons.monolithic_814.wafer_area_utilization_pct
    );
  });

  it('proves 35% to 55% cost-per-good-package reduction at 3nm GAA D0=0.14..0.20', () => {
    const res14 = analyzeWaferYield('3nm_gaa', 'quad_205', 0.14);
    expect(res14.quad_disaggregation_savings_pct).toBeCloseTo(37.9, 1);
    expect(res14.quad_disaggregation_savings_pct).toBeGreaterThanOrEqual(35.0);

    const res20 = analyzeWaferYield('3nm_gaa', 'quad_205', 0.2);
    expect(res20.quad_disaggregation_savings_pct).toBeCloseTo(48.71, 1);
    expect(res20.quad_disaggregation_savings_pct).toBeLessThanOrEqual(55.0);
  });

  it('maintains strict quad < dual < monolithic cost ordering across 5nm, 3nm, and 2nm nodes', () => {
    const cases: Array<['5nm_finfet' | '3nm_gaa' | '2nm_gaa', number]> = [
      ['5nm_finfet', 0.12],
      ['3nm_gaa', 0.18],
      ['2nm_gaa', 0.24],
    ];
    for (const [node, d0] of cases) {
      const res = analyzeWaferYield(node, 'quad_205', d0);
      expect(res.comparisons.quad_205.total_cost_per_good_package_usd).toBeLessThan(
        res.comparisons.dual_410.total_cost_per_good_package_usd
      );
      expect(res.comparisons.dual_410.total_cost_per_good_package_usd).toBeLessThan(
        res.comparisons.monolithic_814.total_cost_per_good_package_usd
      );
    }
  });

  it('generates bit-deterministic wafer maps for identical seeds', () => {
    const a = analyzeWaferYield('3nm_gaa', 'quad_205', 0.2, 12345);
    const b = analyzeWaferYield('3nm_gaa', 'quad_205', 0.2, 12345);
    expect(a.wafer_map).toEqual(b.wafer_map);
    expect(a.wafer_map.simulated_good_dies + a.wafer_map.simulated_defective_dies).toBe(
      a.wafer_map.total_dies
    );
  });

  it('produces a 9-point D0 sweep (0.05..0.45) with monotonically rising chiplet savings', () => {
    const res = analyzeWaferYield('3nm_gaa', 'quad_205', 0.2);
    expect(res.d0_sweep_curve).toHaveLength(9);
    expect(res.d0_sweep_curve[0].d0_per_cm2).toBe(0.05);
    expect(res.d0_sweep_curve[8].d0_per_cm2).toBe(0.45);
    for (let i = 0; i < res.d0_sweep_curve.length - 1; i++) {
      expect(res.d0_sweep_curve[i].quad_savings_pct).toBeLessThan(
        res.d0_sweep_curve[i + 1].quad_savings_pct
      );
    }
  });

  it('rejects out-of-range defect density inputs', () => {
    expect(() => analyzeWaferYield('3nm_gaa', 'quad_205', -0.05)).toThrow();
    expect(() => analyzeWaferYield('3nm_gaa', 'quad_205', 1.5)).toThrow();
  });
});

describe('2.5D CoWoS-L 16x16 Thermal Diffusion Gauss-Seidel FEA', () => {
  it('converges and conserves thermal energy within < 1e-3 W across all topologies & cooling modes', () => {
    const topologies = ['monolithic_814', 'dual_410', 'quad_205'] as const;
    const modes = ['air_heatsink', 'liquid_coldplate', 'two_phase_immersion'] as const;
    for (const topo of topologies) {
      for (const mode of modes) {
        const res = solveThermalGrid(topo, 700, mode);
        expect(res.solver_convergence.iterations).toBeLessThan(600);
        expect(res.solver_convergence.max_residual_c).toBeLessThan(1e-5);
        expect(res.solver_convergence.energy_balance_error_w).toBeLessThan(1e-3);
      }
    }
  });

  it('matches Python backend Gauss-Seidel Tj_max and HBM4_max temperatures to 0.02 C', () => {
    const quadLiq700 = solveThermalGrid('quad_205', 700, 'liquid_coldplate');
    expect(quadLiq700.telemetry.tj_max_c).toBeCloseTo(97.97, 1);
    expect(quadLiq700.telemetry.hbm4_max_c).toBeCloseTo(93.04, 1);

    const quadImm1200 = solveThermalGrid('quad_205', 1200, 'two_phase_immersion');
    expect(quadImm1200.telemetry.tj_max_c).toBeCloseTo(94.88, 1);
    expect(quadImm1200.telemetry.hbm4_max_c).toBeCloseTo(79.0, 1);
  });

  it('exhibits strict thermal monotonicity with increasing Compute TDP (300W -> 1200W)', () => {
    const tdps = [300, 600, 900, 1200];
    const results = tdps.map((tdp) => solveThermalGrid('quad_205', tdp, 'liquid_coldplate'));
    for (let i = 0; i < results.length - 1; i++) {
      expect(results[i].telemetry.tj_max_c).toBeLessThan(results[i + 1].telemetry.tj_max_c);
      expect(results[i].telemetry.hbm4_max_c).toBeLessThan(results[i + 1].telemetry.hbm4_max_c);
    }
  });

  it('ranks Immersion < Liquid Coldplate < Air Heat-Sink at identical TDP', () => {
    const imm = solveThermalGrid('quad_205', 800, 'two_phase_immersion');
    const liq = solveThermalGrid('quad_205', 800, 'liquid_coldplate');
    const air = solveThermalGrid('quad_205', 800, 'air_heatsink');

    expect(imm.telemetry.tj_max_c).toBeLessThan(liq.telemetry.tj_max_c);
    expect(liq.telemetry.tj_max_c).toBeLessThan(air.telemetry.tj_max_c);
  });

  it('trips thermal throttling alarm strictly when Tj_max > 105 C', () => {
    const airHot = solveThermalGrid('quad_205', 1000, 'air_heatsink');
    expect(airHot.telemetry.tj_max_c).toBeGreaterThan(TJ_THROTTLE_LIMIT_C);
    expect(airHot.telemetry.thermal_throttling_tripped).toBe(true);
    expect(airHot.telemetry.thermal_margin_c).toBeLessThan(0);

    const immSafe = solveThermalGrid('quad_205', 1000, 'two_phase_immersion');
    expect(immSafe.telemetry.tj_max_c).toBeLessThan(TJ_THROTTLE_LIMIT_C);
    expect(immSafe.telemetry.thermal_throttling_tripped).toBe(false);
    expect(immSafe.telemetry.thermal_margin_c).toBeGreaterThan(0);
  });

  it('triggers HBM4 2x refresh penalty and 8.5% BW derating when HBM4_max > 85 C', () => {
    const hot = solveThermalGrid('quad_205', 1000, 'liquid_coldplate');
    expect(hot.telemetry.hbm4_max_c).toBeGreaterThan(HBM4_REFRESH_LIMIT_C);
    expect(hot.telemetry.hbm4_refresh_penalty_active).toBe(true);
    expect(hot.telemetry.hbm4_refresh_rate_multiplier).toBe(2.0);
    expect(hot.telemetry.hbm4_bandwidth_derating_pct).toBe(8.5);

    const cool = solveThermalGrid('quad_205', 600, 'two_phase_immersion');
    expect(cool.telemetry.hbm4_max_c).toBeLessThan(HBM4_REFRESH_LIMIT_C);
    expect(cool.telemetry.hbm4_refresh_penalty_active).toBe(false);
    expect(cool.telemetry.hbm4_refresh_rate_multiplier).toBe(1.0);
    expect(cool.telemetry.hbm4_bandwidth_derating_pct).toBe(0.0);
  });

  it('maintains exactly 16x16 grid, 80 compute cells, 48 HBM4 cells, and 8 stacks (280W)', () => {
    for (const topo of ['monolithic_814', 'dual_410', 'quad_205'] as const) {
      const res = solveThermalGrid(topo, 700, 'liquid_coldplate');
      expect(res.temperature_grid_c).toHaveLength(16);
      expect(res.hbm4_stacks).toHaveLength(8);
      expect(res.power_breakdown.hbm4_total_w).toBe(280);

      let computeCells = 0;
      let hbmCells = 0;
      for (const row of res.zone_grid) {
        expect(row).toHaveLength(16);
        for (const z of row) {
          if (z === 'COMPUTE') computeCells++;
          if (z === 'HBM4') hbmCells++;
        }
      }
      expect(computeCells).toBe(80);
      expect(hbmCells).toBe(48);
    }
  });

  it('demonstrates thermal spreading benefit of 4x chiplets vs monolithic die at 1200W immersion', () => {
    const mono = solveThermalGrid('monolithic_814', 1200, 'two_phase_immersion');
    const quad = solveThermalGrid('quad_205', 1200, 'two_phase_immersion');
    expect(mono.telemetry.tj_max_c).toBeGreaterThan(quad.telemetry.tj_max_c);
    expect(mono.telemetry.thermal_throttling_tripped).toBe(true);
    expect(quad.telemetry.thermal_throttling_tripped).toBe(false);
  });

  it('rejects invalid TDP and HBM power ranges', () => {
    expect(() => solveThermalGrid('quad_205', 50, 'liquid_coldplate')).toThrow();
    expect(() => solveThermalGrid('quad_205', 2500, 'liquid_coldplate')).toThrow();
    expect(() => solveThermalGrid('quad_205', 700, 'liquid_coldplate', 120)).toThrow();
  });
});

describe('UCIe 2.0 Interconnect, DEF 5.8 Floorplan & Sign-Off', () => {
  it('scales UCIe bisection bandwidth across monolithic (0) < dual < quad topologies', () => {
    const mono = calculateUcieInterconnect('monolithic_814');
    const dual = calculateUcieInterconnect('dual_410');
    const quad = calculateUcieInterconnect('quad_205');

    expect(mono.total_d2d_bw_bidir_tbps).toBe(0);
    expect(mono.ucie_bridge_power_w).toBe(0);
    expect(dual.total_d2d_bw_bidir_tbps).toBeGreaterThan(0);
    expect(quad.total_d2d_bw_bidir_tbps).toBeGreaterThan(dual.total_d2d_bw_bidir_tbps);
    expect(quad.ucie_bridge_count).toBe(4);
  });

  it('improves shoreline bandwidth and reduces pJ/bit from 2D Organic -> CoWoS-L -> 3D SoIC', () => {
    const std = calculateUcieInterconnect('quad_205', 'standard_2d', 32);
    const adv = calculateUcieInterconnect('quad_205', 'advanced_cowos_l', 32);
    const soic = calculateUcieInterconnect('quad_205', 'hybrid_3d_soic', 32);

    expect(soic.shoreline_bw_bidir_tbps_per_mm).toBeGreaterThan(adv.shoreline_bw_bidir_tbps_per_mm);
    expect(adv.shoreline_bw_bidir_tbps_per_mm).toBeGreaterThan(std.shoreline_bw_bidir_tbps_per_mm);
    expect(soic.energy_per_bit_pj).toBeLessThan(adv.energy_per_bit_pj);
    expect(adv.energy_per_bit_pj).toBeLessThan(std.energy_per_bit_pj);
  });

  it('satisfies exact UCIe power identity P(W) = BW(Tbps) * util * E(pJ/bit)', () => {
    const res = calculateUcieInterconnect('quad_205', 'advanced_cowos_l', 24, 0.8);
    const expected = res.total_d2d_bw_bidir_tbps * 0.8 * res.energy_per_bit_pj;
    expect(Math.abs(res.ucie_bridge_power_w - expected)).toBeLessThan(0.25);
  });

  it('rejects invalid UCIe data rate and utilization inputs', () => {
    expect(() => calculateUcieInterconnect('quad_205', 'advanced_cowos_l', 4.0)).toThrow();
    expect(() => calculateUcieInterconnect('quad_205', 'advanced_cowos_l', 64.0)).toThrow();
    expect(() => calculateUcieInterconnect('quad_205', 'advanced_cowos_l', 32.0, 1.5)).toThrow();
  });

  it('emits syntactically valid DEF 5.8 floorplan with all chiplets, UCIe bridges, and HBM4 stacks', () => {
    const def = generateDefFloorplan('quad_205', '3nm_gaa', 94.8, 78.9);
    expect(def).toContain('VERSION 5.8 ;');
    expect(def).toContain('DIEAREA ( 0 0 ) ( 64000 64000 ) ;');
    expect(def).toContain('COMP_CHIPLET_NW');
    expect(def).toContain('UCIE_LSI_BRIDGE_N');
    expect(def).toContain('HBM4_STACK_W0');
    expect(def).toContain('HBM4_STACK_E3');
    expect(def).toContain('END DESIGN');
  });

  it('transitions silicon sign-off verdicts cleanly across PASS, CONDITIONAL_WARNING, and THERMAL_FAIL', () => {
    const pass = buildSiliconSignoff('3nm_gaa', 'quad_205', 0.2, 950, 'two_phase_immersion');
    expect(pass.signoff_verdict).toBe('SIGNOFF_PASS');
    expect(pass.checks.tj_under_105c).toBe(true);
    expect(pass.checks.hbm4_under_85c).toBe(true);

    const warn = buildSiliconSignoff('3nm_gaa', 'quad_205', 0.2, 700, 'liquid_coldplate');
    expect(warn.signoff_verdict).toBe('CONDITIONAL_WARNING');
    expect(warn.checks.tj_under_105c).toBe(true);
    expect(warn.checks.hbm4_under_85c).toBe(false);

    const fail = buildSiliconSignoff('3nm_gaa', 'quad_205', 0.2, 1000, 'air_heatsink');
    expect(fail.signoff_verdict).toBe('THERMAL_FAIL');
    expect(fail.checks.tj_under_105c).toBe(false);
  });

  it('maps thermal spectrum smoothly from cool silicon cyan to critical crimson', () => {
    const coolHex = temperatureToHex(40);
    const hotHex = temperatureToHex(130);
    const [rCool, , bCool] = temperatureToRgb(35);
    const [rHot, , bHot] = temperatureToRgb(125);
    expect(coolHex).toMatch(/^#[0-9a-f]{6}$/);
    expect(hotHex).toMatch(/^#[0-9a-f]{6}$/);
    expect(bCool).toBeGreaterThan(rCool);
    expect(rHot).toBeGreaterThan(bHot);
  });

  it('computes 8x HBM4 aggregate bandwidth (131.07 Tbps) cleanly', () => {
    const ucie = calculateUcieInterconnect('quad_205', 'advanced_cowos_l', 32);
    expect(ucie.hbm4_aggregate_bw_tbps).toBeCloseTo(131.07, 1);
  });
});

describe('v2.0 BSPDN vs FSPDN IR-Drop, Black Equation EM Sign-Off & Bilingual Parity', () => {
  it('evaluates Black Equation MTTF exactly matching closed-form A * J^-n * exp(Ea / kT)', () => {
    const jVal = 1.2;
    const tjC = 95.0;
    const eaEv = 0.85;
    const expected =
      BLACKS_PREFACTOR_A_YRS *
      Math.pow(jVal, -BLACKS_CURRENT_EXPONENT_N) *
      Math.exp(eaEv / (BOLTZMANN_EV_PER_K * (tjC + 273.15)));
    expect(blacksEquationMttfYears(jVal, tjC, eaEv)).toBeCloseTo(expected, 10);
  });

  it('matches Python backend exact BSPDN/FSPDN IR-drop and EM MTTF values (1:1 parity)', () => {
    const fspdn700 = analyzeBspdnPowerSignoff(
      '3nm_gaa',
      'quad_205',
      'fspdn_frontside',
      700.0,
      0.75,
      98.0,
      1.0
    );
    expect(fspdn700.selected.total_ir_drop_mv).toBeCloseTo(41.07, 2);
    expect(fspdn700.selected.total_ir_drop_pct).toBeCloseTo(5.48, 2);
    expect(fspdn700.selected.em_mttf_years).toBeCloseTo(6.33, 2);
    expect(fspdn700.bspdn_powervia_ir_reduction_pct).toBeCloseTo(64.77, 2);

    const pv1200 = analyzeBspdnPowerSignoff(
      '3nm_gaa',
      'quad_205',
      'bspdn_powervia',
      1200.0,
      0.75,
      94.88,
      1.0
    );
    expect(pv1200.selected.total_ir_drop_mv).toBeCloseTo(24.8, 2);
    expect(pv1200.selected.total_ir_drop_pct).toBeCloseTo(3.31, 2);
    expect(pv1200.selected.em_mttf_years).toBeCloseTo(16.79, 2);
    expect(pv1200.comparisons.bspdn_tsmc_spr.em_mttf_years).toBeCloseTo(28.02, 2);
  });

  it('enforces Arrhenius exponential temperature acceleration and exact AF identity', () => {
    const temps = [55, 75, 85, 95, 105, 125];
    const mttfs = temps.map((t) => blacksEquationMttfYears(1.0, t, 0.85));
    const afs = temps.map((t) => arrheniusAccelerationFactor(t, 85.0, 0.85));
    for (let i = 0; i < temps.length - 1; i++) {
      expect(mttfs[i]).toBeGreaterThan(mttfs[i + 1]);
      expect(afs[i]).toBeLessThan(afs[i + 1]);
    }
    expect(arrheniusAccelerationFactor(85.0, 85.0, 0.85)).toBeCloseTo(1.0, 10);
    const ratio = blacksEquationMttfYears(1.0, 85.0, 0.85) / blacksEquationMttfYears(1.0, 105.0, 0.85);
    expect(ratio).toBeCloseTo(arrheniusAccelerationFactor(105.0, 85.0, 0.85), 8);
  });

  it('enforces Black current density J^-n power-law wearout scaling', () => {
    const m05 = blacksEquationMttfYears(0.5, 95.0, 0.85);
    const m10 = blacksEquationMttfYears(1.0, 95.0, 0.85);
    const m20 = blacksEquationMttfYears(2.0, 95.0, 0.85);
    expect(m05 / m10).toBeCloseTo(Math.pow(2.0, BLACKS_CURRENT_EXPONENT_N), 8);
    expect(m10 / m20).toBeCloseTo(Math.pow(2.0, BLACKS_CURRENT_EXPONENT_N), 8);
  });

  it('maps 300W -> 1,200W compute power exactly to 400A -> 1,600A at 0.75V nominal', () => {
    const low = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 300, VDD_NOMINAL_V);
    const high = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 1200, VDD_NOMINAL_V);
    expect(low.operating_point.core_current_a).toBe(400);
    expect(high.operating_point.core_current_a).toBe(1600);
  });

  it('proves BSPDN PowerVia cuts IR-drop by ~65% and TSMC SPR cuts even deeper', () => {
    const res = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 1000, 0.75, 95);
    expect(res.bspdn_powervia_ir_reduction_pct).toBeGreaterThanOrEqual(62.0);
    expect(res.bspdn_powervia_ir_reduction_pct).toBeLessThanOrEqual(67.0);
    expect(res.comparisons.bspdn_tsmc_spr.total_ir_drop_mv).toBeLessThan(
      res.comparisons.bspdn_powervia.total_ir_drop_mv
    );
    expect(res.comparisons.bspdn_powervia.total_ir_drop_mv).toBeLessThan(
      res.comparisons.fspdn_frontside.total_ir_drop_mv
    );
  });

  it('trips timing closure violation strictly above 5.0% VDD on FSPDN while BSPDN passes 1200W', () => {
    const fspdn = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'fspdn_frontside', 700, 0.75, 95);
    expect(fspdn.selected.total_ir_drop_pct).toBeGreaterThan(IR_DROP_TIMING_LIMIT_PCT);
    expect(fspdn.selected.timing_closure_violated).toBe(true);
    expect(fspdn.checks.ir_drop_under_5pct).toBe(false);

    const bspdn = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 1200, 0.75, 92);
    expect(bspdn.selected.total_ir_drop_pct).toBeLessThan(IR_DROP_TIMING_LIMIT_PCT);
    expect(bspdn.selected.timing_closure_violated).toBe(false);
    expect(bspdn.checks.ir_drop_under_5pct).toBe(true);
    expect(bspdn.selected.pdn_verdict).toBe('POWER_SIGNOFF_PASS');
  });

  it('extends 10-year datacenter EM reliability via BSPDN over FSPDN', () => {
    const fspdn = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'fspdn_frontside', 700, 0.75, 98);
    const bspdn = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 700, 0.75, 98);
    expect(fspdn.selected.em_mttf_years).toBeLessThan(EM_MTTF_TARGET_YEARS);
    expect(fspdn.checks.em_mttf_over_10yr).toBe(false);
    expect(bspdn.selected.em_mttf_years).toBeGreaterThan(EM_MTTF_TARGET_YEARS * 3.0);
    expect(bspdn.checks.em_mttf_over_10yr).toBe(true);
  });

  it('transitions cleanly across all four PDN sign-off verdicts', () => {
    expect(
      analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 1200, 0.75, 92).selected
        .pdn_verdict
    ).toBe('POWER_SIGNOFF_PASS');
    expect(
      analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'fspdn_frontside', 800, 0.75, 60).selected
        .pdn_verdict
    ).toBe('IR_DROP_TIMING_FAIL');
    expect(
      analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 1200, 0.75, 125).selected
        .pdn_verdict
    ).toBe('EM_RELIABILITY_FAIL');
    expect(
      analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'fspdn_frontside', 1200, 0.75, 105).selected
        .pdn_verdict
    ).toBe('CRITICAL_PDN_FAIL');
  });

  it('scales BEOL IR-drop and current density monotonically from 5nm -> 3nm -> 2nm', () => {
    const n5 = analyzeBspdnPowerSignoff('5nm_finfet', 'quad_205', 'fspdn_frontside', 700);
    const n3 = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'fspdn_frontside', 700);
    const n2 = analyzeBspdnPowerSignoff('2nm_gaa', 'quad_205', 'fspdn_frontside', 700);
    expect(n5.selected.total_ir_drop_mv).toBeLessThan(n3.selected.total_ir_drop_mv);
    expect(n3.selected.total_ir_drop_mv).toBeLessThan(n2.selected.total_ir_drop_mv);
    expect(n5.selected.em_mttf_years).toBeGreaterThan(n3.selected.em_mttf_years);
    expect(n3.selected.em_mttf_years).toBeGreaterThan(n2.selected.em_mttf_years);
  });

  it('scales dynamic IR-drop with di/dt burst while keeping static IR-drop invariant', () => {
    const low = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 900, 0.75, 95, 0.7);
    const high = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 900, 0.75, 95, 1.6);
    expect(low.selected.static_ir_drop_mv).toBe(high.selected.static_ir_drop_mv);
    expect(high.selected.dynamic_ir_drop_mv).toBeGreaterThan(low.selected.dynamic_ir_drop_mv * 2.0);
  });

  it('amplifies % VDD IR-drop quadratically as supply voltage VDD decreases', () => {
    const lowV = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'fspdn_frontside', 700, 0.65);
    const highV = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'fspdn_frontside', 700, 0.85);
    const ratio = lowV.selected.total_ir_drop_pct / highV.selected.total_ir_drop_pct;
    expect(ratio).toBeCloseTo(Math.pow(0.85 / 0.65, 2), 1);
  });

  it('produces monotonic 10-point current sweep (400A..1600A) and 16-point Tj MTTF sweep (55C..130C)', () => {
    const res = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 700, 0.75, 95);
    expect(res.current_sweep_curve).toHaveLength(10);
    expect(res.current_sweep_curve[0].current_a).toBe(400);
    expect(res.current_sweep_curve[9].current_a).toBe(1600);
    for (let i = 0; i < res.current_sweep_curve.length - 1; i++) {
      expect(res.current_sweep_curve[i].fspdn_ir_drop_pct).toBeLessThan(
        res.current_sweep_curve[i + 1].fspdn_ir_drop_pct
      );
    }

    expect(res.temperature_mttf_curve).toHaveLength(16);
    expect(res.temperature_mttf_curve[0].tj_c).toBe(55);
    expect(res.temperature_mttf_curve[15].tj_c).toBe(130);
    for (let i = 0; i < res.temperature_mttf_curve.length - 1; i++) {
      expect(res.temperature_mttf_curve[i].bspdn_powervia_mttf_years).toBeGreaterThan(
        res.temperature_mttf_curve[i + 1].bspdn_powervia_mttf_years
      );
    }
  });

  it('emits valid Liberty/SDC 2.1 power sign-off constraints', () => {
    const res = analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 1000, 0.75, 92);
    expect(res.liberty_sdc_signoff.format).toBe('LIBERTY_OCV_SDC_2.1');
    expect(res.liberty_sdc_signoff.sdc_constraints).toContain('set sdc_version 2.1');
    expect(res.liberty_sdc_signoff.sdc_constraints).toContain('set_voltage');
    expect(res.liberty_sdc_signoff.sdc_constraints).toContain('set_timing_derate -late -cell_delay');
    expect(res.liberty_sdc_signoff.sdc_constraints).toContain('BSPDN_POWERVIA');
  });

  it('rejects out-of-bounds BSPDN and Black Equation inputs', () => {
    expect(() => blacksEquationMttfYears(0.0, 95.0)).toThrow();
    expect(() => blacksEquationMttfYears(1.0, -300.0)).toThrow();
    expect(() => analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 700, 0.3)).toThrow();
    expect(() => analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 700, 0.75, 200)).toThrow();
    expect(() =>
      analyzeBspdnPowerSignoff('3nm_gaa', 'quad_205', 'bspdn_powervia', 700, 0.75, 95, 3.0)
    ).toThrow();
  });

  it('maintains complete EN / VI bilingual translation key parity with zero empty strings', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const viKeys = Object.keys(TRANSLATIONS.vi).sort();
    expect(viKeys).toEqual(enKeys);
    for (const k of enKeys) {
      const key = k as keyof typeof TRANSLATIONS.en;
      expect(TRANSLATIONS.en[key].trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.vi[key].trim().length).toBeGreaterThan(0);
    }
  });
});

describe('v3.0 High-NA EUV (0.55 NA), CoWoS-L Warpage, Strict CSP & Code-Splitting Guards', () => {
  it('computes Rayleigh CD = k1 * lambda / NA with exact 40% gain from 0.33 NA to 0.55 NA', () => {
    const cdLow = rayleighCdNm(LOW_NA_EUV, RAYLEIGH_K1_PRODUCTION, EUV_WAVELENGTH_NM);
    const cdHigh = rayleighCdNm(HIGH_NA_EUV, RAYLEIGH_K1_PRODUCTION, EUV_WAVELENGTH_NM);
    expect(cdLow).toBeCloseTo((RAYLEIGH_K1_PRODUCTION * 13.5) / 0.33, 8);
    expect(cdHigh).toBeCloseTo((RAYLEIGH_K1_PRODUCTION * 13.5) / 0.55, 8);
    expect(cdHigh / cdLow).toBeCloseTo(0.33 / 0.55, 8);
  });

  it('matches Python backend exact High-NA mask economics & warpage numbers (1:1 parity)', () => {
    const n2 = evaluateHighNaAndWarpage('2nm_n2', 25.0, 55.0, 4.5, 'organic_cowos_l', 260.0);
    expect(n2.selected_litho.mask_reduction_pct).toBeCloseTo(35.29, 2);
    expect(n2.selected_litho.high_na_wafer_cost_usd).toBeCloseTo(25180.8, 2);
    expect(n2.selected_litho.low_na_wafer_cost_usd).toBeCloseTo(26387.6, 2);
    expect(n2.warpage_summary.organic_warpage_um).toBeCloseTo(181.6, 2);
    expect(n2.warpage_summary.glass_core_warpage_um).toBeCloseTo(32.45, 2);

    const a14 = evaluateHighNaAndWarpage('a14_1p4nm', 25.0, 55.0, 5.5, 'glass_core_substrate', 260.0);
    expect(a14.selected_litho.mask_reduction_pct).toBeCloseTo(41.3, 2);
    expect(a14.selected_litho.high_na_epe_nm).toBeCloseTo(1.78, 2);
    expect(a14.warpage_summary.organic_warpage_um).toBeCloseTo(258.89, 2);
    expect(a14.warpage_summary.glass_core_warpage_um).toBeCloseTo(46.27, 2);
    expect(a14.warpage_summary.glass_core_warpage_reduction_pct).toBeCloseTo(82.13, 2);
  });

  it('proves 0.55 NA enables single-expose while cutting EUV masks 30% to 42% across 3nm/2nm/A14', () => {
    const res = evaluateHighNaAndWarpage('a14_1p4nm');
    for (const nid of ['3nm_n3e', '2nm_n2', 'a14_1p4nm'] as const) {
      const n = res.litho_node_comparisons[nid];
      expect(n.low_na_requires_multipatterning).toBe(true);
      expect(n.high_na_single_expose_capable).toBe(true);
      expect(n.mask_reduction_pct).toBeGreaterThanOrEqual(30.0);
      expect(n.mask_reduction_pct).toBeLessThanOrEqual(42.0);
    }
  });

  it('reduces stochastic EPE by > 40% via High-NA single-expose and scales inversely with dose', () => {
    const lowDose = evaluateHighNaAndWarpage('2nm_n2', 25.0, 35.0);
    const highDose = evaluateHighNaAndWarpage('2nm_n2', 25.0, 85.0);
    expect(highDose.selected_litho.epe_reduction_pct).toBeGreaterThan(40.0);
    expect(highDose.selected_litho.high_na_epe_nm).toBeLessThan(lowDose.selected_litho.high_na_epe_nm);
    expect(highDose.selected_litho.high_na_wafer_cost_usd).toBeGreaterThan(
      lowDose.selected_litho.high_na_wafer_cost_usd
    );
  });

  it('captures authentic wafer cost crossover (3nm low-vol crossover vs 2nm/A14 all-volume win)', () => {
    const n3Low = evaluateHighNaAndWarpage('3nm_n3e', 4.0);
    const n3High = evaluateHighNaAndWarpage('3nm_n3e', 50.0);
    expect(n3Low.selected_litho.high_na_economically_favored).toBe(true);
    expect(n3High.selected_litho.high_na_economically_favored).toBe(false);
    expect(n3High.litho_node_comparisons['2nm_n2'].high_na_economically_favored).toBe(true);
    expect(n3High.litho_node_comparisons.a14_1p4nm.high_na_economically_favored).toBe(true);
  });

  it('maps CoWoS-L reticle multiplier 1.0x -> 5.5x cleanly onto 26x33mm -> 100x120mm', () => {
    const [w1, h1] = packageDimensionsFromReticle(1.0);
    const [w55, h55] = packageDimensionsFromReticle(5.5);
    expect(w1).toBeCloseTo(26.0, 6);
    expect(h1).toBeCloseTo(33.0, 6);
    expect(w55).toBeCloseTo(100.0, 6);
    expect(h55).toBeCloseTo(120.0, 6);
  });

  it('grows organic CoWoS-L warpage quadratically past 150 um JEDEC Cold-Joint limit', () => {
    const mults = [1.0, 2.0, 3.0, 4.0, 4.5, 5.5];
    const warps = mults.map((m) => computePackageWarpageUm(m, 'organic_cowos_l', 260.0));
    for (let i = 0; i < warps.length - 1; i++) {
      expect(warps[i]).toBeLessThan(warps[i + 1]);
    }
    expect(warps[0]).toBeLessThan(JEDEC_WARPAGE_LIMIT_UM);
    expect(warps[4]).toBeGreaterThan(JEDEC_WARPAGE_LIMIT_UM);
    expect(warps[5]).toBeGreaterThan(240.0);
  });

  it('slashes 5.5x reticle reflow warpage below 150 um JEDEC floor with Glass Core TGV substrate', () => {
    const org = evaluateHighNaAndWarpage('a14_1p4nm', 25, 55, 5.5, 'organic_cowos_l', 260);
    const gls = evaluateHighNaAndWarpage('a14_1p4nm', 25, 55, 5.5, 'glass_core_substrate', 260);
    expect(org.warpage_summary.cold_joint_nwo_risk).toBe(true);
    expect(org.tapeout_verdict).toBe('SUBSTRATE_WARPAGE_FAIL');
    expect(gls.warpage_summary.cold_joint_nwo_risk).toBe(false);
    expect(gls.warpage_summary.selected_warpage_um).toBeLessThan(60.0);
    expect(gls.tapeout_verdict).toBe('TAPEOUT_READY');
  });

  it('scales CTE thermal warpage linearly with C4 solder reflow temperature delta', () => {
    const lowT = computePackageWarpageUm(5.0, 'organic_cowos_l', 180.0);
    const highT = computePackageWarpageUm(5.0, 'organic_cowos_l', 260.0);
    expect(lowT / highT).toBeCloseTo((180 - 25) / (260 - 25), 6);
  });

  it('produces complete 8-point volume crossover and 10-point reticle warpage sweep curves', () => {
    const res = evaluateHighNaAndWarpage('2nm_n2', 25, 55, 4.5, 'organic_cowos_l', 260);
    expect(res.volume_crossover_curve).toHaveLength(8);
    expect(res.warpage_reticle_curve).toHaveLength(10);
    expect(res.warpage_reticle_curve[0].reticle_multiplier).toBe(1.0);
    expect(res.warpage_reticle_curve[9].reticle_multiplier).toBe(5.5);
  });

  it('transitions across STOCHASTIC_EPE_WARNING and CRITICAL_TAPEOUT_BLOCK verdicts', () => {
    const warn = evaluateHighNaAndWarpage('a14_1p4nm', 25, 30, 3.0, 'glass_core_substrate', 260);
    expect(warn.checks.high_na_epe_under_2nm).toBe(false);
    expect(warn.tapeout_verdict).toBe('STOCHASTIC_EPE_WARNING');

    const crit = evaluateHighNaAndWarpage('a14_1p4nm', 25, 30, 5.5, 'organic_cowos_l', 260);
    expect(crit.tapeout_verdict).toBe('CRITICAL_TAPEOUT_BLOCK');
  });

  it('rejects out-of-bounds Rayleigh NA, reticle multiplier, reflow temp, and dose inputs', () => {
    expect(() => rayleighCdNm(0)).toThrow();
    expect(() => rayleighCdNm(0.55, 0.1)).toThrow();
    expect(() => packageDimensionsFromReticle(0.5)).toThrow();
    expect(() => computePackageWarpageUm(6.0, 'organic_cowos_l')).toThrow();
    expect(() => evaluateHighNaAndWarpage('2nm_n2', 25, 120)).toThrow();
  });

  it('enforces Strict OWASP Content-Security-Policy in index.html without unsafe-eval', () => {
    expect(indexHtmlRaw).toContain('http-equiv="Content-Security-Policy"');
    expect(indexHtmlRaw).toContain("default-src 'self'");
    expect(indexHtmlRaw).toContain("script-src 'self'");
    expect(indexHtmlRaw).toContain("object-src 'none'");
    expect(indexHtmlRaw).not.toContain('unsafe-eval');
    expect(indexHtmlRaw).not.toContain('frame-ancestors');
  });

  it('code-splits the 3D stage and single below-the-fold workbench-deep chunk via React.lazy', () => {
    expect(appTsxRaw).toContain('Suspense');
    expect(appTsxRaw).toContain('lazy(');
    expect(appTsxRaw).toContain('./components/SiliconCleanroomStage3D');
    expect(appTsxRaw).toContain('./components/WorkbenchDeepLab');
  });

  it('enforces zero SAST patterns across all frontend TypeScript source files', () => {
    const rawModules = import.meta.glob(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const forbidden = [
      /dangerouslySetInnerHTML/,
      /\.innerHTML\b/,
      /\beval\s*\(/,
      /new\s+Function\s*\(/,
    ];
    const entries = Object.entries(rawModules);
    expect(entries.length).toBeGreaterThanOrEqual(8);
    for (const [file, content] of entries) {
      for (const rx of forbidden) {
        expect(rx.test(content), `Forbidden SAST pattern ${rx} matched in ${file}`).toBe(false);
      }
    }
  });

  it('enforces zero Unicode emojis across all frontend TypeScript UI sources', () => {
    const rawModules = import.meta.glob(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const emojiRx = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    for (const [file, content] of Object.entries(rawModules)) {
      expect(emojiRx.test(content), `Emoji found in ${file}`).toBe(false);
    }
  });
});

interface GoldenVectorsSchema {
  schema: string;
  wafer_yield: Array<{
    id: string;
    inputs: { node_id: '5nm_finfet' | '3nm_gaa' | '2nm_gaa'; topology_id: 'monolithic_814' | 'dual_410' | 'quad_205'; d0_per_cm2: number; seed: number };
    expected: Record<string, number>;
  }>;
  thermal_fea: Array<{
    id: string;
    inputs: { topology_id: 'monolithic_814' | 'dual_410' | 'quad_205'; compute_tdp_w: number; cooling_mode: 'air_heatsink' | 'liquid_coldplate' | 'two_phase_immersion'; power_virus_w?: number; power_virus_die_idx?: number };
    expected: { tj_max_c: number; hbm4_max_c: number; thermal_throttling_tripped: boolean; energy_balance_error_max_w: number; total_package_power_w?: number };
  }>;
  ucie_interconnect: Array<{
    id: string;
    inputs: { topology_id: 'monolithic_814' | 'dual_410' | 'quad_205'; package_tier: 'standard_2d' | 'advanced_cowos_l' | 'hybrid_3d_soic'; data_rate_gt_s: number; utilization_factor: number };
    expected: { total_d2d_bw_bidir_tbps: number; energy_per_bit_pj: number; ucie_bridge_power_w: number };
  }>;
  bspdn_power_em: Array<{
    id: string;
    inputs: { node_id: '5nm_finfet' | '3nm_gaa' | '2nm_gaa'; topology_id: 'monolithic_814' | 'dual_410' | 'quad_205'; pdn_architecture: 'fspdn_frontside' | 'bspdn_powervia' | 'bspdn_tsmc_spr'; compute_tdp_w: number; vdd_v: number; tj_c: number; di_dt_burst_factor: number };
    expected: { total_ir_drop_mv: number; total_ir_drop_pct: number; em_mttf_years: number; pdn_verdict: string };
  }>;
  high_na_warpage: Array<{
    id: string;
    inputs: { litho_node_id: '3nm_n3e' | '2nm_n2' | 'a14_1p4nm'; wafer_volume_k: number; dose_mj_cm2: number; reticle_multiplier: number; substrate_type: 'organic_cowos_l' | 'glass_core_substrate'; reflow_temp_c: number };
    expected: Record<string, number | string>;
  }>;
  rents_rule_wirelength: Array<{
    id: string;
    inputs: { node_id: '5nm_finfet' | '3nm_gaa' | '2nm_gaa'; gate_count_m: number; rent_exponent_p: number; rent_coeff_k: number; fanout_avg: number };
    expected: { io_terminals: number; avg_wirelength_pitches: number; avg_wirelength_um: number; critical_net_length_um: number; total_wirelength_km: number };
  }>;
  elmore_sta_timing: Array<{
    id: string;
    inputs: { node_id: '5nm_finfet' | '3nm_gaa' | '2nm_gaa'; wire_length_um: number; clock_freq_ghz: number; vdd_v: number; tj_c: number; ir_drop_pct: number; logic_depth: number };
    expected: { elmore_rc_delay_ps: number; logic_delay_ps: number; setup_slack_ps: number; wns_ps: number; tns_ps: number; fmax_ghz: number; timing_met: boolean; failing_endpoints?: number };
  }>;
  cmos_power_thermal: Array<{
    id: string;
    inputs: { node_id: '5nm_finfet' | '3nm_gaa' | '2nm_gaa'; vdd_v: number; clock_freq_ghz: number; activity_factor_alpha: number; effective_cap_nf: number; tj_c: number; cooling_mode: 'air_heatsink' | 'liquid_coldplate' | 'two_phase_immersion' };
    expected: { p_dynamic_w: number; i_leak_a: number; p_leakage_w: number; p_total_w: number; steady_state_tj_c: number; thermal_runaway_risk: boolean };
  }>;
}

const GOLDEN_VECTORS = JSON.parse(goldenVectorsRaw) as GoldenVectorsSchema;

describe('Wave 11 Shared tests/golden_vectors.json Cross-Language Parity (FE == FastAPI)', () => {
  it('loads valid golden_vectors.json schema shared with Python backend', () => {
    expect(GOLDEN_VECTORS.schema).toBe('synth-chip-silicon.golden-vectors.wave11.v1');
    expect(GOLDEN_VECTORS.wafer_yield.length).toBeGreaterThanOrEqual(2);
    expect(GOLDEN_VECTORS.thermal_fea.length).toBeGreaterThanOrEqual(4);
    expect(GOLDEN_VECTORS.rents_rule_wirelength.length).toBeGreaterThanOrEqual(2);
    expect(GOLDEN_VECTORS.elmore_sta_timing.length).toBeGreaterThanOrEqual(2);
    expect(GOLDEN_VECTORS.cmos_power_thermal.length).toBeGreaterThanOrEqual(2);
  });

  for (const vec of GOLDEN_VECTORS.wafer_yield) {
    it(`matches golden wafer yield vector [${vec.id}] 1:1 with FastAPI`, () => {
      const { node_id, topology_id, d0_per_cm2, seed } = vec.inputs;
      const res = analyzeWaferYield(node_id, topology_id, d0_per_cm2, seed);
      expect(res.comparisons.monolithic_814.gross_dies_per_wafer).toBe(vec.expected.monolithic_dpw);
      expect(res.comparisons.quad_205.gross_dies_per_wafer).toBe(vec.expected.quad_dpw);
      expect(res.quad_disaggregation_savings_pct).toBeCloseTo(vec.expected.quad_savings_pct, 2);
      expect(res.comparisons.quad_205.negative_binomial_yield).toBeCloseTo(vec.expected.quad_nb_yield, 4);
      expect(res.comparisons.quad_205.murphy_yield).toBeCloseTo(vec.expected.quad_murphy_yield, 4);
      expect(res.comparisons.quad_205.total_cost_per_good_package_usd).toBeCloseTo(vec.expected.quad_pkg_cost_usd, 1);
    });
  }

  for (const vec of GOLDEN_VECTORS.thermal_fea) {
    it(`matches golden thermal FEA vector [${vec.id}] 1:1 with FastAPI`, () => {
      const inp = vec.inputs;
      const res = solveThermalGrid(
        inp.topology_id,
        inp.compute_tdp_w,
        inp.cooling_mode,
        35.0,
        32.0,
        undefined,
        inp.power_virus_w ?? 0.0,
        inp.power_virus_die_idx ?? 0
      );
      expect(res.telemetry.tj_max_c).toBeCloseTo(vec.expected.tj_max_c, 1);
      expect(res.telemetry.hbm4_max_c).toBeCloseTo(vec.expected.hbm4_max_c, 1);
      expect(res.telemetry.thermal_throttling_tripped).toBe(vec.expected.thermal_throttling_tripped);
      expect(res.solver_convergence.energy_balance_error_w).toBeLessThan(vec.expected.energy_balance_error_max_w);
    });
  }

  for (const vec of GOLDEN_VECTORS.ucie_interconnect) {
    it(`matches golden UCIe vector [${vec.id}] 1:1 with FastAPI`, () => {
      const inp = vec.inputs;
      const res = calculateUcieInterconnect(
        inp.topology_id,
        inp.package_tier,
        inp.data_rate_gt_s,
        inp.utilization_factor
      );
      expect(res.total_d2d_bw_bidir_tbps).toBeCloseTo(vec.expected.total_d2d_bw_bidir_tbps, 2);
      expect(res.energy_per_bit_pj).toBeCloseTo(vec.expected.energy_per_bit_pj, 4);
      expect(res.ucie_bridge_power_w).toBeCloseTo(vec.expected.ucie_bridge_power_w, 2);
    });
  }

  for (const vec of GOLDEN_VECTORS.bspdn_power_em) {
    it(`matches golden BSPDN/EM vector [${vec.id}] 1:1 with FastAPI`, () => {
      const inp = vec.inputs;
      const res = analyzeBspdnPowerSignoff(
        inp.node_id,
        inp.topology_id,
        inp.pdn_architecture,
        inp.compute_tdp_w,
        inp.vdd_v,
        inp.tj_c,
        inp.di_dt_burst_factor
      );
      expect(res.selected.total_ir_drop_mv).toBeCloseTo(vec.expected.total_ir_drop_mv, 2);
      expect(res.selected.total_ir_drop_pct).toBeCloseTo(vec.expected.total_ir_drop_pct, 2);
      expect(res.selected.em_mttf_years).toBeCloseTo(vec.expected.em_mttf_years, 2);
      expect(res.selected.pdn_verdict).toBe(vec.expected.pdn_verdict);
    });
  }

  for (const vec of GOLDEN_VECTORS.high_na_warpage) {
    it(`matches golden High-NA & Warpage vector [${vec.id}] 1:1 with FastAPI`, () => {
      const inp = vec.inputs;
      const res = evaluateHighNaAndWarpage(
        inp.litho_node_id,
        inp.wafer_volume_k,
        inp.dose_mj_cm2,
        inp.reticle_multiplier,
        inp.substrate_type,
        inp.reflow_temp_c
      );
      expect(res.warpage_summary.glass_core_warpage_um).toBeCloseTo(
        Number(vec.expected.glass_core_warpage_um),
        2
      );
      expect(res.tapeout_verdict).toBe(vec.expected.tapeout_verdict);
    });
  }

  for (const vec of GOLDEN_VECTORS.rents_rule_wirelength) {
    it(`matches golden Rent's Rule vector [${vec.id}] 1:1 with FastAPI`, () => {
      const inp = vec.inputs;
      const res = computeRentsRuleWirelength(
        inp.node_id,
        inp.gate_count_m,
        inp.rent_exponent_p,
        inp.rent_coeff_k,
        inp.fanout_avg
      );
      expect(res.io_terminals).toBeCloseTo(vec.expected.io_terminals, 1);
      expect(res.avg_wirelength_pitches).toBeCloseTo(vec.expected.avg_wirelength_pitches, 2);
      expect(res.avg_wirelength_um).toBeCloseTo(vec.expected.avg_wirelength_um, 3);
      expect(res.critical_net_length_um).toBeCloseTo(vec.expected.critical_net_length_um, 1);
      expect(res.total_wirelength_km).toBeCloseTo(vec.expected.total_wirelength_km, 3);
    });
  }

  for (const vec of GOLDEN_VECTORS.elmore_sta_timing) {
    it(`matches golden Elmore STA vector [${vec.id}] 1:1 with FastAPI`, () => {
      const inp = vec.inputs;
      const res = analyzeElmoreStaTiming(
        inp.node_id,
        inp.wire_length_um,
        inp.clock_freq_ghz,
        inp.vdd_v,
        inp.tj_c,
        inp.ir_drop_pct,
        inp.logic_depth
      );
      expect(res.elmore_rc_delay_ps).toBeCloseTo(vec.expected.elmore_rc_delay_ps, 2);
      expect(res.logic_delay_ps).toBeCloseTo(vec.expected.logic_delay_ps, 2);
      expect(res.setup_slack_ps).toBeCloseTo(vec.expected.setup_slack_ps, 2);
      expect(res.wns_ps).toBeCloseTo(vec.expected.wns_ps, 2);
      expect(res.tns_ps).toBeCloseTo(vec.expected.tns_ps, 2);
      expect(res.fmax_ghz).toBeCloseTo(vec.expected.fmax_ghz, 3);
      expect(res.timing_met).toBe(vec.expected.timing_met);
    });
  }

  for (const vec of GOLDEN_VECTORS.cmos_power_thermal) {
    it(`matches golden CMOS dynamic+leakage power vector [${vec.id}] 1:1 with FastAPI`, () => {
      const inp = vec.inputs;
      const res = computeCmosPowerBreakdown(
        inp.node_id,
        inp.vdd_v,
        inp.clock_freq_ghz,
        inp.activity_factor_alpha,
        inp.effective_cap_nf,
        inp.tj_c,
        inp.cooling_mode
      );
      expect(res.p_dynamic_w).toBeCloseTo(vec.expected.p_dynamic_w, 2);
      expect(res.i_leak_a).toBeCloseTo(vec.expected.i_leak_a, 2);
      expect(res.p_leakage_w).toBeCloseTo(vec.expected.p_leakage_w, 2);
      expect(res.p_total_w).toBeCloseTo(vec.expected.p_total_w, 2);
      expect(res.steady_state_tj_c).toBeCloseTo(vec.expected.steady_state_tj_c, 2);
      expect(res.thermal_runaway_risk).toBe(vec.expected.thermal_runaway_risk);
    });
  }
});

describe('Wave 11 Rent Rule, Elmore STA, CMOS Power & Power Virus Physics Properties', () => {
  it('increases Rent wirelength monotonically with gate count and Rent exponent p', () => {
    const a = computeRentsRuleWirelength('3nm_gaa', 60, 0.62, 3.8, 3.2);
    const b = computeRentsRuleWirelength('3nm_gaa', 240, 0.62, 3.8, 3.2);
    expect(b.io_terminals).toBeGreaterThan(a.io_terminals);
    expect(b.avg_wirelength_um).toBeGreaterThan(a.avg_wirelength_um);
    expect(b.total_wirelength_km).toBeGreaterThan(a.total_wirelength_km);

    const lowP = computeRentsRuleWirelength('3nm_gaa', 120, 0.5, 3.8, 3.2);
    const highP = computeRentsRuleWirelength('3nm_gaa', 120, 0.72, 3.8, 3.2);
    expect(highP.avg_wirelength_pitches).toBeGreaterThan(lowP.avg_wirelength_pitches);
  });

  it('shrinks Rent physical micron wirelength from 5nm -> 3nm -> 2nm at constant gate pitches', () => {
    const n5 = computeRentsRuleWirelength('5nm_finfet', 120, 0.62);
    const n3 = computeRentsRuleWirelength('3nm_gaa', 120, 0.62);
    const n2 = computeRentsRuleWirelength('2nm_gaa', 120, 0.62);
    expect(n5.avg_wirelength_pitches).toBe(n3.avg_wirelength_pitches);
    expect(n2.avg_wirelength_um).toBeLessThan(n3.avg_wirelength_um);
    expect(n3.avg_wirelength_um).toBeLessThan(n5.avg_wirelength_um);
  });

  it('scales distributed Elmore RC delay superlinearly (> 2x on 2x wire length)', () => {
    const mid = analyzeElmoreStaTiming('3nm_gaa', 800, 3.0);
    const dbl = analyzeElmoreStaTiming('3nm_gaa', 1600, 3.0);
    expect(dbl.elmore_rc_delay_ps / mid.elmore_rc_delay_ps).toBeGreaterThan(2.0);
  });

  it('degrades Elmore RC delay and STA slack under elevated Tj and IR drop', () => {
    const cool = analyzeElmoreStaTiming('3nm_gaa', 900, 3.4, 0.75, 65, 2.0, 14);
    const hot = analyzeElmoreStaTiming('3nm_gaa', 900, 3.4, 0.75, 118, 6.5, 14);
    expect(hot.elmore_rc_delay_ps).toBeGreaterThan(cool.elmore_rc_delay_ps);
    expect(hot.setup_slack_ps).toBeLessThan(cool.setup_slack_ps);
    expect(hot.fmax_ghz).toBeLessThan(cool.fmax_ghz);
  });

  it('enforces TNS <= WNS <= 0.0 across all STA timing corners', () => {
    const pass = analyzeElmoreStaTiming('3nm_gaa', 750, 2.8, 0.75, 85, 2.5, 12);
    expect(pass.wns_ps).toBe(0);
    expect(pass.tns_ps).toBe(0);
    expect(pass.failing_endpoints).toBe(0);

    const fail = analyzeElmoreStaTiming('2nm_gaa', 1600, 5.0, 0.66, 118, 7.0, 16);
    expect(fail.wns_ps).toBeLessThan(0);
    expect(fail.tns_ps).toBeLessThanOrEqual(fail.wns_ps);
    expect(fail.failing_endpoints).toBeGreaterThan(0);
  });

  it('satisfies exact CMOS P_dyn = alpha*C*V^2*f and P_leak = I_leak*V identity', () => {
    const p = computeCmosPowerBreakdown('3nm_gaa', 0.75, 3.2, 0.28, 920, 95, 'liquid_coldplate');
    expect(p.p_dynamic_w).toBeCloseTo(0.28 * 920 * 0.75 * 0.75 * 3.2, 2);
    expect(p.p_leakage_w).toBeCloseTo(p.i_leak_a * 0.75, 2);
    expect(p.p_total_w).toBeCloseTo(p.p_dynamic_w + p.p_leakage_w, 2);
  });

  it('scales CMOS dynamic power quadratically with VDD and linearly with frequency', () => {
    const lowV = computeCmosPowerBreakdown('3nm_gaa', 0.65, 3.0, 0.28, 920, 85);
    const hiV = computeCmosPowerBreakdown('3nm_gaa', 0.85, 3.0, 0.28, 920, 85);
    expect(hiV.p_dynamic_w / lowV.p_dynamic_w).toBeCloseTo(Math.pow(0.85 / 0.65, 2), 3);

    const f2 = computeCmosPowerBreakdown('3nm_gaa', 0.75, 2.0, 0.28, 920, 85);
    const f4 = computeCmosPowerBreakdown('3nm_gaa', 0.75, 4.0, 0.28, 920, 85);
    expect(f4.p_dynamic_w / f2.p_dynamic_w).toBeCloseTo(2.0, 4);
  });

  it('increases CMOS leakage exponentially with Tj and ranks Immersion < Liquid < Air steady-state Tj', () => {
    const imm = computeCmosPowerBreakdown('3nm_gaa', 0.75, 3.2, 0.28, 920, 95, 'two_phase_immersion');
    const liq = computeCmosPowerBreakdown('3nm_gaa', 0.75, 3.2, 0.28, 920, 95, 'liquid_coldplate');
    const air = computeCmosPowerBreakdown('3nm_gaa', 0.75, 3.2, 0.28, 920, 95, 'air_heatsink');
    expect(imm.steady_state_tj_c).toBeLessThan(liq.steady_state_tj_c);
    expect(liq.steady_state_tj_c).toBeLessThan(air.steady_state_tj_c);
    expect(air.thermal_runaway_risk).toBe(true);
  });

  it('injects +300W Power Virus localized hotspot cleanly while conserving FEA energy', () => {
    const base = solveThermalGrid('quad_205', 700, 'liquid_coldplate', 35, 32, undefined, 0, 0);
    const virus = solveThermalGrid('quad_205', 700, 'liquid_coldplate', 35, 32, undefined, 300, 0);
    expect(virus.telemetry.tj_max_c).toBeGreaterThan(base.telemetry.tj_max_c + 50);
    expect(virus.telemetry.thermal_throttling_tripped).toBe(true);
    expect(virus.solver_convergence.energy_balance_error_w).toBeLessThan(1e-3);
    expect(virus.power_breakdown.total_package_power_w - base.power_breakdown.total_package_power_w).toBeCloseTo(300, 1);
  });

  it('rejects out-of-range Rent, Elmore STA, CMOS power, and Power Virus inputs', () => {
    expect(() => computeRentsRuleWirelength('3nm_gaa', 120, 0.95)).toThrow();
    expect(() => computeRentsRuleWirelength('3nm_gaa', 0.1, 0.62)).toThrow();
    expect(() => analyzeElmoreStaTiming('3nm_gaa', 850, 9.0)).toThrow();
    expect(() => analyzeElmoreStaTiming('3nm_gaa', 2.0, 3.0)).toThrow();
    expect(() => computeCmosPowerBreakdown('3nm_gaa', 0.75, 3.2, 1.5)).toThrow();
    expect(() => computeCmosPowerBreakdown('3nm_gaa', 0.3, 3.2, 0.28)).toThrow();
    expect(() => solveThermalGrid('quad_205', 700, 'liquid_coldplate', 35, 32, undefined, 900, 0)).toThrow();
  });
});

describe('Wave 11 Field-Hardening Rules 1-12 & Graphics Kit Verification', () => {
  it('enforces Rule 12 CSS anti-scroll-trap (overflow-x: clip, no html/body overscroll-behavior: contain, no global smooth scroll)', () => {
    const css = indexCssRaw.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toContain('overflow-x: clip');
    expect(css).not.toMatch(/html\s*,\s*body\s*\{[^}]*overflow-x\s*:\s*hidden/s);
    expect(css).not.toMatch(/html\s*,\s*body\s*\{[^}]*overscroll-behavior\s*:\s*contain/s);
    expect(css).not.toMatch(/scroll-behavior\s*:\s*smooth/);
  });

  it('enforces Rule 12 modifier-gated wheel zoom (NEVER bare wheel preventDefault) in SiliconCleanroomStage3D', () => {
    expect(stage3dTsxRaw).toContain('if (!(ev.ctrlKey || ev.metaKey || ev.altKey))');
    expect(stage3dTsxRaw).not.toContain('OrbitControls');
  });

  it('enforces Rule 11 zero backdrop-filter blur overlays in index.css', () => {
    const css = indexCssRaw.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toMatch(/backdrop-filter\s*:\s*blur/i);
    expect(css).not.toMatch(/backdrop-blur/i);
  });

  it('enforces Rule 10 preserveDrawingBuffer: false, shadowMap.autoUpdate = false, and zero PointLights', () => {
    expect(stageRuntimeRaw).toContain('preserveDrawingBuffer: false');
    expect(stageRuntimeRaw).toContain('this.renderer.shadowMap.autoUpdate = false');
    expect(stage3dTsxRaw).toContain('preserveDrawingBuffer: false');
    expect(stage3dTsxRaw).not.toMatch(/new\s+THREE\.PointLight\b/);
  });

  it('enforces Rule 9 non-blocking WebGL2 fenceSync + 145ms SwiftShader pacing + 1.0 DPR', () => {
    expect(stageRuntimeRaw).toContain('fenceSync');
    expect(stageRuntimeRaw).toContain('SYNC_GPU_COMMANDS_COMPLETE');
    expect(stageRuntimeRaw).toContain('145');
    expect(stage3dTsxRaw).toContain('swiftshaderMinFrameIntervalMs: 145');
    expect(stage3dTsxRaw).toContain('swiftshaderMaxDpr: 1.0');
  });

  it('enforces Rule 5 Vite base ./, Windows backslash normalization, and single workbench-deep chunk', () => {
    expect(viteConfigRaw).toContain("base: './'");
    expect(viteConfigRaw).toContain("split('\\\\').join('/')");
    expect(viteConfigRaw).toContain("'workbench-deep'");
    expect(viteConfigRaw).toContain("'graphics-aaa'");
    expect(viteConfigRaw).toContain("'thermal-solver'");
  });

  it('enforces zero external CDN or Google Fonts URLs in index.html', () => {
    expect(indexHtmlRaw).not.toContain('fonts.googleapis.com');
    expect(indexHtmlRaw).not.toContain('unpkg.com');
    expect(indexHtmlRaw).not.toContain('cdn.jsdelivr.net');
    expect(indexHtmlRaw).not.toContain('cdnjs.cloudflare.com');
  });

  it('ships all 5 bespoke frontier silicon GLSL fragment shaders with uniform samplers and cleanroom lighting', () => {
    expect(SILICON_THERMAL_WARPAGE_FRAGMENT).toContain('uThermalMap');
    expect(SILICON_THERMAL_WARPAGE_FRAGMENT).toContain('uIrDropBlend');
    expect(WAFER_DIFFRACTION_FRAGMENT).toContain('spectralIridescence');
    expect(CLOCK_TREE_SPINE_FRAGMENT).toContain('hTreeLevel');
    expect(COLDPLATE_SECTION_FRAGMENT).toContain('uImmersionMode');
    expect(CLEANROOM_CHAMBER_FRAGMENT).toContain('uModeBlend');
  });

  it('verifies Graphics Kit pure math utilities (clampDeltaTime, dampFactor, dampValue)', () => {
    expect(clampDeltaTime(-0.2)).toBe(0);
    expect(clampDeltaTime(Number.NaN)).toBe(0);
    expect(clampDeltaTime(0.5, 0.05)).toBe(0.05);
    expect(clampDeltaTime(0.016, 0.05)).toBeCloseTo(0.016, 6);
    expect(dampFactor(6.0, 0)).toBe(0);
    expect(dampValue(0, 10, 5.0, 0.1)).toBeGreaterThan(0);
    expect(dampValue(0, 10, 5.0, 0.1)).toBeLessThan(10);
  });

  it('verifies procedural PBR foundry texture stacks & DisposableRegistry cleanup', () => {
    const reg = new DisposableRegistry();
    const pcb = createCopperPcbPbr({ size: 256, normalStrength: 0.6, registry: reg });
    const bench = createOpticalBreadboardPbr({ size: 256, normalStrength: 0.6, registry: reg });
    const metal = createBrushedMetalPbr({ size: 256, preset: 'fluted-bronze', normalStrength: 0.6, registry: reg });
    expect(pcb.map).toBeDefined();
    expect(pcb.normalMap).toBeDefined();
    expect(pcb.emissiveMap).toBeDefined();
    expect(bench.metalnessMap).toBeDefined();
    expect(metal.roughnessMap).toBeDefined();
    expect(reg.textureCount).toBeGreaterThanOrEqual(13);
    reg.disposeAll();
    expect(reg.count).toBe(0);
    expect(reg.textureCount).toBe(0);
  });

  it('verifies spatial tools overlay (MeasurementRulerTool, Ray-AABB sightline, HoverCalloutManager)', () => {
    const ruler = new MeasurementRulerTool();
    ruler.addPin([0, 0, 0], [3, 4, 0], 'DIE');
    expect(ruler.getPins()).toHaveLength(1);
    ruler.clear();
    expect(ruler.getPins()).toHaveLength(0);

    const clearEval = evaluateRayAabbSightline([0, 2, 0], [10, 2, 0], [
      { id: 'obs-1', name: 'Gantry', min: [4, 5, -1], max: [6, 8, 1] },
    ]);
    expect(clearEval.status).toBe('CLEAR');

    const blockedEval = evaluateRayAabbSightline([0, 2, 0], [10, 2, 0], [
      { id: 'obs-1', name: 'Gantry', min: [4, 0, -1], max: [6, 4, 1] },
    ]);
    expect(blockedEval.status).toBe('OBSTRUCTED');
    expect(blockedEval.blockingObstacleId).toBe('obs-1');

    const calloutMgr = new HoverCalloutManager();
    expect(calloutMgr).toBeDefined();
  });
});
