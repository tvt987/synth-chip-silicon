# ADR-001: 3nm GAA Chiplet Disaggregation, 2.5D CoWoS-L Thermal FEA & Deterministic Dual-Runtime EDA Parity

- **Status:** Accepted
- **Date:** 2026-12-04
- **Author:** Truong Van Tinh (Principal Systems Architect)
- **Repository:** `tvt987/synth-chip-silicon`

---

## 1. Context & Problem Statement

Leading-edge AI training and inference accelerators manufactured on 3nm and 2nm Gate-All-Around (GAA) nanosheet nodes face three coupled physical and economic walls:

1. **Reticle-Limit Defect Yield Collapse:** A monolithic `814 mm2` die (`25.0 mm x 32.56 mm`) sits immediately below the `858 mm2` EUV optical reticle ceiling. On a 300mm wafer (`3.0 mm` edge exclusion, `80 um` scribe lane), stepping yields only `65` gross dies per wafer (DPW) with significant circular edge waste. At a realistic 3nm GAA defect density `D0 = 0.20 defects/cm2` (`alpha = 2.5`), Stapper Negative Binomial yield drops to `28.5%`, pushing packaged compute cost above `$1,345/package`.
2. **Kilowatt-Class 2.5D Thermal Density & HBM4 Coupling:** Packing `700W-1,200W` of compute silicon alongside `8x HBM4` 16-Hi memory stacks (`35W` each = `280W`) on a `64 mm x 64 mm` CoWoS-L organic/LSI interposer creates severe lateral thermal cross-talk. Compute junction peaks (`Tj_max`) exceeding `105 C` trigger immediate thermal throttling, while HBM4 stack temperatures above `85 C` trigger JEDEC `2x tREFI` refresh rates, imposing an `~8.5%` usable bandwidth derating.
3. **Interactive Static-First EDA Accessibility:** Full semiconductor FEA tools traditionally require heavy server clusters. Deploying a live interactive 3D workbench on GitHub Pages requires deterministic, zero-cold-start browser simulation while preserving an identical, testable Python 3.12 FastAPI backend for CI/CD and containerized EDA pipelines.

---

## 2. Architectural Decisions

### Decision A: Exact Circular 300mm Wafer Stepping & Negative Binomial / Murphy Yield FinOps
We reject approximate analytical DPW formulas in favor of exact 4-corner circular boundary stepping across four reticle phase offsets (`(0,0)`, `(0.5,0)`, `(0,0.5)`, `(0.5,0.5)`) inside `R_eff = 147.0 mm` (`300mm / 2 - 3mm`) with `0.08 mm` (`80 um`) scribe lanes.

- **Monolithic (`814 mm2`)**: `65` gross DPW (`77.9%` usable wafer area utilization).
- **4x Disaggregated Chiplets (`205 mm2` each, `12.5 mm x 16.4 mm`)**: `294` gross DPW (`88.8%` usable wafer area utilization).
- **Economic Proof:** Incorporating Known-Good-Die (KGD) sorting, CoWoS-L LSI bridge packaging overhead (`$265` vs `$220` monolithic), and multi-die assembly yield (`97.5%` vs `98.5%`), 4x disaggregation slashes total cost-per-good-package by **37.9%** at 3nm HVM (`D0 = 0.14`), **48.7%** at `D0 = 0.20`, and **55.1%** at 2nm ramp (`D0 = 0.24`).

### Decision B: Energy-Conserving 16x16 Finite-Difference Gauss-Seidel SOR Thermal Solver
Rather than a lumped single-node `R_th` approximation, we discretize the `64 mm x 64 mm` CoWoS-L package into a `16 x 16` (`4.0 mm/cell`) nodal thermal conductance mesh containing:
- Exactly `80` active compute cells across all three floorplans (`monolithic_814`, `dual_410`, `quad_205`) with realistic Gaussian tensor-core hotspot flux profiles.
- `48` cells assigned to `8x HBM4` stacks (`4` West, `4` East, `35W/stack`).
- Active `UCIe 2.0` LSI silicon bridge cells carrying exact interconnect PHY dissipation (`P_bridge = BW_bidir * utilization * E_pJ_per_bit`).

Vertical conductance `G_vert(r, c)` is zone-weighted (higher over TIM1-bonded compute/HBM silicon, lower over outer substrate) and normalized so that `sum(G_vert) = 1 / R_th_mode` (`0.22 C/W` Air, `0.065 C/W` Direct-to-Chip Liquid, `0.038 C/W` Two-Phase Immersion). Gauss-Seidel Successive Over-Relaxation (`omega = 1.45`) converges to `< 1e-6 C` residual in ~`70-130` iterations while guaranteeing strict Conservation of Energy (`|sum(G_vert * (T - T_amb)) - P_total| < 1e-3 W`).

This exposes a genuine physical design trade-off: at `1,200W` compute TDP under Two-Phase Immersion (`0.038 C/W`), the monolithic `814 mm2` die traps central heat flux and throttles (`Tj_max = 113.99 C > 105 C`), whereas the `4x` disaggregated chiplet floorplan spreads compute flux across the interposer and passes sign-off (`Tj_max = 94.88 C`, `HBM4_max = 79.00 C`).

### Decision C: Bit-Deterministic Python + TypeScript Dual-Engine Parity
Both `services/silicon-eda-python/app/silicon_physics.py` and `web/synth-eda-studio/src/engines/siliconEngine.ts` implement identical constants, identical 32-bit LCG PRNG (`(1664525 * s + 1013904223) mod 2^32`) for clustered wafer defect maps, identical Gauss-Seidel update order, and identical DEF 5.8 formatting. Automated pytest (`28` tests) and Vitest (`26` tests) suites cross-verify numerical parity in GitHub Actions on every push.

---

## 3. Consequences

### Positive
- Zero backend cold-start latency on GitHub Pages while retaining an authentic FastAPI REST service + OpenAPI 3.1.0 contract + Docker deployment path.
- Verifiable physical invariants (energy conservation, circular 3mm edge exclusion, monotonic thermal response, UCIe power-energy identity) enforced by CI.
- Clean separation of `three` into a dedicated Vite vendor chunk (`three-vendor`), keeping the application bundle lean.

### Trade-offs & Future Extensions
- Current steady-state FEA solves 2D lateral diffusion coupled to a 1D vertical heatsink/coldplate sink; future work could extend to multi-layer 3D vertical TSV thermal resistance matrices for SoIC-X stacked logic-on-SRAM configurations and transient power-virus thermal RC step responses.
