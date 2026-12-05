"""Comprehensive unit and API tests for the Synth-Chip-Silicon EDA Physics backend."""

from __future__ import annotations

import json
import math
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.silicon_physics import (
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
    analyze_bspdn_power_signoff,
    analyze_elmore_sta_timing,
    analyze_wafer_yield,
    arrhenius_acceleration_factor,
    blacks_equation_mttf_years,
    build_silicon_signoff,
    calculate_ucie_interconnect,
    compute_cmos_power_breakdown,
    compute_exact_wafer_dies,
    compute_package_warpage_um,
    compute_rents_rule_wirelength,
    evaluate_high_na_and_warpage,
    generate_def_floorplan,
    murphy_yield,
    negative_binomial_yield,
    package_dimensions_from_reticle,
    poisson_yield,
    rayleigh_cd_nm,
    solve_thermal_grid,
)

client = TestClient(app)


# ---------------------------------------------------------------------------
# 1. Wafer Yield, DPW Stepping & Chiplet Disaggregation Economics Tests
# ---------------------------------------------------------------------------


def test_negative_binomial_yield_bounds_and_boundary() -> None:
    assert negative_binomial_yield(814.0, 0.0, 2.5) == 1.0
    for d0 in (0.05, 0.14, 0.25, 0.45):
        for area in (205.0, 410.0, 814.0):
            y = negative_binomial_yield(area, d0, 2.5)
            assert 0.0 < y <= 1.0


def test_murphy_and_poisson_yield_monotonicity() -> None:
    d0_values = [0.05, 0.15, 0.25, 0.35, 0.45]
    murphy_vals = [murphy_yield(814.0, d0) for d0 in d0_values]
    poisson_vals = [poisson_yield(814.0, d0) for d0 in d0_values]
    nb_vals = [negative_binomial_yield(814.0, d0, 2.5) for d0 in d0_values]

    for seq in (murphy_vals, poisson_vals, nb_vals):
        assert all(0.0 < v <= 1.0 for v in seq)
        assert all(seq[i] > seq[i + 1] for i in range(len(seq) - 1))

    # Negative Binomial clustered yield is strictly higher than uniform Poisson for D0 > 0
    for nb, pois in zip(nb_vals, poisson_vals):
        assert nb > pois


def test_exact_300mm_wafer_stepping_respects_edge_exclusion() -> None:
    for topo in TOPOLOGIES.values():
        coords, _ = compute_exact_wafer_dies(topo.die_width_mm, topo.die_height_mm)
        assert len(coords) > 50
        hw = topo.die_width_mm / 2.0
        hh = topo.die_height_mm / 2.0
        for cx, cy in coords:
            for sx in (-1.0, 1.0):
                for sy in (-1.0, 1.0):
                    dist = math.hypot(cx + sx * hw, cy + sy * hh)
                    assert dist <= EFFECTIVE_WAFER_RADIUS_MM + 1e-6


def test_chiplet_wafer_packing_exceeds_monolithic_utilization() -> None:
    result = analyze_wafer_yield(node_id="3nm_gaa", topology_id="quad_205", d0_per_cm2=0.20)
    mono = result["comparisons"]["monolithic_814"]
    quad = result["comparisons"]["quad_205"]

    assert quad["gross_dies_per_wafer"] > mono["gross_dies_per_wafer"] * 4
    assert quad["wafer_area_utilization_pct"] > mono["wafer_area_utilization_pct"]
    assert quad["negative_binomial_yield"] > mono["negative_binomial_yield"] * 2.0


def test_disaggregation_slashes_cost_per_good_package_35_to_55_pct() -> None:
    # 3nm GAA at D0 = 0.20 defects/cm2
    res_3nm = analyze_wafer_yield(node_id="3nm_gaa", topology_id="quad_205", d0_per_cm2=0.20)
    savings_3nm = float(res_3nm["quad_disaggregation_savings_pct"])
    assert 35.0 <= savings_3nm <= 55.0

    # 2nm GAA at default D0 = 0.24 defects/cm2
    res_2nm = analyze_wafer_yield(node_id="2nm_gaa", topology_id="quad_205", d0_per_cm2=0.24)
    savings_2nm = float(res_2nm["quad_disaggregation_savings_pct"])
    assert 35.0 <= savings_2nm <= 60.0


def test_disaggregation_cost_advantage_holds_across_all_process_nodes() -> None:
    for node_id, d0 in (("5nm_finfet", 0.12), ("3nm_gaa", 0.18), ("2nm_gaa", 0.26)):
        res = analyze_wafer_yield(node_id=node_id, topology_id="quad_205", d0_per_cm2=d0)
        mono_cost = float(res["comparisons"]["monolithic_814"]["total_cost_per_good_package_usd"])
        dual_cost = float(res["comparisons"]["dual_410"]["total_cost_per_good_package_usd"])
        quad_cost = float(res["comparisons"]["quad_205"]["total_cost_per_good_package_usd"])
        assert quad_cost < dual_cost < mono_cost


def test_wafer_map_defect_simulation_is_deterministic() -> None:
    run_a = analyze_wafer_yield(node_id="3nm_gaa", topology_id="quad_205", d0_per_cm2=0.20, seed=12345)
    run_b = analyze_wafer_yield(node_id="3nm_gaa", topology_id="quad_205", d0_per_cm2=0.20, seed=12345)
    assert run_a["wafer_map"] == run_b["wafer_map"]
    wm = run_a["wafer_map"]
    assert wm["simulated_good_dies"] + wm["simulated_defective_dies"] == wm["total_dies"]
    assert wm["defect_count"] > 0


def test_d0_sweep_curve_monotonic_savings() -> None:
    res = analyze_wafer_yield(node_id="3nm_gaa", topology_id="quad_205", d0_per_cm2=0.20)
    curve = res["d0_sweep_curve"]
    assert len(curve) == 9
    assert curve[0]["d0_per_cm2"] == 0.05
    assert curve[-1]["d0_per_cm2"] == 0.45
    for i in range(len(curve) - 1):
        assert curve[i]["quad_savings_pct"] < curve[i + 1]["quad_savings_pct"]


# ---------------------------------------------------------------------------
# 2. 2.5D CoWoS-L 16x16 Thermal Diffusion Gauss-Seidel FEA Tests
# ---------------------------------------------------------------------------


def test_thermal_solver_energy_conservation_and_convergence() -> None:
    for topology in ("monolithic_814", "dual_410", "quad_205"):
        for cooling in ("air_heatsink", "liquid_coldplate", "two_phase_immersion"):
            res = solve_thermal_grid(
                topology_id=topology,
                compute_tdp_w=700.0,
                cooling_mode=cooling,
            )
            conv = res["solver_convergence"]
            assert conv["iterations"] < 600
            assert conv["max_residual_c"] < 1e-5
            assert conv["energy_balance_error_w"] < 1e-3


def test_thermal_monotonicity_with_compute_tdp() -> None:
    tdps = [300.0, 600.0, 900.0, 1200.0]
    tj_peaks = []
    hbm_peaks = []
    for tdp in tdps:
        res = solve_thermal_grid(
            topology_id="quad_205",
            compute_tdp_w=tdp,
            cooling_mode="liquid_coldplate",
        )
        tj_peaks.append(res["telemetry"]["tj_max_c"])
        hbm_peaks.append(res["telemetry"]["hbm4_max_c"])

    for i in range(len(tdps) - 1):
        assert tj_peaks[i] < tj_peaks[i + 1]
        assert hbm_peaks[i] < hbm_peaks[i + 1]


def test_thermal_monotonicity_across_cooling_modes() -> None:
    imm = solve_thermal_grid(topology_id="quad_205", compute_tdp_w=800.0, cooling_mode="two_phase_immersion")
    liq = solve_thermal_grid(topology_id="quad_205", compute_tdp_w=800.0, cooling_mode="liquid_coldplate")
    air = solve_thermal_grid(topology_id="quad_205", compute_tdp_w=800.0, cooling_mode="air_heatsink")

    assert imm["telemetry"]["tj_max_c"] < liq["telemetry"]["tj_max_c"] < air["telemetry"]["tj_max_c"]
    assert imm["telemetry"]["hbm4_max_c"] < liq["telemetry"]["hbm4_max_c"] < air["telemetry"]["hbm4_max_c"]


def test_tj_throttling_alarm_trips_above_105c() -> None:
    # 1000W on Air Cooling trips throttling decisively
    hot = solve_thermal_grid(topology_id="quad_205", compute_tdp_w=1000.0, cooling_mode="air_heatsink")
    assert hot["telemetry"]["tj_max_c"] > TJ_THROTTLE_LIMIT_C
    assert hot["telemetry"]["thermal_throttling_tripped"] is True
    assert hot["telemetry"]["thermal_margin_c"] < 0.0

    # 1000W on Two-Phase Immersion clears 105C cleanly
    cool = solve_thermal_grid(
        topology_id="quad_205", compute_tdp_w=1000.0, cooling_mode="two_phase_immersion"
    )
    assert cool["telemetry"]["tj_max_c"] < TJ_THROTTLE_LIMIT_C
    assert cool["telemetry"]["thermal_throttling_tripped"] is False
    assert cool["telemetry"]["thermal_margin_c"] > 0.0


def test_hbm4_thermal_coupling_above_85c_triggers_2x_refresh_penalty() -> None:
    hot = solve_thermal_grid(topology_id="quad_205", compute_tdp_w=1050.0, cooling_mode="liquid_coldplate")
    assert hot["telemetry"]["hbm4_max_c"] > HBM4_REFRESH_LIMIT_C
    assert hot["telemetry"]["hbm4_refresh_penalty_active"] is True
    assert hot["telemetry"]["hbm4_refresh_rate_multiplier"] == 2.0
    assert hot["telemetry"]["hbm4_bandwidth_derating_pct"] == 8.5

    safe = solve_thermal_grid(topology_id="quad_205", compute_tdp_w=500.0, cooling_mode="two_phase_immersion")
    assert safe["telemetry"]["hbm4_max_c"] < HBM4_REFRESH_LIMIT_C
    assert safe["telemetry"]["hbm4_refresh_penalty_active"] is False
    assert safe["telemetry"]["hbm4_refresh_rate_multiplier"] == 1.0
    assert safe["telemetry"]["hbm4_bandwidth_derating_pct"] == 0.0


def test_thermal_grid_dimensions_and_exact_80_compute_cells() -> None:
    for topology in ("monolithic_814", "dual_410", "quad_205"):
        res = solve_thermal_grid(topology_id=topology, compute_tdp_w=700.0, cooling_mode="liquid_coldplate")
        assert len(res["temperature_grid_c"]) == 16
        assert all(len(row) == 16 for row in res["temperature_grid_c"])
        assert len(res["hbm4_stacks"]) == 8
        assert res["power_breakdown"]["hbm4_total_w"] == 280.0

        compute_cells = sum(
            1 for row in res["zone_grid"] for zone in row if zone == "COMPUTE"
        )
        hbm_cells = sum(
            1 for row in res["zone_grid"] for zone in row if zone == "HBM4"
        )
        assert compute_cells == 80
        assert hbm_cells == 48


def test_monolithic_die_runs_hotter_core_peak_than_quad_chiplets() -> None:
    mono = solve_thermal_grid(
        topology_id="monolithic_814", compute_tdp_w=900.0, cooling_mode="liquid_coldplate"
    )
    quad = solve_thermal_grid(
        topology_id="quad_205", compute_tdp_w=900.0, cooling_mode="liquid_coldplate"
    )
    # Concentrated monolithic core produces higher Tj_max than spatially spread 4x chiplets
    assert mono["telemetry"]["tj_max_c"] > quad["telemetry"]["tj_max_c"]


# ---------------------------------------------------------------------------
# 3. UCIe 2.0 Interconnect & DEF 5.8 Floorplan Export Tests
# ---------------------------------------------------------------------------


def test_ucie_topology_bandwidth_scaling() -> None:
    mono = calculate_ucie_interconnect(topology_id="monolithic_814")
    dual = calculate_ucie_interconnect(topology_id="dual_410")
    quad = calculate_ucie_interconnect(topology_id="quad_205")

    assert mono["total_d2d_bw_bidir_tbps"] == 0.0
    assert mono["ucie_bridge_power_w"] == 0.0
    assert quad["total_d2d_bw_bidir_tbps"] > dual["total_d2d_bw_bidir_tbps"] > 0.0
    assert quad["ucie_bridge_count"] == 4


def test_ucie_package_tier_efficiency_and_density() -> None:
    std = calculate_ucie_interconnect(topology_id="quad_205", package_tier="standard_2d")
    adv = calculate_ucie_interconnect(topology_id="quad_205", package_tier="advanced_cowos_l")
    soic = calculate_ucie_interconnect(topology_id="quad_205", package_tier="hybrid_3d_soic")

    assert soic["shoreline_bw_bidir_tbps_per_mm"] > adv["shoreline_bw_bidir_tbps_per_mm"] > std["shoreline_bw_bidir_tbps_per_mm"]
    assert soic["energy_per_bit_pj"] < adv["energy_per_bit_pj"] < std["energy_per_bit_pj"]
    assert soic["die_to_die_latency_ns"] < adv["die_to_die_latency_ns"] < std["die_to_die_latency_ns"]


def test_ucie_power_energy_identity() -> None:
    res = calculate_ucie_interconnect(
        topology_id="quad_205",
        package_tier="advanced_cowos_l",
        data_rate_gt_s=24.0,
        utilization_factor=0.80,
    )
    expected_w = res["total_d2d_bw_bidir_tbps"] * 0.80 * res["energy_per_bit_pj"]
    assert abs(res["ucie_bridge_power_w"] - expected_w) < 0.25


def test_def_floorplan_contains_standard_sections_and_components() -> None:
    def_txt = generate_def_floorplan(topology_id="quad_205", node_id="3nm_gaa", tj_max_c=92.4, hbm4_max_c=78.1)
    assert "VERSION 5.8 ;" in def_txt
    assert "DIEAREA ( 0 0 ) ( 64000 64000 ) ;" in def_txt
    assert "COMP_CHIPLET_NW" in def_txt
    assert "UCIE_LSI_BRIDGE_N" in def_txt
    assert "HBM4_STACK_W0" in def_txt
    assert "HBM4_STACK_E3" in def_txt
    assert "END DESIGN" in def_txt


def test_silicon_signoff_verdict_transitions() -> None:
    pass_report = build_silicon_signoff(
        node_id="3nm_gaa",
        topology_id="quad_205",
        compute_tdp_w=900.0,
        cooling_mode="two_phase_immersion",
    )
    assert pass_report["signoff_verdict"] == "SIGNOFF_PASS"
    assert pass_report["checks"]["tj_under_105c"] is True
    assert pass_report["checks"]["hbm4_under_85c"] is True

    warn_report = build_silicon_signoff(
        node_id="3nm_gaa",
        topology_id="quad_205",
        compute_tdp_w=700.0,
        cooling_mode="liquid_coldplate",
    )
    assert warn_report["signoff_verdict"] == "CONDITIONAL_WARNING"
    assert warn_report["checks"]["tj_under_105c"] is True
    assert warn_report["checks"]["hbm4_under_85c"] is False

    fail_report = build_silicon_signoff(
        node_id="3nm_gaa",
        topology_id="quad_205",
        compute_tdp_w=1000.0,
        cooling_mode="air_heatsink",
    )
    assert fail_report["signoff_verdict"] == "THERMAL_FAIL"
    assert fail_report["checks"]["tj_under_105c"] is False


# ---------------------------------------------------------------------------
# 4. FastAPI HTTP Endpoint & Validation Tests
# ---------------------------------------------------------------------------


def test_api_health_endpoint() -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "silicon-eda-python"
    assert "3nm_gaa" in body["supported_nodes"]


def test_api_wafer_yield_endpoint() -> None:
    resp = client.post(
        "/api/v1/wafer/yield",
        json={"node_id": "3nm_gaa", "topology_id": "quad_205", "d0_per_cm2": 0.20},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["wafer_spec"]["diameter_mm"] == 300.0
    assert data["wafer_spec"]["scribe_lane_um"] == 80
    assert 35.0 <= data["quad_disaggregation_savings_pct"] <= 55.0


def test_api_thermal_solve_grid_endpoint() -> None:
    resp = client.post(
        "/api/v1/thermal/solve-grid",
        json={
            "topology_id": "quad_205",
            "compute_tdp_w": 1100.0,
            "cooling_mode": "two_phase_immersion",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["grid_size"] == 16
    assert data["telemetry"]["thermal_throttling_tripped"] is False


def test_quad_chiplets_survive_1200w_immersion_while_monolithic_throttles() -> None:
    quad_1200 = solve_thermal_grid(
        topology_id="quad_205", compute_tdp_w=1200.0, cooling_mode="two_phase_immersion"
    )
    mono_1200 = solve_thermal_grid(
        topology_id="monolithic_814", compute_tdp_w=1200.0, cooling_mode="two_phase_immersion"
    )
    assert quad_1200["telemetry"]["thermal_throttling_tripped"] is False
    assert mono_1200["telemetry"]["thermal_throttling_tripped"] is True


def test_api_ucie_endpoint() -> None:
    resp = client.post(
        "/api/v1/package/ucie",
        json={
            "topology_id": "quad_205",
            "package_tier": "advanced_cowos_l",
            "data_rate_gt_s": 32.0,
            "utilization_factor": 0.75,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["bump_pitch_um"] == 25.0
    assert data["total_d2d_bw_bidir_tbps"] > 100.0


def test_api_signoff_endpoint() -> None:
    resp = client.post(
        "/api/v1/package/signoff",
        json={
            "node_id": "2nm_gaa",
            "topology_id": "quad_205",
            "d0_per_cm2": 0.24,
            "compute_tdp_w": 950.0,
            "cooling_mode": "two_phase_immersion",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["signoff_verdict"] == "SIGNOFF_PASS"
    assert "VERSION 5.8 ;" in data["def_floorplan"]


def test_api_validation_rejects_out_of_bounds_inputs() -> None:
    bad_wafer = client.post(
        "/api/v1/wafer/yield",
        json={"node_id": "3nm_gaa", "topology_id": "quad_205", "d0_per_cm2": 2.5},
    )
    assert bad_wafer.status_code == 422

    bad_thermal = client.post(
        "/api/v1/thermal/solve-grid",
        json={"topology_id": "quad_205", "compute_tdp_w": 5000.0, "cooling_mode": "air_heatsink"},
    )
    assert bad_thermal.status_code == 422

    bad_ucie = client.post(
        "/api/v1/package/ucie",
        json={"topology_id": "quad_205", "package_tier": "invalid_tier", "data_rate_gt_s": 32.0},
    )
    assert bad_ucie.status_code == 422


def test_invalid_domain_inputs_raise_value_error() -> None:
    with pytest.raises(ValueError):
        analyze_wafer_yield(d0_per_cm2=-0.1)
    with pytest.raises(ValueError):
        solve_thermal_grid(compute_tdp_w=50.0)
    with pytest.raises(ValueError):
        calculate_ucie_interconnect(data_rate_gt_s=64.0)


# ---------------------------------------------------------------------------
# 5. v2.0 BSPDN vs FSPDN IR-Drop & Black's Equation Electromigration Tests
# ---------------------------------------------------------------------------


def test_blacks_equation_exact_closed_form_formula() -> None:
    j_val = 1.2
    tj_c = 95.0
    ea_ev = 0.85
    expected = (
        BLACKS_PREFACTOR_A_YRS
        * (j_val ** (-BLACKS_CURRENT_EXPONENT_N))
        * math.exp(ea_ev / (BOLTZMANN_EV_PER_K * (tj_c + 273.15)))
    )
    actual = blacks_equation_mttf_years(j_val, tj_c, ea_ev)
    assert math.isclose(actual, expected, rel_tol=1e-12)


def test_blacks_equation_arrhenius_temperature_acceleration_monotonicity() -> None:
    temps = [55.0, 75.0, 85.0, 95.0, 105.0, 125.0]
    mttfs = [blacks_equation_mttf_years(1.0, t, 0.85) for t in temps]
    afs = [arrhenius_acceleration_factor(t, 85.0, 0.85) for t in temps]

    for i in range(len(temps) - 1):
        assert mttfs[i] > mttfs[i + 1]
        assert afs[i] < afs[i + 1]

    # Exact unity at reference temperature 85 C and inverse scaling with MTTF
    assert math.isclose(arrhenius_acceleration_factor(85.0, 85.0, 0.85), 1.0, rel_tol=1e-12)
    mttf_85 = blacks_equation_mttf_years(1.0, 85.0, 0.85)
    mttf_105 = blacks_equation_mttf_years(1.0, 105.0, 0.85)
    af_105 = arrhenius_acceleration_factor(105.0, 85.0, 0.85)
    assert math.isclose(mttf_85 / mttf_105, af_105, rel_tol=1e-10)
    assert af_105 > 4.0


def test_blacks_equation_current_density_power_law_decay() -> None:
    mttf_05 = blacks_equation_mttf_years(0.5, 95.0, 0.85)
    mttf_10 = blacks_equation_mttf_years(1.0, 95.0, 0.85)
    mttf_20 = blacks_equation_mttf_years(2.0, 95.0, 0.85)
    assert mttf_05 > mttf_10 > mttf_20
    assert math.isclose(mttf_05 / mttf_10, 2.0 ** BLACKS_CURRENT_EXPONENT_N, rel_tol=1e-10)
    assert math.isclose(mttf_10 / mttf_20, 2.0 ** BLACKS_CURRENT_EXPONENT_N, rel_tol=1e-10)


def test_core_current_identity_400a_to_1600a_at_0v75() -> None:
    low = analyze_bspdn_power_signoff(compute_tdp_w=300.0, vdd_v=VDD_NOMINAL_V)
    high = analyze_bspdn_power_signoff(compute_tdp_w=1200.0, vdd_v=VDD_NOMINAL_V)
    assert low["operating_point"]["core_current_a"] == 400.0
    assert high["operating_point"]["core_current_a"] == 1600.0


def test_bspdn_powervia_cuts_ir_drop_approx_65_pct_vs_fspdn() -> None:
    res = analyze_bspdn_power_signoff(
        node_id="3nm_gaa",
        topology_id="quad_205",
        pdn_architecture="bspdn_powervia",
        compute_tdp_w=1000.0,
        vdd_v=0.75,
        tj_c=95.0,
    )
    red_pct = float(res["bspdn_powervia_ir_reduction_pct"])
    assert 62.0 <= red_pct <= 67.0
    fspdn_ir = float(res["comparisons"]["fspdn_frontside"]["total_ir_drop_mv"])
    pv_ir = float(res["comparisons"]["bspdn_powervia"]["total_ir_drop_mv"])
    spr_ir = float(res["comparisons"]["bspdn_tsmc_spr"]["total_ir_drop_mv"])
    assert spr_ir < pv_ir < fspdn_ir


def test_timing_closure_5pct_violation_trips_fspdn_while_bspdn_clears_1200w() -> None:
    fspdn_700 = analyze_bspdn_power_signoff(
        pdn_architecture="fspdn_frontside", compute_tdp_w=700.0, vdd_v=0.75, tj_c=95.0
    )
    assert fspdn_700["selected"]["total_ir_drop_pct"] > IR_DROP_TIMING_LIMIT_PCT
    assert fspdn_700["selected"]["timing_closure_violated"] is True
    assert fspdn_700["checks"]["ir_drop_under_5pct"] is False

    pv_1200 = analyze_bspdn_power_signoff(
        pdn_architecture="bspdn_powervia", compute_tdp_w=1200.0, vdd_v=0.75, tj_c=92.0
    )
    assert pv_1200["selected"]["total_ir_drop_pct"] < IR_DROP_TIMING_LIMIT_PCT
    assert pv_1200["selected"]["timing_closure_violated"] is False
    assert pv_1200["checks"]["ir_drop_under_5pct"] is True
    assert pv_1200["selected"]["pdn_verdict"] == "POWER_SIGNOFF_PASS"


def test_bspdn_extends_10yr_datacenter_em_reliability_over_fspdn() -> None:
    fspdn = analyze_bspdn_power_signoff(
        pdn_architecture="fspdn_frontside", compute_tdp_w=700.0, vdd_v=0.75, tj_c=98.0
    )
    bspdn = analyze_bspdn_power_signoff(
        pdn_architecture="bspdn_powervia", compute_tdp_w=700.0, vdd_v=0.75, tj_c=98.0
    )
    spr = analyze_bspdn_power_signoff(
        pdn_architecture="bspdn_tsmc_spr", compute_tdp_w=700.0, vdd_v=0.75, tj_c=98.0
    )
    assert fspdn["selected"]["em_mttf_years"] < EM_MTTF_TARGET_YEARS
    assert fspdn["selected"]["em_10yr_passed"] is False
    assert bspdn["selected"]["em_mttf_years"] > EM_MTTF_TARGET_YEARS * 3.0
    assert bspdn["selected"]["em_10yr_passed"] is True
    assert spr["selected"]["em_mttf_years"] > bspdn["selected"]["em_mttf_years"]


def test_pdn_verdict_transitions_all_four_states() -> None:
    # 1. Clean Pass: 1200W PowerVia @ 92C
    r_pass = analyze_bspdn_power_signoff(
        pdn_architecture="bspdn_powervia", compute_tdp_w=1200.0, vdd_v=0.75, tj_c=92.0
    )
    assert r_pass["selected"]["pdn_verdict"] == "POWER_SIGNOFF_PASS"

    # 2. IR-Drop Timing Fail only (cool Tj=60C so EM passes, high current FSPDN fails IR>5%)
    r_ir_only = analyze_bspdn_power_signoff(
        pdn_architecture="fspdn_frontside", compute_tdp_w=800.0, vdd_v=0.75, tj_c=60.0
    )
    assert r_ir_only["selected"]["timing_closure_violated"] is True
    assert r_ir_only["selected"]["em_10yr_passed"] is True
    assert r_ir_only["selected"]["pdn_verdict"] == "IR_DROP_TIMING_FAIL"

    # 3. EM Reliability Fail only (low IR-drop PowerVia at extreme Tj=125C & 1200W)
    r_em_only = analyze_bspdn_power_signoff(
        pdn_architecture="bspdn_powervia", compute_tdp_w=1200.0, vdd_v=0.75, tj_c=125.0
    )
    assert r_em_only["selected"]["timing_closure_violated"] is False
    assert r_em_only["selected"]["em_10yr_passed"] is False
    assert r_em_only["selected"]["pdn_verdict"] == "EM_RELIABILITY_FAIL"

    # 4. Critical PDN Fail (both IR>5% and EM<10yr: FSPDN at 1200W, 105C)
    r_crit = analyze_bspdn_power_signoff(
        pdn_architecture="fspdn_frontside", compute_tdp_w=1200.0, vdd_v=0.75, tj_c=105.0
    )
    assert r_crit["selected"]["pdn_verdict"] == "CRITICAL_PDN_FAIL"


def test_process_node_beol_pitch_scaling_worsens_fspdn_at_2nm() -> None:
    n5 = analyze_bspdn_power_signoff(node_id="5nm_finfet", pdn_architecture="fspdn_frontside", compute_tdp_w=700.0)
    n3 = analyze_bspdn_power_signoff(node_id="3nm_gaa", pdn_architecture="fspdn_frontside", compute_tdp_w=700.0)
    n2 = analyze_bspdn_power_signoff(node_id="2nm_gaa", pdn_architecture="fspdn_frontside", compute_tdp_w=700.0)

    assert n5["selected"]["total_ir_drop_mv"] < n3["selected"]["total_ir_drop_mv"] < n2["selected"]["total_ir_drop_mv"]
    assert n5["selected"]["m1_m2_current_density_ma_cm2"] < n3["selected"]["m1_m2_current_density_ma_cm2"] < n2["selected"]["m1_m2_current_density_ma_cm2"]
    assert n5["selected"]["em_mttf_years"] > n3["selected"]["em_mttf_years"] > n2["selected"]["em_mttf_years"]


def test_dynamic_di_dt_burst_scales_dynamic_ir_without_changing_static_ir() -> None:
    steady = analyze_bspdn_power_signoff(pdn_architecture="bspdn_powervia", compute_tdp_w=900.0, di_dt_burst_factor=0.7)
    burst = analyze_bspdn_power_signoff(pdn_architecture="bspdn_powervia", compute_tdp_w=900.0, di_dt_burst_factor=1.6)

    assert steady["selected"]["static_ir_drop_mv"] == burst["selected"]["static_ir_drop_mv"]
    assert burst["selected"]["dynamic_ir_drop_mv"] > steady["selected"]["dynamic_ir_drop_mv"] * 2.0
    assert burst["selected"]["total_ir_drop_mv"] > steady["selected"]["total_ir_drop_mv"]


def test_lower_vdd_amplifies_ir_drop_percentage_quadratically() -> None:
    low_v = analyze_bspdn_power_signoff(pdn_architecture="fspdn_frontside", compute_tdp_w=700.0, vdd_v=0.65)
    nom_v = analyze_bspdn_power_signoff(pdn_architecture="fspdn_frontside", compute_tdp_w=700.0, vdd_v=0.75)
    high_v = analyze_bspdn_power_signoff(pdn_architecture="fspdn_frontside", compute_tdp_w=700.0, vdd_v=0.85)

    assert low_v["selected"]["total_ir_drop_pct"] > nom_v["selected"]["total_ir_drop_pct"] > high_v["selected"]["total_ir_drop_pct"]
    # For fixed power P and R_pdn: %IR = (P * R) / V^2 -> ratio equals (0.85 / 0.65)^2
    ratio_actual = low_v["selected"]["total_ir_drop_pct"] / high_v["selected"]["total_ir_drop_pct"]
    ratio_expected = (0.85 / 0.65) ** 2
    assert math.isclose(ratio_actual, ratio_expected, rel_tol=0.01)


def test_bspdn_current_and_temperature_sweep_curves_integrity() -> None:
    res = analyze_bspdn_power_signoff(compute_tdp_w=700.0, vdd_v=0.75, tj_c=95.0)
    c_curve = res["current_sweep_curve"]
    t_curve = res["temperature_mttf_curve"]

    assert len(c_curve) == 10
    assert c_curve[0]["current_a"] == 400.0
    assert c_curve[-1]["current_a"] == 1600.0
    for i in range(len(c_curve) - 1):
        assert c_curve[i]["fspdn_ir_drop_pct"] < c_curve[i + 1]["fspdn_ir_drop_pct"]
        assert c_curve[i]["bspdn_powervia_ir_drop_pct"] < c_curve[i + 1]["bspdn_powervia_ir_drop_pct"]

    assert len(t_curve) == 16
    assert t_curve[0]["tj_c"] == 55.0
    assert t_curve[-1]["tj_c"] == 130.0
    for i in range(len(t_curve) - 1):
        assert t_curve[i]["fspdn_mttf_years"] > t_curve[i + 1]["fspdn_mttf_years"]
        assert t_curve[i]["bspdn_powervia_mttf_years"] > t_curve[i + 1]["bspdn_powervia_mttf_years"]


def test_liberty_sdc_signoff_artifact_directives() -> None:
    res = analyze_bspdn_power_signoff(
        node_id="3nm_gaa", topology_id="quad_205", pdn_architecture="bspdn_powervia", compute_tdp_w=1000.0, tj_c=92.0
    )
    lib_sdc = res["liberty_sdc_signoff"]
    assert lib_sdc["format"] == "LIBERTY_OCV_SDC_2.1"
    sdc_txt = lib_sdc["sdc_constraints"]
    assert "set sdc_version 2.1" in sdc_txt
    assert "set_operating_conditions" in sdc_txt
    assert "set_voltage" in sdc_txt
    assert "set_timing_derate -late -cell_delay" in sdc_txt
    assert "set_clock_uncertainty -setup" in sdc_txt
    assert "BSPDN_POWERVIA" in sdc_txt


def test_api_bspdn_signoff_endpoint_and_v2_health() -> None:
    health = client.get("/health").json()
    assert health["version"] == "3.0.0"
    assert "bspdn_powervia" in health["supported_pdn_architectures"]
    assert "bspdn_tsmc_spr" in health["supported_pdn_architectures"]

    resp = client.post(
        "/api/v1/power/bspdn-signoff",
        json={
            "node_id": "3nm_gaa",
            "topology_id": "quad_205",
            "pdn_architecture": "bspdn_powervia",
            "compute_tdp_w": 1200.0,
            "vdd_v": 0.75,
            "tj_c": 94.0,
            "di_dt_burst_factor": 1.15,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["operating_point"]["core_current_a"] == 1600.0
    assert data["checks"]["ir_drop_under_5pct"] is True
    assert data["checks"]["em_mttf_over_10yr"] is True
    assert data["selected"]["pdn_verdict"] == "POWER_SIGNOFF_PASS"


def test_api_bspdn_signoff_validation_rejects_bad_inputs() -> None:
    bad_vdd = client.post(
        "/api/v1/power/bspdn-signoff",
        json={"pdn_architecture": "bspdn_powervia", "vdd_v": 0.25},
    )
    assert bad_vdd.status_code == 422

    bad_pdn = client.post(
        "/api/v1/power/bspdn-signoff",
        json={"pdn_architecture": "nonexistent_pdn"},
    )
    assert bad_pdn.status_code == 422

    bad_tj = client.post(
        "/api/v1/power/bspdn-signoff",
        json={"pdn_architecture": "bspdn_powervia", "tj_c": 220.0},
    )
    assert bad_tj.status_code == 422


def test_bspdn_domain_guards_raise_value_error() -> None:
    with pytest.raises(ValueError):
        blacks_equation_mttf_years(0.0, 95.0)
    with pytest.raises(ValueError):
        blacks_equation_mttf_years(1.0, -300.0)
    with pytest.raises(ValueError):
        analyze_bspdn_power_signoff(vdd_v=0.30)
    with pytest.raises(ValueError):
        analyze_bspdn_power_signoff(tj_c=200.0)
    with pytest.raises(ValueError):
        analyze_bspdn_power_signoff(di_dt_burst_factor=3.0)


# ---------------------------------------------------------------------------
# 6. v3.0 High-NA EUV (0.55 NA, 13.5nm) & CoWoS-L Thermal Warpage Tests
# ---------------------------------------------------------------------------


def test_rayleigh_cd_resolution_scales_inversely_with_na() -> None:
    cd_low = rayleigh_cd_nm(LOW_NA_EUV, RAYLEIGH_K1_PRODUCTION, EUV_WAVELENGTH_NM)
    cd_high = rayleigh_cd_nm(HIGH_NA_EUV, RAYLEIGH_K1_PRODUCTION, EUV_WAVELENGTH_NM)
    assert math.isclose(cd_low, RAYLEIGH_K1_PRODUCTION * 13.5 / 0.33, rel_tol=1e-12)
    assert math.isclose(cd_high, RAYLEIGH_K1_PRODUCTION * 13.5 / 0.55, rel_tol=1e-12)
    assert math.isclose(cd_high / cd_low, 0.33 / 0.55, rel_tol=1e-12)
    assert cd_high < cd_low


def test_high_na_enables_single_expose_across_3nm_2nm_and_a14() -> None:
    res = evaluate_high_na_and_warpage(litho_node_id="a14_1p4nm")
    for nid in ("3nm_n3e", "2nm_n2", "a14_1p4nm"):
        node = res["litho_node_comparisons"][nid]
        assert node["low_na_requires_multipatterning"] is True
        assert node["high_na_single_expose_capable"] is True
        assert node["high_na_k1_eff"] > node["low_na_k1_eff"]


def test_high_na_mask_count_reduction_falls_in_30_to_42_pct_band() -> None:
    res = evaluate_high_na_and_warpage(litho_node_id="2nm_n2")
    n3 = res["litho_node_comparisons"]["3nm_n3e"]
    n2 = res["litho_node_comparisons"]["2nm_n2"]
    a14 = res["litho_node_comparisons"]["a14_1p4nm"]

    for node in (n3, n2, a14):
        assert 30.0 <= node["mask_reduction_pct"] <= 42.0
    assert n3["mask_reduction_pct"] < n2["mask_reduction_pct"] < a14["mask_reduction_pct"]


def test_high_na_slashes_stochastic_epe_across_all_nodes() -> None:
    res = evaluate_high_na_and_warpage(litho_node_id="a14_1p4nm", dose_mj_cm2=55.0)
    for nid in ("3nm_n3e", "2nm_n2", "a14_1p4nm"):
        node = res["litho_node_comparisons"][nid]
        assert node["high_na_epe_nm"] < node["low_na_epe_nm"]
        assert node["epe_reduction_pct"] > 40.0


def test_euv_dose_reduces_stochastic_epe_at_throughput_cost() -> None:
    low_dose = evaluate_high_na_and_warpage(litho_node_id="2nm_n2", dose_mj_cm2=35.0)
    high_dose = evaluate_high_na_and_warpage(litho_node_id="2nm_n2", dose_mj_cm2=85.0)
    assert high_dose["selected_litho"]["high_na_epe_nm"] < low_dose["selected_litho"]["high_na_epe_nm"]
    assert high_dose["selected_litho"]["high_na_wafer_cost_usd"] > low_dose["selected_litho"]["high_na_wafer_cost_usd"]


def test_high_na_wafer_cost_crossover_favors_2nm_and_a14_over_3nm_hvm() -> None:
    res = evaluate_high_na_and_warpage(litho_node_id="2nm_n2", wafer_volume_k=50.0, dose_mj_cm2=55.0)
    n3 = res["litho_node_comparisons"]["3nm_n3e"]
    n2 = res["litho_node_comparisons"]["2nm_n2"]
    a14 = res["litho_node_comparisons"]["a14_1p4nm"]

    # At 50k wafers, 3nm favors mature 0.33 NA while 2nm & A14 cross over decisively to 0.55 NA
    assert n3["high_na_economically_favored"] is False
    assert n2["high_na_economically_favored"] is True
    assert a14["high_na_economically_favored"] is True
    assert a14["high_na_wafer_savings_pct"] > n2["high_na_wafer_savings_pct"] > 0.0


def test_3nm_low_volume_nre_amortization_crossover_exists() -> None:
    low_vol = evaluate_high_na_and_warpage(litho_node_id="3nm_n3e", wafer_volume_k=4.0)
    high_vol = evaluate_high_na_and_warpage(litho_node_id="3nm_n3e", wafer_volume_k=40.0)
    assert low_vol["selected_litho"]["high_na_economically_favored"] is True
    assert high_vol["selected_litho"]["high_na_economically_favored"] is False
    assert 4.0 < low_vol["selected_litho"]["crossover_wafer_volume_k"] < 40.0


def test_package_dimensions_span_26x33mm_to_100x120mm() -> None:
    w1, h1, d1 = package_dimensions_from_reticle(1.0)
    w55, h55, d55 = package_dimensions_from_reticle(5.5)
    assert math.isclose(w1, 26.0, rel_tol=1e-9)
    assert math.isclose(h1, 33.0, rel_tol=1e-9)
    assert math.isclose(w55, 100.0, rel_tol=1e-9)
    assert math.isclose(h55, 120.0, rel_tol=1e-9)
    assert d55 > d1 * 3.5


def test_cowos_organic_warpage_scales_monotonically_and_trips_150um_jedec_limit() -> None:
    mults = [1.0, 2.0, 3.0, 4.0, 4.5, 5.5]
    warps = [compute_package_warpage_um(m, "organic_cowos_l", 260.0) for m in mults]
    for i in range(len(warps) - 1):
        assert warps[i] < warps[i + 1]
    assert warps[0] < JEDEC_WARPAGE_LIMIT_UM
    assert warps[-2] > JEDEC_WARPAGE_LIMIT_UM
    assert warps[-1] > 240.0


def test_glass_core_substrate_slashes_warpage_below_150um_at_5p5x_reticle() -> None:
    org = evaluate_high_na_and_warpage(reticle_multiplier=5.5, substrate_type="organic_cowos_l", reflow_temp_c=260.0)
    gls = evaluate_high_na_and_warpage(reticle_multiplier=5.5, substrate_type="glass_core_substrate", reflow_temp_c=260.0)

    assert org["warpage_summary"]["cold_joint_nwo_risk"] is True
    assert org["warpage_summary"]["selected_warpage_um"] > JEDEC_WARPAGE_LIMIT_UM
    assert org["tapeout_verdict"] == "SUBSTRATE_WARPAGE_FAIL"

    assert gls["warpage_summary"]["cold_joint_nwo_risk"] is False
    assert gls["warpage_summary"]["selected_warpage_um"] < 60.0
    assert gls["warpage_summary"]["glass_core_warpage_reduction_pct"] > 78.0
    assert gls["tapeout_verdict"] == "TAPEOUT_READY"


def test_lower_reflow_temperature_reduces_cte_thermal_warpage_linearly() -> None:
    w_low = compute_package_warpage_um(5.0, "organic_cowos_l", 180.0)
    w_high = compute_package_warpage_um(5.0, "organic_cowos_l", 260.0)
    assert w_low < w_high
    assert math.isclose(w_low / w_high, (180.0 - 25.0) / (260.0 - 25.0), rel_tol=1e-9)


def test_high_na_and_warpage_sweep_curves_integrity() -> None:
    res = evaluate_high_na_and_warpage(litho_node_id="2nm_n2", reticle_multiplier=4.5)
    vol_curve = res["volume_crossover_curve"]
    warp_curve = res["warpage_reticle_curve"]

    assert len(vol_curve) == 8
    assert vol_curve[0]["wafer_volume_k"] == 5.0
    assert vol_curve[-1]["wafer_volume_k"] == 100.0

    assert len(warp_curve) == 10
    assert warp_curve[0]["reticle_multiplier"] == 1.0
    assert warp_curve[-1]["reticle_multiplier"] == 5.5
    for i in range(len(warp_curve) - 1):
        assert warp_curve[i]["organic_warpage_um"] < warp_curve[i + 1]["organic_warpage_um"]
        assert warp_curve[i]["glass_core_warpage_um"] < warp_curve[i + 1]["glass_core_warpage_um"]


def test_tapeout_verdict_critical_block_and_epe_warning() -> None:
    # A14 at very low dose (30 mJ/cm2) pushes High-NA EPE > 2.0nm -> warning / critical block
    epe_warn = evaluate_high_na_and_warpage(
        litho_node_id="a14_1p4nm", dose_mj_cm2=30.0, reticle_multiplier=3.0, substrate_type="glass_core_substrate"
    )
    assert epe_warn["checks"]["high_na_epe_under_2nm"] is False
    assert epe_warn["tapeout_verdict"] == "STOCHASTIC_EPE_WARNING"

    crit = evaluate_high_na_and_warpage(
        litho_node_id="a14_1p4nm", dose_mj_cm2=30.0, reticle_multiplier=5.5, substrate_type="organic_cowos_l"
    )
    assert crit["tapeout_verdict"] == "CRITICAL_TAPEOUT_BLOCK"


def test_api_high_na_warpage_endpoint_and_v3_health() -> None:
    health = client.get("/health").json()
    assert health["version"] == "3.0.0"
    assert "a14_1p4nm" in health["supported_litho_nodes"]
    assert "glass_core_substrate" in health["supported_substrates"]

    resp = client.post(
        "/api/v1/litho/high-na-warpage",
        json={
            "litho_node_id": "a14_1p4nm",
            "wafer_volume_k": 30.0,
            "dose_mj_cm2": 60.0,
            "reticle_multiplier": 5.5,
            "substrate_type": "glass_core_substrate",
            "reflow_temp_c": 260.0,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["tapeout_verdict"] == "TAPEOUT_READY"
    assert data["checks"]["warpage_under_150um_jedec"] is True
    assert data["selected_litho"]["mask_reduction_pct"] > 40.0


def test_api_high_na_warpage_validation_rejects_bad_inputs() -> None:
    bad_reticle = client.post(
        "/api/v1/litho/high-na-warpage",
        json={"reticle_multiplier": 9.0},
    )
    assert bad_reticle.status_code == 422

    bad_node = client.post(
        "/api/v1/litho/high-na-warpage",
        json={"litho_node_id": "invalid_node"},
    )
    assert bad_node.status_code == 422

    bad_reflow = client.post(
        "/api/v1/litho/high-na-warpage",
        json={"reflow_temp_c": 450.0},
    )
    assert bad_reflow.status_code == 422


def test_high_na_and_warpage_domain_guards_raise_value_error() -> None:
    with pytest.raises(ValueError):
        rayleigh_cd_nm(0.0)
    with pytest.raises(ValueError):
        rayleigh_cd_nm(0.55, k1_factor=0.10)
    with pytest.raises(ValueError):
        package_dimensions_from_reticle(0.5)
    with pytest.raises(ValueError):
        compute_package_warpage_um(6.0, "organic_cowos_l")
    with pytest.raises(ValueError):
        evaluate_high_na_and_warpage(dose_mj_cm2=120.0)


# ---------------------------------------------------------------------------
# 7. Wave 11: Rent's Rule Wirelength, Elmore RC STA, CMOS Power & Golden Vectors
# ---------------------------------------------------------------------------

GOLDEN_VECTORS_PATH = Path(__file__).resolve().parents[3] / "tests" / "golden_vectors.json"


def _load_golden_vectors() -> dict:
    assert GOLDEN_VECTORS_PATH.exists(), f"Missing shared golden_vectors.json at {GOLDEN_VECTORS_PATH}"
    return json.loads(GOLDEN_VECTORS_PATH.read_text(encoding="utf-8"))


def test_rents_rule_wirelength_monotonicity_in_gates_and_exponent() -> None:
    low_g = compute_rents_rule_wirelength("3nm_gaa", 60.0, 0.62, 3.8, 3.2)
    high_g = compute_rents_rule_wirelength("3nm_gaa", 240.0, 0.62, 3.8, 3.2)
    assert high_g["io_terminals"] > low_g["io_terminals"]
    assert high_g["avg_wirelength_um"] > low_g["avg_wirelength_um"]
    assert high_g["total_wirelength_km"] > low_g["total_wirelength_km"]

    low_p = compute_rents_rule_wirelength("3nm_gaa", 120.0, 0.52, 3.8, 3.2)
    high_p = compute_rents_rule_wirelength("3nm_gaa", 120.0, 0.72, 3.8, 3.2)
    assert high_p["io_terminals"] > low_p["io_terminals"]
    assert high_p["avg_wirelength_pitches"] > low_p["avg_wirelength_pitches"]
    assert high_p["critical_net_length_um"] > low_p["critical_net_length_um"]


def test_rents_rule_process_node_pitch_shrink_reduces_physical_length() -> None:
    n5 = compute_rents_rule_wirelength("5nm_finfet", 120.0, 0.62)
    n3 = compute_rents_rule_wirelength("3nm_gaa", 120.0, 0.62)
    n2 = compute_rents_rule_wirelength("2nm_gaa", 120.0, 0.62)
    assert n5["avg_wirelength_pitches"] == n3["avg_wirelength_pitches"] == n2["avg_wirelength_pitches"]
    assert n2["avg_wirelength_um"] < n3["avg_wirelength_um"] < n5["avg_wirelength_um"]


def test_elmore_rc_delay_scales_superlinearly_with_wire_length() -> None:
    short = analyze_elmore_sta_timing("3nm_gaa", 400.0, 3.0)
    mid = analyze_elmore_sta_timing("3nm_gaa", 800.0, 3.0)
    long = analyze_elmore_sta_timing("3nm_gaa", 1600.0, 3.0)
    assert short["elmore_rc_delay_ps"] < mid["elmore_rc_delay_ps"] < long["elmore_rc_delay_ps"]
    # Distributed 0.5*r*c*L^2 makes doubling wire length > 2x RC delay at long interconnects
    assert (long["elmore_rc_delay_ps"] / mid["elmore_rc_delay_ps"]) > 2.0


def test_elmore_sta_wns_tns_and_fmax_invariants() -> None:
    ok = analyze_elmore_sta_timing("3nm_gaa", 800.0, 2.8, 0.75, 85.0, 2.5, 14)
    assert ok["timing_met"] is True
    assert ok["wns_ps"] == 0.0
    assert ok["tns_ps"] == 0.0
    assert ok["failing_endpoints"] == 0
    assert ok["fmax_ghz"] >= 2.8

    viol = analyze_elmore_sta_timing("2nm_gaa", 1500.0, 5.0, 0.68, 115.0, 6.5, 16)
    assert viol["timing_met"] is False
    assert viol["wns_ps"] < 0.0
    assert viol["tns_ps"] <= viol["wns_ps"]
    assert viol["failing_endpoints"] >= 1
    assert viol["fmax_ghz"] < 5.0


def test_cmos_dynamic_power_exact_c_v2_f_and_leakage_exponential_tj() -> None:
    res = compute_cmos_power_breakdown("3nm_gaa", 0.75, 3.2, 0.28, 920.0, 95.0, "liquid_coldplate")
    expected_dyn = 0.28 * 920.0 * (0.75 ** 2) * 3.2
    assert math.isclose(res["p_dynamic_w"], expected_dyn, rel_tol=1e-4)
    assert math.isclose(res["p_leakage_w"], res["i_leak_a"] * 0.75, rel_tol=1e-3)
    assert math.isclose(res["p_total_w"], res["p_dynamic_w"] + res["p_leakage_w"], abs_tol=0.01)

    cool = compute_cmos_power_breakdown("3nm_gaa", 0.75, 3.2, 0.28, 920.0, 65.0, "liquid_coldplate")
    hot = compute_cmos_power_breakdown("3nm_gaa", 0.75, 3.2, 0.28, 920.0, 120.0, "liquid_coldplate")
    assert hot["p_leakage_w"] > cool["p_leakage_w"] * 3.5
    assert hot["p_dynamic_w"] == cool["p_dynamic_w"]


def test_cmos_steady_state_tj_converges_and_respects_cooling_rth() -> None:
    imm = compute_cmos_power_breakdown("3nm_gaa", 0.75, 3.2, 0.28, 920.0, 95.0, "two_phase_immersion")
    liq = compute_cmos_power_breakdown("3nm_gaa", 0.75, 3.2, 0.28, 920.0, 95.0, "liquid_coldplate")
    air = compute_cmos_power_breakdown("3nm_gaa", 0.75, 3.2, 0.28, 920.0, 95.0, "air_heatsink")
    assert imm["steady_state_tj_c"] < liq["steady_state_tj_c"] < air["steady_state_tj_c"]
    assert air["thermal_runaway_risk"] is True
    assert imm["thermal_runaway_risk"] is False


def test_power_virus_300w_injection_spikes_tj_and_conserves_energy() -> None:
    base = solve_thermal_grid("quad_205", 700.0, "liquid_coldplate", power_virus_w=0.0)
    virus = solve_thermal_grid("quad_205", 700.0, "liquid_coldplate", power_virus_w=300.0, power_virus_die_idx=0)
    assert virus["telemetry"]["tj_max_c"] > base["telemetry"]["tj_max_c"] + 50.0
    assert virus["telemetry"]["thermal_throttling_tripped"] is True
    assert virus["solver_convergence"]["energy_balance_error_w"] < 1e-3
    assert math.isclose(
        virus["power_breakdown"]["total_package_power_w"] - base["power_breakdown"]["total_package_power_w"],
        300.0,
        abs_tol=0.05,
    )


def test_golden_vectors_wafer_yield_parity() -> None:
    gv = _load_golden_vectors()
    for vec in gv["wafer_yield"]:
        inp = vec["inputs"]
        exp = vec["expected"]
        res = analyze_wafer_yield(inp["node_id"], inp["topology_id"], inp["d0_per_cm2"], inp["seed"])
        assert res["comparisons"]["monolithic_814"]["gross_dies_per_wafer"] == exp["monolithic_dpw"]
        assert res["comparisons"]["quad_205"]["gross_dies_per_wafer"] == exp["quad_dpw"]
        assert math.isclose(res["quad_disaggregation_savings_pct"], exp["quad_savings_pct"], abs_tol=0.02)
        assert math.isclose(res["comparisons"]["quad_205"]["negative_binomial_yield"], exp["quad_nb_yield"], abs_tol=1e-4)
        assert math.isclose(res["comparisons"]["quad_205"]["murphy_yield"], exp["quad_murphy_yield"], abs_tol=1e-4)


def test_golden_vectors_thermal_fea_parity() -> None:
    gv = _load_golden_vectors()
    for vec in gv["thermal_fea"]:
        inp = vec["inputs"]
        exp = vec["expected"]
        res = solve_thermal_grid(
            topology_id=inp["topology_id"],
            compute_tdp_w=inp["compute_tdp_w"],
            cooling_mode=inp["cooling_mode"],
            power_virus_w=inp.get("power_virus_w", 0.0),
            power_virus_die_idx=inp.get("power_virus_die_idx", 0),
        )
        assert math.isclose(res["telemetry"]["tj_max_c"], exp["tj_max_c"], abs_tol=0.02)
        assert math.isclose(res["telemetry"]["hbm4_max_c"], exp["hbm4_max_c"], abs_tol=0.02)
        assert res["telemetry"]["thermal_throttling_tripped"] is exp["thermal_throttling_tripped"]
        assert res["solver_convergence"]["energy_balance_error_w"] < exp["energy_balance_error_max_w"]


def test_golden_vectors_ucie_bspdn_and_highna_parity() -> None:
    gv = _load_golden_vectors()
    for vec in gv["ucie_interconnect"]:
        inp, exp = vec["inputs"], vec["expected"]
        res = calculate_ucie_interconnect(**inp)
        assert math.isclose(res["ucie_bridge_power_w"], exp["ucie_bridge_power_w"], abs_tol=0.02)
        assert math.isclose(res["total_d2d_bw_bidir_tbps"], exp["total_d2d_bw_bidir_tbps"], abs_tol=0.02)

    for vec in gv["bspdn_power_em"]:
        inp, exp = vec["inputs"], vec["expected"]
        res = analyze_bspdn_power_signoff(**inp)
        assert math.isclose(res["selected"]["total_ir_drop_mv"], exp["total_ir_drop_mv"], abs_tol=0.02)
        assert math.isclose(res["selected"]["em_mttf_years"], exp["em_mttf_years"], abs_tol=0.02)
        assert res["selected"]["pdn_verdict"] == exp["pdn_verdict"]

    for vec in gv["high_na_warpage"]:
        inp, exp = vec["inputs"], vec["expected"]
        res = evaluate_high_na_and_warpage(**inp)
        assert math.isclose(res["warpage_summary"]["glass_core_warpage_um"], exp["glass_core_warpage_um"], abs_tol=0.02)
        assert res["tapeout_verdict"] == exp["tapeout_verdict"]


def test_golden_vectors_rent_elmore_and_cmos_power_parity() -> None:
    gv = _load_golden_vectors()
    for vec in gv["rents_rule_wirelength"]:
        inp, exp = vec["inputs"], vec["expected"]
        res = compute_rents_rule_wirelength(**inp)
        assert math.isclose(res["io_terminals"], exp["io_terminals"], abs_tol=0.2)
        assert math.isclose(res["avg_wirelength_um"], exp["avg_wirelength_um"], abs_tol=0.005)
        assert math.isclose(res["total_wirelength_km"], exp["total_wirelength_km"], abs_tol=0.005)

    for vec in gv["elmore_sta_timing"]:
        inp, exp = vec["inputs"], vec["expected"]
        res = analyze_elmore_sta_timing(**inp)
        assert math.isclose(res["elmore_rc_delay_ps"], exp["elmore_rc_delay_ps"], abs_tol=0.02)
        assert math.isclose(res["wns_ps"], exp["wns_ps"], abs_tol=0.02)
        assert math.isclose(res["tns_ps"], exp["tns_ps"], abs_tol=0.02)
        assert math.isclose(res["fmax_ghz"], exp["fmax_ghz"], abs_tol=0.005)
        assert res["timing_met"] is exp["timing_met"]

    for vec in gv["cmos_power_thermal"]:
        inp, exp = vec["inputs"], vec["expected"]
        res = compute_cmos_power_breakdown(**inp)
        assert math.isclose(res["p_dynamic_w"], exp["p_dynamic_w"], abs_tol=0.01)
        assert math.isclose(res["p_leakage_w"], exp["p_leakage_w"], abs_tol=0.01)
        assert math.isclose(res["steady_state_tj_c"], exp["steady_state_tj_c"], abs_tol=0.02)
        assert res["thermal_runaway_risk"] is exp["thermal_runaway_risk"]


def test_api_sta_power_endpoint_and_validation() -> None:
    resp = client.post(
        "/api/v1/timing/sta-power",
        json={
            "node_id": "3nm_gaa",
            "gate_count_m": 120.0,
            "rent_exponent_p": 0.62,
            "clock_freq_ghz": 3.2,
            "vdd_v": 0.75,
            "tj_c": 95.0,
            "ir_drop_pct": 3.3,
            "cooling_mode": "liquid_coldplate",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["rent_wirelength"]["avg_wirelength_um"] > 10.0
    assert body["elmore_sta"]["timing_met"] is True
    assert body["cmos_power"]["p_dynamic_w"] > 400.0

    bad = client.post("/api/v1/timing/sta-power", json={"clock_freq_ghz": 15.0})
    assert bad.status_code == 422


def test_wave11_domain_guards_raise_value_error() -> None:
    with pytest.raises(ValueError):
        compute_rents_rule_wirelength("3nm_gaa", rent_exponent_p=0.95)
    with pytest.raises(ValueError):
        analyze_elmore_sta_timing("3nm_gaa", clock_freq_ghz=9.0)
    with pytest.raises(ValueError):
        compute_cmos_power_breakdown("3nm_gaa", activity_factor_alpha=1.5)
    with pytest.raises(ValueError):
        solve_thermal_grid("quad_205", 700.0, "liquid_coldplate", power_virus_w=900.0)
