/**
 * Exact TypeScript Browser Twin for Synth-Chip-Silicon EDA Physics Engine.
 * Maintains 1:1 deterministic mathematical parity with services/silicon-eda-python/app/silicon_physics.py.
 */

export type ProcessNodeId = '5nm_finfet' | '3nm_gaa' | '2nm_gaa';
export type TopologyId = 'monolithic_814' | 'dual_410' | 'quad_205';
export type CoolingModeId = 'air_heatsink' | 'liquid_coldplate' | 'two_phase_immersion';
export type UciePackageTierId = 'standard_2d' | 'advanced_cowos_l' | 'hybrid_3d_soic';
export type PdnArchitectureId = 'fspdn_frontside' | 'bspdn_powervia' | 'bspdn_tsmc_spr';
export type LithoNodeId = '3nm_n3e' | '2nm_n2' | 'a14_1p4nm';
export type SubstrateTypeId = 'organic_cowos_l' | 'glass_core_substrate';
export type TapeoutVerdict =
  | 'TAPEOUT_READY'
  | 'SUBSTRATE_WARPAGE_FAIL'
  | 'STOCHASTIC_EPE_WARNING'
  | 'CRITICAL_TAPEOUT_BLOCK';
export type PdnVerdict =
  | 'POWER_SIGNOFF_PASS'
  | 'IR_DROP_TIMING_FAIL'
  | 'EM_RELIABILITY_FAIL'
  | 'CRITICAL_PDN_FAIL';
export type CellZone = 'COMPUTE' | 'HBM4' | 'UCIE_BRIDGE' | 'INTERPOSER' | 'SUBSTRATE';
export type SignoffVerdict = 'SIGNOFF_PASS' | 'CONDITIONAL_WARNING' | 'THERMAL_FAIL';

export const WAFER_DIAMETER_MM = 300.0;
export const WAFER_RADIUS_MM = WAFER_DIAMETER_MM / 2.0;
export const EDGE_EXCLUSION_MM = 3.0;
export const EFFECTIVE_WAFER_RADIUS_MM = WAFER_RADIUS_MM - EDGE_EXCLUSION_MM; // 147.0 mm
export const SCRIBE_LANE_MM = 0.08; // 80 microns

export const THERMAL_GRID_SIZE = 16;
export const PACKAGE_SIZE_MM = 64.0;
export const CELL_SIZE_MM = PACKAGE_SIZE_MM / THERMAL_GRID_SIZE; // 4.0 mm
export const TJ_THROTTLE_LIMIT_C = 105.0;
export const HBM4_REFRESH_LIMIT_C = 85.0;
export const HBM4_STACK_COUNT = 8;
export const DEFAULT_HBM4_POWER_PER_STACK_W = 35.0;

export const VDD_NOMINAL_V = 0.75;
export const IR_DROP_TIMING_LIMIT_PCT = 5.0;
export const EM_MTTF_TARGET_YEARS = 10.0;
export const EM_CURRENT_DENSITY_LIMIT_MA_CM2 = 1.25;
export const BOLTZMANN_EV_PER_K = 8.617333262e-5;
export const BLACKS_CURRENT_EXPONENT_N = 1.8;
export const BLACKS_PREFACTOR_A_YRS = 2.4e-11;
export const EM_REFERENCE_TEMP_C = 85.0;

export const EUV_WAVELENGTH_NM = 13.5;
export const LOW_NA_EUV = 0.33;
export const HIGH_NA_EUV = 0.55;
export const RAYLEIGH_K1_PRODUCTION = 0.32;
export const RAYLEIGH_K1_LIMIT = 0.25;
export const EUV_MASK_NRE_USD = 285000.0;
export const SILICON_CTE_PPM_C = 2.6;
export const REFLOW_STRESS_FREE_TEMP_C = 25.0;
export const DEFAULT_REFLOW_TEMP_C = 260.0;
export const JEDEC_WARPAGE_LIMIT_UM = 150.0;
export const WARPAGE_PLATE_COEFF = 5.6e-6;
export const ORGANIC_REFERENCE_MODULUS_GPA = 24.0;

export interface ProcessNodeSpec {
  node_id: ProcessNodeId;
  label: string;
  wafer_cost_usd: number;
  default_d0: number;
  clustering_alpha: number;
  transistor_density_mtr_mm2: number;
  logic_power_scale: number;
}

export interface TopologySpec {
  topology_id: TopologyId;
  label: string;
  die_count: number;
  die_width_mm: number;
  die_height_mm: number;
  single_die_area_mm2: number;
  total_silicon_area_mm2: number;
  packaging_cost_usd: number;
  assembly_yield: number;
  ucie_shoreline_mm: number;
  ucie_bridge_count: number;
}

export interface CoolingModeSpec {
  cooling_id: CoolingModeId;
  label: string;
  short_label: string;
  r_th_c_per_w: number;
  ambient_temp_c: number;
  lateral_conductance_w_per_k: number;
}

export interface UcieTierSpec {
  tier_id: UciePackageTierId;
  label: string;
  bump_pitch_um: number;
  lanes_per_mm_unidir: number;
  energy_pj_at_32gts: number;
  latency_ns: number;
  routing_layers: number;
  max_shoreline_budget_mm: number;
}

export interface PdnArchitectureSpec {
  pdn_id: PdnArchitectureId;
  label: string;
  short_label: string;
  r_static_uohm_3nm: number;
  r_dynamic_uohm_3nm: number;
  m1_m2_eff_area_cm2_3nm: number;
  activation_energy_ev: number;
  metal_routing_freed_pct: number;
  wafer_backside_cost_adder_pct: number;
}

export interface LithoNodeSpec {
  litho_node_id: LithoNodeId;
  label: string;
  short_label: string;
  target_metal_pitch_nm: number;
  low_na_euv_masks: number;
  high_na_euv_masks: number;
  low_na_base_epe_nm: number;
  high_na_base_epe_nm: number;
  low_na_base_wafer_cost_usd: number;
  high_na_tool_adder_usd: number;
  process_step_cost_per_mask_usd: number;
}

export interface SubstrateSpec {
  substrate_id: SubstrateTypeId;
  label: string;
  short_label: string;
  effective_cte_ppm_c: number;
  youngs_modulus_gpa: number;
  core_thickness_mm: number;
  cost_adder_pct: number;
}

export const PROCESS_NODES: Record<ProcessNodeId, ProcessNodeSpec> = {
  '5nm_finfet': {
    node_id: '5nm_finfet',
    label: '5nm FinFET (N5)',
    wafer_cost_usd: 16500.0,
    default_d0: 0.08,
    clustering_alpha: 2.8,
    transistor_density_mtr_mm2: 138.2,
    logic_power_scale: 1.18,
  },
  '3nm_gaa': {
    node_id: '3nm_gaa',
    label: '3nm GAA (N3E)',
    wafer_cost_usd: 20500.0,
    default_d0: 0.14,
    clustering_alpha: 2.5,
    transistor_density_mtr_mm2: 215.6,
    logic_power_scale: 1.0,
  },
  '2nm_gaa': {
    node_id: '2nm_gaa',
    label: '2nm GAA (N2 Nanosheet)',
    wafer_cost_usd: 26000.0,
    default_d0: 0.24,
    clustering_alpha: 2.2,
    transistor_density_mtr_mm2: 313.0,
    logic_power_scale: 0.88,
  },
};

export const TOPOLOGIES: Record<TopologyId, TopologySpec> = {
  monolithic_814: {
    topology_id: 'monolithic_814',
    label: 'MONOLITHIC 814mm2',
    die_count: 1,
    die_width_mm: 25.0,
    die_height_mm: 32.56,
    single_die_area_mm2: 814.0,
    total_silicon_area_mm2: 814.0,
    packaging_cost_usd: 220.0,
    assembly_yield: 0.985,
    ucie_shoreline_mm: 0.0,
    ucie_bridge_count: 0,
  },
  dual_410: {
    topology_id: 'dual_410',
    label: '2x CHIPLETS',
    die_count: 2,
    die_width_mm: 20.0,
    die_height_mm: 20.5,
    single_die_area_mm2: 410.0,
    total_silicon_area_mm2: 820.0,
    packaging_cost_usd: 250.0,
    assembly_yield: 0.98,
    ucie_shoreline_mm: 18.0,
    ucie_bridge_count: 1,
  },
  quad_205: {
    topology_id: 'quad_205',
    label: '4x CHIPLETS',
    die_count: 4,
    die_width_mm: 12.5,
    die_height_mm: 16.4,
    single_die_area_mm2: 205.0,
    total_silicon_area_mm2: 820.0,
    packaging_cost_usd: 265.0,
    assembly_yield: 0.975,
    ucie_shoreline_mm: 52.0,
    ucie_bridge_count: 4,
  },
};

export const COOLING_MODES: Record<CoolingModeId, CoolingModeSpec> = {
  air_heatsink: {
    cooling_id: 'air_heatsink',
    label: 'Air Heat-Sink (0.22 C/W)',
    short_label: 'AIR 0.22 C/W',
    r_th_c_per_w: 0.22,
    ambient_temp_c: 25.0,
    lateral_conductance_w_per_k: 0.72,
  },
  liquid_coldplate: {
    cooling_id: 'liquid_coldplate',
    label: 'Direct-to-Chip Liquid Coldplate (0.065 C/W)',
    short_label: 'LIQUID 0.065 C/W',
    r_th_c_per_w: 0.065,
    ambient_temp_c: 25.0,
    lateral_conductance_w_per_k: 0.92,
  },
  two_phase_immersion: {
    cooling_id: 'two_phase_immersion',
    label: 'Two-Phase Immersion Cooling (0.038 C/W)',
    short_label: 'IMMERSION 0.038 C/W',
    r_th_c_per_w: 0.038,
    ambient_temp_c: 25.0,
    lateral_conductance_w_per_k: 1.1,
  },
};

export const UCIE_TIERS: Record<UciePackageTierId, UcieTierSpec> = {
  standard_2d: {
    tier_id: 'standard_2d',
    label: 'UCIe-S Standard 2D Organic (100um)',
    bump_pitch_um: 100.0,
    lanes_per_mm_unidir: 8.75,
    energy_pj_at_32gts: 0.82,
    latency_ns: 4.2,
    routing_layers: 12,
    max_shoreline_budget_mm: 68.0,
  },
  advanced_cowos_l: {
    tier_id: 'advanced_cowos_l',
    label: 'UCIe-A 2.5D CoWoS-L LSI Bridge (25um)',
    bump_pitch_um: 25.0,
    lanes_per_mm_unidir: 41.15,
    energy_pj_at_32gts: 0.34,
    latency_ns: 1.7,
    routing_layers: 6,
    max_shoreline_budget_mm: 76.0,
  },
  hybrid_3d_soic: {
    tier_id: 'hybrid_3d_soic',
    label: 'UCIe-3D Hybrid Bonding SoIC-X (9um)',
    bump_pitch_um: 9.0,
    lanes_per_mm_unidir: 118.5,
    energy_pj_at_32gts: 0.12,
    latency_ns: 0.75,
    routing_layers: 4,
    max_shoreline_budget_mm: 92.0,
  },
};

export const PDN_ARCHITECTURES: Record<PdnArchitectureId, PdnArchitectureSpec> = {
  fspdn_frontside: {
    pdn_id: 'fspdn_frontside',
    label: 'Frontside PDN (M1-M15 BEOL)',
    short_label: 'FSPDN (M1-M15)',
    r_static_uohm_3nm: 28.0,
    r_dynamic_uohm_3nm: 16.0,
    m1_m2_eff_area_cm2_3nm: 8.0e-4,
    activation_energy_ev: 0.85,
    metal_routing_freed_pct: 0.0,
    wafer_backside_cost_adder_pct: 0.0,
  },
  bspdn_powervia: {
    pdn_id: 'bspdn_powervia',
    label: 'BSPDN Intel PowerVia (Backside BM0-BM3 + nTSV)',
    short_label: 'BSPDN POWERVIA',
    r_static_uohm_3nm: 9.5,
    r_dynamic_uohm_3nm: 6.0,
    m1_m2_eff_area_cm2_3nm: 2.08e-3,
    activation_energy_ev: 0.85,
    metal_routing_freed_pct: 18.0,
    wafer_backside_cost_adder_pct: 4.5,
  },
  bspdn_tsmc_spr: {
    pdn_id: 'bspdn_tsmc_spr',
    label: 'BSPDN TSMC Super Power Rail (A16 Direct Backside)',
    short_label: 'TSMC SUPER RAIL',
    r_static_uohm_3nm: 8.4,
    r_dynamic_uohm_3nm: 5.4,
    m1_m2_eff_area_cm2_3nm: 2.32e-3,
    activation_energy_ev: 0.86,
    metal_routing_freed_pct: 22.0,
    wafer_backside_cost_adder_pct: 6.2,
  },
};

const NODE_PDN_SCALING: Record<ProcessNodeId, [number, number]> = {
  '5nm_finfet': [0.9, 1.12],
  '3nm_gaa': [1.0, 1.0],
  '2nm_gaa': [1.14, 0.88],
};

const TOPOLOGY_PDN_SCALING: Record<TopologyId, number> = {
  monolithic_814: 1.06,
  dual_410: 1.02,
  quad_205: 1.0,
};

export const LITHO_NODES: Record<LithoNodeId, LithoNodeSpec> = {
  '3nm_n3e': {
    litho_node_id: '3nm_n3e',
    label: '3nm GAA (N3E)',
    short_label: '3nm (N3E)',
    target_metal_pitch_nm: 23.0,
    low_na_euv_masks: 25,
    high_na_euv_masks: 17,
    low_na_base_epe_nm: 2.65,
    high_na_base_epe_nm: 1.55,
    low_na_base_wafer_cost_usd: 20500.0,
    high_na_tool_adder_usd: 2450.0,
    process_step_cost_per_mask_usd: 260.0,
  },
  '2nm_n2': {
    litho_node_id: '2nm_n2',
    label: '2nm GAA (N2 Nanosheet)',
    short_label: '2nm (N2)',
    target_metal_pitch_nm: 20.0,
    low_na_euv_masks: 34,
    high_na_euv_masks: 22,
    low_na_base_epe_nm: 3.15,
    high_na_base_epe_nm: 1.62,
    low_na_base_wafer_cost_usd: 26000.0,
    high_na_tool_adder_usd: 2350.0,
    process_step_cost_per_mask_usd: 285.0,
  },
  a14_1p4nm: {
    litho_node_id: 'a14_1p4nm',
    label: 'A14 (1.4nm Nanosheet)',
    short_label: 'A14 (1.4nm)',
    target_metal_pitch_nm: 16.5,
    low_na_euv_masks: 46,
    high_na_euv_masks: 27,
    low_na_base_epe_nm: 3.95,
    high_na_base_epe_nm: 1.78,
    low_na_base_wafer_cost_usd: 32500.0,
    high_na_tool_adder_usd: 2250.0,
    process_step_cost_per_mask_usd: 315.0,
  },
};

export const SUBSTRATE_SPECS: Record<SubstrateTypeId, SubstrateSpec> = {
  organic_cowos_l: {
    substrate_id: 'organic_cowos_l',
    label: 'CoWoS-L Organic ABF Substrate (CTE 15.5 ppm/C)',
    short_label: 'ORGANIC COWOS-L',
    effective_cte_ppm_c: 15.5,
    youngs_modulus_gpa: 24.0,
    core_thickness_mm: 1.6,
    cost_adder_pct: 0.0,
  },
  glass_core_substrate: {
    substrate_id: 'glass_core_substrate',
    label: 'Glass Core TGV Substrate (CTE 5.8 ppm/C eff)',
    short_label: 'GLASS CORE TGV',
    effective_cte_ppm_c: 5.8,
    youngs_modulus_gpa: 72.0,
    core_thickness_mm: 1.4,
    cost_adder_pct: 14.5,
  },
};

export interface TopologyEconomics {
  topology_id: TopologyId;
  label: string;
  die_count: number;
  die_width_mm: number;
  die_height_mm: number;
  single_die_area_mm2: number;
  total_silicon_area_mm2: number;
  gross_dies_per_wafer: number;
  reticle_phase_offset: [number, number];
  wafer_area_utilization_pct: number;
  negative_binomial_yield: number;
  murphy_yield: number;
  poisson_yield: number;
  expected_good_dies_per_wafer: number;
  good_packages_per_wafer: number;
  cost_per_good_die_usd: number;
  compute_silicon_cost_per_package_usd: number;
  packaging_cost_usd: number;
  assembly_yield: number;
  total_cost_per_good_package_usd: number;
  transistor_count_billions: number;
  cost_reduction_vs_monolithic_pct: number;
}

export interface WaferDieCell {
  id: number;
  cx_mm: number;
  cy_mm: number;
  status: 'good' | 'defective';
  defect_hits: number;
}

export interface D0SweepPoint {
  d0_per_cm2: number;
  monolithic_cost_usd: number;
  dual_chiplet_cost_usd: number;
  quad_chiplet_cost_usd: number;
  quad_savings_pct: number;
  monolithic_yield_pct: number;
  quad_yield_pct: number;
}

export interface WaferYieldAnalysis {
  wafer_spec: {
    diameter_mm: number;
    edge_exclusion_mm: number;
    effective_radius_mm: number;
    scribe_lane_um: number;
  };
  process_node: {
    node_id: ProcessNodeId;
    label: string;
    wafer_cost_usd: number;
    clustering_alpha: number;
    transistor_density_mtr_mm2: number;
    d0_per_cm2: number;
  };
  selected: TopologyEconomics;
  comparisons: Record<TopologyId, TopologyEconomics>;
  quad_disaggregation_savings_pct: number;
  wafer_map: {
    die_width_mm: number;
    die_height_mm: number;
    total_dies: number;
    simulated_good_dies: number;
    simulated_defective_dies: number;
    simulated_yield_pct: number;
    defect_count: number;
    defects: Array<{ x_mm: number; y_mm: number }>;
    dies: WaferDieCell[];
  };
  d0_sweep_curve: D0SweepPoint[];
}

export interface UcieInterconnectResult {
  topology_id: TopologyId;
  package_tier: UciePackageTierId;
  package_tier_label: string;
  bump_pitch_um: number;
  data_rate_gt_s: number;
  utilization_factor: number;
  ucie_bridge_count: number;
  active_shoreline_mm: number;
  shoreline_bw_unidir_tbps_per_mm: number;
  shoreline_bw_bidir_tbps_per_mm: number;
  total_d2d_bw_unidir_tbps: number;
  total_d2d_bw_bidir_tbps: number;
  energy_per_bit_pj: number;
  ucie_bridge_power_w: number;
  ucie_phy_area_mm2: number;
  ucie_area_overhead_pct: number;
  power_density_w_per_mm2: number;
  die_to_die_latency_ns: number;
  interposer_routing_layers: number;
  interposer_routing_utilization_pct: number;
  hbm4_aggregate_bw_tbps: number;
}

export interface Hbm4StackTelemetry {
  id: string;
  side: 'W' | 'E';
  max_temp_c: number;
  avg_temp_c: number;
  refresh_2x_triggered: boolean;
}

export interface CoolingComparisonRow {
  cooling_mode: CoolingModeId;
  label: string;
  r_th_c_per_w: number;
  tj_max_c: number;
  hbm4_max_c: number;
  throttling_tripped: boolean;
  hbm4_refresh_penalty: boolean;
}

export interface ThermalGridResult {
  topology_id: TopologyId;
  cooling_mode: CoolingModeId;
  cooling_label: string;
  r_th_c_per_w: number;
  ambient_temp_c: number;
  grid_size: number;
  package_size_mm: number;
  cell_size_mm: number;
  power_breakdown: {
    compute_tdp_w: number;
    hbm4_total_w: number;
    ucie_bridges_w: number;
    total_package_power_w: number;
    compute_power_density_w_cm2: number;
  };
  telemetry: {
    tj_max_c: number;
    tj_avg_compute_c: number;
    package_avg_c: number;
    package_min_c: number;
    hotspot_cell: [number, number];
    thermal_limit_c: number;
    thermal_margin_c: number;
    thermal_throttling_tripped: boolean;
    hbm4_max_c: number;
    hbm4_refresh_limit_c: number;
    hbm4_margin_c: number;
    hbm4_refresh_penalty_active: boolean;
    hbm4_refresh_rate_multiplier: number;
    hbm4_bandwidth_derating_pct: number;
    ucie_bridge_max_c: number;
  };
  solver_convergence: {
    method: string;
    iterations: number;
    max_residual_c: number;
    energy_balance_error_w: number;
  };
  temperature_grid_c: number[][];
  power_grid_w: number[][];
  zone_grid: CellZone[][];
  hbm4_stacks: Hbm4StackTelemetry[];
  cooling_comparison: CoolingComparisonRow[];
}

export interface SiliconSignoffReport {
  signoff_verdict: SignoffVerdict;
  recommendation: string;
  checks: {
    tj_under_105c: boolean;
    hbm4_under_85c: boolean;
    energy_conserved: boolean;
    ucie_routing_within_budget: boolean;
  };
  wafer_summary: TopologyEconomics;
  quad_disaggregation_savings_pct: number;
  thermal_summary: ThermalGridResult['telemetry'];
  power_breakdown: ThermalGridResult['power_breakdown'];
  ucie_summary: UcieInterconnectResult;
  def_floorplan: string;
}

function roundTo(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

class DeterministicLCG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  nextFloat(): number {
    this.state = (Math.imul(1664525, this.state) + 1013904223) >>> 0;
    return this.state / 4294967296.0;
  }
}

export function negativeBinomialYield(
  dieAreaMm2: number,
  d0PerCm2: number,
  alpha: number
): number {
  if (d0PerCm2 <= 0.0 || dieAreaMm2 <= 0.0) {
    return 1.0;
  }
  const areaCm2 = dieAreaMm2 / 100.0;
  return Math.pow(1.0 + (d0PerCm2 * areaCm2) / alpha, -alpha);
}

export function murphyYield(dieAreaMm2: number, d0PerCm2: number): number {
  if (d0PerCm2 <= 0.0 || dieAreaMm2 <= 0.0) {
    return 1.0;
  }
  const x = d0PerCm2 * (dieAreaMm2 / 100.0);
  if (x < 1e-9) {
    return 1.0;
  }
  const ratio = (1.0 - Math.exp(-x)) / x;
  return ratio * ratio;
}

export function poissonYield(dieAreaMm2: number, d0PerCm2: number): number {
  if (d0PerCm2 <= 0.0 || dieAreaMm2 <= 0.0) {
    return 1.0;
  }
  return Math.exp(-d0PerCm2 * (dieAreaMm2 / 100.0));
}

function allCornersInsideWafer(
  cx: number,
  cy: number,
  widthMm: number,
  heightMm: number,
  rEff: number
): boolean {
  const hw = widthMm / 2.0;
  const hh = heightMm / 2.0;
  const r2 = rEff * rEff + 1e-9;
  for (const sx of [-1.0, 1.0]) {
    for (const sy of [-1.0, 1.0]) {
      const x = cx + sx * hw;
      const y = cy + sy * hh;
      if (x * x + y * y > r2) {
        return false;
      }
    }
  }
  return true;
}

export function computeExactWaferDies(
  dieWidthMm: number,
  dieHeightMm: number,
  waferDiameterMm = WAFER_DIAMETER_MM,
  edgeExclusionMm = EDGE_EXCLUSION_MM,
  scribeLaneMm = SCRIBE_LANE_MM
): { coords: Array<[number, number]>; offset: [number, number] } {
  const rEff = waferDiameterMm / 2.0 - edgeExclusionMm;
  const pitchX = dieWidthMm + scribeLaneMm;
  const pitchY = dieHeightMm + scribeLaneMm;
  const nx = Math.ceil(rEff / pitchX) + 1;
  const ny = Math.ceil(rEff / pitchY) + 1;

  let bestCoords: Array<[number, number]> = [];
  let bestOffset: [number, number] = [0.0, 0.0];

  const offsets: Array<[number, number]> = [
    [0.0, 0.0],
    [0.5, 0.0],
    [0.0, 0.5],
    [0.5, 0.5],
  ];

  for (const [ox, oy] of offsets) {
    const coords: Array<[number, number]> = [];
    for (let iy = -ny; iy <= ny; iy++) {
      const cy = (iy + oy) * pitchY;
      for (let ix = -nx; ix <= nx; ix++) {
        const cx = (ix + ox) * pitchX;
        if (allCornersInsideWafer(cx, cy, dieWidthMm, dieHeightMm, rEff)) {
          coords.push([roundTo(cx, 3), roundTo(cy, 3)]);
        }
      }
    }
    if (coords.length > bestCoords.length) {
      bestCoords = coords;
      bestOffset = [ox, oy];
    }
  }

  return { coords: bestCoords, offset: bestOffset };
}

function generateClusteredDefects(
  d0PerCm2: number,
  alpha: number,
  rEff: number,
  seed: number
): Array<[number, number]> {
  const usableAreaCm2 = Math.PI * Math.pow(rEff / 10.0, 2);
  const defectCount = Math.max(0, Math.round(d0PerCm2 * usableAreaCm2));
  if (defectCount === 0) {
    return [];
  }

  const rng = new DeterministicLCG(seed);
  const clusterCount = Math.max(3, Math.round(alpha * 2.4));
  const clusters: Array<[number, number]> = [];
  for (let i = 0; i < clusterCount; i++) {
    const angle = rng.nextFloat() * 2.0 * Math.PI;
    const radius = rEff * 0.82 * Math.sqrt(rng.nextFloat());
    clusters.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
  }

  const defects: Array<[number, number]> = [];
  const rLimit = rEff * 0.985;
  for (let idx = 0; idx < defectCount; idx++) {
    let x: number;
    let y: number;
    if (rng.nextFloat() < 0.45) {
      const [cx, cy] = clusters[idx % clusterCount];
      const u1 = Math.max(1e-7, rng.nextFloat());
      const u2 = rng.nextFloat();
      const mag = Math.sqrt(-2.0 * Math.log(u1)) * 22.0;
      const theta = 2.0 * Math.PI * u2;
      x = cx + mag * Math.cos(theta);
      y = cy + mag * Math.sin(theta);
      const dist = Math.hypot(x, y);
      if (dist > rLimit) {
        const scale = rLimit / dist;
        x *= scale;
        y *= scale;
      }
    } else {
      const angle = rng.nextFloat() * 2.0 * Math.PI;
      const radius = rLimit * Math.sqrt(rng.nextFloat());
      x = radius * Math.cos(angle);
      y = radius * Math.sin(angle);
    }
    defects.push([roundTo(x, 2), roundTo(y, 2)]);
  }
  return defects;
}

export function evaluateTopologyEconomics(
  node: ProcessNodeSpec,
  topology: TopologySpec,
  d0PerCm2: number
): TopologyEconomics {
  const { coords, offset } = computeExactWaferDies(topology.die_width_mm, topology.die_height_mm);
  const dpw = coords.length;
  const areaMm2 = topology.single_die_area_mm2;

  const yNb = negativeBinomialYield(areaMm2, d0PerCm2, node.clustering_alpha);
  const yMurphy = murphyYield(areaMm2, d0PerCm2);
  const yPoisson = poissonYield(areaMm2, d0PerCm2);

  const expectedGoodDies = dpw * yNb;
  const goodPackagesPerWafer = expectedGoodDies / topology.die_count;
  const costPerGoodDieUsd = node.wafer_cost_usd / Math.max(expectedGoodDies, 1e-6);
  const computeSiliconCostPerPkgUsd = node.wafer_cost_usd / Math.max(goodPackagesPerWafer, 1e-6);
  const totalCostPerGoodPkgUsd =
    (computeSiliconCostPerPkgUsd + topology.packaging_cost_usd) / topology.assembly_yield;

  const usableWaferAreaMm2 = Math.PI * EFFECTIVE_WAFER_RADIUS_MM * EFFECTIVE_WAFER_RADIUS_MM;
  const waferAreaUtilizationPct = ((dpw * areaMm2) / usableWaferAreaMm2) * 100.0;
  const transistorCountBillions =
    (topology.total_silicon_area_mm2 * node.transistor_density_mtr_mm2) / 1000.0;

  return {
    topology_id: topology.topology_id,
    label: topology.label,
    die_count: topology.die_count,
    die_width_mm: topology.die_width_mm,
    die_height_mm: topology.die_height_mm,
    single_die_area_mm2: areaMm2,
    total_silicon_area_mm2: topology.total_silicon_area_mm2,
    gross_dies_per_wafer: dpw,
    reticle_phase_offset: offset,
    wafer_area_utilization_pct: roundTo(waferAreaUtilizationPct, 2),
    negative_binomial_yield: roundTo(yNb, 5),
    murphy_yield: roundTo(yMurphy, 5),
    poisson_yield: roundTo(yPoisson, 5),
    expected_good_dies_per_wafer: roundTo(expectedGoodDies, 2),
    good_packages_per_wafer: roundTo(goodPackagesPerWafer, 2),
    cost_per_good_die_usd: roundTo(costPerGoodDieUsd, 2),
    compute_silicon_cost_per_package_usd: roundTo(computeSiliconCostPerPkgUsd, 2),
    packaging_cost_usd: topology.packaging_cost_usd,
    assembly_yield: topology.assembly_yield,
    total_cost_per_good_package_usd: roundTo(totalCostPerGoodPkgUsd, 2),
    transistor_count_billions: roundTo(transistorCountBillions, 1),
    cost_reduction_vs_monolithic_pct: 0.0,
  };
}

export function analyzeWaferYield(
  nodeId: ProcessNodeId = '3nm_gaa',
  topologyId: TopologyId = 'quad_205',
  d0PerCm2 = 0.2,
  seed = 42031337
): WaferYieldAnalysis {
  if (d0PerCm2 < 0.0 || d0PerCm2 > 1.0) {
    throw new Error('Defect density d0PerCm2 must be within [0.0, 1.0]');
  }

  const node = PROCESS_NODES[nodeId];
  const selectedTopo = TOPOLOGIES[topologyId];

  const comparisons: Record<TopologyId, TopologyEconomics> = {
    monolithic_814: evaluateTopologyEconomics(node, TOPOLOGIES.monolithic_814, d0PerCm2),
    dual_410: evaluateTopologyEconomics(node, TOPOLOGIES.dual_410, d0PerCm2),
    quad_205: evaluateTopologyEconomics(node, TOPOLOGIES.quad_205, d0PerCm2),
  };

  const monoCost = comparisons.monolithic_814.total_cost_per_good_package_usd;
  for (const tid of ['monolithic_814', 'dual_410', 'quad_205'] as TopologyId[]) {
    const pkgCost = comparisons[tid].total_cost_per_good_package_usd;
    const savingsPct = monoCost > 0 ? ((monoCost - pkgCost) / monoCost) * 100.0 : 0.0;
    comparisons[tid].cost_reduction_vs_monolithic_pct = roundTo(savingsPct, 2);
  }

  const { coords } = computeExactWaferDies(selectedTopo.die_width_mm, selectedTopo.die_height_mm);
  const defects = generateClusteredDefects(
    d0PerCm2,
    node.clustering_alpha,
    EFFECTIVE_WAFER_RADIUS_MM,
    seed
  );

  const hw = selectedTopo.die_width_mm / 2.0;
  const hh = selectedTopo.die_height_mm / 2.0;
  let simulatedGood = 0;
  const diesPayload: WaferDieCell[] = coords.map(([cx, cy], idx) => {
    let hitCount = 0;
    for (const [dx, dy] of defects) {
      if (cx - hw <= dx && dx <= cx + hw && cy - hh <= dy && dy <= cy + hh) {
        hitCount += 1;
      }
    }
    const isGood = hitCount === 0;
    if (isGood) {
      simulatedGood += 1;
    }
    return {
      id: idx,
      cx_mm: cx,
      cy_mm: cy,
      status: isGood ? 'good' : 'defective',
      defect_hits: hitCount,
    };
  });

  const sweepCurve: D0SweepPoint[] = [];
  for (let step = 0; step < 9; step++) {
    const d0Pt = roundTo(0.05 + step * 0.05, 2);
    const mEcon = evaluateTopologyEconomics(node, TOPOLOGIES.monolithic_814, d0Pt);
    const dEcon = evaluateTopologyEconomics(node, TOPOLOGIES.dual_410, d0Pt);
    const qEcon = evaluateTopologyEconomics(node, TOPOLOGIES.quad_205, d0Pt);
    const mUsd = mEcon.total_cost_per_good_package_usd;
    const qUsd = qEcon.total_cost_per_good_package_usd;
    sweepCurve.push({
      d0_per_cm2: d0Pt,
      monolithic_cost_usd: mUsd,
      dual_chiplet_cost_usd: dEcon.total_cost_per_good_package_usd,
      quad_chiplet_cost_usd: qUsd,
      quad_savings_pct: roundTo(((mUsd - qUsd) / mUsd) * 100.0, 2),
      monolithic_yield_pct: roundTo(mEcon.negative_binomial_yield * 100.0, 2),
      quad_yield_pct: roundTo(qEcon.negative_binomial_yield * 100.0, 2),
    });
  }

  return {
    wafer_spec: {
      diameter_mm: WAFER_DIAMETER_MM,
      edge_exclusion_mm: EDGE_EXCLUSION_MM,
      effective_radius_mm: EFFECTIVE_WAFER_RADIUS_MM,
      scribe_lane_um: Math.round(SCRIBE_LANE_MM * 1000),
    },
    process_node: {
      node_id: node.node_id,
      label: node.label,
      wafer_cost_usd: node.wafer_cost_usd,
      clustering_alpha: node.clustering_alpha,
      transistor_density_mtr_mm2: node.transistor_density_mtr_mm2,
      d0_per_cm2: d0PerCm2,
    },
    selected: comparisons[topologyId],
    comparisons,
    quad_disaggregation_savings_pct: comparisons.quad_205.cost_reduction_vs_monolithic_pct,
    wafer_map: {
      die_width_mm: selectedTopo.die_width_mm,
      die_height_mm: selectedTopo.die_height_mm,
      total_dies: diesPayload.length,
      simulated_good_dies: simulatedGood,
      simulated_defective_dies: diesPayload.length - simulatedGood,
      simulated_yield_pct: roundTo((simulatedGood / Math.max(diesPayload.length, 1)) * 100.0, 2),
      defect_count: defects.length,
      defects: defects.map(([x, y]) => ({ x_mm: x, y_mm: y })),
      dies: diesPayload,
    },
    d0_sweep_curve: sweepCurve,
  };
}

export function calculateUcieInterconnect(
  topologyId: TopologyId = 'quad_205',
  packageTier: UciePackageTierId = 'advanced_cowos_l',
  dataRateGtS = 32.0,
  utilizationFactor = 0.75
): UcieInterconnectResult {
  if (dataRateGtS < 8.0 || dataRateGtS > 32.0) {
    throw new Error('UCIe 2.0 dataRateGtS must be within [8.0, 32.0] GT/s');
  }
  if (utilizationFactor < 0.1 || utilizationFactor > 1.0) {
    throw new Error('utilizationFactor must be within [0.1, 1.0]');
  }

  const topo = TOPOLOGIES[topologyId];
  const tier = UCIE_TIERS[packageTier];

  const shorelineUnidirTbpsMm = (tier.lanes_per_mm_unidir * dataRateGtS) / 1000.0;
  const shorelineBidirTbpsMm = shorelineUnidirTbpsMm * 2.0;

  const rateScale = 0.62 + 0.38 * Math.pow(dataRateGtS / 32.0, 0.75);
  const energyPerBitPj = tier.energy_pj_at_32gts * rateScale;

  const totalD2dBwUnidirTbps = shorelineUnidirTbpsMm * topo.ucie_shoreline_mm;
  const totalD2dBwBidirTbps = shorelineBidirTbpsMm * topo.ucie_shoreline_mm;
  const ucieBridgePowerW = totalD2dBwBidirTbps * utilizationFactor * energyPerBitPj;

  const uciePhyAreaMm2 = topo.ucie_shoreline_mm * 1.3;
  const areaOverheadPct = (uciePhyAreaMm2 / topo.total_silicon_area_mm2) * 100.0;
  const hbm4AggregateBwTbps = HBM4_STACK_COUNT * 16.384;
  const routingUtilizationPct = Math.min(
    100.0,
    (topo.ucie_shoreline_mm / tier.max_shoreline_budget_mm) * 100.0
  );
  const powerDensityWPerMm2 = uciePhyAreaMm2 > 0 ? ucieBridgePowerW / uciePhyAreaMm2 : 0.0;

  return {
    topology_id: topo.topology_id,
    package_tier: tier.tier_id,
    package_tier_label: tier.label,
    bump_pitch_um: tier.bump_pitch_um,
    data_rate_gt_s: dataRateGtS,
    utilization_factor: utilizationFactor,
    ucie_bridge_count: topo.ucie_bridge_count,
    active_shoreline_mm: topo.ucie_shoreline_mm,
    shoreline_bw_unidir_tbps_per_mm: roundTo(shorelineUnidirTbpsMm, 3),
    shoreline_bw_bidir_tbps_per_mm: roundTo(shorelineBidirTbpsMm, 3),
    total_d2d_bw_unidir_tbps: roundTo(totalD2dBwUnidirTbps, 2),
    total_d2d_bw_bidir_tbps: roundTo(totalD2dBwBidirTbps, 2),
    energy_per_bit_pj: roundTo(energyPerBitPj, 4),
    ucie_bridge_power_w: roundTo(ucieBridgePowerW, 2),
    ucie_phy_area_mm2: roundTo(uciePhyAreaMm2, 2),
    ucie_area_overhead_pct: roundTo(areaOverheadPct, 2),
    power_density_w_per_mm2: roundTo(powerDensityWPerMm2, 3),
    die_to_die_latency_ns: topo.ucie_bridge_count > 0 ? tier.latency_ns : 0.0,
    interposer_routing_layers: tier.routing_layers,
    interposer_routing_utilization_pct: roundTo(routingUtilizationPct, 2),
    hbm4_aggregate_bw_tbps: roundTo(hbm4AggregateBwTbps, 2),
  };
}

interface InternalHbmStack {
  id: string;
  side: 'W' | 'E';
  cells: Array<[number, number]>;
  power_w: number;
}

function buildThermalLayout(
  topologyId: TopologyId,
  computeTdpW: number,
  hbmPowerPerStackW: number,
  ucieBridgePowerW: number,
  powerVirusW = 0.0,
  powerVirusDieIdx = 0
): {
  zones: CellZone[][];
  power: number[][];
  hbmStacks: InternalHbmStack[];
} {
  const n = THERMAL_GRID_SIZE;
  const zones: CellZone[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => 'SUBSTRATE' as CellZone)
  );
  const power: number[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => 0.0)
  );

  for (let r = 1; r < n - 1; r++) {
    for (let c = 2; c < n - 2; c++) {
      zones[r][c] = 'INTERPOSER';
    }
  }

  const hbmRowBands: Array<[number, number, string]> = [
    [1, 3, '0'],
    [4, 6, '1'],
    [9, 11, '2'],
    [12, 14, '3'],
  ];
  const hbmStacks: InternalHbmStack[] = [];
  const sides: Array<['W' | 'E', number, number]> = [
    ['W', 0, 1],
    ['E', 14, 15],
  ];

  for (const [side, colStart, colEnd] of sides) {
    for (const [r0, r1, idxLabel] of hbmRowBands) {
      const cells: Array<[number, number]> = [];
      for (let r = r0; r <= r1; r++) {
        for (let c = colStart; c <= colEnd; c++) {
          zones[r][c] = 'HBM4';
          power[r][c] = hbmPowerPerStackW / 6.0;
          cells.push([r, c]);
        }
      }
      hbmStacks.push({
        id: `HBM4_${side}${idxLabel}`,
        side,
        cells,
        power_w: hbmPowerPerStackW,
      });
    }
  }

  let computeBlocks: Array<[number, number, number, number, number, number, number]> = [];
  const bridgeCells: Array<[number, number]> = [];

  if (topologyId === 'monolithic_814') {
    computeBlocks = [[3, 12, 4, 11, 7.5, 7.5, 0.36]];
  } else if (topologyId === 'dual_410') {
    computeBlocks = [
      [2, 6, 4, 11, 4.0, 7.5, 0.28],
      [9, 13, 4, 11, 11.0, 7.5, 0.28],
    ];
    for (const r of [7, 8]) {
      for (let c = 4; c <= 11; c++) {
        bridgeCells.push([r, c]);
      }
    }
  } else {
    computeBlocks = [
      [2, 6, 3, 6, 4.0, 4.5, 0.22],
      [2, 6, 9, 12, 4.0, 10.5, 0.22],
      [9, 13, 3, 6, 11.0, 4.5, 0.22],
      [9, 13, 9, 12, 11.0, 10.5, 0.22],
    ];
    const seen = new Set<string>();
    for (const r of [7, 8]) {
      for (let c = 3; c <= 12; c++) {
        const key = `${r},${c}`;
        if (!seen.has(key)) {
          seen.add(key);
          bridgeCells.push([r, c]);
        }
      }
    }
    for (const c of [7, 8]) {
      for (let r = 2; r <= 13; r++) {
        const key = `${r},${c}`;
        if (!seen.has(key)) {
          seen.add(key);
          bridgeCells.push([r, c]);
        }
      }
    }
  }

  const rawWeights: Array<[number, number, number]> = [];
  let totalWeight = 0.0;
  const spread =
    topologyId === 'monolithic_814' ? 14.0 : topologyId === 'dual_410' ? 8.0 : 5.0;

  for (const [r0, r1, c0, c1, cr, cc, peakBoost] of computeBlocks) {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        zones[r][c] = 'COMPUTE';
        const d2 = (r - cr) * (r - cr) + (c - cc) * (c - cc);
        const w = 1.0 + peakBoost * Math.exp(-d2 / spread);
        rawWeights.push([r, c, w]);
        totalWeight += w;
      }
    }
  }

  for (const [r, c, w] of rawWeights) {
    power[r][c] = computeTdpW * (w / totalWeight);
  }

  if (powerVirusW > 0.0 && computeBlocks.length > 0) {
    const [r0, r1, c0, c1, cr, cc] = computeBlocks[powerVirusDieIdx % computeBlocks.length];
    const virusWeights: Array<[number, number, number]> = [];
    let vSum = 0.0;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const d2 = (r - cr) * (r - cr) + (c - cc) * (c - cc);
        const vw = Math.exp(-d2 / 2.2);
        virusWeights.push([r, c, vw]);
        vSum += vw;
      }
    }
    for (const [r, c, vw] of virusWeights) {
      power[r][c] += powerVirusW * (vw / vSum);
    }
  }

  if (bridgeCells.length > 0) {
    const perCellW = ucieBridgePowerW / bridgeCells.length;
    for (const [r, c] of bridgeCells) {
      zones[r][c] = 'UCIE_BRIDGE';
      power[r][c] = perCellW;
    }
  }

  return { zones, power, hbmStacks };
}

export function solveThermalGrid(
  topologyId: TopologyId = 'quad_205',
  computeTdpW = 700.0,
  coolingMode: CoolingModeId = 'liquid_coldplate',
  hbmPowerPerStackW = DEFAULT_HBM4_POWER_PER_STACK_W,
  ucieDataRateGtS = 32.0,
  ambientTempC?: number,
  powerVirusW = 0.0,
  powerVirusDieIdx = 0
): ThermalGridResult {
  if (computeTdpW < 100.0 || computeTdpW > 2000.0) {
    throw new Error('computeTdpW must be within [100.0, 2000.0] W');
  }
  if (hbmPowerPerStackW < 0.0 || hbmPowerPerStackW > 80.0) {
    throw new Error('hbmPowerPerStackW must be within [0.0, 80.0] W');
  }
  if (powerVirusW < 0.0 || powerVirusW > 600.0) {
    throw new Error('powerVirusW must be within [0.0, 600.0] W');
  }

  const cooling = COOLING_MODES[coolingMode];
  const tAmb = ambientTempC ?? cooling.ambient_temp_c;
  const ucie = calculateUcieInterconnect(topologyId, 'advanced_cowos_l', ucieDataRateGtS);
  const uciePowerW = ucie.ucie_bridge_power_w;

  const { zones, power, hbmStacks } = buildThermalLayout(
    topologyId,
    computeTdpW,
    hbmPowerPerStackW,
    uciePowerW,
    powerVirusW,
    powerVirusDieIdx
  );

  const n = THERMAL_GRID_SIZE;
  const zoneGWeights: Record<CellZone, number> = {
    COMPUTE: 1.25,
    HBM4: 1.15,
    UCIE_BRIDGE: 1.05,
    INTERPOSER: 0.85,
    SUBSTRATE: 0.65,
  };

  let rawGSum = 0.0;
  const gVert: number[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => 0.0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const w = zoneGWeights[zones[r][c]];
      gVert[r][c] = w;
      rawGSum += w;
    }
  }

  const totalConductance = 1.0 / cooling.r_th_c_per_w;
  const gScale = totalConductance / rawGSum;
  let totalPowerW = 0.0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      gVert[r][c] *= gScale;
      totalPowerW += power[r][c];
    }
  }

  const gLat = cooling.lateral_conductance_w_per_k;
  const initialGuess = tAmb + totalPowerW * cooling.r_th_c_per_w;
  const temp: number[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => initialGuess)
  );

  const omega = 1.45;
  const maxIters = 600;
  const tolerance = 1e-6;
  let iterations = 0;
  let maxDelta = 0.0;

  for (let it = 1; it <= maxIters; it++) {
    maxDelta = 0.0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        let neighborSum = 0.0;
        let neighborCount = 0;
        if (r > 0) {
          neighborSum += temp[r - 1][c];
          neighborCount += 1;
        }
        if (r < n - 1) {
          neighborSum += temp[r + 1][c];
          neighborCount += 1;
        }
        if (c > 0) {
          neighborSum += temp[r][c - 1];
          neighborCount += 1;
        }
        if (c < n - 1) {
          neighborSum += temp[r][c + 1];
          neighborCount += 1;
        }

        const denom = neighborCount * gLat + gVert[r][c];
        const tGs = (power[r][c] + gLat * neighborSum + gVert[r][c] * tAmb) / denom;
        const tUpdated = temp[r][c] + omega * (tGs - temp[r][c]);
        const delta = Math.abs(tUpdated - temp[r][c]);
        if (delta > maxDelta) {
          maxDelta = delta;
        }
        temp[r][c] = tUpdated;
      }
    }
    iterations = it;
    if (maxDelta < tolerance) {
      break;
    }
  }

  let tjMaxC = -1e9;
  let tjMinC = 1e9;
  let computeTempSum = 0.0;
  let computeCellCount = 0;
  let hotspotCoord: [number, number] = [0, 0];
  let hbm4MaxC = -1e9;
  let ucieMaxC = 0.0;
  let heatRemovedW = 0.0;
  let allTempSum = 0.0;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const tVal = temp[r][c];
      allTempSum += tVal;
      heatRemovedW += gVert[r][c] * (tVal - tAmb);
      if (tVal < tjMinC) {
        tjMinC = tVal;
      }
      const zone = zones[r][c];
      if (zone === 'COMPUTE') {
        computeTempSum += tVal;
        computeCellCount += 1;
        if (tVal > tjMaxC) {
          tjMaxC = tVal;
          hotspotCoord = [r, c];
        }
      } else if (zone === 'HBM4') {
        if (tVal > hbm4MaxC) {
          hbm4MaxC = tVal;
        }
      } else if (zone === 'UCIE_BRIDGE') {
        if (tVal > ucieMaxC) {
          ucieMaxC = tVal;
        }
      }
    }
  }

  const hbmStackTelemetry: Hbm4StackTelemetry[] = hbmStacks.map((stack) => {
    const temps = stack.cells.map(([r, c]) => temp[r][c]);
    const sMax = Math.max(...temps);
    const sAvg = temps.reduce((a, b) => a + b, 0) / temps.length;
    return {
      id: stack.id,
      side: stack.side,
      max_temp_c: roundTo(sMax, 2),
      avg_temp_c: roundTo(sAvg, 2),
      refresh_2x_triggered: sMax > HBM4_REFRESH_LIMIT_C,
    };
  });

  const thermalThrottlingTripped = tjMaxC > TJ_THROTTLE_LIMIT_C;
  const thermalMarginC = TJ_THROTTLE_LIMIT_C - tjMaxC;
  const hbm4RefreshPenalty = hbm4MaxC > HBM4_REFRESH_LIMIT_C;
  const hbm4MarginC = HBM4_REFRESH_LIMIT_C - hbm4MaxC;
  const energyBalanceErrorW = Math.abs(heatRemovedW - totalPowerW);
  const pkgAvgC = allTempSum / (n * n);

  const coolingMatrix: CoolingComparisonRow[] = (
    ['air_heatsink', 'liquid_coldplate', 'two_phase_immersion'] as CoolingModeId[]
  ).map((cid) => {
    const cspec = COOLING_MODES[cid];
    if (cid === coolingMode) {
      return {
        cooling_mode: cid,
        label: cspec.label,
        r_th_c_per_w: cspec.r_th_c_per_w,
        tj_max_c: roundTo(tjMaxC, 2),
        hbm4_max_c: roundTo(hbm4MaxC, 2),
        throttling_tripped: thermalThrottlingTripped,
        hbm4_refresh_penalty: hbm4RefreshPenalty,
      };
    }
    const estAvg = tAmb + totalPowerW * cspec.r_th_c_per_w;
    const latRatio = cooling.lateral_conductance_w_per_k / cspec.lateral_conductance_w_per_k;
    const estTj = estAvg + (tjMaxC - pkgAvgC) * latRatio;
    const estHbm = estAvg + (hbm4MaxC - pkgAvgC) * latRatio;
    return {
      cooling_mode: cid,
      label: cspec.label,
      r_th_c_per_w: cspec.r_th_c_per_w,
      tj_max_c: roundTo(estTj, 2),
      hbm4_max_c: roundTo(estHbm, 2),
      throttling_tripped: estTj > TJ_THROTTLE_LIMIT_C,
      hbm4_refresh_penalty: estHbm > HBM4_REFRESH_LIMIT_C,
    };
  });

  return {
    topology_id: topologyId,
    cooling_mode: coolingMode,
    cooling_label: cooling.label,
    r_th_c_per_w: cooling.r_th_c_per_w,
    ambient_temp_c: tAmb,
    grid_size: n,
    package_size_mm: PACKAGE_SIZE_MM,
    cell_size_mm: CELL_SIZE_MM,
    power_breakdown: {
      compute_tdp_w: roundTo(computeTdpW, 2),
      hbm4_total_w: roundTo(HBM4_STACK_COUNT * hbmPowerPerStackW, 2),
      ucie_bridges_w: roundTo(uciePowerW, 2),
      total_package_power_w: roundTo(totalPowerW, 2),
      compute_power_density_w_cm2: roundTo(
        computeTdpW / (TOPOLOGIES[topologyId].total_silicon_area_mm2 / 100.0),
        2
      ),
    },
    telemetry: {
      tj_max_c: roundTo(tjMaxC, 2),
      tj_avg_compute_c: roundTo(computeTempSum / Math.max(computeCellCount, 1), 2),
      package_avg_c: roundTo(pkgAvgC, 2),
      package_min_c: roundTo(tjMinC, 2),
      hotspot_cell: hotspotCoord,
      thermal_limit_c: TJ_THROTTLE_LIMIT_C,
      thermal_margin_c: roundTo(thermalMarginC, 2),
      thermal_throttling_tripped: thermalThrottlingTripped,
      hbm4_max_c: roundTo(hbm4MaxC, 2),
      hbm4_refresh_limit_c: HBM4_REFRESH_LIMIT_C,
      hbm4_margin_c: roundTo(hbm4MarginC, 2),
      hbm4_refresh_penalty_active: hbm4RefreshPenalty,
      hbm4_refresh_rate_multiplier: hbm4RefreshPenalty ? 2.0 : 1.0,
      hbm4_bandwidth_derating_pct: hbm4RefreshPenalty ? 8.5 : 0.0,
      ucie_bridge_max_c: roundTo(ucieMaxC, 2),
    },
    solver_convergence: {
      method: 'Gauss-Seidel SOR (omega=1.45)',
      iterations,
      max_residual_c: roundTo(maxDelta, 8),
      energy_balance_error_w: roundTo(energyBalanceErrorW, 6),
    },
    temperature_grid_c: temp.map((row) => row.map((v) => roundTo(v, 2))),
    power_grid_w: power.map((row) => row.map((v) => roundTo(v, 3))),
    zone_grid: zones,
    hbm4_stacks: hbmStackTelemetry,
    cooling_comparison: coolingMatrix,
  };
}

export function generateDefFloorplan(
  topologyId: TopologyId = 'quad_205',
  nodeId: ProcessNodeId = '3nm_gaa',
  tjMaxC = 95.0,
  hbm4MaxC = 78.0
): string {
  const topo = TOPOLOGIES[topologyId];
  const node = PROCESS_NODES[nodeId];
  const components: Array<[string, string, number, number]> = [];

  if (topologyId === 'monolithic_814') {
    components.push(['COMP_DIE_0', `N3E_RETICLE_814MM2_${nodeId.toUpperCase()}`, 19500, 15720]);
  } else if (topologyId === 'dual_410') {
    components.push(['COMP_CHIPLET_N', `GAA_CHIPLET_410MM2_${nodeId.toUpperCase()}`, 22000, 36000]);
    components.push(['COMP_CHIPLET_S', `GAA_CHIPLET_410MM2_${nodeId.toUpperCase()}`, 22000, 7500]);
    components.push(['UCIE_LSI_BRIDGE_NS', 'COWOS_L_UCIE2_LSI_18MM', 23000, 29200]);
  } else {
    components.push(['COMP_CHIPLET_NW', `GAA_CHIPLET_205MM2_${nodeId.toUpperCase()}`, 15500, 36500]);
    components.push(['COMP_CHIPLET_NE', `GAA_CHIPLET_205MM2_${nodeId.toUpperCase()}`, 36000, 36500]);
    components.push(['COMP_CHIPLET_SW', `GAA_CHIPLET_205MM2_${nodeId.toUpperCase()}`, 15500, 11100]);
    components.push(['COMP_CHIPLET_SE', `GAA_CHIPLET_205MM2_${nodeId.toUpperCase()}`, 36000, 11100]);
    components.push(['UCIE_LSI_BRIDGE_N', 'COWOS_L_UCIE2_LSI_14P8MM', 29500, 38000]);
    components.push(['UCIE_LSI_BRIDGE_S', 'COWOS_L_UCIE2_LSI_14P8MM', 29500, 12600]);
    components.push(['UCIE_LSI_BRIDGE_W', 'COWOS_L_UCIE2_LSI_11P2MM', 16400, 29200]);
    components.push(['UCIE_LSI_BRIDGE_E', 'COWOS_L_UCIE2_LSI_11P2MM', 36900, 29200]);
  }

  const hbmYCoords = [6000, 19500, 37500, 51000];
  hbmYCoords.forEach((yUm, idx) => {
    components.push([`HBM4_STACK_W${idx}`, 'HBM4_16HI_35W_STACK', 2000, yUm]);
    components.push([`HBM4_STACK_E${idx}`, 'HBM4_16HI_35W_STACK', 51000, yUm]);
  });

  const lines: string[] = [
    '# SYNTH-CHIP-SILICON EDA DEF 5.8 FLOORPLAN EXPORT',
    `# PROCESS_NODE: ${node.label} | TOPOLOGY: ${topo.label}`,
    `# THERMAL_SIGNOFF: TJ_MAX=${tjMaxC.toFixed(2)}C | HBM4_MAX=${hbm4MaxC.toFixed(2)}C`,
    'VERSION 5.8 ;',
    'DIVIDERCHAR "/" ;',
    'BUSBITCHARS "[]" ;',
    `DESIGN SYNTH_COWOS_L_${topologyId.toUpperCase()} ;`,
    'UNITS DISTANCE MICRONS 1000 ;',
    'DIEAREA ( 0 0 ) ( 64000 64000 ) ;',
    '',
    `COMPONENTS ${components.length} ;`,
  ];

  for (const [instName, macroName, xUm, yUm] of components) {
    lines.push(`  - ${instName} ${macroName} + FIXED ( ${xUm} ${yUm} ) N ;`);
  }

  lines.push('END COMPONENTS');
  lines.push('');
  lines.push('SPECIALNETS 2 ;');
  lines.push(
    '  - VDD_CORE_0V75 ( * VDD ) + USE POWER + ROUTED M14 2500 ( 14000 10000 ) ( 50000 54000 ) ;'
  );
  lines.push(
    '  - VSS_INTERPOSER ( * VSS ) + USE GROUND + ROUTED M13 2500 ( 2000 2000 ) ( 62000 62000 ) ;'
  );
  lines.push('END SPECIALNETS');
  lines.push('');
  lines.push('END DESIGN');

  return lines.join('\n');
}

export function buildSiliconSignoff(
  nodeId: ProcessNodeId = '3nm_gaa',
  topologyId: TopologyId = 'quad_205',
  d0PerCm2 = 0.2,
  computeTdpW = 700.0,
  coolingMode: CoolingModeId = 'liquid_coldplate',
  hbmPowerPerStackW = DEFAULT_HBM4_POWER_PER_STACK_W,
  uciePackageTier: UciePackageTierId = 'advanced_cowos_l',
  ucieDataRateGtS = 32.0,
  ucieUtilization = 0.75
): SiliconSignoffReport {
  const wafer = analyzeWaferYield(nodeId, topologyId, d0PerCm2);
  const thermal = solveThermalGrid(
    topologyId,
    computeTdpW,
    coolingMode,
    hbmPowerPerStackW,
    ucieDataRateGtS
  );
  const ucie = calculateUcieInterconnect(
    topologyId,
    uciePackageTier,
    ucieDataRateGtS,
    ucieUtilization
  );

  const { tj_max_c, hbm4_max_c, thermal_throttling_tripped, hbm4_refresh_penalty_active } =
    thermal.telemetry;

  let verdict: SignoffVerdict;
  let recommendation: string;
  if (thermal_throttling_tripped) {
    verdict = 'THERMAL_FAIL';
    recommendation =
      'Junction temperature exceeds 105C throttle threshold. Upgrade cooling to Two-Phase Immersion (0.038 C/W) or cap compute TDP.';
  } else if (hbm4_refresh_penalty_active) {
    verdict = 'CONDITIONAL_WARNING';
    recommendation =
      'Compute silicon passes Tj <= 105C, but HBM4 stacks exceed 85C causing 2x refresh penalty. Increase interposer channel spacing or switch to Immersion cooling.';
  } else {
    verdict = 'SIGNOFF_PASS';
    recommendation =
      'All silicon, thermal, HBM4 coupling, and UCIe 2.0 routing margins clear 3nm CoWoS-L sign-off.';
  }

  return {
    signoff_verdict: verdict,
    recommendation,
    checks: {
      tj_under_105c: !thermal_throttling_tripped,
      hbm4_under_85c: !hbm4_refresh_penalty_active,
      energy_conserved: thermal.solver_convergence.energy_balance_error_w < 1e-3,
      ucie_routing_within_budget: ucie.interposer_routing_utilization_pct <= 100.0,
    },
    wafer_summary: wafer.selected,
    quad_disaggregation_savings_pct: wafer.quad_disaggregation_savings_pct,
    thermal_summary: thermal.telemetry,
    power_breakdown: thermal.power_breakdown,
    ucie_summary: ucie,
    def_floorplan: generateDefFloorplan(topologyId, nodeId, tj_max_c, hbm4_max_c),
  };
}

/** Smooth lithography thermal spectrum mapping Celsius to RGB [0..1] for Three.js & SVG heatmaps. */
export function temperatureToRgb(tempC: number): [number, number, number] {
  const stops: Array<[number, [number, number, number]]> = [
    [35, [6 / 255, 182 / 255, 212 / 255]], // Silicon Cyan #06B6D4
    [60, [16 / 255, 185 / 255, 129 / 255]], // Safe Pass Emerald #10B981
    [82, [139 / 255, 92 / 255, 246 / 255]], // EUV Ultraviolet #8B5CF6
    [98, [249 / 255, 115 / 255, 22 / 255]], // Copper Interconnect #F97316
    [120, [239 / 255, 68 / 255, 68 / 255]], // Thermal Critical Crimson #EF4444
  ];

  if (tempC <= stops[0][0]) {
    return stops[0][1];
  }
  const last = stops[stops.length - 1];
  if (tempC >= last[0]) {
    return last[1];
  }

  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (tempC >= t0 && tempC <= t1) {
      const f = (tempC - t0) / (t1 - t0);
      return [
        c0[0] + (c1[0] - c0[0]) * f,
        c0[1] + (c1[1] - c0[1]) * f,
        c0[2] + (c1[2] - c0[2]) * f,
      ];
    }
  }
  return last[1];
}

export function temperatureToHex(tempC: number): string {
  const [r, g, b] = temperatureToRgb(tempC);
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// ---------------------------------------------------------------------------
// v2.0: BSPDN vs FSPDN IR-Drop Power Delivery & Black's Equation EM Sign-Off
// ---------------------------------------------------------------------------

export interface PdnEvaluation {
  pdn_id: PdnArchitectureId;
  label: string;
  short_label: string;
  core_current_a: number;
  r_static_uohm: number;
  r_dynamic_uohm: number;
  r_total_uohm: number;
  static_ir_drop_mv: number;
  dynamic_ir_drop_mv: number;
  total_ir_drop_mv: number;
  static_ir_drop_pct: number;
  dynamic_ir_drop_pct: number;
  total_ir_drop_pct: number;
  effective_vdd_min_v: number;
  timing_closure_violated: boolean;
  timing_derate_late: number;
  clock_uncertainty_ps: number;
  m1_m2_current_density_ma_cm2: number;
  em_current_density_limit_ma_cm2: number;
  j_rule_violated: boolean;
  activation_energy_ev: number;
  em_mttf_years: number;
  arrhenius_af_vs_85c: number;
  em_10yr_passed: boolean;
  metal_routing_freed_pct: number;
  wafer_backside_cost_adder_pct: number;
  pdn_verdict: PdnVerdict;
  ir_drop_reduction_vs_fspdn_pct: number;
  em_mttf_gain_vs_fspdn_x: number;
}

export interface BspdnCurrentSweepPoint {
  power_w: number;
  current_a: number;
  fspdn_ir_drop_pct: number;
  bspdn_powervia_ir_drop_pct: number;
  bspdn_tsmc_spr_ir_drop_pct: number;
  fspdn_ir_drop_mv: number;
  bspdn_powervia_ir_drop_mv: number;
  bspdn_tsmc_spr_ir_drop_mv: number;
  ir_reduction_powervia_pct: number;
}

export interface BspdnTempMttfPoint {
  tj_c: number;
  fspdn_mttf_years: number;
  bspdn_powervia_mttf_years: number;
  bspdn_tsmc_spr_mttf_years: number;
  arrhenius_af: number;
}

export interface BspdnPowerSignoffResult {
  operating_point: {
    node_id: ProcessNodeId;
    node_label: string;
    topology_id: TopologyId;
    topology_label: string;
    pdn_architecture: PdnArchitectureId;
    compute_tdp_w: number;
    vdd_nominal_v: number;
    core_current_a: number;
    tj_c: number;
    di_dt_burst_factor: number;
  };
  limits: {
    ir_drop_timing_limit_pct: number;
    ir_drop_timing_limit_mv: number;
    em_mttf_target_years: number;
    em_current_density_limit_ma_cm2: number;
    blacks_current_exponent_n: number;
    boltzmann_ev_per_k: number;
  };
  selected: PdnEvaluation;
  comparisons: Record<PdnArchitectureId, PdnEvaluation>;
  bspdn_powervia_ir_reduction_pct: number;
  bspdn_tsmc_spr_ir_reduction_pct: number;
  checks: {
    ir_drop_under_5pct: boolean;
    em_mttf_over_10yr: boolean;
    j_within_em_rule: boolean;
  };
  current_sweep_curve: BspdnCurrentSweepPoint[];
  temperature_mttf_curve: BspdnTempMttfPoint[];
  liberty_sdc_signoff: {
    format: string;
    nom_voltage_v: number;
    derated_vdd_min_v: number;
    nom_temperature_c: number;
    timing_derate_late: number;
    clock_uncertainty_ps: number;
    signoff_verdict: PdnVerdict;
    sdc_constraints: string;
  };
}

export function blacksEquationMttfYears(
  currentDensityMaCm2: number,
  tjC: number,
  activationEnergyEv = 0.85,
  currentExponentN = BLACKS_CURRENT_EXPONENT_N,
  prefactorAYears = BLACKS_PREFACTOR_A_YRS
): number {
  if (currentDensityMaCm2 <= 0.0) {
    throw new Error('currentDensityMaCm2 must be strictly positive');
  }
  const tKelvin = tjC + 273.15;
  if (tKelvin <= 0.0) {
    throw new Error('Absolute junction temperature must be positive');
  }
  const exponent = activationEnergyEv / (BOLTZMANN_EV_PER_K * tKelvin);
  return prefactorAYears * Math.pow(currentDensityMaCm2, -currentExponentN) * Math.exp(exponent);
}

export function arrheniusAccelerationFactor(
  tjC: number,
  refTempC = EM_REFERENCE_TEMP_C,
  activationEnergyEv = 0.85
): number {
  const tK = tjC + 273.15;
  const tRefK = refTempC + 273.15;
  if (tK <= 0.0 || tRefK <= 0.0) {
    throw new Error('Absolute temperatures must be positive');
  }
  return Math.exp((activationEnergyEv / BOLTZMANN_EV_PER_K) * (1.0 / tRefK - 1.0 / tK));
}

function evaluateSinglePdn(
  pdn: PdnArchitectureSpec,
  nodeId: ProcessNodeId,
  topologyId: TopologyId,
  computeTdpW: number,
  vddV: number,
  tjC: number,
  diDtBurstFactor: number
): PdnEvaluation {
  const [rNodeScale, areaNodeScale] = NODE_PDN_SCALING[nodeId];
  const topoScale = TOPOLOGY_PDN_SCALING[topologyId];

  const iCoreA = computeTdpW / vddV;
  const rStaticUohm = pdn.r_static_uohm_3nm * rNodeScale * topoScale;
  const rDynamicUohm = pdn.r_dynamic_uohm_3nm * rNodeScale * topoScale * diDtBurstFactor;
  const rTotalUohm = rStaticUohm + rDynamicUohm;

  const staticIrMv = iCoreA * rStaticUohm * 1e-3;
  const dynamicIrMv = iCoreA * rDynamicUohm * 1e-3;
  const totalIrMv = staticIrMv + dynamicIrMv;

  const vddMv = vddV * 1000.0;
  const staticIrPct = (staticIrMv / vddMv) * 100.0;
  const dynamicIrPct = (dynamicIrMv / vddMv) * 100.0;
  const totalIrPct = (totalIrMv / vddMv) * 100.0;
  const effectiveVddMinV = Math.max(0.0, vddV - totalIrMv / 1000.0);

  const timingClosureViolated = totalIrPct > IR_DROP_TIMING_LIMIT_PCT;
  const timingDerateLate = 1.0 + (totalIrPct / 100.0) * 2.1;
  const clockUncertaintyPs = totalIrMv * 0.65;

  const effAreaCm2 = (pdn.m1_m2_eff_area_cm2_3nm * areaNodeScale) / topoScale;
  const currentDensityMaCm2 = iCoreA / effAreaCm2 / 1e6;
  const jRuleViolated = currentDensityMaCm2 > EM_CURRENT_DENSITY_LIMIT_MA_CM2;

  const emMttfYears = blacksEquationMttfYears(currentDensityMaCm2, tjC, pdn.activation_energy_ev);
  const arrheniusAf = arrheniusAccelerationFactor(tjC, EM_REFERENCE_TEMP_C, pdn.activation_energy_ev);
  const em10YrPassed = emMttfYears >= EM_MTTF_TARGET_YEARS;

  let verdict: PdnVerdict;
  if (timingClosureViolated && !em10YrPassed) {
    verdict = 'CRITICAL_PDN_FAIL';
  } else if (timingClosureViolated) {
    verdict = 'IR_DROP_TIMING_FAIL';
  } else if (!em10YrPassed) {
    verdict = 'EM_RELIABILITY_FAIL';
  } else {
    verdict = 'POWER_SIGNOFF_PASS';
  }

  return {
    pdn_id: pdn.pdn_id,
    label: pdn.label,
    short_label: pdn.short_label,
    core_current_a: roundTo(iCoreA, 2),
    r_static_uohm: roundTo(rStaticUohm, 3),
    r_dynamic_uohm: roundTo(rDynamicUohm, 3),
    r_total_uohm: roundTo(rTotalUohm, 3),
    static_ir_drop_mv: roundTo(staticIrMv, 2),
    dynamic_ir_drop_mv: roundTo(dynamicIrMv, 2),
    total_ir_drop_mv: roundTo(totalIrMv, 2),
    static_ir_drop_pct: roundTo(staticIrPct, 2),
    dynamic_ir_drop_pct: roundTo(dynamicIrPct, 2),
    total_ir_drop_pct: roundTo(totalIrPct, 2),
    effective_vdd_min_v: roundTo(effectiveVddMinV, 4),
    timing_closure_violated: timingClosureViolated,
    timing_derate_late: roundTo(timingDerateLate, 4),
    clock_uncertainty_ps: roundTo(clockUncertaintyPs, 2),
    m1_m2_current_density_ma_cm2: roundTo(currentDensityMaCm2, 4),
    em_current_density_limit_ma_cm2: EM_CURRENT_DENSITY_LIMIT_MA_CM2,
    j_rule_violated: jRuleViolated,
    activation_energy_ev: pdn.activation_energy_ev,
    em_mttf_years: roundTo(emMttfYears, 2),
    arrhenius_af_vs_85c: roundTo(arrheniusAf, 3),
    em_10yr_passed: em10YrPassed,
    metal_routing_freed_pct: pdn.metal_routing_freed_pct,
    wafer_backside_cost_adder_pct: pdn.wafer_backside_cost_adder_pct,
    pdn_verdict: verdict,
    ir_drop_reduction_vs_fspdn_pct: 0.0,
    em_mttf_gain_vs_fspdn_x: 1.0,
  };
}

export function generateLibertySdcConstraints(
  nodeId: ProcessNodeId,
  topologyId: TopologyId,
  tjC: number,
  selectedEval: PdnEvaluation
): string {
  const node = PROCESS_NODES[nodeId];
  const topo = TOPOLOGIES[topologyId];
  const effVdd = selectedEval.effective_vdd_min_v;
  const derateLate = selectedEval.timing_derate_late;
  const clkUncPs = selectedEval.clock_uncertainty_ps;
  const pdnUpper = selectedEval.pdn_id.toUpperCase();

  return [
    '# SYNTH-CHIP-SILICON v2.0 // LIBERTY & SDC POWER INTEGRITY SIGN-OFF',
    `# PROCESS_NODE: ${node.label} | TOPOLOGY: ${topo.label} | PDN: ${pdnUpper}`,
    `# SIGN_OFF_VERDICT: ${selectedEval.pdn_verdict}`,
    `# IR_DROP_TOTAL: ${selectedEval.total_ir_drop_mv.toFixed(2)} mV (${selectedEval.total_ir_drop_pct.toFixed(2)}% VDD) | LIMIT: ${IR_DROP_TIMING_LIMIT_PCT.toFixed(1)}%`,
    `# EM_BLACKS_MTTF: ${selectedEval.em_mttf_years.toFixed(2)} YEARS (TARGET >= ${EM_MTTF_TARGET_YEARS.toFixed(1)} YR) | J_M1M2: ${selectedEval.m1_m2_current_density_ma_cm2.toFixed(4)} MA/cm2`,
    'set sdc_version 2.1',
    `set_operating_conditions -analysis_type on_chip_variation -max ${nodeId.toUpperCase()}_SSG_${effVdd.toFixed(3)}V_${Math.round(tjC)}C`,
    `set_voltage ${effVdd.toFixed(4)} -min ${Math.max(0.0, effVdd - 0.008).toFixed(4)} -object_list [get_supply_nets VDD_CORE]`,
    'set_voltage 0.0000 -object_list [get_supply_nets VSS_CORE]',
    `set_timing_derate -late -cell_delay ${derateLate.toFixed(4)}`,
    `set_timing_derate -late -net_delay ${roundTo(1.0 + (derateLate - 1.0) * 0.65, 4).toFixed(4)}`,
    `set_clock_uncertainty -setup ${roundTo(clkUncPs / 1000.0, 4).toFixed(4)} [all_clocks]`,
    `# END LIBERTY/SDC SIGN-OFF (${pdnUpper})`,
  ].join('\n');
}

export function analyzeBspdnPowerSignoff(
  nodeId: ProcessNodeId = '3nm_gaa',
  topologyId: TopologyId = 'quad_205',
  pdnArchitecture: PdnArchitectureId = 'bspdn_powervia',
  computeTdpW = 700.0,
  vddV = VDD_NOMINAL_V,
  tjC = 95.0,
  diDtBurstFactor = 1.0
): BspdnPowerSignoffResult {
  if (computeTdpW < 100.0 || computeTdpW > 2000.0) {
    throw new Error('computeTdpW must be within [100.0, 2000.0] W');
  }
  if (vddV < 0.55 || vddV > 1.1) {
    throw new Error('vddV must be within [0.55, 1.10] V');
  }
  if (tjC < 25.0 || tjC > 150.0) {
    throw new Error('tjC must be within [25.0, 150.0] C');
  }
  if (diDtBurstFactor < 0.5 || diDtBurstFactor > 2.0) {
    throw new Error('diDtBurstFactor must be within [0.5, 2.0]');
  }

  const comparisons: Record<PdnArchitectureId, PdnEvaluation> = {
    fspdn_frontside: evaluateSinglePdn(
      PDN_ARCHITECTURES.fspdn_frontside,
      nodeId,
      topologyId,
      computeTdpW,
      vddV,
      tjC,
      diDtBurstFactor
    ),
    bspdn_powervia: evaluateSinglePdn(
      PDN_ARCHITECTURES.bspdn_powervia,
      nodeId,
      topologyId,
      computeTdpW,
      vddV,
      tjC,
      diDtBurstFactor
    ),
    bspdn_tsmc_spr: evaluateSinglePdn(
      PDN_ARCHITECTURES.bspdn_tsmc_spr,
      nodeId,
      topologyId,
      computeTdpW,
      vddV,
      tjC,
      diDtBurstFactor
    ),
  };

  const fspdnIr = comparisons.fspdn_frontside.total_ir_drop_mv;
  const fspdnMttf = comparisons.fspdn_frontside.em_mttf_years;
  for (const pid of ['fspdn_frontside', 'bspdn_powervia', 'bspdn_tsmc_spr'] as PdnArchitectureId[]) {
    const comp = comparisons[pid];
    comp.ir_drop_reduction_vs_fspdn_pct =
      fspdnIr > 0 ? roundTo(((fspdnIr - comp.total_ir_drop_mv) / fspdnIr) * 100.0, 2) : 0.0;
    comp.em_mttf_gain_vs_fspdn_x = roundTo(comp.em_mttf_years / Math.max(fspdnMttf, 1e-6), 2);
  }

  const selected = comparisons[pdnArchitecture];

  const currentSweepCurve: BspdnCurrentSweepPoint[] = [];
  for (let pW = 300; pW <= 1200; pW += 100) {
    const fPt = evaluateSinglePdn(
      PDN_ARCHITECTURES.fspdn_frontside,
      nodeId,
      topologyId,
      pW,
      vddV,
      tjC,
      diDtBurstFactor
    );
    const pPt = evaluateSinglePdn(
      PDN_ARCHITECTURES.bspdn_powervia,
      nodeId,
      topologyId,
      pW,
      vddV,
      tjC,
      diDtBurstFactor
    );
    const sPt = evaluateSinglePdn(
      PDN_ARCHITECTURES.bspdn_tsmc_spr,
      nodeId,
      topologyId,
      pW,
      vddV,
      tjC,
      diDtBurstFactor
    );
    currentSweepCurve.push({
      power_w: pW,
      current_a: roundTo(pW / vddV, 1),
      fspdn_ir_drop_pct: fPt.total_ir_drop_pct,
      bspdn_powervia_ir_drop_pct: pPt.total_ir_drop_pct,
      bspdn_tsmc_spr_ir_drop_pct: sPt.total_ir_drop_pct,
      fspdn_ir_drop_mv: fPt.total_ir_drop_mv,
      bspdn_powervia_ir_drop_mv: pPt.total_ir_drop_mv,
      bspdn_tsmc_spr_ir_drop_mv: sPt.total_ir_drop_mv,
      ir_reduction_powervia_pct: roundTo(
        ((fPt.total_ir_drop_mv - pPt.total_ir_drop_mv) / Math.max(fPt.total_ir_drop_mv, 1e-6)) *
          100.0,
        2
      ),
    });
  }

  const temperatureMttfCurve: BspdnTempMttfPoint[] = [];
  for (let tStep = 55; tStep <= 130; tStep += 5) {
    const fT = evaluateSinglePdn(
      PDN_ARCHITECTURES.fspdn_frontside,
      nodeId,
      topologyId,
      computeTdpW,
      vddV,
      tStep,
      diDtBurstFactor
    );
    const pT = evaluateSinglePdn(
      PDN_ARCHITECTURES.bspdn_powervia,
      nodeId,
      topologyId,
      computeTdpW,
      vddV,
      tStep,
      diDtBurstFactor
    );
    const sT = evaluateSinglePdn(
      PDN_ARCHITECTURES.bspdn_tsmc_spr,
      nodeId,
      topologyId,
      computeTdpW,
      vddV,
      tStep,
      diDtBurstFactor
    );
    temperatureMttfCurve.push({
      tj_c: tStep,
      fspdn_mttf_years: fT.em_mttf_years,
      bspdn_powervia_mttf_years: pT.em_mttf_years,
      bspdn_tsmc_spr_mttf_years: sT.em_mttf_years,
      arrhenius_af: fT.arrhenius_af_vs_85c,
    });
  }

  const sdcConstraints = generateLibertySdcConstraints(nodeId, topologyId, tjC, selected);

  return {
    operating_point: {
      node_id: nodeId,
      node_label: PROCESS_NODES[nodeId].label,
      topology_id: topologyId,
      topology_label: TOPOLOGIES[topologyId].label,
      pdn_architecture: pdnArchitecture,
      compute_tdp_w: roundTo(computeTdpW, 2),
      vdd_nominal_v: roundTo(vddV, 3),
      core_current_a: roundTo(computeTdpW / vddV, 2),
      tj_c: roundTo(tjC, 2),
      di_dt_burst_factor: roundTo(diDtBurstFactor, 2),
    },
    limits: {
      ir_drop_timing_limit_pct: IR_DROP_TIMING_LIMIT_PCT,
      ir_drop_timing_limit_mv: roundTo(vddV * 1000.0 * (IR_DROP_TIMING_LIMIT_PCT / 100.0), 2),
      em_mttf_target_years: EM_MTTF_TARGET_YEARS,
      em_current_density_limit_ma_cm2: EM_CURRENT_DENSITY_LIMIT_MA_CM2,
      blacks_current_exponent_n: BLACKS_CURRENT_EXPONENT_N,
      boltzmann_ev_per_k: BOLTZMANN_EV_PER_K,
    },
    selected,
    comparisons,
    bspdn_powervia_ir_reduction_pct: comparisons.bspdn_powervia.ir_drop_reduction_vs_fspdn_pct,
    bspdn_tsmc_spr_ir_reduction_pct: comparisons.bspdn_tsmc_spr.ir_drop_reduction_vs_fspdn_pct,
    checks: {
      ir_drop_under_5pct: !selected.timing_closure_violated,
      em_mttf_over_10yr: selected.em_10yr_passed,
      j_within_em_rule: !selected.j_rule_violated,
    },
    current_sweep_curve: currentSweepCurve,
    temperature_mttf_curve: temperatureMttfCurve,
    liberty_sdc_signoff: {
      format: 'LIBERTY_OCV_SDC_2.1',
      nom_voltage_v: roundTo(vddV, 3),
      derated_vdd_min_v: selected.effective_vdd_min_v,
      nom_temperature_c: roundTo(tjC, 2),
      timing_derate_late: selected.timing_derate_late,
      clock_uncertainty_ps: selected.clock_uncertainty_ps,
      signoff_verdict: selected.pdn_verdict,
      sdc_constraints: sdcConstraints,
    },
  };
}

// ---------------------------------------------------------------------------
// v3.0: High-NA EUV (0.55 NA, 13.5nm) Mask Economics & CoWoS-L CTE Warpage
// ---------------------------------------------------------------------------

export interface LithoNodeEvaluation {
  litho_node_id: LithoNodeId;
  label: string;
  short_label: string;
  target_metal_pitch_nm: number;
  target_half_pitch_cd_nm: number;
  low_na_rayleigh_cd_prod_nm: number;
  high_na_rayleigh_cd_prod_nm: number;
  low_na_rayleigh_cd_floor_nm: number;
  high_na_rayleigh_cd_floor_nm: number;
  rayleigh_resolution_gain_pct: number;
  low_na_k1_eff: number;
  high_na_k1_eff: number;
  low_na_requires_multipatterning: boolean;
  high_na_single_expose_capable: boolean;
  low_na_euv_masks: number;
  high_na_euv_masks: number;
  masks_saved: number;
  mask_reduction_pct: number;
  mask_nre_savings_musd: number;
  low_na_epe_nm: number;
  high_na_epe_nm: number;
  epe_reduction_pct: number;
  low_na_wafer_cost_usd: number;
  high_na_wafer_cost_usd: number;
  high_na_cost_delta_usd: number;
  high_na_wafer_savings_pct: number;
  high_na_economically_favored: boolean;
  crossover_wafer_volume_k: number;
}

export interface VolumeCrossoverPoint {
  wafer_volume_k: number;
  low_na_wafer_cost_usd: number;
  high_na_wafer_cost_usd: number;
  high_na_savings_pct: number;
}

export interface WarpageReticlePoint {
  reticle_multiplier: number;
  pkg_width_mm: number;
  pkg_height_mm: number;
  organic_warpage_um: number;
  glass_core_warpage_um: number;
  jedec_limit_um: number;
}

export interface HighNaWarpageResult {
  operating_point: {
    litho_node_id: LithoNodeId;
    litho_node_label: string;
    wafer_volume_k: number;
    dose_mj_cm2: number;
    reticle_multiplier: number;
    package_width_mm: number;
    package_height_mm: number;
    package_diagonal_mm: number;
    substrate_type: SubstrateTypeId;
    substrate_label: string;
    reflow_temp_c: number;
  };
  constants: {
    euv_wavelength_nm: number;
    low_na: number;
    high_na: number;
    rayleigh_k1_prod: number;
    jedec_warpage_limit_um: number;
    silicon_cte_ppm_c: number;
  };
  selected_litho: LithoNodeEvaluation;
  litho_node_comparisons: Record<LithoNodeId, LithoNodeEvaluation>;
  volume_crossover_curve: VolumeCrossoverPoint[];
  warpage_summary: {
    selected_substrate: SubstrateTypeId;
    selected_warpage_um: number;
    organic_warpage_um: number;
    glass_core_warpage_um: number;
    glass_core_warpage_reduction_pct: number;
    jedec_limit_um: number;
    warpage_margin_um: number;
    cold_joint_nwo_risk: boolean;
    organic_exceeds_jedec: boolean;
    glass_core_clears_jedec: boolean;
  };
  warpage_reticle_curve: WarpageReticlePoint[];
  checks: {
    high_na_single_expose_ready: boolean;
    high_na_epe_under_2nm: boolean;
    warpage_under_150um_jedec: boolean;
    high_na_cost_competitive: boolean;
  };
  tapeout_verdict: TapeoutVerdict;
}

export function rayleighCdNm(
  numericalAperture: number,
  k1Factor = RAYLEIGH_K1_PRODUCTION,
  wavelengthNm = EUV_WAVELENGTH_NM
): number {
  if (numericalAperture <= 0.0) {
    throw new Error('numericalAperture must be strictly positive');
  }
  if (k1Factor < RAYLEIGH_K1_LIMIT || k1Factor > 1.0) {
    throw new Error('k1Factor must be within [0.25, 1.0]');
  }
  if (wavelengthNm <= 0.0) {
    throw new Error('wavelengthNm must be strictly positive');
  }
  return (k1Factor * wavelengthNm) / numericalAperture;
}

export function packageDimensionsFromReticle(
  reticleMultiplier: number
): [number, number, number] {
  if (reticleMultiplier < 1.0 || reticleMultiplier > 5.5) {
    throw new Error('reticleMultiplier must be within [1.0, 5.5]');
  }
  const frac = (reticleMultiplier - 1.0) / 4.5;
  const widthMm = 26.0 + frac * 74.0;
  const heightMm = 33.0 + frac * 87.0;
  const diagMm = Math.hypot(widthMm, heightMm);
  return [widthMm, heightMm, diagMm];
}

export function computePackageWarpageUm(
  reticleMultiplier: number,
  substrateType: SubstrateTypeId = 'organic_cowos_l',
  reflowTempC = DEFAULT_REFLOW_TEMP_C
): number {
  if (reflowTempC < 120.0 || reflowTempC > 300.0) {
    throw new Error('reflowTempC must be within [120.0, 300.0] C');
  }
  const spec = SUBSTRATE_SPECS[substrateType];
  const [, , diagMm] = packageDimensionsFromReticle(reticleMultiplier);
  const deltaCte = Math.abs(spec.effective_cte_ppm_c - SILICON_CTE_PPM_C);
  const deltaT = Math.max(0.0, reflowTempC - REFLOW_STRESS_FREE_TEMP_C);
  const stiffnessFactor = Math.pow(spec.youngs_modulus_gpa / ORGANIC_REFERENCE_MODULUS_GPA, 0.42);
  return (
    (WARPAGE_PLATE_COEFF * deltaCte * deltaT * diagMm * diagMm) /
    (spec.core_thickness_mm * stiffnessFactor)
  );
}

function evaluateLithoNode(
  spec: LithoNodeSpec,
  waferVolumeK: number,
  doseMjCm2: number
): LithoNodeEvaluation {
  const totalWafers = waferVolumeK * 1000.0;
  const halfPitchNm = spec.target_metal_pitch_nm / 2.0;

  const lowNaCdProd = rayleighCdNm(LOW_NA_EUV, RAYLEIGH_K1_PRODUCTION, EUV_WAVELENGTH_NM);
  const highNaCdProd = rayleighCdNm(HIGH_NA_EUV, RAYLEIGH_K1_PRODUCTION, EUV_WAVELENGTH_NM);
  const lowNaCdFloor = rayleighCdNm(LOW_NA_EUV, RAYLEIGH_K1_LIMIT, EUV_WAVELENGTH_NM);
  const highNaCdFloor = rayleighCdNm(HIGH_NA_EUV, RAYLEIGH_K1_LIMIT, EUV_WAVELENGTH_NM);

  const lowNaK1Eff = (halfPitchNm * LOW_NA_EUV) / EUV_WAVELENGTH_NM;
  const highNaK1Eff = (halfPitchNm * HIGH_NA_EUV) / EUV_WAVELENGTH_NM;
  const lowNaRequiresMp = halfPitchNm < lowNaCdProd;
  const highNaSingleExpose = halfPitchNm >= highNaCdProd;

  const masksSaved = spec.low_na_euv_masks - spec.high_na_euv_masks;
  const maskReductionPct = (masksSaved / spec.low_na_euv_masks) * 100.0;
  const maskNreSavingsMusd = (masksSaved * EUV_MASK_NRE_USD) / 1e6;

  const doseNoiseScale = 0.58 + 0.42 * Math.sqrt(55.0 / doseMjCm2);
  const lowNaEpeNm = spec.low_na_base_epe_nm * doseNoiseScale;
  const highNaEpeNm = spec.high_na_base_epe_nm * doseNoiseScale;
  const epeReductionPct = ((lowNaEpeNm - highNaEpeNm) / lowNaEpeNm) * 100.0;

  const lowNaNrePerWafer = (spec.low_na_euv_masks * EUV_MASK_NRE_USD) / totalWafers;
  const highNaNrePerWafer = (spec.high_na_euv_masks * EUV_MASK_NRE_USD) / totalWafers;
  const lowNaDoseAdder = (doseMjCm2 - 55.0) * 14.0;
  const highNaDoseAdder = (doseMjCm2 - 55.0) * 18.0;

  const lowNaWaferCost = spec.low_na_base_wafer_cost_usd + lowNaNrePerWafer + lowNaDoseAdder;
  const highNaProcessSavings = masksSaved * spec.process_step_cost_per_mask_usd;
  const highNaWaferCost =
    spec.low_na_base_wafer_cost_usd -
    highNaProcessSavings +
    spec.high_na_tool_adder_usd +
    highNaNrePerWafer +
    highNaDoseAdder;
  const highNaCostDelta = highNaWaferCost - lowNaWaferCost;
  const highNaSavingsPct = ((lowNaWaferCost - highNaWaferCost) / lowNaWaferCost) * 100.0;

  const opexDeltaPerWafer =
    spec.high_na_tool_adder_usd - highNaProcessSavings + (highNaDoseAdder - lowNaDoseAdder);
  const crossoverVolumeK =
    opexDeltaPerWafer <= 0.0
      ? 0.0
      : (masksSaved * EUV_MASK_NRE_USD) / opexDeltaPerWafer / 1000.0;

  return {
    litho_node_id: spec.litho_node_id,
    label: spec.label,
    short_label: spec.short_label,
    target_metal_pitch_nm: spec.target_metal_pitch_nm,
    target_half_pitch_cd_nm: roundTo(halfPitchNm, 2),
    low_na_rayleigh_cd_prod_nm: roundTo(lowNaCdProd, 2),
    high_na_rayleigh_cd_prod_nm: roundTo(highNaCdProd, 2),
    low_na_rayleigh_cd_floor_nm: roundTo(lowNaCdFloor, 2),
    high_na_rayleigh_cd_floor_nm: roundTo(highNaCdFloor, 2),
    rayleigh_resolution_gain_pct: roundTo((1.0 - LOW_NA_EUV / HIGH_NA_EUV) * 100.0, 2),
    low_na_k1_eff: roundTo(lowNaK1Eff, 3),
    high_na_k1_eff: roundTo(highNaK1Eff, 3),
    low_na_requires_multipatterning: lowNaRequiresMp,
    high_na_single_expose_capable: highNaSingleExpose,
    low_na_euv_masks: spec.low_na_euv_masks,
    high_na_euv_masks: spec.high_na_euv_masks,
    masks_saved: masksSaved,
    mask_reduction_pct: roundTo(maskReductionPct, 2),
    mask_nre_savings_musd: roundTo(maskNreSavingsMusd, 2),
    low_na_epe_nm: roundTo(lowNaEpeNm, 3),
    high_na_epe_nm: roundTo(highNaEpeNm, 3),
    epe_reduction_pct: roundTo(epeReductionPct, 2),
    low_na_wafer_cost_usd: roundTo(lowNaWaferCost, 2),
    high_na_wafer_cost_usd: roundTo(highNaWaferCost, 2),
    high_na_cost_delta_usd: roundTo(highNaCostDelta, 2),
    high_na_wafer_savings_pct: roundTo(highNaSavingsPct, 2),
    high_na_economically_favored: highNaWaferCost <= lowNaWaferCost,
    crossover_wafer_volume_k: roundTo(crossoverVolumeK, 2),
  };
}

export function evaluateHighNaAndWarpage(
  lithoNodeId: LithoNodeId = '2nm_n2',
  waferVolumeK = 25.0,
  doseMjCm2 = 55.0,
  reticleMultiplier = 4.5,
  substrateType: SubstrateTypeId = 'organic_cowos_l',
  reflowTempC = DEFAULT_REFLOW_TEMP_C
): HighNaWarpageResult {
  if (waferVolumeK < 1.0 || waferVolumeK > 250.0) {
    throw new Error('waferVolumeK must be within [1.0, 250.0] thousand wafers');
  }
  if (doseMjCm2 < 30.0 || doseMjCm2 > 90.0) {
    throw new Error('doseMjCm2 must be within [30.0, 90.0] mJ/cm2');
  }
  if (reticleMultiplier < 1.0 || reticleMultiplier > 5.5) {
    throw new Error('reticleMultiplier must be within [1.0, 5.5]');
  }
  if (reflowTempC < 120.0 || reflowTempC > 300.0) {
    throw new Error('reflowTempC must be within [120.0, 300.0] C');
  }

  const lithoComparisons: Record<LithoNodeId, LithoNodeEvaluation> = {
    '3nm_n3e': evaluateLithoNode(LITHO_NODES['3nm_n3e'], waferVolumeK, doseMjCm2),
    '2nm_n2': evaluateLithoNode(LITHO_NODES['2nm_n2'], waferVolumeK, doseMjCm2),
    a14_1p4nm: evaluateLithoNode(LITHO_NODES.a14_1p4nm, waferVolumeK, doseMjCm2),
  };

  const selectedLitho = lithoComparisons[lithoNodeId];
  const activeSpec = LITHO_NODES[lithoNodeId];

  const volumeCurve: VolumeCrossoverPoint[] = [5, 10, 15, 25, 40, 60, 80, 100].map((volK) => {
    const pt = evaluateLithoNode(activeSpec, volK, doseMjCm2);
    return {
      wafer_volume_k: volK,
      low_na_wafer_cost_usd: pt.low_na_wafer_cost_usd,
      high_na_wafer_cost_usd: pt.high_na_wafer_cost_usd,
      high_na_savings_pct: pt.high_na_wafer_savings_pct,
    };
  });

  const [pkgW, pkgH, pkgDiag] = packageDimensionsFromReticle(reticleMultiplier);
  const organicWarpage = computePackageWarpageUm(reticleMultiplier, 'organic_cowos_l', reflowTempC);
  const glassWarpage = computePackageWarpageUm(
    reticleMultiplier,
    'glass_core_substrate',
    reflowTempC
  );
  const selectedWarpage = substrateType === 'organic_cowos_l' ? organicWarpage : glassWarpage;
  const warpageReductionPct =
    ((organicWarpage - glassWarpage) / Math.max(organicWarpage, 1e-6)) * 100.0;

  const coldJointRisk = selectedWarpage > JEDEC_WARPAGE_LIMIT_UM;
  const warpageMarginUm = JEDEC_WARPAGE_LIMIT_UM - selectedWarpage;
  const epeWarning = selectedLitho.high_na_epe_nm > 2.0;

  const warpageCurve: WarpageReticlePoint[] = [];
  for (let step = 0; step < 10; step++) {
    const mult = roundTo(1.0 + step * 0.5, 2);
    const [wMm, hMm] = packageDimensionsFromReticle(mult);
    const orgUm = computePackageWarpageUm(mult, 'organic_cowos_l', reflowTempC);
    const glsUm = computePackageWarpageUm(mult, 'glass_core_substrate', reflowTempC);
    warpageCurve.push({
      reticle_multiplier: mult,
      pkg_width_mm: roundTo(wMm, 1),
      pkg_height_mm: roundTo(hMm, 1),
      organic_warpage_um: roundTo(orgUm, 2),
      glass_core_warpage_um: roundTo(glsUm, 2),
      jedec_limit_um: JEDEC_WARPAGE_LIMIT_UM,
    });
  }

  let tapeoutVerdict: TapeoutVerdict;
  if (coldJointRisk && epeWarning) {
    tapeoutVerdict = 'CRITICAL_TAPEOUT_BLOCK';
  } else if (coldJointRisk) {
    tapeoutVerdict = 'SUBSTRATE_WARPAGE_FAIL';
  } else if (epeWarning) {
    tapeoutVerdict = 'STOCHASTIC_EPE_WARNING';
  } else {
    tapeoutVerdict = 'TAPEOUT_READY';
  }

  return {
    operating_point: {
      litho_node_id: lithoNodeId,
      litho_node_label: activeSpec.label,
      wafer_volume_k: roundTo(waferVolumeK, 1),
      dose_mj_cm2: roundTo(doseMjCm2, 1),
      reticle_multiplier: roundTo(reticleMultiplier, 2),
      package_width_mm: roundTo(pkgW, 1),
      package_height_mm: roundTo(pkgH, 1),
      package_diagonal_mm: roundTo(pkgDiag, 2),
      substrate_type: substrateType,
      substrate_label: SUBSTRATE_SPECS[substrateType].label,
      reflow_temp_c: roundTo(reflowTempC, 1),
    },
    constants: {
      euv_wavelength_nm: EUV_WAVELENGTH_NM,
      low_na: LOW_NA_EUV,
      high_na: HIGH_NA_EUV,
      rayleigh_k1_prod: RAYLEIGH_K1_PRODUCTION,
      jedec_warpage_limit_um: JEDEC_WARPAGE_LIMIT_UM,
      silicon_cte_ppm_c: SILICON_CTE_PPM_C,
    },
    selected_litho: selectedLitho,
    litho_node_comparisons: lithoComparisons,
    volume_crossover_curve: volumeCurve,
    warpage_summary: {
      selected_substrate: substrateType,
      selected_warpage_um: roundTo(selectedWarpage, 2),
      organic_warpage_um: roundTo(organicWarpage, 2),
      glass_core_warpage_um: roundTo(glassWarpage, 2),
      glass_core_warpage_reduction_pct: roundTo(warpageReductionPct, 2),
      jedec_limit_um: JEDEC_WARPAGE_LIMIT_UM,
      warpage_margin_um: roundTo(warpageMarginUm, 2),
      cold_joint_nwo_risk: coldJointRisk,
      organic_exceeds_jedec: organicWarpage > JEDEC_WARPAGE_LIMIT_UM,
      glass_core_clears_jedec: glassWarpage <= JEDEC_WARPAGE_LIMIT_UM,
    },
    warpage_reticle_curve: warpageCurve,
    checks: {
      high_na_single_expose_ready: selectedLitho.high_na_single_expose_capable,
      high_na_epe_under_2nm: !epeWarning,
      warpage_under_150um_jedec: !coldJointRisk,
      high_na_cost_competitive: selectedLitho.high_na_economically_favored,
    },
    tapeout_verdict: tapeoutVerdict,
  };
}

// ---------------------------------------------------------------------------
// v4.0 Wave 11: Rent's Rule Wirelength, Elmore RC STA Slack (WNS/TNS) &
//               CMOS Dynamic + Leakage Power (C*V^2*f + I_leak*V)
// ---------------------------------------------------------------------------

export const NODE_GATE_PITCH_UM: Record<ProcessNodeId, number> = {
  '5nm_finfet': 0.56,
  '3nm_gaa': 0.42,
  '2nm_gaa': 0.34,
};

export const NODE_BEOL_PARASITICS: Record<
  ProcessNodeId,
  readonly [number, number, number, number, number]
> = {
  // [r_wire_ohm_per_um, c_wire_ff_per_um, r_drv_ohm, c_load_ff, fo4_base_ps]
  '5nm_finfet': [0.145, 0.185, 380.0, 2.4, 9.2],
  '3nm_gaa': [0.215, 0.175, 340.0, 1.9, 7.4],
  '2nm_gaa': [0.295, 0.168, 310.0, 1.6, 6.1],
};

export const NODE_LEAKAGE_REF_A: Record<ProcessNodeId, number> = {
  '5nm_finfet': 95.0,
  '3nm_gaa': 128.0,
  '2nm_gaa': 112.0,
};

const STA_ENDPOINT_LENGTH_WEIGHTS: readonly number[] = [
  1.0, 0.96, 0.92, 0.88, 0.84, 0.8, 0.76, 0.72,
];

export interface RentsRuleWirelengthResult {
  node_id: ProcessNodeId;
  gate_count_m: number;
  rent_exponent_p: number;
  rent_coeff_k: number;
  fanout_avg: number;
  gate_pitch_um: number;
  io_terminals: number;
  avg_wirelength_pitches: number;
  avg_wirelength_um: number;
  critical_net_length_um: number;
  total_wirelength_km: number;
}

export interface ElmoreStaTimingResult {
  node_id: ProcessNodeId;
  wire_length_um: number;
  clock_freq_ghz: number;
  clock_period_ps: number;
  r_wire_total_ohm: number;
  c_wire_total_ff: number;
  elmore_rc_delay_ps: number;
  logic_delay_ps: number;
  setup_time_ps: number;
  clock_skew_jitter_ps: number;
  arrival_time_ps: number;
  setup_slack_ps: number;
  wns_ps: number;
  tns_ps: number;
  failing_endpoints: number;
  endpoint_slacks_ps: number[];
  fmax_ghz: number;
  timing_met: boolean;
}

export interface CmosPowerBreakdownResult {
  node_id: ProcessNodeId;
  cooling_mode: CoolingModeId;
  vdd_v: number;
  clock_freq_ghz: number;
  activity_factor_alpha: number;
  effective_cap_nf: number;
  evaluated_tj_c: number;
  p_dynamic_w: number;
  i_leak_a: number;
  p_leakage_w: number;
  p_total_w: number;
  leakage_share_pct: number;
  steady_state_tj_c: number;
  steady_state_p_leak_w: number;
  steady_state_p_total_w: number;
  steady_state_iterations: number;
  thermal_runaway_risk: boolean;
}

export function computeRentsRuleWirelength(
  nodeId: ProcessNodeId = '3nm_gaa',
  gateCountM = 120.0,
  rentExponentP = 0.62,
  rentCoeffK = 3.8,
  fanoutAvg = 3.2
): RentsRuleWirelengthResult {
  if (!(nodeId in PROCESS_NODES)) {
    throw new Error(`Unsupported process node: ${nodeId}`);
  }
  if (gateCountM < 1.0 || gateCountM > 2000.0) {
    throw new Error('gateCountM must be within [1.0, 2000.0] million gates');
  }
  if (rentExponentP < 0.4 || rentExponentP > 0.85) {
    throw new Error('rentExponentP must be within [0.40, 0.85]');
  }
  if (rentCoeffK < 1.0 || rentCoeffK > 8.0) {
    throw new Error('rentCoeffK must be within [1.0, 8.0]');
  }
  if (fanoutAvg < 1.5 || fanoutAvg > 8.0) {
    throw new Error('fanoutAvg must be within [1.5, 8.0]');
  }

  const nGates = gateCountM * 1e6;
  const gatePitchUm = NODE_GATE_PITCH_UM[nodeId];
  const ioTerminals = rentCoeffK * Math.pow(nGates, rentExponentP);
  const fanoutFactor = fanoutAvg / (fanoutAvg + 1.0);
  const lAvgPitches =
    2.85 *
    fanoutFactor *
    Math.pow(nGates, rentExponentP - 0.5) *
    (1.0 + 0.14 * Math.log10(nGates));
  const lAvgUm = lAvgPitches * gatePitchUm;
  const lCriticalUm = lAvgUm * 42.0;
  const totalWirelengthKm = (nGates * fanoutFactor * lAvgUm) / 1e9;

  return {
    node_id: nodeId,
    gate_count_m: roundTo(gateCountM, 2),
    rent_exponent_p: roundTo(rentExponentP, 3),
    rent_coeff_k: roundTo(rentCoeffK, 3),
    fanout_avg: roundTo(fanoutAvg, 2),
    gate_pitch_um: gatePitchUm,
    io_terminals: roundTo(ioTerminals, 1),
    avg_wirelength_pitches: roundTo(lAvgPitches, 3),
    avg_wirelength_um: roundTo(lAvgUm, 3),
    critical_net_length_um: roundTo(lCriticalUm, 2),
    total_wirelength_km: roundTo(totalWirelengthKm, 3),
  };
}

export function analyzeElmoreStaTiming(
  nodeId: ProcessNodeId = '3nm_gaa',
  wireLengthUm = 850.0,
  clockFreqGhz = 3.2,
  vddV = VDD_NOMINAL_V,
  tjC = 95.0,
  irDropPct = 3.3,
  logicDepth = 14
): ElmoreStaTimingResult {
  if (!(nodeId in PROCESS_NODES)) {
    throw new Error(`Unsupported process node: ${nodeId}`);
  }
  if (wireLengthUm < 10.0 || wireLengthUm > 5000.0) {
    throw new Error('wireLengthUm must be within [10.0, 5000.0] um');
  }
  if (clockFreqGhz < 0.5 || clockFreqGhz > 6.5) {
    throw new Error('clockFreqGhz must be within [0.5, 6.5] GHz');
  }
  if (vddV < 0.55 || vddV > 1.1) {
    throw new Error('vddV must be within [0.55, 1.10] V');
  }
  if (tjC < 25.0 || tjC > 150.0) {
    throw new Error('tjC must be within [25.0, 150.0] C');
  }
  if (irDropPct < 0.0 || irDropPct > 20.0) {
    throw new Error('irDropPct must be within [0.0, 20.0] %');
  }
  if (logicDepth < 4 || logicDepth > 40) {
    throw new Error('logicDepth must be within [4, 40]');
  }

  const [rWire0, cWire0, rDrvOhm, cLoadFf, fo4BasePs] = NODE_BEOL_PARASITICS[nodeId];
  const tempRScale = 1.0 + 0.0039 * (tjC - 25.0);
  const rWirePerUm = rWire0 * tempRScale;

  const vddScale = Math.pow(0.75 / vddV, 1.25);
  const irDerate = 1.0 + (irDropPct / 100.0) * 2.1;
  const tempGateScale = 1.0 + 0.0016 * (tjC - 25.0);
  const logicDelayPs = logicDepth * fo4BasePs * vddScale * irDerate * tempGateScale;

  const clockPeriodPs = 1000.0 / clockFreqGhz;
  const setupTimePs = 14.0;
  const clockSkewJitterPs = 12.0 + irDropPct * 2.8;

  const elmoreForLen = (lengthUm: number): [number, number, number] => {
    const rTot = rWirePerUm * lengthUm;
    const cTot = cWire0 * lengthUm;
    const delayPs =
      (rDrvOhm * (cTot + cLoadFf) + 0.5 * rTot * cTot + rTot * cLoadFf) * 1e-3;
    return [rTot, cTot, delayPs];
  };

  const [rWireOhm, cWireFf, elmoreDelayPs] = elmoreForLen(wireLengthUm);
  const arrivalTimePs = logicDelayPs + elmoreDelayPs;
  const setupSlackPs = clockPeriodPs - setupTimePs - clockSkewJitterPs - arrivalTimePs;
  const wnsPs = Math.min(0.0, setupSlackPs);

  const endpointSlacks: number[] = [];
  let tnsPs = 0.0;
  let failingEndpoints = 0;
  for (const weight of STA_ENDPOINT_LENGTH_WEIGHTS) {
    const [, , epElmore] = elmoreForLen(wireLengthUm * weight);
    const epArrival = logicDelayPs * (0.86 + 0.14 * weight) + epElmore;
    const epSlack = clockPeriodPs - setupTimePs - clockSkewJitterPs - epArrival;
    endpointSlacks.push(roundTo(epSlack, 2));
    if (epSlack < 0.0) {
      tnsPs += epSlack;
      failingEndpoints += 1;
    }
  }

  const fmaxGhz = 1000.0 / Math.max(arrivalTimePs + setupTimePs + clockSkewJitterPs, 1.0);
  const timingMet = setupSlackPs >= 0.0;

  return {
    node_id: nodeId,
    wire_length_um: roundTo(wireLengthUm, 2),
    clock_freq_ghz: roundTo(clockFreqGhz, 3),
    clock_period_ps: roundTo(clockPeriodPs, 2),
    r_wire_total_ohm: roundTo(rWireOhm, 2),
    c_wire_total_ff: roundTo(cWireFf, 2),
    elmore_rc_delay_ps: roundTo(elmoreDelayPs, 2),
    logic_delay_ps: roundTo(logicDelayPs, 2),
    setup_time_ps: setupTimePs,
    clock_skew_jitter_ps: roundTo(clockSkewJitterPs, 2),
    arrival_time_ps: roundTo(arrivalTimePs, 2),
    setup_slack_ps: roundTo(setupSlackPs, 2),
    wns_ps: roundTo(wnsPs, 2),
    tns_ps: roundTo(tnsPs, 2),
    failing_endpoints: failingEndpoints,
    endpoint_slacks_ps: endpointSlacks,
    fmax_ghz: roundTo(fmaxGhz, 3),
    timing_met: timingMet,
  };
}

export function computeCmosPowerBreakdown(
  nodeId: ProcessNodeId = '3nm_gaa',
  vddV = VDD_NOMINAL_V,
  clockFreqGhz = 3.2,
  activityFactorAlpha = 0.28,
  effectiveCapNf = 920.0,
  tjC = 95.0,
  coolingMode: CoolingModeId = 'liquid_coldplate'
): CmosPowerBreakdownResult {
  if (!(nodeId in PROCESS_NODES)) {
    throw new Error(`Unsupported process node: ${nodeId}`);
  }
  if (!(coolingMode in COOLING_MODES)) {
    throw new Error(`Unsupported cooling mode: ${coolingMode}`);
  }
  if (vddV < 0.55 || vddV > 1.1) {
    throw new Error('vddV must be within [0.55, 1.10] V');
  }
  if (clockFreqGhz < 0.5 || clockFreqGhz > 6.5) {
    throw new Error('clockFreqGhz must be within [0.5, 6.5] GHz');
  }
  if (activityFactorAlpha < 0.05 || activityFactorAlpha > 1.0) {
    throw new Error('activityFactorAlpha must be within [0.05, 1.0]');
  }
  if (effectiveCapNf < 50.0 || effectiveCapNf > 5000.0) {
    throw new Error('effectiveCapNf must be within [50.0, 5000.0] nF');
  }
  if (tjC < 25.0 || tjC > 150.0) {
    throw new Error('tjC must be within [25.0, 150.0] C');
  }

  const iLeakRef = NODE_LEAKAGE_REF_A[nodeId];
  const pDynamicW = activityFactorAlpha * effectiveCapNf * (vddV * vddV) * clockFreqGhz;

  const leakAtTemp = (tempC: number): [number, number] => {
    const iA = iLeakRef * Math.exp((tempC - 85.0) / 38.0) * Math.pow(vddV / 0.75, 1.5);
    return [iA, iA * vddV];
  };

  const [iLeakA, pLeakageW] = leakAtTemp(tjC);
  const pTotalW = pDynamicW + pLeakageW;
  const leakageSharePct = (pLeakageW / Math.max(pTotalW, 1e-6)) * 100.0;

  const cooling = COOLING_MODES[coolingMode];
  let tCur = cooling.ambient_temp_c + pDynamicW * cooling.r_th_c_per_w;
  let runaway = false;
  let iters = 0;
  for (let step = 1; step <= 60; step++) {
    iters = step;
    const [, pL] = leakAtTemp(Math.min(tCur, 220.0));
    const tNext = cooling.ambient_temp_c + (pDynamicW + pL) * cooling.r_th_c_per_w;
    if (tNext >= 220.0) {
      tCur = 220.0;
      runaway = true;
      break;
    }
    if (Math.abs(tNext - tCur) < 1e-6) {
      tCur = tNext;
      break;
    }
    tCur = tNext;
  }

  const [, steadyPLeakW] = leakAtTemp(tCur);
  const steadyPTotalW = pDynamicW + steadyPLeakW;

  return {
    node_id: nodeId,
    cooling_mode: coolingMode,
    vdd_v: roundTo(vddV, 3),
    clock_freq_ghz: roundTo(clockFreqGhz, 3),
    activity_factor_alpha: roundTo(activityFactorAlpha, 3),
    effective_cap_nf: roundTo(effectiveCapNf, 2),
    evaluated_tj_c: roundTo(tjC, 2),
    p_dynamic_w: roundTo(pDynamicW, 3),
    i_leak_a: roundTo(iLeakA, 3),
    p_leakage_w: roundTo(pLeakageW, 3),
    p_total_w: roundTo(pTotalW, 3),
    leakage_share_pct: roundTo(leakageSharePct, 2),
    steady_state_tj_c: roundTo(tCur, 2),
    steady_state_p_leak_w: roundTo(steadyPLeakW, 3),
    steady_state_p_total_w: roundTo(steadyPTotalW, 3),
    steady_state_iterations: iters,
    thermal_runaway_risk: runaway || tCur > TJ_THROTTLE_LIMIT_C,
  };
}
