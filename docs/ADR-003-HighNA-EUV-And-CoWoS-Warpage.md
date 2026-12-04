# ADR-003: High-NA EUV (0.55 NA) Lithography Mask Economics, CoWoS-L CTE Reflow Warpage & OWASP Hardening

- **Status:** Accepted
- **Date:** 2026-12-04
- **Author:** Truong Van Tinh (Principal Systems Architect)
- **Repository:** `tvt987/synth-chip-silicon`
- **Extends:** `ADR-001`, `ADR-002` (`v2.0 -> v3.0`)

---

## 1. Context & Problem Statement

Transitioning next-generation AI superchips from `3nm (N3E)` to `2nm (N2)` and `A14 (1.4nm)` while scaling CoWoS-L multi-reticle packages from `1x` (`26x33 mm`) up to **`5.5x` reticle (`100x120 mm`)** confronts two final manufacturing walls prior to tape-out:

1. **0.33 NA Low-NA EUV Multi-Patterning Explosion & Stochastic EPE:** At `lambda = 13.5 nm` and production `k1 = 0.32`, conventional `0.33 NA` EUV hits a single-expose Rayleigh CD wall at **`13.09 nm`** half-pitch (`26.18 nm` pitch). Printing `23 nm` (`3nm`), `20 nm` (`2nm`), and `16.5 nm` (`A14`) metal pitches forces expensive LELE/SADP/SALELE multi-patterning (`25 -> 46` EUV masks), multiplying NRE mask costs (`$285k/mask`) and inflating overlay-coupled stochastic Edge Placement Error (`EPE = 2.65 -> 3.95 nm`).
2. **CoWoS-L Organic Interposer Reflow Thermal Warpage (`> 150 µm` JEDEC Limit):** Organic ABF build-up substrates exhibit an effective Coefficient of Thermal Expansion (`CTE = 15.5 ppm/C`) roughly `6x` higher than silicon (`2.6 ppm/C`). Because bi-material plate warpage scales quadratically with package diagonal (`L_diag^2`), heating a `4.5x - 5.5x` reticle CoWoS-L package through `260 C` SAC305 C4 solder reflow warps organic interposers to **`181.6 µm - 258.9 µm`**, severely exceeding the **`150 µm` JEDEC coplanarity limit** and triggering catastrophic C4 micro-bump **Cold-Joint / Non-Wet Open (NWO)** failures.
3. **Production Frontend Bundle & Security Hardening:** Eagerly importing Three.js and all 5 EDA workbenches inflates initial entry JS (`103 kB`), and static GitHub Pages deployments benefit from strict OWASP Content-Security-Policy defense-in-depth.

---

## 2. Architectural Decisions

### Decision A: Rayleigh High-NA EUV (`0.55 NA`) Mask & Cost Crossover Engine
We implement closed-form Rayleigh optical resolution `CD = k1 * lambda / NA` comparing `0.33 NA` (ASML NXE:3800E) against `0.55 NA` (ASML EXE:5200B, `-40.0%` sharper CD -> **`7.85 nm`** production single-expose half-pitch):

| Node | Metal Pitch | `0.33 -> 0.55 NA` Masks | Mask Reduction | NRE Saved | `EPE` (`55 mJ/cm2`) | Economic Crossover |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`3nm (N3E)`** | `23.0 nm` | `25 -> 17` | **`-32.0%`** | `$2.28M` | `2.65 -> 1.55 nm` | `0.55 NA < 6.2k waf` / `0.33 NA HVM` |
| **`2nm (N2)`** | `20.0 nm` | `34 -> 22` | **`-35.3%`** | `$3.42M` | `3.15 -> 1.62 nm` | **`0.55 NA wins all volumes`** |
| **`A14 (1.4nm)`** | `16.5 nm` | `46 -> 27` | **`-41.3%`** | `$5.42M` | `3.95 -> 1.78 nm` | **`0.55 NA mandatory (-$3.7k+/waf)`** |

Photon shot-noise EPE scales with `1 / sqrt(dose_mj_cm2)` across `30 -> 90 mJ/cm2`, exposing the genuine throughput-vs-stochastic-defect trade-off.

### Decision B: Timoshenko CoWoS-L Organic vs Glass Core TGV Warpage Model
Thermal warpage during `260 C` C4 solder reflow is evaluated via bi-material plate mechanics:

$$W(\mu\text{m}) = C_{\text{plate}} \cdot \frac{|\alpha_{\text{sub}} - \alpha_{\text{Si}}| \cdot (T_{\text{reflow}} - T_0) \cdot L_{\text{diag}}^2}{h_{\text{core}} \cdot (E_{\text{core}} / E_{\text{ref}})^{0.42}}$$

- **Organic CoWoS-L ABF (`CTE 15.5 ppm/C`, `E = 24 GPa`):** Passes `1.0x -> 3.8x` reticle (`18.7 -> 135 µm`), trips the **`150 µm` JEDEC limit** above `~4.05x`, and reaches **`258.9 µm`** at `5.5x` (`100x120 mm`).
- **Glass Core TGV Substrate (`CTE 5.8 ppm/C eff`, `E = 72 GPa`):** Cuts reflow warpage by **`82.13%`**, holding `5.5x` reticle mega-packages to just **`46.27 µm`** (`> 3.2x` JEDEC safety margin).

### Decision C: `React.lazy` + `Suspense` Code-Splitting & Strict OWASP CSP
- Extracted Tab 02 into `WaferYieldPanel.tsx` and converted all 5 heavy views (`CowosPackage3D`, `WaferYieldPanel`, `UcieDefExportPanel`, `BspdnPowerEmPanel`, `HighNaWarpagePanel`) to `React.lazy` + `Suspense` with a cleanroom lithography skeleton loader (`LithographySkeleton`), dropping initial entry JS sharply and deferring `three-vendor` (`471 kB`) cleanly out of the synchronous boot path.
- Added a Strict OWASP `<meta http-equiv="Content-Security-Policy">` header in `index.html` (`default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`, zero `unsafe-eval`, zero `frame-ancestors` meta warnings) verified by automated Vitest architectural guards (`60` pytest + `58` Vitest = **`118` verified CI tests**).
