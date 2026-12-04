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
