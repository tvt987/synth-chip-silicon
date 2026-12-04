"""Comprehensive unit and API tests for the Synth-Chip-Silicon EDA Physics backend."""

from __future__ import annotations

import math

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.silicon_physics import (
    EFFECTIVE_WAFER_RADIUS_MM,
    HBM4_REFRESH_LIMIT_C,
    TJ_THROTTLE_LIMIT_C,
    TOPOLOGIES,
    analyze_wafer_yield,
    build_silicon_signoff,
    calculate_ucie_interconnect,
    compute_exact_wafer_dies,
    generate_def_floorplan,
    murphy_yield,
    negative_binomial_yield,
    poisson_yield,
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
