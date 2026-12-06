# 03 - Công Nghệ Bên Trong / Tech Stack & Architecture

> **Full-Stack Dual-Runtime Architecture, Physics Solvers, 5 Bespoke GLSL Shaders, 60 FPS SwiftShader Anti-Lag Runtime & Strict OWASP CSP**

---

## 1. Ngăn Xếp Công Nghệ Xác Thực / Verified Technology Stack

Mọi phiên bản dưới đây được trích xuất trực tiếp từ `web/synth-eda-studio/package.json`, `services/silicon-eda-python/requirements.txt`, `Dockerfile` và `.github/workflows/ci-and-deploy.yml`:

| Tầng / Layer | Công Nghệ / Technology | Phiên Bản / Version | Vai Trò Trong Hệ Thống / System Role |
| :--- | :--- | :--- | :--- |
| **Frontend UI** | React + React DOM | `^18.3.1` | Giao diện buồng lái ISO-1 Cleanroom, `React.lazy` + `Suspense`, song ngữ `EN/VI` |
| **Language** | TypeScript | `^5.7.2` | `strict: true`, `noUnusedLocals`, `noUnusedParameters`, Browser Physics Twin |
| **3D Engine** | Three.js + `@types/three` | `^0.170.0` | Sân khấu WebGL2 buồng sạch 3D, 5 shader GLSL tùy biến, PMREM IBL, raycasting |
| **Bundler** | Vite + `@vitejs/plugin-react` | `^6.0.6` / `^4.3.4` | `base: './'`, chuẩn hóa dấu `\` Windows trong `manualChunks`, `?raw` Markdown/GLSL |
| **Frontend Tests** | Vitest | `^2.1.8` | 110+ kiểm thử vật lý, golden-vector parity, kinematics, docs, SAST & CSP |
| **Backend API** | Python + FastAPI + Uvicorn | `3.12-slim` / `0.115.12` / `0.34.0` | Dịch vụ REST EDA hiệu năng cao (`port 8010`), OpenAPI 3.1.0 (`openapi/openapi.yaml`) |
| **Validation** | Pydantic v2 | `2.10.6` | Ràng buộc miền vật lý đầu vào (`ge`, `le`, `Literal` enums) |
| **Backend Tests** | Pytest + HTTPX | `8.3.5` / `0.28.1` | 73 unit & HTTP integration tests đồng bộ 1:1 với `tests/golden_vectors.json` |
| **Container & CI/CD** | Docker Compose + GitHub Actions | Node `22` / Python `3.12` | Healthcheck `/health`, dual-job CI (`backend-tests` + `frontend-build`) -> GitHub Pages |

---

## 2. Kiến Trúc Hai Thời Gian Chạy / Dual-Runtime Modular Architecture

```text
+------------------------------------------------------------------------------+
|                      SYNTH-CHIP-SILICON v4.0 ARCHITECTURE                    |
+------------------------------------------------------------------------------+
|                                                                              |
|  [Browser EDA Studio - web/synth-eda-studio]                                 |
|   ├── App.tsx (A2 Cleanroom Cockpit + React.lazy code-splitting)             |
|   ├── components/SiliconCleanroomStage3D.tsx (Three.js + Living World HUD)   |
|   ├── components/WorkbenchDeepLab.tsx (Lazy 5-lab deep workbench chunk)      |
|   ├── components/ProjectDocsDrawer.tsx (Lazy pure-JSX docs reader + pause)   |
|   ├── engines/cleanroomActivityDirector.ts (4-phase deterministic kinematics)|
|   ├── engines/siliconEngine.ts (1:1 TypeScript Physics Twin - 2,645 LOC)     |
|   └── graphics/                                                              |
|        ├── studioStageRuntime.ts  (Dual-tier GPU/SwiftShader + fenceSync)    |
|        ├── livingCleanroomActors.ts (5 sculpted cleanroom actors, 0 PtLight) |
|        ├── siliconShaders.ts      (5 bespoke GLSL fragment/vertex shaders)   |
|        ├── cleanroomPmrem.ts      (CleanroomAmberPMREM + EuvMetrologyPMREM)  |
|        ├── proceduralPbrFoundry.ts (Copper PCB, Breadboard, Brushed Metal)   |
|        └── spatialToolsOverlay.ts (Ruler, Ray-AABB sightline, Callout pins)  |
|                                                                              |
|                        ^ 1:1 Bit-Deterministic Parity ^                      |
|                        |  tests/golden_vectors.json   |                      |
|                        v (wave11.v1 cross-lang suite) v                      |
|                                                                              |
|  [Python 3.12 FastAPI Service - services/silicon-eda-python :8010]           |
|   ├── app/main.py            (GET /health + 7 POST /api/v1/* routes)         |
|   ├── app/silicon_physics.py (Master EDA physics reference implementation)   |
|   └── tests/test_silicon_physics.py (73 pytest physics & HTTP API tests)     |
+------------------------------------------------------------------------------+
```

---

## 3. Các Bộ Giải Vật Lý & Toán Học Cốt Lõi / Core Physics & Math Engines

Tất cả hằng số vật lý, thứ tự cập nhật và bộ sinh số ngẫu nhiên LCG 32-bit `(1664525 * s + 1013904223) mod 2^32` đều đồng bộ tuyệt đối giữa `silicon_physics.py` và `siliconEngine.ts`:

1. **16x16 Gauss-Seidel SOR Thermal Diffusion FEA (`solveThermalGrid`):**
   - Rời rạc hóa gói CoWoS-L `64 x 64 mm` thành lưới `16 x 16` (`4.0 mm/cell`): chính xác `80` ô compute, `48` ô `8x HBM4` (`35 W/stack = 280 W`), các ô cầu nối `UCIe 2.0` LSI và interposer/substrate.
   - Độ dẫn nhiệt đứng `G_vert(r, c)` được chuẩn hóa sao cho `sum(G_vert) = 1 / R_th_mode` (`0.22` Air, `0.065` Liquid, `0.038 C/W` Immersion).
   - Lặp **Gauss-Seidel Successive Over-Relaxation (`omega = 1.45`)** tới sai số `< 1e-5 C` trong `< 600` vòng (thực tế `70 - 130` vòng), đảm bảo bảo toàn năng lượng `|sum(G_vert * (T - T_amb)) - P_total| < 1e-3 W`.
2. **Exact 4-Corner Circular 300mm Wafer Stepping (`analyzeWaferYield`):**
   - Kiểm tra cả 4 góc của mỗi die nằm trọn trong bán kính hiệu dụng `R_eff = 147.0 mm` (`300 / 2 - 3.0 mm` edge exclusion, `0.08 mm` scribe lane) qua 4 độ lệch pha reticle `(0,0)`, `(0.5,0)`, `(0,0.5)`, `(0.5,0.5)`.
   - Tính đồng thời 3 mô hình yield: **Stapper Negative Binomial** `(1 + A * D0 / alpha)^(-alpha)`, **Murphy**, và **Poisson**, cùng đường quét `D0` 9 điểm (`0.05 -> 0.45 def/cm2`).
3. **Rent's Rule, Elmore RC STA & CMOS Thermal-Leakage (`computeRentsRuleWirelength`, `analyzeElmoreStaTiming`, `computeCmosPowerBreakdown`):**
   - Định luật Rent: `T = k * N^p` với bước cổng `0.56 / 0.42 / 0.34 um` (`5nm / 3nm / 2nm`).
   - Trễ phân bố Elmore RC: `tau = R_drv * (C_wire + C_load) + 0.5 * R_wire * C_wire + R_wire * C_load`, có bù điện trở đồng theo nhiệt `1 + 0.0039*(Tj - 25)` và OCV derate theo `VDD`, `IR-Drop`, `Tj` trên 8 endpoint để tính `WNS`, `TNS`, `Fmax`.
   - Công suất CMOS: `P_dyn = alpha * C * V^2 * f` và `P_leak = I_leak(Tj, V) * V` giải lặp điểm bất động (`<= 60` vòng) để phát hiện nguy cơ **thermal runaway** (`steady_state_tj_c > 105 C` hoặc `>= 220 C`).
4. **BSPDN IR-Drop & Black's Equation EM (`analyzeBspdnPowerSignoff`):**
   - So sánh `FSPDN` (`28 / 16 uOhm`), `Intel PowerVia` (`9.5 / 6.0 uOhm`), `TSMC A16 SPR` (`8.4 / 5.4 uOhm`).
   - Tuổi thọ mòn điện di: `MTTF = A * J^(-1.8) * exp(Ea / (k_B * (Tj + 273.15)))` với `k_B = 8.617333262e-5 eV/K`, `Ea = 0.85 eV` (`0.86 eV` cho TSMC SPR), mốc đạt chuẩn `>= 10.0 năm`.
5. **High-NA EUV (`0.55 NA`) & Timoshenko Plate Warpage (`evaluateHighNaAndWarpage`):**
   - Phân giải quang học Rayleigh `CD = k1 * lambda / NA` (`lambda = 13.5 nm`, `k1 = 0.32`), so sánh `0.33 NA` (`13.09 nm`) và `0.55 NA` (`7.85 nm`, `-40%` CD).
   - Cong vênh nhiệt bản hai vật liệu: `W = C_plate * |CTE_sub - CTE_Si| * (T_reflow - 25) * L_diag^2 / (h_core * (E_core / E_ref)^0.42)` so với ngưỡng JEDEC `150 um`.

---

## 4. API Backend FastAPI (`services/silicon-eda-python/`)

| Method | Endpoint | Chức Năng / Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Kiểm tra sức khỏe dịch vụ và danh mục node, topology, cooling, UCIe, PDN, litho, substrate |
| `POST` | `/api/v1/wafer/yield` | Xếp die 300mm, bản đồ khuyết tật LCG, phân tích FinOps 4x chiplet và đường quét `D0` |
| `POST` | `/api/v1/thermal/solve-grid` | Giải FEA nhiệt 16x16 CoWoS-L, hỗ trợ tiêm `power_virus_w` (`0..600 W`) vào die chỉ định |
| `POST` | `/api/v1/package/ucie` | Băng thông đường bờ `Tbps/mm`, năng lượng `pJ/bit`, công suất cầu `UCIe 2.0` |
| `POST` | `/api/v1/package/signoff` | Báo cáo sign-off tích hợp + xuất floorplan chuẩn **DEF 5.8** |
| `POST` | `/api/v1/power/bspdn-signoff` | Phân tích FSPDN vs BSPDN IR-Drop, `J`, Black's EM MTTF + ràng buộc **Liberty/SDC 2.1** |
| `POST` | `/api/v1/litho/high-na-warpage` | So sánh `0.55 NA` EUV mask/EPE crossover & cong vênh reflow ABF vs Glass Core TGV |
| `POST` | `/api/v1/timing/sta-power` | Tính gộp Rent's Rule wirelength, Elmore STA (`WNS/TNS/Fmax`) và CMOS Dynamic+Leakage |

---

## 5. Đồ Họa 3D, 5 Shader GLSL & Chiến Lược 60 FPS Anti-Lag / Graphics & Performance Engineering

### 5.1 Năm Shader GLSL Tùy Biến & Dual Pre-Baked PMREM IBL

- **`SiliconThermalWarpageGLSL`**: Mẫu sống `16x16` RGBA `DataTexture` nội suy song tuyến tính (bilinear) lên bề mặt silicon, tính cong vênh parabol Timoshenko ngay trong vertex shader, vẽ đường đẳng nhiệt và bản đồ sụt áp IR-Drop.
- **`WaferDiffractionGLSL`**: Mô phỏng tán sắc cách tử cầu vồng vật lý trên đĩa 300mm, rãnh cắt `80 um`, vành loại trừ `3 mm` và khe quét scanner EUV.
- **`ClockTreeSpineGLSL`**: Mạng phân phối xung nhịp fractal H-tree 2 cấp với sóng xung Manhattan lan tỏa từ PLL trung tâm.
- **`ColdplateSectionGLSL`**: Mặt cắt vi kênh đồng (skived copper fins) với dòng chảy tản nhiệt đổi màu lạnh -> nóng và hiệu ứng bọt khí sôi hai pha (immersion).
- **`CleanroomChamberGLSL`**: Vòm phòng sạch ISO-1 không đèn nhấp nháy, hòa trộn mượt giữa buồng amber, buồng tối EUV và chế độ hồng ngoại nhiệt.
- **Dual Pre-Baked PMREM (`CleanroomAmberPMREM`, `EuvMetrologyPMREM`):** Nướng sẵn một lần lúc khởi tạo (zero rebuild trong `requestAnimationFrame`), mang lại phản xạ kim loại/silicon chân thực mà không tốn chi phí ray-tracing.

### 5.2 Chiến Lược 60 FPS Hardware GPU & SwiftShader Anti-Lag (Rules 5, 9, 10, 11, 12)

1. **ZERO `THREE.PointLight`:** Toàn bộ cảnh chỉ dùng `1 HemisphereLight` + `2 DirectionalLight` + Pre-baked PMREM IBL; tuyệt đối không dùng `PointLight` gây nghẽn fragment shader trên SwiftShader.
2. **Dual-Tier Auto-Detection (`detectRenderTier`):** Tự động phân biệt GPU phần cứng (`high-gpu`: uncapped 60 FPS, `PCFSoftShadowMap`, dynamic DPR scaling) và CPU rasterizer (`balanced-swiftshader`: điều nhịp `145 ms`, `DPR <= 1.0`, `512px` shadow map, tắt bloom).
3. **Non-Blocking WebGL2 `fenceSync` & Cached Shadows:** Chèn `gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)` để không làm tràn hàng đợi lệnh GPU; `preserveDrawingBuffer: false` và `shadowMap.autoUpdate = false` (chỉ re-bake khi thay đổi bố cục hoặc cutaway).
4. **Zero-Allocation rAF & Modal 0% GPU Pause:** `StageScratchPool` cấp phát 1 lần duy nhất ngoài vòng lặp `rAF`; `clampDeltaTime` giới hạn `dt <= 0.05 s`; `StudioStageRuntime` lắng nghe `visibilitychange`, `IntersectionObserver({ threshold: 0.05 })` và sự kiện tùy biến **`tvt:pause-bg-webgl`** (do `ProjectDocsDrawer` phát ra khi mở) để đưa mức tiêu thụ GPU nền về `0%` khi người dùng đang đọc tài liệu.
5. **Code-Splitting & Anti-Scroll-Trap Hygiene:** `vite.config.ts` chuẩn hóa đường dẫn Windows (`split('\\').join('/')`) và tách gọn các chunk (`react-vendor`, `three-vendor`, `graphics-aaa`, `thermal-solver`, `workbench-deep`, cùng chunk lazy `ProjectDocsDrawer`). CSS tuân thủ Rule 11 (**0 `backdrop-filter: blur`**) và Rule 12 (`overflow-x: clip`, wheel zoom chỉ kích hoạt khi giữ `Ctrl/Meta/Alt`).
6. **Strict OWASP Content-Security-Policy:** `index.html` áp dụng `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'` — không `unsafe-eval`, không CDN/Google Fonts ngoài, không HTML injection, được khóa chặt bằng kiểm thử SAST tự động trong `siliconEngine.test.ts`.
