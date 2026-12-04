# synth-chip-silicon

[![CI & GitHub Pages Deploy](https://github.com/tvt987/synth-chip-silicon/actions/workflows/ci-and-deploy.yml/badge.svg)](https://github.com/tvt987/synth-chip-silicon/actions/workflows/ci-and-deploy.yml)
[![Live EDA Studio](https://img.shields.io/badge/LIVE_DEMO-GitHub_Pages-06B6D4?style=flat-square)](https://tvt987.github.io/synth-chip-silicon/)
[![Python 3.12 FastAPI](https://img.shields.io/badge/Backend-Python_3.12_FastAPI_v3.0-8B5CF6?style=flat-square)](services/silicon-eda-python/)
[![React 18 + Three.js](https://img.shields.io/badge/Frontend-React_18_%2B_Three.js-F97316?style=flat-square)](web/synth-eda-studio/)
[![CI Verified Tests](https://img.shields.io/badge/CI_Tests-118_Passing-10B981?style=flat-square)](.github/workflows/ci-and-deploy.yml)

**3nm/2nm/A14 GAA Chiplet Floorplan, 2.5D CoWoS-L Thermal FEA, 300mm Wafer Yield, BSPDN IR-Drop / Electromigration & High-NA EUV (`0.55 NA`) Warpage EDA Studio (`v3.0`).**

Live Studio: **[https://tvt987.github.io/synth-chip-silicon/](https://tvt987.github.io/synth-chip-silicon/)**

---

## Architecture Overview (`v3.0`)

`synth-chip-silicon` models the full five-domain semiconductor tape-out envelope governing kilowatt-class `3nm / 2nm / A14` Gate-All-Around (GAA) AI accelerators—with **1:1 deterministic mathematical parity** between its **Python 3.12 FastAPI** EDA service (`services/silicon-eda-python/`) and its `React.lazy` code-split **TypeScript browser twin** (`web/synth-eda-studio/`), hardened with a **Strict OWASP Content-Security-Policy** and full **Bilingual `EN / VI`** UI:

- **Tab 01 — 2.5D CoWoS-L 16x16 Thermal Diffusion FEA & Interactive 3D Package:** Energy-conserving Finite-Difference Gauss-Seidel SOR solver modeling `80` compute cells (`300W -> 1,200W` TDP), `8x HBM4` 16-Hi stacks (`35W` each), and active `UCIe 2.0` LSI silicon bridges across **Air (`0.22 C/W`)**, **Direct-to-Chip Liquid (`0.065 C/W`)**, and **Two-Phase Immersion (`0.038 C/W`)**, rendered via a lazily-loaded Three.js 3D CoWoS-L package viewer.
- **Tab 02 — 300mm Circular Wafer DPW & Defect Yield FinOps:** Exact 4-corner circular wafer stepping (`300mm`, `3.0mm` edge exclusion, `80um` scribe) with Stapper Negative Binomial, Murphy, and Poisson yield models across `5nm / 3nm / 2nm` (`D0 = 0.05 -> 0.45 def/cm2`), quantifying **35% - 55%** packaged cost savings from 4x chiplet disaggregation.
- **Tab 03 — UCIe 2.0 Interconnect & DEF 5.8 Floorplan Exporter:** Evaluates shoreline bandwidth (`Tbps/mm`), link energy (`pJ/bit`), PHY power density, and interposer RDL routing across `UCIe-S 2D (100um)`, `UCIe-A CoWoS-L (25um)`, and `UCIe-3D SoIC-X (9um)`, exporting **DEF 5.8** floorplans and JSON silicon sign-off artifacts.
- **Tab 04 — BSPDN IR-Drop Power Delivery & Electromigration (EM) Sign-Off:** Compares **Frontside PDN (`M1-M15`)** vs **Backside Power Delivery (`Intel PowerVia` & `TSMC A16 Super Power Rail`)** across `400A -> 1,600A` at `0.75 V`, evaluating Static + Dynamic IR-drop (`> 5.0%` timing closure limit), M1/M2 current density `J (MA/cm2)`, and **Black's Equation EM MTTF** (`MTTF = A * J^-1.8 * exp(Ea / kT)`), with 1-click **Liberty / SDC 2.1** JSON & `.sdc` export.
- **Tab 05 (`v3.0`) — High-NA EUV (`0.55 NA`, `13.5 nm`) Mask Economics & CoWoS-L CTE Reflow Warpage:** Applies Rayleigh optical resolution `CD = k1 * lambda / NA` comparing **0.33 NA Low-NA multi-patterning** vs **0.55 NA High-NA single-expose** across `3nm / 2nm / A14`, quantifying **`-32% -> -41.3%`** mask reduction, stochastic EPE (`nm`), and NRE wafer-cost crossover. Simultaneously models **CoWoS-L Organic ABF vs Glass Core TGV** thermal warpage (`µm`) across `1.0x -> 5.5x` (`26x33mm -> 100x120mm`) packages during `260 C` C4 solder reflow—proving Glass Core cuts warpage by **`82.1%`** (`258.9 µm -> 46.3 µm`), clearing the **`150 µm` JEDEC Cold-Joint / Non-Wet Open** limit with 1-click Tape-Out Sign-Off JSON export.

---

## Repository Structure

```text
synth-chip-silicon/
├── .github/workflows/ci-and-deploy.yml      # 60 Pytest + 58 Vitest + Vite build + GitHub Pages deploy
├── docs/
│   ├── ADR-001-3nm-Chiplet-Thermal-And-Wafer-Yield.md
│   ├── ADR-002-BSPDN-IRDrop-And-Electromigration-Signoff.md
│   └── ADR-003-HighNA-EUV-And-CoWoS-Warpage.md
├── openapi/openapi.yaml                     # OpenAPI 3.1.0 specification (v3.0.0)
├── docker-compose.yml
├── services/silicon-eda-python/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── app/
│   │   ├── silicon_physics.py               # Wafer yield, FEA, UCIe, BSPDN/EM, High-NA EUV & Warpage
│   │   └── main.py                          # FastAPI HTTP service (v3.0.0)
│   └── tests/test_silicon_physics.py        # 60 pytest unit & API tests
└── web/synth-eda-studio/
    ├── index.html                           # Strict OWASP Content-Security-Policy (0 unsafe-eval)
    ├── vite.config.ts                       # base="/synth-chip-silicon/", Three.js/React manualChunks
    ├── vitest.config.ts
    └── src/
        ├── App.tsx                          # React.lazy + Suspense code-splitting + LithographySkeleton
        ├── i18n/translations.ts             # Typed EN / VI bilingual EDA catalog
        ├── engines/siliconEngine.ts         # Deterministic TypeScript EDA physics twin (1:1 parity)
        ├── engines/siliconEngine.test.ts    # 58 Vitest physics, parity, CSP & SAST tests
        └── components/
            ├── CowosPackage3D.tsx           # Lazy Three.js 2.5D CoWoS-L + thermal pillars
            ├── ThermalHeatmap2D.tsx         # 16x16 FEA contour probe + 8x HBM4 coupling bars
            ├── WaferYieldPanel.tsx          # Lazy Tab 02 wrapper (WaferYieldSvg + DisaggregationCostChart)
            ├── UcieDefExportPanel.tsx       # Lazy Tab 03 UCIe 2.0 + DEF 5.8 / JSON exporter
            ├── BspdnPowerEmPanel.tsx        # Lazy Tab 04 BSPDN IR-Drop & Black's EM + Liberty/SDC export
            └── HighNaWarpagePanel.tsx       # Lazy Tab 05 High-NA EUV & CoWoS Warpage + Tape-Out JSON
```

---

## FastAPI Endpoints (`v3.0.0`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health and supported node, topology, cooling, UCIe, PDN, litho, and substrate catalogs |
| `POST` | `/api/v1/wafer/yield` | 300mm wafer DPW stepping, clustered defect die map, disaggregation FinOps, and D0 sweep |
| `POST` | `/api/v1/thermal/solve-grid` | 16x16 Gauss-Seidel SOR CoWoS-L thermal diffusion FEA, `Tj_max`, and HBM4 coupling alarms |
| `POST` | `/api/v1/package/ucie` | UCIe 2.0 shoreline bandwidth (`Tbps/mm`), link energy (`pJ/bit`), and bridge power budget |
| `POST` | `/api/v1/package/signoff` | Integrated silicon sign-off report with standards-inspired DEF 5.8 floorplan export |
| `POST` | `/api/v1/power/bspdn-signoff` | FSPDN vs BSPDN (`PowerVia` / `TSMC SPR`) IR-Drop, M1/M2 `J`, Black's EM MTTF & Liberty/SDC export |
| `POST` | `/api/v1/litho/high-na-warpage` | 0.55 NA High-NA EUV Rayleigh/mask/EPE crossover & CoWoS-L Organic vs Glass Core CTE warpage sign-off |

Full OpenAPI 3.1.0 contract: [`openapi/openapi.yaml`](openapi/openapi.yaml).

---

## Local Development & Verification

### Python Backend (FastAPI + Pytest — 60 tests)

```bash
cd services/silicon-eda-python
pip install -r requirements.txt
PYTHONPATH=. pytest -v
uvicorn app.main:app --host 0.0.0.0 --port 8010 --reload
```

### Frontend EDA Studio (React 18 + Three.js + Vitest — 58 tests)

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
