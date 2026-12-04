# synth-chip-silicon

[![CI & GitHub Pages Deploy](https://github.com/tvt987/synth-chip-silicon/actions/workflows/ci-and-deploy.yml/badge.svg)](https://github.com/tvt987/synth-chip-silicon/actions/workflows/ci-and-deploy.yml)
[![Live EDA Studio](https://img.shields.io/badge/LIVE_DEMO-GitHub_Pages-06B6D4?style=flat-square)](https://tvt987.github.io/synth-chip-silicon/)
[![Python 3.12 FastAPI](https://img.shields.io/badge/Backend-Python_3.12_FastAPI_v2.0-8B5CF6?style=flat-square)](services/silicon-eda-python/)
[![React 18 + Three.js](https://img.shields.io/badge/Frontend-React_18_%2B_Three.js-F97316?style=flat-square)](web/synth-eda-studio/)

**3nm GAA Chiplet Floorplan, 2.5D CoWoS-L Thermal Hot-Spot FEA, 300mm Wafer Yield & BSPDN IR-Drop / Electromigration Sign-Off EDA Studio (`v2.0`).**

Live Studio: **[https://tvt987.github.io/synth-chip-silicon/](https://tvt987.github.io/synth-chip-silicon/)**

---

## Architecture Overview (`v2.0`)

`synth-chip-silicon` models the coupled lithography yield economics, 2.5D advanced packaging thermal physics, UCIe 2.0 die-to-die interconnect constraints, and **Backside Power Delivery (BSPDN) IR-Drop + Black's Equation Electromigration** reliability governing kilowatt-class 3nm/2nm Gate-All-Around (GAA) AI accelerators.

The monorepo maintains **1:1 deterministic mathematical parity** between a containerized **Python 3.12 FastAPI** EDA service (`services/silicon-eda-python/`) and a zero-cold-start **TypeScript browser twin** (`web/synth-eda-studio/src/engines/siliconEngine.ts`) with full **Bilingual `EN / VI`** interface support:

- **Tab 01 — 2.5D CoWoS-L 16x16 Thermal Diffusion FEA & Interactive 3D Package:** Energy-conserving Finite-Difference Gauss-Seidel SOR solver modeling `80` compute cells (`300W -> 1,200W` TDP), `8x HBM4` 16-Hi stacks (`35W` each), and active `UCIe 2.0` LSI silicon bridges across **Air Heat-Sink (`0.22 C/W`)**, **Direct-to-Chip Liquid Coldplate (`0.065 C/W`)**, and **Two-Phase Immersion (`0.038 C/W`)**. Tracks `Tj_max`, `105 C` thermal throttling margins, and `85 C` HBM4 lateral thermal coupling (`2x tREFI` refresh rate penalty), rendered with an interactive Three.js 3D CoWoS-L package viewer.
- **Tab 02 — 300mm Circular Wafer DPW & Defect Yield FinOps:** Exact 4-corner circular wafer stepping (`300mm` diameter, `3.0mm` edge exclusion, `80um` scribe lanes) paired with Stapper Negative Binomial, Murphy, and Poisson yield models across `5nm FinFET`, `3nm GAA`, and `2nm GAA` (`D0 = 0.05 -> 0.45 defects/cm2`). Quantifies how partitioning an `814 mm2` reticle-limit monolithic die into `4x 205 mm2` chiplets slashes packaged cost-per-good-unit by **35% - 55%**.
- **Tab 03 — UCIe 2.0 Interconnect & DEF 5.8 Floorplan Exporter:** Evaluates shoreline bandwidth (`Tbps/mm`), link energy (`pJ/bit`), PHY power density, and interposer RDL utilization across `UCIe-S 2D (100um)`, `UCIe-A CoWoS-L (25um)`, and `UCIe-3D SoIC-X (9um)`, exporting standards-inspired **DEF 5.8** floorplans and JSON silicon sign-off reports.
- **Tab 04 (`v2.0`) — BSPDN IR-Drop Power Delivery & Electromigration (EM) Sign-Off:** Compares **Frontside PDN (`M1-M15 BEOL`)** vs **Backside Power Delivery (`Intel PowerVia` & `TSMC A16 Super Power Rail`)** at `0.75 V` core supply drawing `400A -> 1,600A` (`300W -> 1,200W`). Computes Static + Dynamic IR-Drop (`mV` & `% VDD`, flagging timing-closure failure `> 5.0%`), M1/M2 current density `J (MA/cm2)`, and **Black's Equation EM MTTF** (`MTTF = A * J^-n * exp(Ea / kT)`) coupled live to FEA `Tj_max`, proving how BSPDN cuts IR-drop by **`~64.8% - 68.6%`** and extends 10-year datacenter reliability—with dual interactive SVG curves and 1-click **Liberty / SDC 2.1** JSON & `.sdc` export.

---

## Repository Structure

```text
synth-chip-silicon/
├── .github/workflows/ci-and-deploy.yml      # 44 Pytest + 42 Vitest + Vite build + GitHub Pages deploy
├── docs/
│   ├── ADR-001-3nm-Chiplet-Thermal-And-Wafer-Yield.md
│   └── ADR-002-BSPDN-IRDrop-And-Electromigration-Signoff.md
├── openapi/openapi.yaml                     # OpenAPI 3.1.0 specification (v2.0.0)
├── docker-compose.yml
├── services/silicon-eda-python/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── app/
│   │   ├── silicon_physics.py               # Wafer yield, Gauss-Seidel FEA, UCIe, DEF, BSPDN & Black's EM
│   │   └── main.py                          # FastAPI HTTP service (v2.0.0)
│   └── tests/test_silicon_physics.py        # 44 pytest unit & API tests
└── web/synth-eda-studio/
    ├── vite.config.ts                       # base="/synth-chip-silicon/", Three.js manualChunks split
    ├── vitest.config.ts
    └── src/
        ├── i18n/translations.ts             # Typed EN / VI bilingual EDA catalog
        ├── engines/siliconEngine.ts         # Deterministic TypeScript EDA physics twin (1:1 parity)
        ├── engines/siliconEngine.test.ts    # 42 Vitest verification tests
        └── components/
            ├── CowosPackage3D.tsx           # Interactive Three.js 2.5D CoWoS-L + thermal pillars
            ├── ThermalHeatmap2D.tsx         # 16x16 FEA contour probe + 8x HBM4 coupling bars
            ├── WaferYieldSvg.tsx            # Circular 300mm wafer die-map + clustered defects
            ├── DisaggregationCostChart.tsx  # Monolithic vs 2x/4x $/good-package D0 sweep curve
            ├── UcieDefExportPanel.tsx       # UCIe 2.0 calculator + DEF 5.8 / JSON exporter
            └── BspdnPowerEmPanel.tsx        # v2.0 BSPDN IR-Drop & Black's Equation EM workbench + Liberty/SDC export
```

---

## FastAPI Endpoints (`v2.0.0`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health and supported node, topology, cooling, UCIe, and PDN catalogs |
| `POST` | `/api/v1/wafer/yield` | 300mm wafer DPW stepping, clustered defect die map, disaggregation FinOps, and D0 sweep |
| `POST` | `/api/v1/thermal/solve-grid` | 16x16 Gauss-Seidel SOR CoWoS-L thermal diffusion FEA, `Tj_max`, and HBM4 coupling alarms |
| `POST` | `/api/v1/package/ucie` | UCIe 2.0 shoreline bandwidth (`Tbps/mm`), link energy (`pJ/bit`), and bridge power budget |
| `POST` | `/api/v1/package/signoff` | Integrated silicon sign-off report with standards-inspired DEF 5.8 floorplan export |
| `POST` | `/api/v1/power/bspdn-signoff` | FSPDN vs BSPDN (`PowerVia` / `TSMC SPR`) IR-Drop, M1/M2 `J`, Black's Equation EM MTTF & Liberty/SDC 2.1 export |

Full OpenAPI 3.1.0 contract: [`openapi/openapi.yaml`](openapi/openapi.yaml).

---

## Local Development & Verification

### Python Backend (FastAPI + Pytest — 44 tests)

```bash
cd services/silicon-eda-python
pip install -r requirements.txt
PYTHONPATH=. pytest -v
uvicorn app.main:app --host 0.0.0.0 --port 8010 --reload
```

### Frontend EDA Studio (React 18 + Three.js + Vitest — 42 tests)

```bash
cd web/synth-eda-studio
npm ci
npm test
npm run build
npm run dev
```

### Containerized API

```bash
docker compose up --build
```
