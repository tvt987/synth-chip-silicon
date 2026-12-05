"""FastAPI HTTP Service for Synth-Chip-Silicon EDA Engine."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.silicon_physics import (
    COOLING_MODES,
    DEFAULT_HBM4_POWER_PER_STACK_W,
    DEFAULT_REFLOW_TEMP_C,
    LITHO_NODES,
    PDN_ARCHITECTURES,
    PROCESS_NODES,
    SUBSTRATE_SPECS,
    TOPOLOGIES,
    UCIE_TIERS,
    VDD_NOMINAL_V,
    CoolingModeId,
    LithoNodeId,
    PdnArchitectureId,
    ProcessNodeId,
    SubstrateTypeId,
    TopologyId,
    UciePackageTierId,
    analyze_bspdn_power_signoff,
    analyze_elmore_sta_timing,
    analyze_wafer_yield,
    build_silicon_signoff,
    calculate_ucie_interconnect,
    compute_cmos_power_breakdown,
    compute_rents_rule_wirelength,
    evaluate_high_na_and_warpage,
    solve_thermal_grid,
)

app = FastAPI(
    title="Synth-Chip-Silicon EDA API",
    description=(
        "3nm/2nm/A14 Chiplet Floorplan, 2.5D CoWoS-L Steady-State Thermal FEA, "
        "UCIe 2.0 Interconnect, 300mm Wafer Yield Disaggregation, "
        "BSPDN IR-Drop / Black's Equation EM Sign-Off, and "
        "0.55 NA High-NA EUV Lithography & CoWoS-L CTE Warpage API."
    ),
    version="3.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class WaferYieldRequest(BaseModel):
    node_id: ProcessNodeId = Field(default="3nm_gaa")
    topology_id: TopologyId = Field(default="quad_205")
    d0_per_cm2: float = Field(default=0.20, ge=0.0, le=1.0)
    seed: int = Field(default=42031337, ge=1)


class ThermalSolveRequest(BaseModel):
    topology_id: TopologyId = Field(default="quad_205")
    compute_tdp_w: float = Field(default=700.0, ge=100.0, le=2000.0)
    cooling_mode: CoolingModeId = Field(default="liquid_coldplate")
    hbm_power_per_stack_w: float = Field(default=DEFAULT_HBM4_POWER_PER_STACK_W, ge=0.0, le=80.0)
    ucie_data_rate_gt_s: float = Field(default=32.0, ge=8.0, le=32.0)
    ambient_temp_c: float | None = Field(default=None, ge=5.0, le=55.0)
    power_virus_w: float = Field(default=0.0, ge=0.0, le=600.0)
    power_virus_die_idx: int = Field(default=0, ge=0, le=3)


class StaPowerRequest(BaseModel):
    node_id: ProcessNodeId = Field(default="3nm_gaa")
    gate_count_m: float = Field(default=120.0, ge=1.0, le=2000.0)
    rent_exponent_p: float = Field(default=0.62, ge=0.40, le=0.85)
    rent_coeff_k: float = Field(default=3.8, ge=1.0, le=8.0)
    fanout_avg: float = Field(default=3.2, ge=1.5, le=8.0)
    clock_freq_ghz: float = Field(default=3.2, ge=0.5, le=6.5)
    vdd_v: float = Field(default=VDD_NOMINAL_V, ge=0.55, le=1.10)
    tj_c: float = Field(default=95.0, ge=25.0, le=150.0)
    ir_drop_pct: float = Field(default=3.3, ge=0.0, le=20.0)
    logic_depth: int = Field(default=14, ge=4, le=40)
    activity_factor_alpha: float = Field(default=0.28, ge=0.05, le=1.0)
    effective_cap_nf: float = Field(default=920.0, ge=50.0, le=5000.0)
    cooling_mode: CoolingModeId = Field(default="liquid_coldplate")


class UcieRequest(BaseModel):
    topology_id: TopologyId = Field(default="quad_205")
    package_tier: UciePackageTierId = Field(default="advanced_cowos_l")
    data_rate_gt_s: float = Field(default=32.0, ge=8.0, le=32.0)
    utilization_factor: float = Field(default=0.75, ge=0.1, le=1.0)


class SignoffRequest(BaseModel):
    node_id: ProcessNodeId = Field(default="3nm_gaa")
    topology_id: TopologyId = Field(default="quad_205")
    d0_per_cm2: float = Field(default=0.20, ge=0.0, le=1.0)
    compute_tdp_w: float = Field(default=700.0, ge=100.0, le=2000.0)
    cooling_mode: CoolingModeId = Field(default="liquid_coldplate")
    hbm_power_per_stack_w: float = Field(default=DEFAULT_HBM4_POWER_PER_STACK_W, ge=0.0, le=80.0)
    ucie_package_tier: UciePackageTierId = Field(default="advanced_cowos_l")
    ucie_data_rate_gt_s: float = Field(default=32.0, ge=8.0, le=32.0)


class BspdnSignoffRequest(BaseModel):
    node_id: ProcessNodeId = Field(default="3nm_gaa")
    topology_id: TopologyId = Field(default="quad_205")
    pdn_architecture: PdnArchitectureId = Field(default="bspdn_powervia")
    compute_tdp_w: float = Field(default=700.0, ge=100.0, le=2000.0)
    vdd_v: float = Field(default=VDD_NOMINAL_V, ge=0.55, le=1.10)
    tj_c: float = Field(default=95.0, ge=25.0, le=150.0)
    di_dt_burst_factor: float = Field(default=1.0, ge=0.5, le=2.0)


class HighNaWarpageRequest(BaseModel):
    litho_node_id: LithoNodeId = Field(default="2nm_n2")
    wafer_volume_k: float = Field(default=25.0, ge=1.0, le=250.0)
    dose_mj_cm2: float = Field(default=55.0, ge=30.0, le=90.0)
    reticle_multiplier: float = Field(default=4.5, ge=1.0, le=5.5)
    substrate_type: SubstrateTypeId = Field(default="organic_cowos_l")
    reflow_temp_c: float = Field(default=DEFAULT_REFLOW_TEMP_C, ge=120.0, le=300.0)


@app.get("/health")
def health() -> dict[str, object]:
    return {
        "status": "ok",
        "service": "silicon-eda-python",
        "version": "3.0.0",
        "supported_nodes": list(PROCESS_NODES.keys()),
        "supported_topologies": list(TOPOLOGIES.keys()),
        "supported_cooling_modes": list(COOLING_MODES.keys()),
        "supported_ucie_tiers": list(UCIE_TIERS.keys()),
        "supported_pdn_architectures": list(PDN_ARCHITECTURES.keys()),
        "supported_litho_nodes": list(LITHO_NODES.keys()),
        "supported_substrates": list(SUBSTRATE_SPECS.keys()),
    }


@app.post("/api/v1/wafer/yield")
def wafer_yield_endpoint(req: WaferYieldRequest) -> dict[str, object]:
    return analyze_wafer_yield(
        node_id=req.node_id,
        topology_id=req.topology_id,
        d0_per_cm2=req.d0_per_cm2,
        seed=req.seed,
    )


@app.post("/api/v1/thermal/solve-grid")
def thermal_solve_endpoint(req: ThermalSolveRequest) -> dict[str, object]:
    return solve_thermal_grid(
        topology_id=req.topology_id,
        compute_tdp_w=req.compute_tdp_w,
        cooling_mode=req.cooling_mode,
        hbm_power_per_stack_w=req.hbm_power_per_stack_w,
        ucie_data_rate_gt_s=req.ucie_data_rate_gt_s,
        ambient_temp_c=req.ambient_temp_c,
        power_virus_w=req.power_virus_w,
        power_virus_die_idx=req.power_virus_die_idx,
    )


@app.post("/api/v1/package/ucie")
def ucie_endpoint(req: UcieRequest) -> dict[str, object]:
    return calculate_ucie_interconnect(
        topology_id=req.topology_id,
        package_tier=req.package_tier,
        data_rate_gt_s=req.data_rate_gt_s,
        utilization_factor=req.utilization_factor,
    )


@app.post("/api/v1/package/signoff")
def signoff_endpoint(req: SignoffRequest) -> dict[str, object]:
    return build_silicon_signoff(
        node_id=req.node_id,
        topology_id=req.topology_id,
        d0_per_cm2=req.d0_per_cm2,
        compute_tdp_w=req.compute_tdp_w,
        cooling_mode=req.cooling_mode,
        hbm_power_per_stack_w=req.hbm_power_per_stack_w,
        ucie_package_tier=req.ucie_package_tier,
        ucie_data_rate_gt_s=req.ucie_data_rate_gt_s,
    )


@app.post("/api/v1/power/bspdn-signoff")
def bspdn_signoff_endpoint(req: BspdnSignoffRequest) -> dict[str, object]:
    return analyze_bspdn_power_signoff(
        node_id=req.node_id,
        topology_id=req.topology_id,
        pdn_architecture=req.pdn_architecture,
        compute_tdp_w=req.compute_tdp_w,
        vdd_v=req.vdd_v,
        tj_c=req.tj_c,
        di_dt_burst_factor=req.di_dt_burst_factor,
    )


@app.post("/api/v1/litho/high-na-warpage")
def high_na_warpage_endpoint(req: HighNaWarpageRequest) -> dict[str, object]:
    return evaluate_high_na_and_warpage(
        litho_node_id=req.litho_node_id,
        wafer_volume_k=req.wafer_volume_k,
        dose_mj_cm2=req.dose_mj_cm2,
        reticle_multiplier=req.reticle_multiplier,
        substrate_type=req.substrate_type,
        reflow_temp_c=req.reflow_temp_c,
    )


@app.post("/api/v1/timing/sta-power")
def sta_power_endpoint(req: StaPowerRequest) -> dict[str, object]:
    rent = compute_rents_rule_wirelength(
        node_id=req.node_id,
        gate_count_m=req.gate_count_m,
        rent_exponent_p=req.rent_exponent_p,
        rent_coeff_k=req.rent_coeff_k,
        fanout_avg=req.fanout_avg,
    )
    sta = analyze_elmore_sta_timing(
        node_id=req.node_id,
        wire_length_um=float(rent["critical_net_length_um"]),
        clock_freq_ghz=req.clock_freq_ghz,
        vdd_v=req.vdd_v,
        tj_c=req.tj_c,
        ir_drop_pct=req.ir_drop_pct,
        logic_depth=req.logic_depth,
    )
    cmos = compute_cmos_power_breakdown(
        node_id=req.node_id,
        vdd_v=req.vdd_v,
        clock_freq_ghz=req.clock_freq_ghz,
        activity_factor_alpha=req.activity_factor_alpha,
        effective_cap_nf=req.effective_cap_nf,
        tj_c=req.tj_c,
        cooling_mode=req.cooling_mode,
    )
    return {
        "rent_wirelength": rent,
        "elmore_sta": sta,
        "cmos_power": cmos,
    }
