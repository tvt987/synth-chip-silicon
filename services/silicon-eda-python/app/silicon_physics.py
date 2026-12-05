"""Deterministic 3nm GAA Semiconductor Packaging, Thermal FEA & 300mm Wafer Yield Engine.

Implements exact closed-form foundry yield models (Negative Binomial, Murphy, Poisson),
circular 300mm wafer Die-Per-Wafer (DPW) stepping with 3mm edge exclusion and 80um scribe lanes,
2.5D CoWoS-L 16x16 finite-difference Gauss-Seidel steady-state thermal diffusion FEA,
UCIe 2.0 Die-to-Die interconnect shoreline & power modeling, and DEF 5.8 floorplan export.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Literal, Tuple

ProcessNodeId = Literal["5nm_finfet", "3nm_gaa", "2nm_gaa"]
TopologyId = Literal["monolithic_814", "dual_410", "quad_205"]
CoolingModeId = Literal["air_heatsink", "liquid_coldplate", "two_phase_immersion"]
UciePackageTierId = Literal["standard_2d", "advanced_cowos_l", "hybrid_3d_soic"]
PdnArchitectureId = Literal["fspdn_frontside", "bspdn_powervia", "bspdn_tsmc_spr"]
LithoNodeId = Literal["3nm_n3e", "2nm_n2", "a14_1p4nm"]
SubstrateTypeId = Literal["organic_cowos_l", "glass_core_substrate"]
CellZone = Literal["COMPUTE", "HBM4", "UCIE_BRIDGE", "INTERPOSER", "SUBSTRATE"]

WAFER_DIAMETER_MM = 300.0
WAFER_RADIUS_MM = WAFER_DIAMETER_MM / 2.0
EDGE_EXCLUSION_MM = 3.0
EFFECTIVE_WAFER_RADIUS_MM = WAFER_RADIUS_MM - EDGE_EXCLUSION_MM  # 147.0 mm
SCRIBE_LANE_MM = 0.08  # 80 microns

THERMAL_GRID_SIZE = 16
PACKAGE_SIZE_MM = 64.0
CELL_SIZE_MM = PACKAGE_SIZE_MM / THERMAL_GRID_SIZE  # 4.0 mm
TJ_THROTTLE_LIMIT_C = 105.0
HBM4_REFRESH_LIMIT_C = 85.0
HBM4_STACK_COUNT = 8
DEFAULT_HBM4_POWER_PER_STACK_W = 35.0

VDD_NOMINAL_V = 0.75
IR_DROP_TIMING_LIMIT_PCT = 5.0
EM_MTTF_TARGET_YEARS = 10.0
EM_CURRENT_DENSITY_LIMIT_MA_CM2 = 1.25
BOLTZMANN_EV_PER_K = 8.617333262e-5
BLACKS_CURRENT_EXPONENT_N = 1.8
BLACKS_PREFACTOR_A_YRS = 2.4e-11
EM_REFERENCE_TEMP_C = 85.0

EUV_WAVELENGTH_NM = 13.5
LOW_NA_EUV = 0.33
HIGH_NA_EUV = 0.55
RAYLEIGH_K1_PRODUCTION = 0.32
RAYLEIGH_K1_LIMIT = 0.25
EUV_MASK_NRE_USD = 285000.0
SILICON_CTE_PPM_C = 2.6
REFLOW_STRESS_FREE_TEMP_C = 25.0
DEFAULT_REFLOW_TEMP_C = 260.0
JEDEC_WARPAGE_LIMIT_UM = 150.0
WARPAGE_PLATE_COEFF = 5.6e-6
ORGANIC_REFERENCE_MODULUS_GPA = 24.0


@dataclass(frozen=True)
class ProcessNodeSpec:
    node_id: ProcessNodeId
    label: str
    wafer_cost_usd: float
    default_d0: float
    clustering_alpha: float
    transistor_density_mtr_mm2: float
    logic_power_scale: float


@dataclass(frozen=True)
class TopologySpec:
    topology_id: TopologyId
    label: str
    die_count: int
    die_width_mm: float
    die_height_mm: float
    packaging_cost_usd: float
    assembly_yield: float
    ucie_shoreline_mm: float
    ucie_bridge_count: int

    @property
    def single_die_area_mm2(self) -> float:
        return round(self.die_width_mm * self.die_height_mm, 4)

    @property
    def total_silicon_area_mm2(self) -> float:
        return round(self.single_die_area_mm2 * self.die_count, 4)


@dataclass(frozen=True)
class CoolingModeSpec:
    cooling_id: CoolingModeId
    label: str
    r_th_c_per_w: float
    ambient_temp_c: float
    lateral_conductance_w_per_k: float


@dataclass(frozen=True)
class UcieTierSpec:
    tier_id: UciePackageTierId
    label: str
    bump_pitch_um: float
    lanes_per_mm_unidir: float
    energy_pj_at_32gts: float
    latency_ns: float
    routing_layers: int
    max_shoreline_budget_mm: float


@dataclass(frozen=True)
class PdnArchitectureSpec:
    pdn_id: PdnArchitectureId
    label: str
    short_label: str
    r_static_uohm_3nm: float
    r_dynamic_uohm_3nm: float
    m1_m2_eff_area_cm2_3nm: float
    activation_energy_ev: float
    metal_routing_freed_pct: float
    wafer_backside_cost_adder_pct: float


@dataclass(frozen=True)
class LithoNodeSpec:
    litho_node_id: LithoNodeId
    label: str
    short_label: str
    target_metal_pitch_nm: float
    low_na_euv_masks: int
    high_na_euv_masks: int
    low_na_base_epe_nm: float
    high_na_base_epe_nm: float
    low_na_base_wafer_cost_usd: float
    high_na_tool_adder_usd: float
    process_step_cost_per_mask_usd: float


@dataclass(frozen=True)
class SubstrateSpec:
    substrate_id: SubstrateTypeId
    label: str
    short_label: str
    effective_cte_ppm_c: float
    youngs_modulus_gpa: float
    core_thickness_mm: float
    cost_adder_pct: float


PROCESS_NODES: Dict[ProcessNodeId, ProcessNodeSpec] = {
    "5nm_finfet": ProcessNodeSpec(
        node_id="5nm_finfet",
        label="5nm FinFET (N5)",
        wafer_cost_usd=16500.0,
        default_d0=0.08,
        clustering_alpha=2.8,
        transistor_density_mtr_mm2=138.2,
        logic_power_scale=1.18,
    ),
    "3nm_gaa": ProcessNodeSpec(
        node_id="3nm_gaa",
        label="3nm GAA (N3E)",
        wafer_cost_usd=20500.0,
        default_d0=0.14,
        clustering_alpha=2.5,
        transistor_density_mtr_mm2=215.6,
        logic_power_scale=1.00,
    ),
    "2nm_gaa": ProcessNodeSpec(
        node_id="2nm_gaa",
        label="2nm GAA (N2 Nanosheet)",
        wafer_cost_usd=26000.0,
        default_d0=0.24,
        clustering_alpha=2.2,
        transistor_density_mtr_mm2=313.0,
        logic_power_scale=0.88,
    ),
}

TOPOLOGIES: Dict[TopologyId, TopologySpec] = {
    "monolithic_814": TopologySpec(
        topology_id="monolithic_814",
        label="MONOLITHIC 814mm2",
        die_count=1,
        die_width_mm=25.0,
        die_height_mm=32.56,
        packaging_cost_usd=220.0,
        assembly_yield=0.985,
        ucie_shoreline_mm=0.0,
        ucie_bridge_count=0,
    ),
    "dual_410": TopologySpec(
        topology_id="dual_410",
        label="2x CHIPLETS",
        die_count=2,
        die_width_mm=20.0,
        die_height_mm=20.5,
        packaging_cost_usd=250.0,
        assembly_yield=0.980,
        ucie_shoreline_mm=18.0,
        ucie_bridge_count=1,
    ),
    "quad_205": TopologySpec(
        topology_id="quad_205",
        label="4x CHIPLETS",
        die_count=4,
        die_width_mm=12.5,
        die_height_mm=16.4,
        packaging_cost_usd=265.0,
        assembly_yield=0.975,
        ucie_shoreline_mm=52.0,
        ucie_bridge_count=4,
    ),
}

COOLING_MODES: Dict[CoolingModeId, CoolingModeSpec] = {
    "air_heatsink": CoolingModeSpec(
        cooling_id="air_heatsink",
        label="Air Heat-Sink (0.22 C/W)",
        r_th_c_per_w=0.22,
        ambient_temp_c=25.0,
        lateral_conductance_w_per_k=0.72,
    ),
    "liquid_coldplate": CoolingModeSpec(
        cooling_id="liquid_coldplate",
        label="Direct-to-Chip Liquid Coldplate (0.065 C/W)",
        r_th_c_per_w=0.065,
        ambient_temp_c=25.0,
        lateral_conductance_w_per_k=0.92,
    ),
    "two_phase_immersion": CoolingModeSpec(
        cooling_id="two_phase_immersion",
        label="Two-Phase Immersion Cooling (0.038 C/W)",
        r_th_c_per_w=0.038,
        ambient_temp_c=25.0,
        lateral_conductance_w_per_k=1.10,
    ),
}

UCIE_TIERS: Dict[UciePackageTierId, UcieTierSpec] = {
    "standard_2d": UcieTierSpec(
        tier_id="standard_2d",
        label="UCIe-S Standard 2D Organic (100um)",
        bump_pitch_um=100.0,
        lanes_per_mm_unidir=8.75,
        energy_pj_at_32gts=0.82,
        latency_ns=4.2,
        routing_layers=12,
        max_shoreline_budget_mm=68.0,
    ),
    "advanced_cowos_l": UcieTierSpec(
        tier_id="advanced_cowos_l",
        label="UCIe-A 2.5D CoWoS-L LSI Bridge (25um)",
        bump_pitch_um=25.0,
        lanes_per_mm_unidir=41.15,
        energy_pj_at_32gts=0.34,
        latency_ns=1.7,
        routing_layers=6,
        max_shoreline_budget_mm=76.0,
    ),
    "hybrid_3d_soic": UcieTierSpec(
        tier_id="hybrid_3d_soic",
        label="UCIe-3D Hybrid Bonding SoIC-X (9um)",
        bump_pitch_um=9.0,
        lanes_per_mm_unidir=118.5,
        energy_pj_at_32gts=0.12,
        latency_ns=0.75,
        routing_layers=4,
        max_shoreline_budget_mm=92.0,
    ),
}

PDN_ARCHITECTURES: Dict[PdnArchitectureId, PdnArchitectureSpec] = {
    "fspdn_frontside": PdnArchitectureSpec(
        pdn_id="fspdn_frontside",
        label="Frontside PDN (M1-M15 BEOL)",
        short_label="FSPDN (M1-M15)",
        r_static_uohm_3nm=28.0,
        r_dynamic_uohm_3nm=16.0,
        m1_m2_eff_area_cm2_3nm=8.0e-4,
        activation_energy_ev=0.85,
        metal_routing_freed_pct=0.0,
        wafer_backside_cost_adder_pct=0.0,
    ),
    "bspdn_powervia": PdnArchitectureSpec(
        pdn_id="bspdn_powervia",
        label="BSPDN Intel PowerVia (Backside BM0-BM3 + nTSV)",
        short_label="BSPDN POWERVIA",
        r_static_uohm_3nm=9.5,
        r_dynamic_uohm_3nm=6.0,
        m1_m2_eff_area_cm2_3nm=2.08e-3,
        activation_energy_ev=0.85,
        metal_routing_freed_pct=18.0,
        wafer_backside_cost_adder_pct=4.5,
    ),
    "bspdn_tsmc_spr": PdnArchitectureSpec(
        pdn_id="bspdn_tsmc_spr",
        label="BSPDN TSMC Super Power Rail (A16 Direct Backside)",
        short_label="TSMC SUPER RAIL",
        r_static_uohm_3nm=8.4,
        r_dynamic_uohm_3nm=5.4,
        m1_m2_eff_area_cm2_3nm=2.32e-3,
        activation_energy_ev=0.86,
        metal_routing_freed_pct=22.0,
        wafer_backside_cost_adder_pct=6.2,
    ),
}

NODE_PDN_SCALING: Dict[ProcessNodeId, Tuple[float, float]] = {
    # (resistance_multiplier, effective_metal_area_multiplier)
    "5nm_finfet": (0.90, 1.12),
    "3nm_gaa": (1.00, 1.00),
    "2nm_gaa": (1.14, 0.88),
}

TOPOLOGY_PDN_SCALING: Dict[TopologyId, float] = {
    "monolithic_814": 1.06,
    "dual_410": 1.02,
    "quad_205": 1.00,
}

LITHO_NODES: Dict[LithoNodeId, LithoNodeSpec] = {
    "3nm_n3e": LithoNodeSpec(
        litho_node_id="3nm_n3e",
        label="3nm GAA (N3E)",
        short_label="3nm (N3E)",
        target_metal_pitch_nm=23.0,
        low_na_euv_masks=25,
        high_na_euv_masks=17,
        low_na_base_epe_nm=2.65,
        high_na_base_epe_nm=1.55,
        low_na_base_wafer_cost_usd=20500.0,
        high_na_tool_adder_usd=2450.0,
        process_step_cost_per_mask_usd=260.0,
    ),
    "2nm_n2": LithoNodeSpec(
        litho_node_id="2nm_n2",
        label="2nm GAA (N2 Nanosheet)",
        short_label="2nm (N2)",
        target_metal_pitch_nm=20.0,
        low_na_euv_masks=34,
        high_na_euv_masks=22,
        low_na_base_epe_nm=3.15,
        high_na_base_epe_nm=1.62,
        low_na_base_wafer_cost_usd=26000.0,
        high_na_tool_adder_usd=2350.0,
        process_step_cost_per_mask_usd=285.0,
    ),
    "a14_1p4nm": LithoNodeSpec(
        litho_node_id="a14_1p4nm",
        label="A14 (1.4nm Nanosheet)",
        short_label="A14 (1.4nm)",
        target_metal_pitch_nm=16.5,
        low_na_euv_masks=46,
        high_na_euv_masks=27,
        low_na_base_epe_nm=3.95,
        high_na_base_epe_nm=1.78,
        low_na_base_wafer_cost_usd=32500.0,
        high_na_tool_adder_usd=2250.0,
        process_step_cost_per_mask_usd=315.0,
    ),
}

SUBSTRATE_SPECS: Dict[SubstrateTypeId, SubstrateSpec] = {
    "organic_cowos_l": SubstrateSpec(
        substrate_id="organic_cowos_l",
        label="CoWoS-L Organic ABF Substrate (CTE 15.5 ppm/C)",
        short_label="ORGANIC COWOS-L",
        effective_cte_ppm_c=15.5,
        youngs_modulus_gpa=24.0,
        core_thickness_mm=1.6,
        cost_adder_pct=0.0,
    ),
    "glass_core_substrate": SubstrateSpec(
        substrate_id="glass_core_substrate",
        label="Glass Core TGV Substrate (CTE 5.8 ppm/C eff)",
        short_label="GLASS CORE TGV",
        effective_cte_ppm_c=5.8,
        youngs_modulus_gpa=72.0,
        core_thickness_mm=1.4,
        cost_adder_pct=14.5,
    ),
}


class DeterministicLCG:
    """Bit-exact 32-bit LCG shared identically between Python backend and TypeScript twin."""

    def __init__(self, seed: int) -> None:
        self.state = seed & 0xFFFFFFFF

    def next_float(self) -> float:
        self.state = (1664525 * self.state + 1013904223) & 0xFFFFFFFF
        return self.state / 4294967296.0


def negative_binomial_yield(die_area_mm2: float, d0_per_cm2: float, alpha: float) -> float:
    """Stapper Negative Binomial defect yield model: Y = (1 + D0*A/alpha)^(-alpha)."""
    if d0_per_cm2 <= 0.0 or die_area_mm2 <= 0.0:
        return 1.0
    area_cm2 = die_area_mm2 / 100.0
    return float((1.0 + (d0_per_cm2 * area_cm2) / alpha) ** (-alpha))


def murphy_yield(die_area_mm2: float, d0_per_cm2: float) -> float:
    """Murphy triangular defect-density yield model: Y = ((1 - exp(-D0*A)) / (D0*A))^2."""
    if d0_per_cm2 <= 0.0 or die_area_mm2 <= 0.0:
        return 1.0
    x = d0_per_cm2 * (die_area_mm2 / 100.0)
    if x < 1e-9:
        return 1.0
    ratio = (1.0 - math.exp(-x)) / x
    return float(ratio * ratio)


def poisson_yield(die_area_mm2: float, d0_per_cm2: float) -> float:
    """Uniform Poisson defect yield model: Y = exp(-D0*A)."""
    if d0_per_cm2 <= 0.0 or die_area_mm2 <= 0.0:
        return 1.0
    return float(math.exp(-d0_per_cm2 * (die_area_mm2 / 100.0)))


def _all_corners_inside_wafer(
    cx: float, cy: float, width_mm: float, height_mm: float, r_eff: float
) -> bool:
    hw = width_mm / 2.0
    hh = height_mm / 2.0
    r2 = r_eff * r_eff + 1e-9
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            x = cx + sx * hw
            y = cy + sy * hh
            if x * x + y * y > r2:
                return False
    return True


def compute_exact_wafer_dies(
    die_width_mm: float,
    die_height_mm: float,
    wafer_diameter_mm: float = WAFER_DIAMETER_MM,
    edge_exclusion_mm: float = EDGE_EXCLUSION_MM,
    scribe_lane_mm: float = SCRIBE_LANE_MM,
) -> Tuple[List[Tuple[float, float]], Tuple[float, float]]:
    """Compute exact 300mm circular wafer stepping maximizing valid full dies."""
    r_eff = wafer_diameter_mm / 2.0 - edge_exclusion_mm
    pitch_x = die_width_mm + scribe_lane_mm
    pitch_y = die_height_mm + scribe_lane_mm
    nx = int(math.ceil(r_eff / pitch_x)) + 1
    ny = int(math.ceil(r_eff / pitch_y)) + 1

    best_coords: List[Tuple[float, float]] = []
    best_offset: Tuple[float, float] = (0.0, 0.0)

    for ox, oy in ((0.0, 0.0), (0.5, 0.0), (0.0, 0.5), (0.5, 0.5)):
        coords: List[Tuple[float, float]] = []
        for iy in range(-ny, ny + 1):
            cy = (iy + oy) * pitch_y
            for ix in range(-nx, nx + 1):
                cx = (ix + ox) * pitch_x
                if _all_corners_inside_wafer(cx, cy, die_width_mm, die_height_mm, r_eff):
                    coords.append((round(cx, 3), round(cy, 3)))
        if len(coords) > len(best_coords):
            best_coords = coords
            best_offset = (ox, oy)

    return best_coords, best_offset


def _generate_clustered_defects(
    d0_per_cm2: float, alpha: float, r_eff: float, seed: int
) -> List[Tuple[float, float]]:
    """Generate deterministic clustered spatial wafer defects matching D0 and alpha."""
    usable_area_cm2 = math.pi * ((r_eff / 10.0) ** 2)
    defect_count = max(0, int(round(d0_per_cm2 * usable_area_cm2)))
    if defect_count == 0:
        return []

    rng = DeterministicLCG(seed)
    cluster_count = max(3, int(round(alpha * 2.4)))
    clusters: List[Tuple[float, float]] = []
    for _ in range(cluster_count):
        angle = rng.next_float() * 2.0 * math.pi
        radius = r_eff * 0.82 * math.sqrt(rng.next_float())
        clusters.append((radius * math.cos(angle), radius * math.sin(angle)))

    defects: List[Tuple[float, float]] = []
    r_limit = r_eff * 0.985
    for idx in range(defect_count):
        if rng.next_float() < 0.45:
            cx, cy = clusters[idx % cluster_count]
            u1 = max(1e-7, rng.next_float())
            u2 = rng.next_float()
            mag = math.sqrt(-2.0 * math.log(u1)) * 22.0
            theta = 2.0 * math.pi * u2
            x = cx + mag * math.cos(theta)
            y = cy + mag * math.sin(theta)
            dist = math.hypot(x, y)
            if dist > r_limit:
                scale = r_limit / dist
                x *= scale
                y *= scale
        else:
            angle = rng.next_float() * 2.0 * math.pi
            radius = r_limit * math.sqrt(rng.next_float())
            x = radius * math.cos(angle)
            y = radius * math.sin(angle)
        defects.append((round(x, 2), round(y, 2)))
    return defects


def evaluate_topology_economics(
    node: ProcessNodeSpec,
    topology: TopologySpec,
    d0_per_cm2: float,
) -> Dict[str, object]:
    """Compute exact DPW, analytical yields, and cost-per-good-package for a topology."""
    coords, offset = compute_exact_wafer_dies(topology.die_width_mm, topology.die_height_mm)
    dpw = len(coords)
    area_mm2 = topology.single_die_area_mm2

    y_nb = negative_binomial_yield(area_mm2, d0_per_cm2, node.clustering_alpha)
    y_murphy = murphy_yield(area_mm2, d0_per_cm2)
    y_poisson = poisson_yield(area_mm2, d0_per_cm2)

    expected_good_dies = dpw * y_nb
    good_packages_per_wafer = expected_good_dies / topology.die_count
    cost_per_good_die_usd = node.wafer_cost_usd / max(expected_good_dies, 1e-6)
    compute_silicon_cost_per_pkg_usd = node.wafer_cost_usd / max(good_packages_per_wafer, 1e-6)
    total_cost_per_good_pkg_usd = (
        compute_silicon_cost_per_pkg_usd + topology.packaging_cost_usd
    ) / topology.assembly_yield

    usable_wafer_area_mm2 = math.pi * (EFFECTIVE_WAFER_RADIUS_MM ** 2)
    wafer_area_utilization_pct = (dpw * area_mm2 / usable_wafer_area_mm2) * 100.0
    transistor_count_billions = (
        topology.total_silicon_area_mm2 * node.transistor_density_mtr_mm2
    ) / 1000.0

    return {
        "topology_id": topology.topology_id,
        "label": topology.label,
        "die_count": topology.die_count,
        "die_width_mm": topology.die_width_mm,
        "die_height_mm": topology.die_height_mm,
        "single_die_area_mm2": area_mm2,
        "total_silicon_area_mm2": topology.total_silicon_area_mm2,
        "gross_dies_per_wafer": dpw,
        "reticle_phase_offset": [offset[0], offset[1]],
        "wafer_area_utilization_pct": round(wafer_area_utilization_pct, 2),
        "negative_binomial_yield": round(y_nb, 5),
        "murphy_yield": round(y_murphy, 5),
        "poisson_yield": round(y_poisson, 5),
        "expected_good_dies_per_wafer": round(expected_good_dies, 2),
        "good_packages_per_wafer": round(good_packages_per_wafer, 2),
        "cost_per_good_die_usd": round(cost_per_good_die_usd, 2),
        "compute_silicon_cost_per_package_usd": round(compute_silicon_cost_per_pkg_usd, 2),
        "packaging_cost_usd": topology.packaging_cost_usd,
        "assembly_yield": topology.assembly_yield,
        "total_cost_per_good_package_usd": round(total_cost_per_good_pkg_usd, 2),
        "transistor_count_billions": round(transistor_count_billions, 1),
    }


def analyze_wafer_yield(
    node_id: ProcessNodeId = "3nm_gaa",
    topology_id: TopologyId = "quad_205",
    d0_per_cm2: float = 0.20,
    seed: int = 42031337,
) -> Dict[str, object]:
    """Full 300mm wafer DPW, defect map, monolithic vs chiplet disaggregation FinOps analysis."""
    if node_id not in PROCESS_NODES:
        raise ValueError(f"Unsupported process node: {node_id}")
    if topology_id not in TOPOLOGIES:
        raise ValueError(f"Unsupported topology: {topology_id}")
    if not (0.0 <= d0_per_cm2 <= 1.0):
        raise ValueError("Defect density d0_per_cm2 must be within [0.0, 1.0]")

    node = PROCESS_NODES[node_id]
    selected_topo = TOPOLOGIES[topology_id]

    comparisons: Dict[str, Dict[str, object]] = {}
    for tid, topo in TOPOLOGIES.items():
        comparisons[tid] = evaluate_topology_economics(node, topo, d0_per_cm2)

    mono_cost = float(comparisons["monolithic_814"]["total_cost_per_good_package_usd"])
    for tid, econ in comparisons.items():
        pkg_cost = float(econ["total_cost_per_good_package_usd"])
        savings_pct = ((mono_cost - pkg_cost) / mono_cost) * 100.0 if mono_cost > 0 else 0.0
        econ["cost_reduction_vs_monolithic_pct"] = round(savings_pct, 2)

    # Build deterministic 300mm wafer die map & defect overlay for selected topology
    coords, _ = compute_exact_wafer_dies(selected_topo.die_width_mm, selected_topo.die_height_mm)
    defects = _generate_clustered_defects(
        d0_per_cm2, node.clustering_alpha, EFFECTIVE_WAFER_RADIUS_MM, seed
    )

    hw = selected_topo.die_width_mm / 2.0
    hh = selected_topo.die_height_mm / 2.0
    dies_payload: List[Dict[str, object]] = []
    simulated_good = 0
    for idx, (cx, cy) in enumerate(coords):
        hit_count = 0
        for dx, dy in defects:
            if (cx - hw) <= dx <= (cx + hw) and (cy - hh) <= dy <= (cy + hh):
                hit_count += 1
        is_good = hit_count == 0
        if is_good:
            simulated_good += 1
        dies_payload.append(
            {
                "id": idx,
                "cx_mm": cx,
                "cy_mm": cy,
                "status": "good" if is_good else "defective",
                "defect_hits": hit_count,
            }
        )

    # D0 sweep curve (0.05 -> 0.45 defects/cm2)
    sweep_curve: List[Dict[str, float]] = []
    for step in range(9):
        d0_pt = round(0.05 + step * 0.05, 2)
        m_econ = evaluate_topology_economics(node, TOPOLOGIES["monolithic_814"], d0_pt)
        d_econ = evaluate_topology_economics(node, TOPOLOGIES["dual_410"], d0_pt)
        q_econ = evaluate_topology_economics(node, TOPOLOGIES["quad_205"], d0_pt)
        m_usd = float(m_econ["total_cost_per_good_package_usd"])
        q_usd = float(q_econ["total_cost_per_good_package_usd"])
        sweep_curve.append(
            {
                "d0_per_cm2": d0_pt,
                "monolithic_cost_usd": m_usd,
                "dual_chiplet_cost_usd": float(d_econ["total_cost_per_good_package_usd"]),
                "quad_chiplet_cost_usd": q_usd,
                "quad_savings_pct": round(((m_usd - q_usd) / m_usd) * 100.0, 2),
                "monolithic_yield_pct": round(float(m_econ["negative_binomial_yield"]) * 100.0, 2),
                "quad_yield_pct": round(float(q_econ["negative_binomial_yield"]) * 100.0, 2),
            }
        )

    selected_econ = comparisons[topology_id]
    quad_savings_pct = float(comparisons["quad_205"]["cost_reduction_vs_monolithic_pct"])

    return {
        "wafer_spec": {
            "diameter_mm": WAFER_DIAMETER_MM,
            "edge_exclusion_mm": EDGE_EXCLUSION_MM,
            "effective_radius_mm": EFFECTIVE_WAFER_RADIUS_MM,
            "scribe_lane_um": int(SCRIBE_LANE_MM * 1000),
        },
        "process_node": {
            "node_id": node.node_id,
            "label": node.label,
            "wafer_cost_usd": node.wafer_cost_usd,
            "clustering_alpha": node.clustering_alpha,
            "transistor_density_mtr_mm2": node.transistor_density_mtr_mm2,
            "d0_per_cm2": d0_per_cm2,
        },
        "selected": selected_econ,
        "comparisons": comparisons,
        "quad_disaggregation_savings_pct": quad_savings_pct,
        "wafer_map": {
            "die_width_mm": selected_topo.die_width_mm,
            "die_height_mm": selected_topo.die_height_mm,
            "total_dies": len(dies_payload),
            "simulated_good_dies": simulated_good,
            "simulated_defective_dies": len(dies_payload) - simulated_good,
            "simulated_yield_pct": round((simulated_good / max(len(dies_payload), 1)) * 100.0, 2),
            "defect_count": len(defects),
            "defects": [{"x_mm": x, "y_mm": y} for x, y in defects],
            "dies": dies_payload,
        },
        "d0_sweep_curve": sweep_curve,
    }


def calculate_ucie_interconnect(
    topology_id: TopologyId = "quad_205",
    package_tier: UciePackageTierId = "advanced_cowos_l",
    data_rate_gt_s: float = 32.0,
    utilization_factor: float = 0.75,
) -> Dict[str, object]:
    """Compute UCIe 2.0 Die-to-Die shoreline bandwidth, energy/bit, bridge power, and routing budget."""
    if topology_id not in TOPOLOGIES:
        raise ValueError(f"Unsupported topology: {topology_id}")
    if package_tier not in UCIE_TIERS:
        raise ValueError(f"Unsupported UCIe tier: {package_tier}")
    if not (8.0 <= data_rate_gt_s <= 32.0):
        raise ValueError("UCIe 2.0 data_rate_gt_s must be in [8.0, 32.0] GT/s")
    if not (0.1 <= utilization_factor <= 1.0):
        raise ValueError("utilization_factor must be in [0.1, 1.0]")

    topo = TOPOLOGIES[topology_id]
    tier = UCIE_TIERS[package_tier]

    # Shoreline bandwidth scales linearly with GT/s per lane
    shoreline_unidir_tbps_mm = (tier.lanes_per_mm_unidir * data_rate_gt_s) / 1000.0
    shoreline_bidir_tbps_mm = shoreline_unidir_tbps_mm * 2.0

    # Energy per bit scales modestly with frequency (f^0.38 dynamic + static PHY floor)
    rate_scale = 0.62 + 0.38 * ((data_rate_gt_s / 32.0) ** 0.75)
    energy_per_bit_pj = tier.energy_pj_at_32gts * rate_scale

    total_d2d_bw_unidir_tbps = shoreline_unidir_tbps_mm * topo.ucie_shoreline_mm
    total_d2d_bw_bidir_tbps = shoreline_bidir_tbps_mm * topo.ucie_shoreline_mm

    # Tbps * pJ/bit = (1e12 bit/s) * (1e-12 J/bit) = Watts
    ucie_bridge_power_w = total_d2d_bw_bidir_tbps * utilization_factor * energy_per_bit_pj

    # PHY beach-front depth ~ 0.65 mm per die edge -> 1.30 mm total across both dies
    ucie_phy_area_mm2 = topo.ucie_shoreline_mm * 1.30
    area_overhead_pct = (ucie_phy_area_mm2 / topo.total_silicon_area_mm2) * 100.0

    # 8x HBM4 stacks @ 2048-bit * 8.0 Gbps = 16.384 Tbps/stack -> 131.07 Tbps total HBM4 bandwidth
    hbm4_aggregate_bw_tbps = HBM4_STACK_COUNT * 16.384
    routing_utilization_pct = min(
        100.0, (topo.ucie_shoreline_mm / tier.max_shoreline_budget_mm) * 100.0
    )
    power_density_w_per_mm2 = (
        ucie_bridge_power_w / ucie_phy_area_mm2 if ucie_phy_area_mm2 > 0 else 0.0
    )

    return {
        "topology_id": topo.topology_id,
        "package_tier": tier.tier_id,
        "package_tier_label": tier.label,
        "bump_pitch_um": tier.bump_pitch_um,
        "data_rate_gt_s": data_rate_gt_s,
        "utilization_factor": utilization_factor,
        "ucie_bridge_count": topo.ucie_bridge_count,
        "active_shoreline_mm": topo.ucie_shoreline_mm,
        "shoreline_bw_unidir_tbps_per_mm": round(shoreline_unidir_tbps_mm, 3),
        "shoreline_bw_bidir_tbps_per_mm": round(shoreline_bidir_tbps_mm, 3),
        "total_d2d_bw_unidir_tbps": round(total_d2d_bw_unidir_tbps, 2),
        "total_d2d_bw_bidir_tbps": round(total_d2d_bw_bidir_tbps, 2),
        "energy_per_bit_pj": round(energy_per_bit_pj, 4),
        "ucie_bridge_power_w": round(ucie_bridge_power_w, 2),
        "ucie_phy_area_mm2": round(ucie_phy_area_mm2, 2),
        "ucie_area_overhead_pct": round(area_overhead_pct, 2),
        "power_density_w_per_mm2": round(power_density_w_per_mm2, 3),
        "die_to_die_latency_ns": tier.latency_ns if topo.ucie_bridge_count > 0 else 0.0,
        "interposer_routing_layers": tier.routing_layers,
        "interposer_routing_utilization_pct": round(routing_utilization_pct, 2),
        "hbm4_aggregate_bw_tbps": round(hbm4_aggregate_bw_tbps, 2),
    }


def _build_thermal_layout(
    topology_id: TopologyId,
    compute_tdp_w: float,
    hbm_power_per_stack_w: float,
    ucie_bridge_power_w: float,
    power_virus_w: float = 0.0,
    power_virus_die_idx: int = 0,
) -> Tuple[List[List[CellZone]], List[List[float]], List[Dict[str, object]]]:
    """Map compute chiplets, 8x HBM4 stacks, and UCIe bridges onto the 16x16 CoWoS-L grid."""
    n = THERMAL_GRID_SIZE
    zones: List[List[CellZone]] = [["SUBSTRATE" for _ in range(n)] for _ in range(n)]
    power: List[List[float]] = [[0.0 for _ in range(n)] for _ in range(n)]

    # Inner silicon interposer canvas (rows 1..14, cols 2..13)
    for r in range(1, n - 1):
        for c in range(2, n - 2):
            zones[r][c] = "INTERPOSER"

    # 8x HBM4 Stacks: 4 on West (cols 0..1), 4 on East (cols 14..15)
    hbm_row_bands = [(1, 3, "0"), (4, 6, "1"), (9, 11, "2"), (12, 14, "3")]
    hbm_stacks: List[Dict[str, object]] = []
    for side, col_start, col_end in (("W", 0, 1), ("E", 14, 15)):
        for r0, r1, idx_label in hbm_row_bands:
            cells: List[Tuple[int, int]] = []
            for r in range(r0, r1 + 1):
                for c in range(col_start, col_end + 1):
                    zones[r][c] = "HBM4"
                    power[r][c] = hbm_power_per_stack_w / 6.0
                    cells.append((r, c))
            hbm_stacks.append(
                {
                    "id": f"HBM4_{side}{idx_label}",
                    "side": side,
                    "cells": cells,
                    "power_w": hbm_power_per_stack_w,
                }
            )

    # Compute chiplets (exactly 80 active compute cells across all 3 topologies)
    compute_blocks: List[Tuple[int, int, int, int, float, float, float]] = []
    bridge_cells: List[Tuple[int, int]] = []

    if topology_id == "monolithic_814":
        compute_blocks = [(3, 12, 4, 11, 7.5, 7.5, 0.36)]
    elif topology_id == "dual_410":
        compute_blocks = [
            (2, 6, 4, 11, 4.0, 7.5, 0.28),
            (9, 13, 4, 11, 11.0, 7.5, 0.28),
        ]
        for r in (7, 8):
            for c in range(4, 12):
                bridge_cells.append((r, c))
    else:  # quad_205
        compute_blocks = [
            (2, 6, 3, 6, 4.0, 4.5, 0.22),
            (2, 6, 9, 12, 4.0, 10.5, 0.22),
            (9, 13, 3, 6, 11.0, 4.5, 0.22),
            (9, 13, 9, 12, 11.0, 10.5, 0.22),
        ]
        seen_bridges = set()
        for r in (7, 8):
            for c in range(3, 13):
                seen_bridges.add((r, c))
        for c in (7, 8):
            for r in range(2, 14):
                seen_bridges.add((r, c))
        bridge_cells = sorted(seen_bridges)

    # Distribute compute TDP with physically realistic tensor-core hotspot weighting
    raw_weights: List[Tuple[int, int, float]] = []
    total_weight = 0.0
    for r0, r1, c0, c1, cr, cc, peak_boost in compute_blocks:
        spread = 14.0 if topology_id == "monolithic_814" else (8.0 if topology_id == "dual_410" else 5.0)
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                zones[r][c] = "COMPUTE"
                d2 = (r - cr) ** 2 + (c - cc) ** 2
                w = 1.0 + peak_boost * math.exp(-d2 / spread)
                raw_weights.append((r, c, w))
                total_weight += w

    for r, c, w in raw_weights:
        power[r][c] = compute_tdp_w * (w / total_weight)

    # Optional localized Power Virus hotspot injection onto target compute chiplet
    if power_virus_w > 0.0 and compute_blocks:
        r0, r1, c0, c1, cr, cc, _ = compute_blocks[power_virus_die_idx % len(compute_blocks)]
        virus_weights: List[Tuple[int, int, float]] = []
        v_sum = 0.0
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                d2 = (r - cr) ** 2 + (c - cc) ** 2
                vw = math.exp(-d2 / 2.2)
                virus_weights.append((r, c, vw))
                v_sum += vw
        for r, c, vw in virus_weights:
            power[r][c] += power_virus_w * (vw / v_sum)

    # UCIe 2.0 LSI silicon bridges
    if bridge_cells:
        per_bridge_cell_w = ucie_bridge_power_w / len(bridge_cells)
        for r, c in bridge_cells:
            zones[r][c] = "UCIE_BRIDGE"
            power[r][c] = per_bridge_cell_w

    return zones, power, hbm_stacks


def solve_thermal_grid(
    topology_id: TopologyId = "quad_205",
    compute_tdp_w: float = 700.0,
    cooling_mode: CoolingModeId = "liquid_coldplate",
    hbm_power_per_stack_w: float = DEFAULT_HBM4_POWER_PER_STACK_W,
    ucie_data_rate_gt_s: float = 32.0,
    ambient_temp_c: float | None = None,
    power_virus_w: float = 0.0,
    power_virus_die_idx: int = 0,
) -> Dict[str, object]:
    """Solve 16x16 2.5D CoWoS-L steady-state thermal diffusion via Gauss-Seidel SOR FEA."""
    if topology_id not in TOPOLOGIES:
        raise ValueError(f"Unsupported topology: {topology_id}")
    if cooling_mode not in COOLING_MODES:
        raise ValueError(f"Unsupported cooling mode: {cooling_mode}")
    if not (100.0 <= compute_tdp_w <= 2000.0):
        raise ValueError("compute_tdp_w must be within [100.0, 2000.0] W")
    if not (0.0 <= hbm_power_per_stack_w <= 80.0):
        raise ValueError("hbm_power_per_stack_w must be within [0.0, 80.0] W")
    if not (0.0 <= power_virus_w <= 600.0):
        raise ValueError("power_virus_w must be within [0.0, 600.0] W")

    cooling = COOLING_MODES[cooling_mode]
    t_amb = cooling.ambient_temp_c if ambient_temp_c is None else ambient_temp_c
    ucie = calculate_ucie_interconnect(
        topology_id=topology_id,
        package_tier="advanced_cowos_l",
        data_rate_gt_s=ucie_data_rate_gt_s,
    )
    ucie_power_w = float(ucie["ucie_bridge_power_w"])

    zones, power, hbm_stacks = _build_thermal_layout(
        topology_id=topology_id,
        compute_tdp_w=compute_tdp_w,
        hbm_power_per_stack_w=hbm_power_per_stack_w,
        ucie_bridge_power_w=ucie_power_w,
        power_virus_w=power_virus_w,
        power_virus_die_idx=power_virus_die_idx,
    )

    n = THERMAL_GRID_SIZE
    zone_g_weights: Dict[CellZone, float] = {
        "COMPUTE": 1.25,
        "HBM4": 1.15,
        "UCIE_BRIDGE": 1.05,
        "INTERPOSER": 0.85,
        "SUBSTRATE": 0.65,
    }

    raw_g_sum = 0.0
    g_vert: List[List[float]] = [[0.0 for _ in range(n)] for _ in range(n)]
    for r in range(n):
        for c in range(n):
            w = zone_g_weights[zones[r][c]]
            g_vert[r][c] = w
            raw_g_sum += w

    # Normalize vertical conductance so exact total package conductance == 1 / R_th
    total_conductance = 1.0 / cooling.r_th_c_per_w
    g_scale = total_conductance / raw_g_sum
    for r in range(n):
        for c in range(n):
            g_vert[r][c] *= g_scale

    g_lat = cooling.lateral_conductance_w_per_k
    total_power_w = sum(sum(row) for row in power)
    initial_guess = t_amb + total_power_w * cooling.r_th_c_per_w
    temp: List[List[float]] = [[initial_guess for _ in range(n)] for _ in range(n)]

    omega = 1.45
    max_iters = 600
    tolerance = 1e-6
    iterations = 0
    max_delta = 0.0

    for it in range(1, max_iters + 1):
        max_delta = 0.0
        for r in range(n):
            for c in range(n):
                neighbor_sum = 0.0
                neighbor_count = 0
                if r > 0:
                    neighbor_sum += temp[r - 1][c]
                    neighbor_count += 1
                if r < n - 1:
                    neighbor_sum += temp[r + 1][c]
                    neighbor_count += 1
                if c > 0:
                    neighbor_sum += temp[r][c - 1]
                    neighbor_count += 1
                if c < n - 1:
                    neighbor_sum += temp[r][c + 1]
                    neighbor_count += 1

                denom = neighbor_count * g_lat + g_vert[r][c]
                t_gs = (power[r][c] + g_lat * neighbor_sum + g_vert[r][c] * t_amb) / denom
                t_updated = temp[r][c] + omega * (t_gs - temp[r][c])
                delta = abs(t_updated - temp[r][c])
                if delta > max_delta:
                    max_delta = delta
                temp[r][c] = t_updated

        iterations = it
        if max_delta < tolerance:
            break

    # Extract domain telemetry & verify Gauss energy conservation
    tj_max_c = -1e9
    tj_min_c = 1e9
    compute_temp_sum = 0.0
    compute_cell_count = 0
    hotspot_coord = [0, 0]
    hbm4_max_c = -1e9
    ucie_max_c = 0.0
    heat_removed_w = 0.0
    all_temp_sum = 0.0

    for r in range(n):
        for c in range(n):
            t_val = temp[r][c]
            all_temp_sum += t_val
            heat_removed_w += g_vert[r][c] * (t_val - t_amb)
            if t_val < tj_min_c:
                tj_min_c = t_val
            zone = zones[r][c]
            if zone == "COMPUTE":
                compute_temp_sum += t_val
                compute_cell_count += 1
                if t_val > tj_max_c:
                    tj_max_c = t_val
                    hotspot_coord = [r, c]
            elif zone == "HBM4":
                if t_val > hbm4_max_c:
                    hbm4_max_c = t_val
            elif zone == "UCIE_BRIDGE":
                if t_val > ucie_max_c:
                    ucie_max_c = t_val

    hbm_stack_telemetry: List[Dict[str, object]] = []
    for stack in hbm_stacks:
        cells = stack["cells"]
        assert isinstance(cells, list)
        temps = [temp[r][c] for r, c in cells]
        s_max = max(temps)
        s_avg = sum(temps) / len(temps)
        hbm_stack_telemetry.append(
            {
                "id": stack["id"],
                "side": stack["side"],
                "max_temp_c": round(s_max, 2),
                "avg_temp_c": round(s_avg, 2),
                "refresh_2x_triggered": s_max > HBM4_REFRESH_LIMIT_C,
            }
        )

    thermal_throttling_tripped = tj_max_c > TJ_THROTTLE_LIMIT_C
    thermal_margin_c = TJ_THROTTLE_LIMIT_C - tj_max_c
    hbm4_refresh_penalty = hbm4_max_c > HBM4_REFRESH_LIMIT_C
    hbm4_margin_c = HBM4_REFRESH_LIMIT_C - hbm4_max_c
    energy_balance_error_w = abs(heat_removed_w - total_power_w)

    # Cooling comparison summary at this exact TDP & topology
    cooling_matrix: List[Dict[str, object]] = []
    for cid, cspec in COOLING_MODES.items():
        if cid == cooling_mode:
            cooling_matrix.append(
                {
                    "cooling_mode": cid,
                    "label": cspec.label,
                    "r_th_c_per_w": cspec.r_th_c_per_w,
                    "tj_max_c": round(tj_max_c, 2),
                    "hbm4_max_c": round(hbm4_max_c, 2),
                    "throttling_tripped": thermal_throttling_tripped,
                    "hbm4_refresh_penalty": hbm4_refresh_penalty,
                }
            )
        else:
            # Fast analytical estimate + exact scaling anchored to solver
            est_avg = t_amb + total_power_w * cspec.r_th_c_per_w
            est_tj = est_avg + (tj_max_c - (all_temp_sum / (n * n))) * (
                cooling.lateral_conductance_w_per_k / cspec.lateral_conductance_w_per_k
            )
            est_hbm = est_avg + (hbm4_max_c - (all_temp_sum / (n * n))) * (
                cooling.lateral_conductance_w_per_k / cspec.lateral_conductance_w_per_k
            )
            cooling_matrix.append(
                {
                    "cooling_mode": cid,
                    "label": cspec.label,
                    "r_th_c_per_w": cspec.r_th_c_per_w,
                    "tj_max_c": round(est_tj, 2),
                    "hbm4_max_c": round(est_hbm, 2),
                    "throttling_tripped": est_tj > TJ_THROTTLE_LIMIT_C,
                    "hbm4_refresh_penalty": est_hbm > HBM4_REFRESH_LIMIT_C,
                }
            )

    return {
        "topology_id": topology_id,
        "cooling_mode": cooling_mode,
        "cooling_label": cooling.label,
        "r_th_c_per_w": cooling.r_th_c_per_w,
        "ambient_temp_c": t_amb,
        "grid_size": n,
        "package_size_mm": PACKAGE_SIZE_MM,
        "cell_size_mm": CELL_SIZE_MM,
        "power_breakdown": {
            "compute_tdp_w": round(compute_tdp_w, 2),
            "hbm4_total_w": round(HBM4_STACK_COUNT * hbm_power_per_stack_w, 2),
            "ucie_bridges_w": round(ucie_power_w, 2),
            "total_package_power_w": round(total_power_w, 2),
            "compute_power_density_w_cm2": round(
                compute_tdp_w / (TOPOLOGIES[topology_id].total_silicon_area_mm2 / 100.0), 2
            ),
        },
        "telemetry": {
            "tj_max_c": round(tj_max_c, 2),
            "tj_avg_compute_c": round(compute_temp_sum / max(compute_cell_count, 1), 2),
            "package_avg_c": round(all_temp_sum / (n * n), 2),
            "package_min_c": round(tj_min_c, 2),
            "hotspot_cell": hotspot_coord,
            "thermal_limit_c": TJ_THROTTLE_LIMIT_C,
            "thermal_margin_c": round(thermal_margin_c, 2),
            "thermal_throttling_tripped": thermal_throttling_tripped,
            "hbm4_max_c": round(hbm4_max_c, 2),
            "hbm4_refresh_limit_c": HBM4_REFRESH_LIMIT_C,
            "hbm4_margin_c": round(hbm4_margin_c, 2),
            "hbm4_refresh_penalty_active": hbm4_refresh_penalty,
            "hbm4_refresh_rate_multiplier": 2.0 if hbm4_refresh_penalty else 1.0,
            "hbm4_bandwidth_derating_pct": 8.5 if hbm4_refresh_penalty else 0.0,
            "ucie_bridge_max_c": round(ucie_max_c, 2),
        },
        "solver_convergence": {
            "method": "Gauss-Seidel SOR (omega=1.45)",
            "iterations": iterations,
            "max_residual_c": round(max_delta, 8),
            "energy_balance_error_w": round(energy_balance_error_w, 6),
        },
        "temperature_grid_c": [[round(v, 2) for v in row] for row in temp],
        "power_grid_w": [[round(v, 3) for v in row] for row in power],
        "zone_grid": zones,
        "hbm4_stacks": hbm_stack_telemetry,
        "cooling_comparison": cooling_matrix,
    }


def generate_def_floorplan(
    topology_id: TopologyId = "quad_205",
    node_id: ProcessNodeId = "3nm_gaa",
    tj_max_c: float = 95.0,
    hbm4_max_c: float = 78.0,
) -> str:
    """Emit standards-inspired Cadence/IEEE DEF 5.8 2.5D CoWoS-L floorplan snippet."""
    topo = TOPOLOGIES[topology_id]
    node = PROCESS_NODES[node_id]

    components: List[Tuple[str, str, int, int]] = []
    if topology_id == "monolithic_814":
        components.append(("COMP_DIE_0", f"N3E_RETICLE_814MM2_{node_id.upper()}", 19500, 15720))
    elif topology_id == "dual_410":
        components.append(("COMP_CHIPLET_N", f"GAA_CHIPLET_410MM2_{node_id.upper()}", 22000, 36000))
        components.append(("COMP_CHIPLET_S", f"GAA_CHIPLET_410MM2_{node_id.upper()}", 22000, 7500))
        components.append(("UCIE_LSI_BRIDGE_NS", "COWOS_L_UCIE2_LSI_18MM", 23000, 29200))
    else:
        components.append(("COMP_CHIPLET_NW", f"GAA_CHIPLET_205MM2_{node_id.upper()}", 15500, 36500))
        components.append(("COMP_CHIPLET_NE", f"GAA_CHIPLET_205MM2_{node_id.upper()}", 36000, 36500))
        components.append(("COMP_CHIPLET_SW", f"GAA_CHIPLET_205MM2_{node_id.upper()}", 15500, 11100))
        components.append(("COMP_CHIPLET_SE", f"GAA_CHIPLET_205MM2_{node_id.upper()}", 36000, 11100))
        components.append(("UCIE_LSI_BRIDGE_N", "COWOS_L_UCIE2_LSI_14P8MM", 29500, 38000))
        components.append(("UCIE_LSI_BRIDGE_S", "COWOS_L_UCIE2_LSI_14P8MM", 29500, 12600))
        components.append(("UCIE_LSI_BRIDGE_W", "COWOS_L_UCIE2_LSI_11P2MM", 16400, 29200))
        components.append(("UCIE_LSI_BRIDGE_E", "COWOS_L_UCIE2_LSI_11P2MM", 36900, 29200))

    hbm_y_coords = [6000, 19500, 37500, 51000]
    for idx, y_um in enumerate(hbm_y_coords):
        components.append((f"HBM4_STACK_W{idx}", "HBM4_16HI_35W_STACK", 2000, y_um))
        components.append((f"HBM4_STACK_E{idx}", "HBM4_16HI_35W_STACK", 51000, y_um))

    lines = [
        "# SYNTH-CHIP-SILICON EDA DEF 5.8 FLOORPLAN EXPORT",
        f"# PROCESS_NODE: {node.label} | TOPOLOGY: {topo.label}",
        f"# THERMAL_SIGNOFF: TJ_MAX={tj_max_c:.2f}C | HBM4_MAX={hbm4_max_c:.2f}C",
        "VERSION 5.8 ;",
        'DIVIDERCHAR "/" ;',
        'BUSBITCHARS "[]" ;',
        f"DESIGN SYNTH_COWOS_L_{topology_id.upper()} ;",
        "UNITS DISTANCE MICRONS 1000 ;",
        "DIEAREA ( 0 0 ) ( 64000 64000 ) ;",
        "",
        f"COMPONENTS {len(components)} ;",
    ]
    for inst_name, macro_name, x_um, y_um in components:
        lines.append(f"  - {inst_name} {macro_name} + FIXED ( {x_um} {y_um} ) N ;")
    lines.append("END COMPONENTS")
    lines.append("")
    lines.append("SPECIALNETS 2 ;")
    lines.append("  - VDD_CORE_0V75 ( * VDD ) + USE POWER + ROUTED M14 2500 ( 14000 10000 ) ( 50000 54000 ) ;")
    lines.append("  - VSS_INTERPOSER ( * VSS ) + USE GROUND + ROUTED M13 2500 ( 2000 2000 ) ( 62000 62000 ) ;")
    lines.append("END SPECIALNETS")
    lines.append("")
    lines.append("END DESIGN")
    return "\n".join(lines)


def build_silicon_signoff(
    node_id: ProcessNodeId = "3nm_gaa",
    topology_id: TopologyId = "quad_205",
    d0_per_cm2: float = 0.20,
    compute_tdp_w: float = 700.0,
    cooling_mode: CoolingModeId = "liquid_coldplate",
    hbm_power_per_stack_w: float = DEFAULT_HBM4_POWER_PER_STACK_W,
    ucie_package_tier: UciePackageTierId = "advanced_cowos_l",
    ucie_data_rate_gt_s: float = 32.0,
) -> Dict[str, object]:
    """Compile complete silicon sign-off report: Wafer Yield + Thermal FEA + UCIe 2.0 + DEF 5.8."""
    wafer = analyze_wafer_yield(
        node_id=node_id,
        topology_id=topology_id,
        d0_per_cm2=d0_per_cm2,
    )
    thermal = solve_thermal_grid(
        topology_id=topology_id,
        compute_tdp_w=compute_tdp_w,
        cooling_mode=cooling_mode,
        hbm_power_per_stack_w=hbm_power_per_stack_w,
        ucie_data_rate_gt_s=ucie_data_rate_gt_s,
    )
    ucie = calculate_ucie_interconnect(
        topology_id=topology_id,
        package_tier=ucie_package_tier,
        data_rate_gt_s=ucie_data_rate_gt_s,
    )

    telemetry = thermal["telemetry"]
    assert isinstance(telemetry, dict)
    tj_max_c = float(telemetry["tj_max_c"])
    hbm4_max_c = float(telemetry["hbm4_max_c"])
    throttle = bool(telemetry["thermal_throttling_tripped"])
    hbm_penalty = bool(telemetry["hbm4_refresh_penalty_active"])

    if throttle:
        verdict = "THERMAL_FAIL"
        recommendation = (
            "Junction temperature exceeds 105C throttle threshold. Upgrade cooling to "
            "Two-Phase Immersion (0.038 C/W) or cap compute TDP."
        )
    elif hbm_penalty:
        verdict = "CONDITIONAL_WARNING"
        recommendation = (
            "Compute silicon passes Tj <= 105C, but HBM4 stacks exceed 85C causing 2x refresh penalty. "
            "Increase interposer channel spacing or switch to Immersion cooling."
        )
    else:
        verdict = "SIGNOFF_PASS"
        recommendation = (
            "All silicon, thermal, HBM4 coupling, and UCIe 2.0 routing margins clear 3nm CoWoS-L sign-off."
        )

    def_snippet = generate_def_floorplan(
        topology_id=topology_id,
        node_id=node_id,
        tj_max_c=tj_max_c,
        hbm4_max_c=hbm4_max_c,
    )

    return {
        "signoff_verdict": verdict,
        "recommendation": recommendation,
        "checks": {
            "tj_under_105c": not throttle,
            "hbm4_under_85c": not hbm_penalty,
            "energy_conserved": float(thermal["solver_convergence"]["energy_balance_error_w"]) < 1e-3,
            "ucie_routing_within_budget": float(ucie["interposer_routing_utilization_pct"]) <= 100.0,
        },
        "wafer_summary": wafer["selected"],
        "quad_disaggregation_savings_pct": wafer["quad_disaggregation_savings_pct"],
        "thermal_summary": telemetry,
        "power_breakdown": thermal["power_breakdown"],
        "ucie_summary": ucie,
        "def_floorplan": def_snippet,
    }


# ---------------------------------------------------------------------------
# v2.0: BSPDN vs FSPDN IR-Drop Power Delivery & Black's Equation EM Sign-Off
# ---------------------------------------------------------------------------


def blacks_equation_mttf_years(
    current_density_ma_cm2: float,
    tj_c: float,
    activation_energy_ev: float = 0.85,
    current_exponent_n: float = BLACKS_CURRENT_EXPONENT_N,
    prefactor_a_years: float = BLACKS_PREFACTOR_A_YRS,
) -> float:
    """Black's Equation Electromigration MTTF: MTTF = A * J^(-n) * exp(Ea / (k_B * T))."""
    if current_density_ma_cm2 <= 0.0:
        raise ValueError("current_density_ma_cm2 must be strictly positive")
    t_kelvin = tj_c + 273.15
    if t_kelvin <= 0.0:
        raise ValueError("Absolute junction temperature must be positive")
    exponent = activation_energy_ev / (BOLTZMANN_EV_PER_K * t_kelvin)
    return float(
        prefactor_a_years * (current_density_ma_cm2 ** (-current_exponent_n)) * math.exp(exponent)
    )


def arrhenius_acceleration_factor(
    tj_c: float,
    ref_temp_c: float = EM_REFERENCE_TEMP_C,
    activation_energy_ev: float = 0.85,
) -> float:
    """Arrhenius EM thermal acceleration factor relative to reference temperature (85 C)."""
    t_k = tj_c + 273.15
    t_ref_k = ref_temp_c + 273.15
    if t_k <= 0.0 or t_ref_k <= 0.0:
        raise ValueError("Absolute temperatures must be positive")
    return float(
        math.exp((activation_energy_ev / BOLTZMANN_EV_PER_K) * ((1.0 / t_ref_k) - (1.0 / t_k)))
    )


def _evaluate_single_pdn(
    pdn: PdnArchitectureSpec,
    node_id: ProcessNodeId,
    topology_id: TopologyId,
    compute_tdp_w: float,
    vdd_v: float,
    tj_c: float,
    di_dt_burst_factor: float,
) -> Dict[str, object]:
    r_node_scale, area_node_scale = NODE_PDN_SCALING[node_id]
    topo_scale = TOPOLOGY_PDN_SCALING[topology_id]

    i_core_a = compute_tdp_w / vdd_v
    r_static_uohm = pdn.r_static_uohm_3nm * r_node_scale * topo_scale
    r_dynamic_uohm = pdn.r_dynamic_uohm_3nm * r_node_scale * topo_scale * di_dt_burst_factor
    r_total_uohm = r_static_uohm + r_dynamic_uohm

    static_ir_mv = i_core_a * r_static_uohm * 1e-3
    dynamic_ir_mv = i_core_a * r_dynamic_uohm * 1e-3
    total_ir_mv = static_ir_mv + dynamic_ir_mv

    vdd_mv = vdd_v * 1000.0
    static_ir_pct = (static_ir_mv / vdd_mv) * 100.0
    dynamic_ir_pct = (dynamic_ir_mv / vdd_mv) * 100.0
    total_ir_pct = (total_ir_mv / vdd_mv) * 100.0
    effective_vdd_min_v = max(0.0, vdd_v - total_ir_mv / 1000.0)

    timing_closure_violated = total_ir_pct > IR_DROP_TIMING_LIMIT_PCT
    timing_derate_late = 1.0 + (total_ir_pct / 100.0) * 2.1
    clock_uncertainty_ps = total_ir_mv * 0.65

    eff_area_cm2 = (pdn.m1_m2_eff_area_cm2_3nm * area_node_scale) / topo_scale
    current_density_ma_cm2 = (i_core_a / eff_area_cm2) / 1e6
    j_rule_violated = current_density_ma_cm2 > EM_CURRENT_DENSITY_LIMIT_MA_CM2

    em_mttf_years = blacks_equation_mttf_years(
        current_density_ma_cm2=current_density_ma_cm2,
        tj_c=tj_c,
        activation_energy_ev=pdn.activation_energy_ev,
    )
    arrhenius_af = arrhenius_acceleration_factor(
        tj_c=tj_c,
        ref_temp_c=EM_REFERENCE_TEMP_C,
        activation_energy_ev=pdn.activation_energy_ev,
    )
    em_10yr_passed = em_mttf_years >= EM_MTTF_TARGET_YEARS

    if timing_closure_violated and not em_10yr_passed:
        verdict = "CRITICAL_PDN_FAIL"
    elif timing_closure_violated:
        verdict = "IR_DROP_TIMING_FAIL"
    elif not em_10yr_passed:
        verdict = "EM_RELIABILITY_FAIL"
    else:
        verdict = "POWER_SIGNOFF_PASS"

    return {
        "pdn_id": pdn.pdn_id,
        "label": pdn.label,
        "short_label": pdn.short_label,
        "core_current_a": round(i_core_a, 2),
        "r_static_uohm": round(r_static_uohm, 3),
        "r_dynamic_uohm": round(r_dynamic_uohm, 3),
        "r_total_uohm": round(r_total_uohm, 3),
        "static_ir_drop_mv": round(static_ir_mv, 2),
        "dynamic_ir_drop_mv": round(dynamic_ir_mv, 2),
        "total_ir_drop_mv": round(total_ir_mv, 2),
        "static_ir_drop_pct": round(static_ir_pct, 2),
        "dynamic_ir_drop_pct": round(dynamic_ir_pct, 2),
        "total_ir_drop_pct": round(total_ir_pct, 2),
        "effective_vdd_min_v": round(effective_vdd_min_v, 4),
        "timing_closure_violated": timing_closure_violated,
        "timing_derate_late": round(timing_derate_late, 4),
        "clock_uncertainty_ps": round(clock_uncertainty_ps, 2),
        "m1_m2_current_density_ma_cm2": round(current_density_ma_cm2, 4),
        "em_current_density_limit_ma_cm2": EM_CURRENT_DENSITY_LIMIT_MA_CM2,
        "j_rule_violated": j_rule_violated,
        "activation_energy_ev": pdn.activation_energy_ev,
        "em_mttf_years": round(em_mttf_years, 2),
        "arrhenius_af_vs_85c": round(arrhenius_af, 3),
        "em_10yr_passed": em_10yr_passed,
        "metal_routing_freed_pct": pdn.metal_routing_freed_pct,
        "wafer_backside_cost_adder_pct": pdn.wafer_backside_cost_adder_pct,
        "pdn_verdict": verdict,
    }


def generate_liberty_sdc_constraints(
    node_id: ProcessNodeId,
    topology_id: TopologyId,
    vdd_v: float,
    tj_c: float,
    selected_eval: Dict[str, object],
) -> str:
    """Emit standards-inspired Synopsys SDC + Liberty operating-condition power sign-off snippet."""
    node = PROCESS_NODES[node_id]
    topo = TOPOLOGIES[topology_id]
    eff_vdd = float(selected_eval["effective_vdd_min_v"])
    derate_late = float(selected_eval["timing_derate_late"])
    clk_unc_ps = float(selected_eval["clock_uncertainty_ps"])
    total_ir_mv = float(selected_eval["total_ir_drop_mv"])
    total_ir_pct = float(selected_eval["total_ir_drop_pct"])
    mttf_yrs = float(selected_eval["em_mttf_years"])
    j_ma = float(selected_eval["m1_m2_current_density_ma_cm2"])
    pdn_id = str(selected_eval["pdn_id"]).upper()
    verdict = str(selected_eval["pdn_verdict"])

    lines = [
        "# SYNTH-CHIP-SILICON v2.0 // LIBERTY & SDC POWER INTEGRITY SIGN-OFF",
        f"# PROCESS_NODE: {node.label} | TOPOLOGY: {topo.label} | PDN: {pdn_id}",
        f"# SIGN_OFF_VERDICT: {verdict}",
        f"# IR_DROP_TOTAL: {total_ir_mv:.2f} mV ({total_ir_pct:.2f}% VDD) | LIMIT: {IR_DROP_TIMING_LIMIT_PCT:.1f}%",
        f"# EM_BLACKS_MTTF: {mttf_yrs:.2f} YEARS (TARGET >= {EM_MTTF_TARGET_YEARS:.1f} YR) | J_M1M2: {j_ma:.4f} MA/cm2",
        "set sdc_version 2.1",
        f"set_operating_conditions -analysis_type on_chip_variation -max {node_id.upper()}_SSG_{eff_vdd:.3f}V_{int(round(tj_c))}C",
        f"set_voltage {eff_vdd:.4f} -min {max(0.0, eff_vdd - 0.008):.4f} -object_list [get_supply_nets VDD_CORE]",
        "set_voltage 0.0000 -object_list [get_supply_nets VSS_CORE]",
        f"set_timing_derate -late -cell_delay {derate_late:.4f}",
        f"set_timing_derate -late -net_delay {round(1.0 + (derate_late - 1.0) * 0.65, 4):.4f}",
        f"set_clock_uncertainty -setup {round(clk_unc_ps / 1000.0, 4):.4f} [all_clocks]",
        f"# END LIBERTY/SDC SIGN-OFF ({pdn_id})",
    ]
    return "\n".join(lines)


def analyze_bspdn_power_signoff(
    node_id: ProcessNodeId = "3nm_gaa",
    topology_id: TopologyId = "quad_205",
    pdn_architecture: PdnArchitectureId = "bspdn_powervia",
    compute_tdp_w: float = 700.0,
    vdd_v: float = VDD_NOMINAL_V,
    tj_c: float = 95.0,
    di_dt_burst_factor: float = 1.0,
) -> Dict[str, object]:
    """Analyze FSPDN vs BSPDN (PowerVia / TSMC SPR) IR-Drop & Black's Equation EM Sign-Off."""
    if node_id not in PROCESS_NODES:
        raise ValueError(f"Unsupported process node: {node_id}")
    if topology_id not in TOPOLOGIES:
        raise ValueError(f"Unsupported topology: {topology_id}")
    if pdn_architecture not in PDN_ARCHITECTURES:
        raise ValueError(f"Unsupported PDN architecture: {pdn_architecture}")
    if not (100.0 <= compute_tdp_w <= 2000.0):
        raise ValueError("compute_tdp_w must be within [100.0, 2000.0] W")
    if not (0.55 <= vdd_v <= 1.10):
        raise ValueError("vdd_v must be within [0.55, 1.10] V")
    if not (25.0 <= tj_c <= 150.0):
        raise ValueError("tj_c must be within [25.0, 150.0] C")
    if not (0.5 <= di_dt_burst_factor <= 2.0):
        raise ValueError("di_dt_burst_factor must be within [0.5, 2.0]")

    comparisons: Dict[str, Dict[str, object]] = {}
    for pid, spec in PDN_ARCHITECTURES.items():
        comparisons[pid] = _evaluate_single_pdn(
            pdn=spec,
            node_id=node_id,
            topology_id=topology_id,
            compute_tdp_w=compute_tdp_w,
            vdd_v=vdd_v,
            tj_c=tj_c,
            di_dt_burst_factor=di_dt_burst_factor,
        )

    fspdn_ir = float(comparisons["fspdn_frontside"]["total_ir_drop_mv"])
    fspdn_mttf = float(comparisons["fspdn_frontside"]["em_mttf_years"])
    for pid, comp in comparisons.items():
        ir_mv = float(comp["total_ir_drop_mv"])
        mttf_yr = float(comp["em_mttf_years"])
        ir_reduction_pct = ((fspdn_ir - ir_mv) / fspdn_ir) * 100.0 if fspdn_ir > 0 else 0.0
        mttf_gain_x = mttf_yr / max(fspdn_mttf, 1e-6)
        comp["ir_drop_reduction_vs_fspdn_pct"] = round(ir_reduction_pct, 2)
        comp["em_mttf_gain_vs_fspdn_x"] = round(mttf_gain_x, 2)

    selected = comparisons[pdn_architecture]

    # Current sweep curve across 300W -> 1200W (400A -> 1600A @ 0.75V)
    current_sweep_curve: List[Dict[str, float]] = []
    for p_w in range(300, 1201, 100):
        f_pt = _evaluate_single_pdn(
            PDN_ARCHITECTURES["fspdn_frontside"], node_id, topology_id, float(p_w), vdd_v, tj_c, di_dt_burst_factor
        )
        p_pt = _evaluate_single_pdn(
            PDN_ARCHITECTURES["bspdn_powervia"], node_id, topology_id, float(p_w), vdd_v, tj_c, di_dt_burst_factor
        )
        s_pt = _evaluate_single_pdn(
            PDN_ARCHITECTURES["bspdn_tsmc_spr"], node_id, topology_id, float(p_w), vdd_v, tj_c, di_dt_burst_factor
        )
        f_mv = float(f_pt["total_ir_drop_mv"])
        p_mv = float(p_pt["total_ir_drop_mv"])
        current_sweep_curve.append(
            {
                "power_w": float(p_w),
                "current_a": round(float(p_w) / vdd_v, 1),
                "fspdn_ir_drop_pct": float(f_pt["total_ir_drop_pct"]),
                "bspdn_powervia_ir_drop_pct": float(p_pt["total_ir_drop_pct"]),
                "bspdn_tsmc_spr_ir_drop_pct": float(s_pt["total_ir_drop_pct"]),
                "fspdn_ir_drop_mv": f_mv,
                "bspdn_powervia_ir_drop_mv": p_mv,
                "bspdn_tsmc_spr_ir_drop_mv": float(s_pt["total_ir_drop_mv"]),
                "ir_reduction_powervia_pct": round(((f_mv - p_mv) / max(f_mv, 1e-6)) * 100.0, 2),
            }
        )

    # Temperature sweep curve across Tj = 55C -> 130C for Black's Equation Arrhenius MTTF
    temperature_mttf_curve: List[Dict[str, float]] = []
    for t_step in range(55, 131, 5):
        t_val = float(t_step)
        f_t = _evaluate_single_pdn(
            PDN_ARCHITECTURES["fspdn_frontside"], node_id, topology_id, compute_tdp_w, vdd_v, t_val, di_dt_burst_factor
        )
        p_t = _evaluate_single_pdn(
            PDN_ARCHITECTURES["bspdn_powervia"], node_id, topology_id, compute_tdp_w, vdd_v, t_val, di_dt_burst_factor
        )
        s_t = _evaluate_single_pdn(
            PDN_ARCHITECTURES["bspdn_tsmc_spr"], node_id, topology_id, compute_tdp_w, vdd_v, t_val, di_dt_burst_factor
        )
        temperature_mttf_curve.append(
            {
                "tj_c": t_val,
                "fspdn_mttf_years": float(f_t["em_mttf_years"]),
                "bspdn_powervia_mttf_years": float(p_t["em_mttf_years"]),
                "bspdn_tsmc_spr_mttf_years": float(s_t["em_mttf_years"]),
                "arrhenius_af": float(f_t["arrhenius_af_vs_85c"]),
            }
        )

    sdc_constraints = generate_liberty_sdc_constraints(
        node_id=node_id,
        topology_id=topology_id,
        vdd_v=vdd_v,
        tj_c=tj_c,
        selected_eval=selected,
    )

    powervia_reduction = float(comparisons["bspdn_powervia"]["ir_drop_reduction_vs_fspdn_pct"])
    spr_reduction = float(comparisons["bspdn_tsmc_spr"]["ir_drop_reduction_vs_fspdn_pct"])

    return {
        "operating_point": {
            "node_id": node_id,
            "node_label": PROCESS_NODES[node_id].label,
            "topology_id": topology_id,
            "topology_label": TOPOLOGIES[topology_id].label,
            "pdn_architecture": pdn_architecture,
            "compute_tdp_w": round(compute_tdp_w, 2),
            "vdd_nominal_v": round(vdd_v, 3),
            "core_current_a": round(compute_tdp_w / vdd_v, 2),
            "tj_c": round(tj_c, 2),
            "di_dt_burst_factor": round(di_dt_burst_factor, 2),
        },
        "limits": {
            "ir_drop_timing_limit_pct": IR_DROP_TIMING_LIMIT_PCT,
            "ir_drop_timing_limit_mv": round(vdd_v * 1000.0 * (IR_DROP_TIMING_LIMIT_PCT / 100.0), 2),
            "em_mttf_target_years": EM_MTTF_TARGET_YEARS,
            "em_current_density_limit_ma_cm2": EM_CURRENT_DENSITY_LIMIT_MA_CM2,
            "blacks_current_exponent_n": BLACKS_CURRENT_EXPONENT_N,
            "boltzmann_ev_per_k": BOLTZMANN_EV_PER_K,
        },
        "selected": selected,
        "comparisons": comparisons,
        "bspdn_powervia_ir_reduction_pct": powervia_reduction,
        "bspdn_tsmc_spr_ir_reduction_pct": spr_reduction,
        "checks": {
            "ir_drop_under_5pct": not bool(selected["timing_closure_violated"]),
            "em_mttf_over_10yr": bool(selected["em_10yr_passed"]),
            "j_within_em_rule": not bool(selected["j_rule_violated"]),
        },
        "current_sweep_curve": current_sweep_curve,
        "temperature_mttf_curve": temperature_mttf_curve,
        "liberty_sdc_signoff": {
            "format": "LIBERTY_OCV_SDC_2.1",
            "nom_voltage_v": round(vdd_v, 3),
            "derated_vdd_min_v": selected["effective_vdd_min_v"],
            "nom_temperature_c": round(tj_c, 2),
            "timing_derate_late": selected["timing_derate_late"],
            "clock_uncertainty_ps": selected["clock_uncertainty_ps"],
            "signoff_verdict": selected["pdn_verdict"],
            "sdc_constraints": sdc_constraints,
        },
    }


# ---------------------------------------------------------------------------
# v3.0: High-NA EUV (0.55 NA, 13.5nm) Mask Economics & CoWoS-L CTE Warpage
# ---------------------------------------------------------------------------


def rayleigh_cd_nm(
    numerical_aperture: float,
    k1_factor: float = RAYLEIGH_K1_PRODUCTION,
    wavelength_nm: float = EUV_WAVELENGTH_NM,
) -> float:
    """Rayleigh optical resolution criterion: CD = k1 * lambda / NA (nm)."""
    if numerical_aperture <= 0.0:
        raise ValueError("numerical_aperture must be strictly positive")
    if k1_factor < RAYLEIGH_K1_LIMIT or k1_factor > 1.0:
        raise ValueError("k1_factor must be within [0.25, 1.0]")
    if wavelength_nm <= 0.0:
        raise ValueError("wavelength_nm must be strictly positive")
    return float(k1_factor * wavelength_nm / numerical_aperture)


def package_dimensions_from_reticle(reticle_multiplier: float) -> Tuple[float, float, float]:
    """Map CoWoS-L reticle multiplier [1.0x .. 5.5x] to package body (W mm, H mm, L_diag mm)."""
    if not (1.0 <= reticle_multiplier <= 5.5):
        raise ValueError("reticle_multiplier must be within [1.0, 5.5]")
    frac = (reticle_multiplier - 1.0) / 4.5
    width_mm = 26.0 + frac * 74.0
    height_mm = 33.0 + frac * 87.0
    diag_mm = math.hypot(width_mm, height_mm)
    return width_mm, height_mm, diag_mm


def compute_package_warpage_um(
    reticle_multiplier: float,
    substrate_type: SubstrateTypeId = "organic_cowos_l",
    reflow_temp_c: float = DEFAULT_REFLOW_TEMP_C,
) -> float:
    """Timoshenko CTE bi-material plate thermal warpage (microns) during C4 solder reflow."""
    if substrate_type not in SUBSTRATE_SPECS:
        raise ValueError(f"Unsupported substrate type: {substrate_type}")
    if not (120.0 <= reflow_temp_c <= 300.0):
        raise ValueError("reflow_temp_c must be within [120.0, 300.0] C")

    spec = SUBSTRATE_SPECS[substrate_type]
    _, _, diag_mm = package_dimensions_from_reticle(reticle_multiplier)
    delta_cte = abs(spec.effective_cte_ppm_c - SILICON_CTE_PPM_C)
    delta_t = max(0.0, reflow_temp_c - REFLOW_STRESS_FREE_TEMP_C)
    stiffness_factor = (spec.youngs_modulus_gpa / ORGANIC_REFERENCE_MODULUS_GPA) ** 0.42
    warpage_um = (
        WARPAGE_PLATE_COEFF
        * delta_cte
        * delta_t
        * (diag_mm * diag_mm)
        / (spec.core_thickness_mm * stiffness_factor)
    )
    return float(warpage_um)


def _evaluate_litho_node(
    spec: LithoNodeSpec,
    wafer_volume_k: float,
    dose_mj_cm2: float,
) -> Dict[str, object]:
    total_wafers = wafer_volume_k * 1000.0
    half_pitch_nm = spec.target_metal_pitch_nm / 2.0

    low_na_cd_prod = rayleigh_cd_nm(LOW_NA_EUV, RAYLEIGH_K1_PRODUCTION, EUV_WAVELENGTH_NM)
    high_na_cd_prod = rayleigh_cd_nm(HIGH_NA_EUV, RAYLEIGH_K1_PRODUCTION, EUV_WAVELENGTH_NM)
    low_na_cd_floor = rayleigh_cd_nm(LOW_NA_EUV, RAYLEIGH_K1_LIMIT, EUV_WAVELENGTH_NM)
    high_na_cd_floor = rayleigh_cd_nm(HIGH_NA_EUV, RAYLEIGH_K1_LIMIT, EUV_WAVELENGTH_NM)

    low_na_k1_eff = (half_pitch_nm * LOW_NA_EUV) / EUV_WAVELENGTH_NM
    high_na_k1_eff = (half_pitch_nm * HIGH_NA_EUV) / EUV_WAVELENGTH_NM
    low_na_requires_mp = half_pitch_nm < low_na_cd_prod
    high_na_single_expose = half_pitch_nm >= high_na_cd_prod

    masks_saved = spec.low_na_euv_masks - spec.high_na_euv_masks
    mask_reduction_pct = (masks_saved / spec.low_na_euv_masks) * 100.0
    mask_nre_savings_musd = (masks_saved * EUV_MASK_NRE_USD) / 1e6

    # Stochastic shot-noise Edge Placement Error (EPE) scales with 1/sqrt(dose)
    dose_noise_scale = 0.58 + 0.42 * math.sqrt(55.0 / dose_mj_cm2)
    low_na_epe_nm = spec.low_na_base_epe_nm * dose_noise_scale
    high_na_epe_nm = spec.high_na_base_epe_nm * dose_noise_scale
    epe_reduction_pct = ((low_na_epe_nm - high_na_epe_nm) / low_na_epe_nm) * 100.0

    # Per-wafer cost including NRE mask amortization and EUV dose throughput penalty
    low_na_nre_per_wafer = (spec.low_na_euv_masks * EUV_MASK_NRE_USD) / total_wafers
    high_na_nre_per_wafer = (spec.high_na_euv_masks * EUV_MASK_NRE_USD) / total_wafers
    low_na_dose_adder = (dose_mj_cm2 - 55.0) * 14.0
    high_na_dose_adder = (dose_mj_cm2 - 55.0) * 18.0

    low_na_wafer_cost = spec.low_na_base_wafer_cost_usd + low_na_nre_per_wafer + low_na_dose_adder
    high_na_process_savings = masks_saved * spec.process_step_cost_per_mask_usd
    high_na_wafer_cost = (
        spec.low_na_base_wafer_cost_usd
        - high_na_process_savings
        + spec.high_na_tool_adder_usd
        + high_na_nre_per_wafer
        + high_na_dose_adder
    )
    high_na_cost_delta = high_na_wafer_cost - low_na_wafer_cost
    high_na_savings_pct = ((low_na_wafer_cost - high_na_wafer_cost) / low_na_wafer_cost) * 100.0

    # Crossover wafer volume where High-NA == Low-NA total amortized wafer cost
    opex_delta_per_wafer = (
        spec.high_na_tool_adder_usd - high_na_process_savings + (high_na_dose_adder - low_na_dose_adder)
    )
    if opex_delta_per_wafer <= 0.0:
        crossover_volume_k = 0.0  # High-NA wins at ALL volumes
    else:
        crossover_volume_k = ((masks_saved * EUV_MASK_NRE_USD) / opex_delta_per_wafer) / 1000.0

    return {
        "litho_node_id": spec.litho_node_id,
        "label": spec.label,
        "short_label": spec.short_label,
        "target_metal_pitch_nm": spec.target_metal_pitch_nm,
        "target_half_pitch_cd_nm": round(half_pitch_nm, 2),
        "low_na_rayleigh_cd_prod_nm": round(low_na_cd_prod, 2),
        "high_na_rayleigh_cd_prod_nm": round(high_na_cd_prod, 2),
        "low_na_rayleigh_cd_floor_nm": round(low_na_cd_floor, 2),
        "high_na_rayleigh_cd_floor_nm": round(high_na_cd_floor, 2),
        "rayleigh_resolution_gain_pct": round((1.0 - LOW_NA_EUV / HIGH_NA_EUV) * 100.0, 2),
        "low_na_k1_eff": round(low_na_k1_eff, 3),
        "high_na_k1_eff": round(high_na_k1_eff, 3),
        "low_na_requires_multipatterning": low_na_requires_mp,
        "high_na_single_expose_capable": high_na_single_expose,
        "low_na_euv_masks": spec.low_na_euv_masks,
        "high_na_euv_masks": spec.high_na_euv_masks,
        "masks_saved": masks_saved,
        "mask_reduction_pct": round(mask_reduction_pct, 2),
        "mask_nre_savings_musd": round(mask_nre_savings_musd, 2),
        "low_na_epe_nm": round(low_na_epe_nm, 3),
        "high_na_epe_nm": round(high_na_epe_nm, 3),
        "epe_reduction_pct": round(epe_reduction_pct, 2),
        "low_na_wafer_cost_usd": round(low_na_wafer_cost, 2),
        "high_na_wafer_cost_usd": round(high_na_wafer_cost, 2),
        "high_na_cost_delta_usd": round(high_na_cost_delta, 2),
        "high_na_wafer_savings_pct": round(high_na_savings_pct, 2),
        "high_na_economically_favored": high_na_wafer_cost <= low_na_wafer_cost,
        "crossover_wafer_volume_k": round(crossover_volume_k, 2),
    }


def evaluate_high_na_and_warpage(
    litho_node_id: LithoNodeId = "2nm_n2",
    wafer_volume_k: float = 25.0,
    dose_mj_cm2: float = 55.0,
    reticle_multiplier: float = 4.5,
    substrate_type: SubstrateTypeId = "organic_cowos_l",
    reflow_temp_c: float = DEFAULT_REFLOW_TEMP_C,
) -> Dict[str, object]:
    """Evaluate 0.55 NA High-NA EUV mask/EPE economics & CoWoS-L CTE reflow thermal warpage."""
    if litho_node_id not in LITHO_NODES:
        raise ValueError(f"Unsupported litho node: {litho_node_id}")
    if substrate_type not in SUBSTRATE_SPECS:
        raise ValueError(f"Unsupported substrate type: {substrate_type}")
    if not (1.0 <= wafer_volume_k <= 250.0):
        raise ValueError("wafer_volume_k must be within [1.0, 250.0] thousand wafers")
    if not (30.0 <= dose_mj_cm2 <= 90.0):
        raise ValueError("dose_mj_cm2 must be within [30.0, 90.0] mJ/cm2")
    if not (1.0 <= reticle_multiplier <= 5.5):
        raise ValueError("reticle_multiplier must be within [1.0, 5.5]")
    if not (120.0 <= reflow_temp_c <= 300.0):
        raise ValueError("reflow_temp_c must be within [120.0, 300.0] C")

    litho_comparisons: Dict[str, Dict[str, object]] = {}
    for nid, spec in LITHO_NODES.items():
        litho_comparisons[nid] = _evaluate_litho_node(spec, wafer_volume_k, dose_mj_cm2)

    selected_litho = litho_comparisons[litho_node_id]

    # Wafer volume crossover curve (5k -> 100k wafers) for active litho node
    active_spec = LITHO_NODES[litho_node_id]
    volume_curve: List[Dict[str, float]] = []
    for vol_k in (5.0, 10.0, 15.0, 25.0, 40.0, 60.0, 80.0, 100.0):
        pt = _evaluate_litho_node(active_spec, vol_k, dose_mj_cm2)
        volume_curve.append(
            {
                "wafer_volume_k": vol_k,
                "low_na_wafer_cost_usd": float(pt["low_na_wafer_cost_usd"]),
                "high_na_wafer_cost_usd": float(pt["high_na_wafer_cost_usd"]),
                "high_na_savings_pct": float(pt["high_na_wafer_savings_pct"]),
            }
        )

    # CoWoS-L Organic vs Glass Core Thermal Warpage at active reticle multiplier
    pkg_w_mm, pkg_h_mm, pkg_diag_mm = package_dimensions_from_reticle(reticle_multiplier)
    organic_warpage = compute_package_warpage_um(reticle_multiplier, "organic_cowos_l", reflow_temp_c)
    glass_warpage = compute_package_warpage_um(reticle_multiplier, "glass_core_substrate", reflow_temp_c)
    selected_warpage = organic_warpage if substrate_type == "organic_cowos_l" else glass_warpage
    warpage_reduction_pct = ((organic_warpage - glass_warpage) / max(organic_warpage, 1e-6)) * 100.0

    cold_joint_risk = selected_warpage > JEDEC_WARPAGE_LIMIT_UM
    warpage_margin_um = JEDEC_WARPAGE_LIMIT_UM - selected_warpage
    epe_warning = float(selected_litho["high_na_epe_nm"]) > 2.0

    # Reticle multiplier sweep curve (1.0x -> 5.5x)
    warpage_curve: List[Dict[str, float]] = []
    for step in range(10):
        mult = round(1.0 + step * 0.5, 2)
        w_mm, h_mm, _ = package_dimensions_from_reticle(mult)
        org_um = compute_package_warpage_um(mult, "organic_cowos_l", reflow_temp_c)
        gls_um = compute_package_warpage_um(mult, "glass_core_substrate", reflow_temp_c)
        warpage_curve.append(
            {
                "reticle_multiplier": mult,
                "pkg_width_mm": round(w_mm, 1),
                "pkg_height_mm": round(h_mm, 1),
                "organic_warpage_um": round(org_um, 2),
                "glass_core_warpage_um": round(gls_um, 2),
                "jedec_limit_um": JEDEC_WARPAGE_LIMIT_UM,
            }
        )

    if cold_joint_risk and epe_warning:
        tapeout_verdict = "CRITICAL_TAPEOUT_BLOCK"
    elif cold_joint_risk:
        tapeout_verdict = "SUBSTRATE_WARPAGE_FAIL"
    elif epe_warning:
        tapeout_verdict = "STOCHASTIC_EPE_WARNING"
    else:
        tapeout_verdict = "TAPEOUT_READY"

    return {
        "operating_point": {
            "litho_node_id": litho_node_id,
            "litho_node_label": active_spec.label,
            "wafer_volume_k": round(wafer_volume_k, 1),
            "dose_mj_cm2": round(dose_mj_cm2, 1),
            "reticle_multiplier": round(reticle_multiplier, 2),
            "package_width_mm": round(pkg_w_mm, 1),
            "package_height_mm": round(pkg_h_mm, 1),
            "package_diagonal_mm": round(pkg_diag_mm, 2),
            "substrate_type": substrate_type,
            "substrate_label": SUBSTRATE_SPECS[substrate_type].label,
            "reflow_temp_c": round(reflow_temp_c, 1),
        },
        "constants": {
            "euv_wavelength_nm": EUV_WAVELENGTH_NM,
            "low_na": LOW_NA_EUV,
            "high_na": HIGH_NA_EUV,
            "rayleigh_k1_prod": RAYLEIGH_K1_PRODUCTION,
            "jedec_warpage_limit_um": JEDEC_WARPAGE_LIMIT_UM,
            "silicon_cte_ppm_c": SILICON_CTE_PPM_C,
        },
        "selected_litho": selected_litho,
        "litho_node_comparisons": litho_comparisons,
        "volume_crossover_curve": volume_curve,
        "warpage_summary": {
            "selected_substrate": substrate_type,
            "selected_warpage_um": round(selected_warpage, 2),
            "organic_warpage_um": round(organic_warpage, 2),
            "glass_core_warpage_um": round(glass_warpage, 2),
            "glass_core_warpage_reduction_pct": round(warpage_reduction_pct, 2),
            "jedec_limit_um": JEDEC_WARPAGE_LIMIT_UM,
            "warpage_margin_um": round(warpage_margin_um, 2),
            "cold_joint_nwo_risk": cold_joint_risk,
            "organic_exceeds_jedec": organic_warpage > JEDEC_WARPAGE_LIMIT_UM,
            "glass_core_clears_jedec": glass_warpage <= JEDEC_WARPAGE_LIMIT_UM,
        },
        "warpage_reticle_curve": warpage_curve,
        "checks": {
            "high_na_single_expose_ready": bool(selected_litho["high_na_single_expose_capable"]),
            "high_na_epe_under_2nm": not epe_warning,
            "warpage_under_150um_jedec": not cold_joint_risk,
            "high_na_cost_competitive": bool(selected_litho["high_na_economically_favored"]),
        },
        "tapeout_verdict": tapeout_verdict,
    }


# ---------------------------------------------------------------------------
# v4.0 Wave 11: Rent's Rule Wirelength, Elmore RC STA Slack (WNS/TNS) &
#               CMOS Dynamic + Leakage Power (C*V^2*f + I_leak*V)
# ---------------------------------------------------------------------------

NODE_GATE_PITCH_UM: Dict[ProcessNodeId, float] = {
    "5nm_finfet": 0.56,
    "3nm_gaa": 0.42,
    "2nm_gaa": 0.34,
}

NODE_BEOL_PARASITICS: Dict[ProcessNodeId, Tuple[float, float, float, float, float]] = {
    # (r_wire_ohm_per_um, c_wire_ff_per_um, r_drv_ohm, c_load_ff, fo4_base_ps)
    "5nm_finfet": (0.145, 0.185, 380.0, 2.4, 9.2),
    "3nm_gaa": (0.215, 0.175, 340.0, 1.9, 7.4),
    "2nm_gaa": (0.295, 0.168, 310.0, 1.6, 6.1),
}

NODE_LEAKAGE_REF_A: Dict[ProcessNodeId, float] = {
    # Reference subthreshold + gate leakage current (Amps) at 85 C, 0.75 V nominal
    "5nm_finfet": 95.0,
    "3nm_gaa": 128.0,
    "2nm_gaa": 112.0,
}

STA_ENDPOINT_LENGTH_WEIGHTS: Tuple[float, ...] = (1.00, 0.96, 0.92, 0.88, 0.84, 0.80, 0.76, 0.72)


def compute_rents_rule_wirelength(
    node_id: ProcessNodeId = "3nm_gaa",
    gate_count_m: float = 120.0,
    rent_exponent_p: float = 0.62,
    rent_coeff_k: float = 3.8,
    fanout_avg: float = 3.2,
) -> Dict[str, object]:
    """Compute Rent's Rule terminal scaling T = k * N^p and Davis-Stroobandt average wirelength."""
    if node_id not in PROCESS_NODES:
        raise ValueError(f"Unsupported process node: {node_id}")
    if not (1.0 <= gate_count_m <= 2000.0):
        raise ValueError("gate_count_m must be within [1.0, 2000.0] million gates")
    if not (0.40 <= rent_exponent_p <= 0.85):
        raise ValueError("rent_exponent_p must be within [0.40, 0.85]")
    if not (1.0 <= rent_coeff_k <= 8.0):
        raise ValueError("rent_coeff_k must be within [1.0, 8.0]")
    if not (1.5 <= fanout_avg <= 8.0):
        raise ValueError("fanout_avg must be within [1.5, 8.0]")

    n_gates = gate_count_m * 1e6
    gate_pitch_um = NODE_GATE_PITCH_UM[node_id]
    io_terminals = rent_coeff_k * (n_gates ** rent_exponent_p)
    fanout_factor = fanout_avg / (fanout_avg + 1.0)
    l_avg_pitches = (
        2.85
        * fanout_factor
        * (n_gates ** (rent_exponent_p - 0.5))
        * (1.0 + 0.14 * math.log10(n_gates))
    )
    l_avg_um = l_avg_pitches * gate_pitch_um
    l_critical_um = l_avg_um * 42.0
    total_wirelength_km = (n_gates * fanout_factor * l_avg_um) / 1e9

    return {
        "node_id": node_id,
        "gate_count_m": round(gate_count_m, 2),
        "rent_exponent_p": round(rent_exponent_p, 3),
        "rent_coeff_k": round(rent_coeff_k, 3),
        "fanout_avg": round(fanout_avg, 2),
        "gate_pitch_um": gate_pitch_um,
        "io_terminals": round(io_terminals, 1),
        "avg_wirelength_pitches": round(l_avg_pitches, 3),
        "avg_wirelength_um": round(l_avg_um, 3),
        "critical_net_length_um": round(l_critical_um, 2),
        "total_wirelength_km": round(total_wirelength_km, 3),
    }


def analyze_elmore_sta_timing(
    node_id: ProcessNodeId = "3nm_gaa",
    wire_length_um: float = 850.0,
    clock_freq_ghz: float = 3.2,
    vdd_v: float = VDD_NOMINAL_V,
    tj_c: float = 95.0,
    ir_drop_pct: float = 3.3,
    logic_depth: int = 14,
) -> Dict[str, object]:
    """Compute distributed Elmore RC delay and static timing analysis slack (WNS, TNS, Fmax)."""
    if node_id not in PROCESS_NODES:
        raise ValueError(f"Unsupported process node: {node_id}")
    if not (10.0 <= wire_length_um <= 5000.0):
        raise ValueError("wire_length_um must be within [10.0, 5000.0] um")
    if not (0.5 <= clock_freq_ghz <= 6.5):
        raise ValueError("clock_freq_ghz must be within [0.5, 6.5] GHz")
    if not (0.55 <= vdd_v <= 1.10):
        raise ValueError("vdd_v must be within [0.55, 1.10] V")
    if not (25.0 <= tj_c <= 150.0):
        raise ValueError("tj_c must be within [25.0, 150.0] C")
    if not (0.0 <= ir_drop_pct <= 20.0):
        raise ValueError("ir_drop_pct must be within [0.0, 20.0] %")
    if not (4 <= logic_depth <= 40):
        raise ValueError("logic_depth must be within [4, 40]")

    r_wire_0, c_wire_0, r_drv_ohm, c_load_ff, fo4_base_ps = NODE_BEOL_PARASITICS[node_id]
    temp_r_scale = 1.0 + 0.0039 * (tj_c - 25.0)
    r_wire_per_um = r_wire_0 * temp_r_scale

    vdd_scale = (0.75 / vdd_v) ** 1.25
    ir_derate = 1.0 + (ir_drop_pct / 100.0) * 2.1
    temp_gate_scale = 1.0 + 0.0016 * (tj_c - 25.0)
    logic_delay_ps = logic_depth * fo4_base_ps * vdd_scale * ir_derate * temp_gate_scale

    clock_period_ps = 1000.0 / clock_freq_ghz
    setup_time_ps = 14.0
    clock_skew_jitter_ps = 12.0 + ir_drop_pct * 2.8

    def _elmore_for_len(length_um: float) -> Tuple[float, float, float]:
        r_tot = r_wire_per_um * length_um
        c_tot = c_wire_0 * length_um
        delay_ps = (r_drv_ohm * (c_tot + c_load_ff) + 0.5 * r_tot * c_tot + r_tot * c_load_ff) * 1e-3
        return r_tot, c_tot, delay_ps

    r_wire_ohm, c_wire_ff, elmore_delay_ps = _elmore_for_len(wire_length_um)
    arrival_time_ps = logic_delay_ps + elmore_delay_ps
    setup_slack_ps = clock_period_ps - setup_time_ps - clock_skew_jitter_ps - arrival_time_ps
    wns_ps = min(0.0, setup_slack_ps)

    endpoint_slacks: List[float] = []
    tns_ps = 0.0
    failing_endpoints = 0
    for weight in STA_ENDPOINT_LENGTH_WEIGHTS:
        _, _, ep_elmore = _elmore_for_len(wire_length_um * weight)
        ep_arrival = logic_delay_ps * (0.86 + 0.14 * weight) + ep_elmore
        ep_slack = clock_period_ps - setup_time_ps - clock_skew_jitter_ps - ep_arrival
        endpoint_slacks.append(round(ep_slack, 2))
        if ep_slack < 0.0:
            tns_ps += ep_slack
            failing_endpoints += 1

    fmax_ghz = 1000.0 / max(arrival_time_ps + setup_time_ps + clock_skew_jitter_ps, 1.0)
    timing_met = setup_slack_ps >= 0.0

    return {
        "node_id": node_id,
        "wire_length_um": round(wire_length_um, 2),
        "clock_freq_ghz": round(clock_freq_ghz, 3),
        "clock_period_ps": round(clock_period_ps, 2),
        "r_wire_total_ohm": round(r_wire_ohm, 2),
        "c_wire_total_ff": round(c_wire_ff, 2),
        "elmore_rc_delay_ps": round(elmore_delay_ps, 2),
        "logic_delay_ps": round(logic_delay_ps, 2),
        "setup_time_ps": setup_time_ps,
        "clock_skew_jitter_ps": round(clock_skew_jitter_ps, 2),
        "arrival_time_ps": round(arrival_time_ps, 2),
        "setup_slack_ps": round(setup_slack_ps, 2),
        "wns_ps": round(wns_ps, 2),
        "tns_ps": round(tns_ps, 2),
        "failing_endpoints": failing_endpoints,
        "endpoint_slacks_ps": endpoint_slacks,
        "fmax_ghz": round(fmax_ghz, 3),
        "timing_met": timing_met,
    }


def compute_cmos_power_breakdown(
    node_id: ProcessNodeId = "3nm_gaa",
    vdd_v: float = VDD_NOMINAL_V,
    clock_freq_ghz: float = 3.2,
    activity_factor_alpha: float = 0.28,
    effective_cap_nf: float = 920.0,
    tj_c: float = 95.0,
    cooling_mode: CoolingModeId = "liquid_coldplate",
) -> Dict[str, object]:
    """Compute CMOS dynamic (alpha*C*V^2*f) + subthreshold leakage (I_leak*V) and coupled steady-state Tj."""
    if node_id not in PROCESS_NODES:
        raise ValueError(f"Unsupported process node: {node_id}")
    if cooling_mode not in COOLING_MODES:
        raise ValueError(f"Unsupported cooling mode: {cooling_mode}")
    if not (0.55 <= vdd_v <= 1.10):
        raise ValueError("vdd_v must be within [0.55, 1.10] V")
    if not (0.5 <= clock_freq_ghz <= 6.5):
        raise ValueError("clock_freq_ghz must be within [0.5, 6.5] GHz")
    if not (0.05 <= activity_factor_alpha <= 1.0):
        raise ValueError("activity_factor_alpha must be within [0.05, 1.0]")
    if not (50.0 <= effective_cap_nf <= 5000.0):
        raise ValueError("effective_cap_nf must be within [50.0, 5000.0] nF")
    if not (25.0 <= tj_c <= 150.0):
        raise ValueError("tj_c must be within [25.0, 150.0] C")

    i_leak_ref = NODE_LEAKAGE_REF_A[node_id]
    p_dynamic_w = activity_factor_alpha * effective_cap_nf * (vdd_v * vdd_v) * clock_freq_ghz

    def _leak_at_temp(temp_c: float) -> Tuple[float, float]:
        i_a = i_leak_ref * math.exp((temp_c - 85.0) / 38.0) * ((vdd_v / 0.75) ** 1.5)
        return i_a, i_a * vdd_v

    i_leak_a, p_leakage_w = _leak_at_temp(tj_c)
    p_total_w = p_dynamic_w + p_leakage_w
    leakage_share_pct = (p_leakage_w / max(p_total_w, 1e-6)) * 100.0

    cooling = COOLING_MODES[cooling_mode]
    t_cur = cooling.ambient_temp_c + p_dynamic_w * cooling.r_th_c_per_w
    runaway = False
    iters = 0
    for step in range(1, 61):
        iters = step
        _, p_l = _leak_at_temp(min(t_cur, 220.0))
        t_next = cooling.ambient_temp_c + (p_dynamic_w + p_l) * cooling.r_th_c_per_w
        if t_next >= 220.0:
            t_cur = 220.0
            runaway = True
            break
        if abs(t_next - t_cur) < 1e-6:
            t_cur = t_next
            break
        t_cur = t_next

    _, steady_p_leak_w = _leak_at_temp(t_cur)
    steady_p_total_w = p_dynamic_w + steady_p_leak_w

    return {
        "node_id": node_id,
        "cooling_mode": cooling_mode,
        "vdd_v": round(vdd_v, 3),
        "clock_freq_ghz": round(clock_freq_ghz, 3),
        "activity_factor_alpha": round(activity_factor_alpha, 3),
        "effective_cap_nf": round(effective_cap_nf, 2),
        "evaluated_tj_c": round(tj_c, 2),
        "p_dynamic_w": round(p_dynamic_w, 3),
        "i_leak_a": round(i_leak_a, 3),
        "p_leakage_w": round(p_leakage_w, 3),
        "p_total_w": round(p_total_w, 3),
        "leakage_share_pct": round(leakage_share_pct, 2),
        "steady_state_tj_c": round(t_cur, 2),
        "steady_state_p_leak_w": round(steady_p_leak_w, 3),
        "steady_state_p_total_w": round(steady_p_total_w, 3),
        "steady_state_iterations": iters,
        "thermal_runaway_risk": runaway or (t_cur > TJ_THROTTLE_LIMIT_C),
    }
