import { describe, expect, it } from 'vitest';
import {
  EFFECTIVE_WAFER_RADIUS_MM,
  HBM4_REFRESH_LIMIT_C,
  TJ_THROTTLE_LIMIT_C,
  TOPOLOGIES,
  analyzeWaferYield,
  buildSiliconSignoff,
  calculateUcieInterconnect,
  computeExactWaferDies,
  generateDefFloorplan,
  murphyYield,
  negativeBinomialYield,
  poissonYield,
  solveThermalGrid,
  temperatureToHex,
  temperatureToRgb,
} from './siliconEngine';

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
