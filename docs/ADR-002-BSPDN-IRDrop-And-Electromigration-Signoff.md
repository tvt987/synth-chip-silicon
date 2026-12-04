# ADR-002: Backside Power Delivery Network (BSPDN), IR-Drop Timing Closure & Black's Equation Electromigration Sign-Off

- **Status:** Accepted
- **Date:** 2026-12-04
- **Author:** Truong Van Tinh (Principal Systems Architect)
- **Repository:** `tvt987/synth-chip-silicon`
- **Supersedes / Extends:** `ADR-001` (`v1.0 -> v2.0`)

---

## 1. Context & Problem Statement

Scaling AI training accelerators from `300W` PCIe cards to `700W-1,200W` SXM/rack modules at `0.75 V` core supply voltage (`V_dd`) forces continuous supply currents from **`400 A` up to `1,600 A`** through sub-nanometer 3nm and 2nm Gate-All-Around (GAA) interconnects.

In traditional **Frontside Power Delivery Networks (FSPDN)**, power and ground current must descend through `15+` progressively narrower BEOL metal layers (`M15 -> M1`) competing directly with dense signal routing:

1. **Static & Dynamic IR-Drop Timing Closure Wall (`> 5.0% VDD`):** At `0.75 V`, a `5.0%` rail droop corresponds to just **`37.5 mV`** of total budget (`V_static + V_dynamic`). Under `700W (933A)` to `1,200W (1,600A)` load, congested M1/M2 BEOL resistance (`~44 uOhm` effective cluster impedance at 3nm) induces **`41.1 mV (5.48% VDD)`** to **`70.4 mV (9.39% VDD)`** droop, violating setup timing closure and inflating OCV late cell delay derating.
2. **Electromigration (EM) Wearout under Coupled Thermal Stress:** Narrow frontside M1/M2 stripes push local DC current density `J` to **`1.17 -> 2.00 MA/cm2`**. Governed by **Black's Equation** with exponential Arrhenius temperature acceleration (`Ea = 0.85 eV`), operating at `Tj = 98 C -> 105 C` collapses copper interconnect Mean Time To Failure (MTTF) to **`6.33 years -> 1.47 years`**, failing the mandatory **10-year datacenter reliability qualification**.

---

## 2. Architectural Decisions

### Decision A: Comparative FSPDN vs BSPDN (Intel PowerVia & TSMC Super Power Rail) Physics Model
We model three concrete power delivery topologies in both `services/silicon-eda-python/app/silicon_physics.py` and `web/synth-eda-studio/src/engines/siliconEngine.ts`:

| Architecture | Effective `R_static` (3nm) | Effective `R_dynamic` (3nm) | `IR-Drop` Reduction vs FSPDN | M1/M2 Routing Freed |
| :--- | :---: | :---: | :---: | :---: |
| **FSPDN (M1-M15 BEOL)** | `28.0 uOhm` | `16.0 uOhm` | Baseline (`0.0%`) | `0%` |
| **BSPDN Intel PowerVia** (`BM0-BM3 + nTSV`) | `9.5 uOhm` | `6.0 uOhm` | **`-64.8%`** | `+18%` |
| **BSPDN TSMC Super Power Rail (A16)** | `8.4 uOhm` | `5.4 uOhm` | **`-68.6%`** | `+22%` |

- Process node BEOL pitch scaling (`5nm`: `0.90x R`, `3nm`: `1.00x R`, `2nm`: `1.14x R`) and topology lateral grid distance (`monolithic_814`: `1.06x`, `dual_410`: `1.02x`, `quad_205`: `1.00x`) are applied deterministically.
- Dynamic `L * di/dt` switching droop scales directly with an interactive tensor-core burst factor (`0.6x -> 1.6x`) while preserving static IR-drop invariance.
- Timing closure violation strictly triggers whenever `total_ir_drop_pct > 5.0%`.

### Decision B: Closed-Form Black's Equation Electromigration & Live Thermal FEA Coupling
Electromigration lifetime is computed directly from Black's empirical equation:

$$\text{MTTF (years)} = A \cdot J^{-n} \cdot \exp\left(\frac{E_a}{k_B \cdot (T_j + 273.15)}\right)$$

with Boltzmann constant $k_B = 8.617333262 \times 10^{-5}\ \text{eV/K}$, current density exponent $n = 1.8$, copper barrier activation energy $E_a = 0.85\ \text{eV}$ (`0.86 eV` for Ru/Mo-lined TSMC Super Power Rail), and calibrated datacenter prefactor $A = 2.4 \times 10^{-11}\ \text{yr}\cdot(\text{MA/cm}^2)^{1.8}$.

- **Cross-Workbench Coupling:** By default, Tab 04 couples `T_j` live to Tab 01's 16x16 Gauss-Seidel thermal FEA `Tj_max`, proving why `1,200W (1,600A)` AI accelerators require **both** BSPDN (cutting IR-drop to `3.31% VDD` and slashing `J` by `61.5%`) **and** Two-Phase Immersion cooling (`Tj = 94.88 C`) to achieve **`16.79 years`** (PowerVia) and **`28.02 years`** (TSMC SPR) EM MTTF (`>= 10.0 years` target).
- **Manual Arrhenius Stress Mode:** Engineers can also decouple `T_j` (`55 C -> 130 C`) to inspect the exponential Arrhenius acceleration factor relative to `85 C` (`AF = 4.29x` at `105 C`, `15.9x` at `125 C`).

### Decision C: Standards-Inspired Liberty / SDC 2.1 Sign-Off Export & Bilingual EN/VI Interface
- Added `POST /api/v1/power/bspdn-signoff` to the FastAPI backend (`v2.0.0`) and OpenAPI `3.1.0` contract, emitting derated Liberty operating conditions (`effective_vdd_min_v`, `timing_derate_late`, `clock_uncertainty_ps`) alongside downloadable `.json` and Synopsys `.sdc` 2.1 power integrity constraints.
- Introduced a zero-dependency typed bilingual `EN / VI` translation engine (`src/i18n/translations.ts`) with CI-verified key parity across all 4 workbenches and responsive mobile-safe CSS grids (`0px` horizontal overflow on `390x844` and `1440x900`).

---

## 3. Consequences

### Positive
- Quantitatively unifies all four semiconductor sign-off domains (Thermal FEA, 300mm Wafer Yield FinOps, UCIe 2.0 Interconnect, and BSPDN IR-Drop + Black's Equation EM Reliability) under one deterministic Python + TypeScript parity architecture.
- Automated verification expanded to **44 Python pytest** + **42 TypeScript Vitest** = **86 CI tests** verifying bit-exact parity (`0.01 mV` / `0.01 yr` tolerance) and zero SAST findings.

### Trade-offs & Future Extensions
- Current PDN impedance models a worst-case compute hotspot cluster rather than a full 2D RLC spice grid; future `v3.0` work can integrate a sparse conjugate-gradient 2D nodal IR-drop voltage map coupled cell-by-cell to the 16x16 thermal grid for electro-thermal self-heating co-simulation.
