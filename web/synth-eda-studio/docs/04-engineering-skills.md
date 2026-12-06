# 04 - Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix

> **Solution Architect & Principal Engineering Capabilities Demonstrated in `synth-chip-silicon`**

---

## 1. Ma Trận Năng Lực Chuyên Sâu / Core Engineering Competency Matrix

Dự án `synth-chip-silicon` không chỉ là ứng dụng minh họa giao diện mà là bằng chứng thực chiến cho **6 nhóm kỹ năng cấp Solution Architect / Principal Engineer**, mỗi kỹ năng đều gắn với mã nguồn và kiểm thử xác minh được trong kho mã nguồn:

### 1.1 Systems & Dual-Runtime Solution Architecture (Kiến Trúc Hệ Thống Đa Runtime)

- **1:1 Cross-Language Parity Engineering:** Thiết kế cùng một mô hình toán lý trong cả **Python 3.12 (`silicon_physics.py`)** và **TypeScript (`siliconEngine.ts`)**, đồng bộ PRNG LCG 32-bit, sai số hội tụ và định dạng xuất EDA (**DEF 5.8**, **Liberty/SDC 2.1**, **OpenAccess 2.2 JSON**), được kiểm chứng chéo qua tệp `tests/golden_vectors.json`.
- **Architecture Decision Records (ADRs):** Chuẩn hóa quyết định kiến trúc theo vòng đời (`ADR-001`, `ADR-002`, `ADR-003`), gắn chặt ràng buộc vật lý (nhiệt, IR-Drop, EM, quang học, warpage) với hiệu quả kinh tế FinOps (`-37.9%` đến `-55.1%` chi phí gói chip, điểm hòa vốn High-NA EUV).
- **Contract-First API Design:** Xây dựng `openapi/openapi.yaml` (OpenAPI 3.1.0) và xác thực đầu vào bằng Pydantic v2 (`ge`/`le`/typed `Literal` enums) trên FastAPI `0.115.12`.

### 1.2 Applied Computational Physics & Numerical Methods (Tính Toán Khoa Học & Mô Phỏng Số)

- **2D PDE Finite-Difference Solver:** Triển khai bộ giải khuếch tán nhiệt 2.5D **Gauss-Seidel SOR (`omega = 1.45`)** trên lưới `16x16` kèm ràng buộc bảo toàn năng lượng `< 1e-3 W` và hỗ trợ tiêm tải nhiệt cục bộ (`+300W Power Virus`).
- **Computational Geometry & Yield Statistics:** Thuật toán xếp die 4 góc chính xác trên hình tròn `300 mm` với 4 pha reticle, mô hình xác suất Stapper Negative Binomial, Murphy và Poisson.
- **Semiconductor Device, Timing & Reliability Modeling:** Rent's Rule (`T = k*N^p`), Elmore distributed RC STA timing (`WNS/TNS/Fmax` 8 endpoint), fixed-point thermal-leakage runaway solver, Black's Equation Arrhenius wearout (`MTTF`), Rayleigh `0.55 NA` EUV diffraction & Timoshenko bi-material plate warpage.

### 1.3 Real-Time 3D Graphics, GLSL Shaders & Procedural Animation (Đồ Họa WebGL2 & GLSL)

- **Bespoke GLSL Shader Authoring:** Tự viết 5 cặp vertex/fragment shader (`SiliconThermalWarpageGLSL`, `WaferDiffractionGLSL`, `ClockTreeSpineGLSL`, `ColdplateSectionGLSL`, `CleanroomChamberGLSL`) đọc trực tiếp `16x16` RGBA `DataTexture` với zero allocation.
- **Procedural PBR & Pre-Baked PMREM IBL:** Xây dựng bộ tạo texture PBR thủ tục (`proceduralPbrFoundry.ts`: Copper PCB, Optical Breadboard, Brushed Metal với `normalStrength <= 0.65`) và 2 môi trường IBL nướng sẵn (`CleanroomAmberPMREM`, `EuvMetrologyPMREM`).
- **Deterministic Living World Choreography:** Tách biệt hoàn toàn state machine & kinematic solver thuần TypeScript (`cleanroomActivityDirector.ts`) khỏi lớp dựng hình 3D (`livingCleanroomActors.ts`), cho phép unit-test toàn bộ 4 pha hoạt động của 5 thực thể 3D mà không cần WebGL context.

### 1.4 Performance Engineering & Cross-Tier Runtime Resilience (Tối Ưu Hiệu Năng 60 FPS)

- **Hardware GPU vs SwiftShader Adaptive Pacing:** Tự động phát hiện renderer (`detectRenderTier`), áp dụng WebGL2 `fenceSync`, `145 ms` SwiftShader cadence, `DPR <= 1.0`, `shadowMap.autoUpdate = false`, `preserveDrawingBuffer: false`, và **0 `PointLight`** để đảm bảo khung hình mượt mà trên cả laptop GPU tích hợp lẫn headless Playwright.
- **Memory & GC Discipline:** Dùng `StageScratchPool` tái sử dụng `Vector3/Matrix4/Quaternion/Raycaster` trong `rAF`, `DisposableRegistry` giải phóng triệt để 100% geometry/material/texture khi unmount, `tvt:pause-bg-webgl` đưa GPU về `0%` khi mở modal tài liệu.
- **Bundle Splitting & UX Anti-Lag Craft:** `React.lazy` + `Suspense` cho sân khấu 3D, Deep Workbench và Docs Reader; Vite Rollup `manualChunks` chuẩn hóa đường dẫn Windows; Rule 11 (`0` backdrop-blur) và Rule 12 (`overflow-x: clip`, modifier-gated wheel zoom) triệt tiêu 100% lỗi khóa cuộn trang.

### 1.5 Application Security (OWASP AppSec) & Automated SAST Guards

- **Strict OWASP CSP:** Thiết lập `default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'` không `unsafe-eval`, không external CDN/font tracking.
- **Zero-XSS Pure-JSX Rendering:** Cả thành phần đọc Markdown (`ProjectDocsDrawer.tsx`) lẫn giao diện EDA đều dùng cây React JSX thuần, không nối chuỗi HTML thô và không `eval`/`Function`.
- **Automated Static Security Gates:** Bộ kiểm thử Vitest tự động quét toàn bộ mã nguồn `.ts/.tsx` qua `import.meta.glob` để chặn pattern nguy hiểm, chặn Unicode UI emoji và kiểm tra cấu hình CSP/CSS trên mỗi lần `npm test`.

### 1.6 Verification Rigor, Testing & DevOps CI/CD

- **Cross-Language Golden Vector Verification:** `73` Pytest tests (Python backend) + `110+` Vitest tests (TypeScript physics, kinematics, motion, docs, SAST/CSP/Rule 5-12 guards) khóa chặt chất lượng tương đương giữa hai ngôn ngữ.
- **Containerization & Automated Pipeline:** `Dockerfile` (`python:3.12-slim` + HTTP `/health` check), `docker-compose.yml`, và GitHub Actions workflow hai nhánh (`backend-tests` + `frontend-build` -> GitHub Pages deploy với `404.html` SPA fallback).
- **Zero-Proxy Visual & Layout QA:** Kiểm nghiệm thực tế bằng headless Chromium Playwright ở cả desktop (`1440x900`) và mobile (`390x844`), xác nhận `0` lỗi console/pageerror và `0px` tràn chiều ngang.

---

## 2. Bảng Đối Chiếu Vai Trò Kỹ Thuật / Role Alignment Summary

| Vị Trí Mục Tiêu / Target Role | Bằng Chứng Trực Tiếp Trong `synth-chip-silicon` / Key Evidence |
| :--- | :--- |
| **Solution Architect / Principal Engineer** | `docs/ADR-001..003`, Dual-runtime Python/TS 1:1 parity, FinOps cost models, OpenAPI 3.1.0 contract |
| **Senior Backend / Python Engineer** | `services/silicon-eda-python/` (FastAPI, Pydantic v2, 8 REST routes, 73 Pytest tests, Docker healthcheck) |
| **Principal Frontend / 3D Graphics Engineer** | `SiliconCleanroomStage3D.tsx`, 5 GLSL shaders, PMREM IBL, `StudioStageRuntime` SwiftShader `fenceSync` |
| **Scientific Computing / EDA Modeling** | 16x16 Gauss-Seidel SOR FEA, 300mm wafer stepping, Rent/Elmore STA, Black's EM, Rayleigh EUV, Timoshenko warpage |
| **AppSec / Performance & Quality Lead** | Strict OWASP CSP, pure-JSX zero-XSS docs parser, automated SAST/Rule 5-12 Vitest gates, Playwright QA |
