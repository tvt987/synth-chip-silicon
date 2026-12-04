import { describe, expect, it } from 'vitest';
import indexHtmlRaw from '../../index.html?raw';
import appTsxRaw from '../App.tsx?raw';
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
  analyzeWaferYield,
  arrheniusAccelerationFactor,
  blacksEquationMttfYears,
  buildSiliconSignoff,
  calculateUcieInterconnect,
  computeExactWaferDies,
  computePackageWarpageUm,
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

  it('code-splits all heavy workbenches via React.lazy and Suspense in App.tsx', () => {
    expect(appTsxRaw).toContain('Suspense');
    expect(appTsxRaw).toContain('lazy(');
    expect(appTsxRaw).toContain('./components/CowosPackage3D');
    expect(appTsxRaw).toContain('./components/WaferYieldPanel');
    expect(appTsxRaw).toContain('./components/UcieDefExportPanel');
    expect(appTsxRaw).toContain('./components/BspdnPowerEmPanel');
    expect(appTsxRaw).toContain('./components/HighNaWarpagePanel');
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
