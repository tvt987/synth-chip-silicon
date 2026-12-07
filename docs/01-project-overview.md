# 01 - Tổng Quan Dự Án / Project Overview

> **SYNTH-CHIP-SILICON v4.0 // ISO-1 Cleanroom 300mm EUV Wafer, 2.5D CoWoS-L Thermal FEA, BSPDN EM, High-NA EUV Warpage & Elmore STA Studio**
>
> **Author:** Truong Van Tinh (Principal Systems Architect) | **Repository:** `tvt987/synth-chip-silicon`

---

## 1. Tóm Tắt Điều Hành / Executive Summary

### Tiếng Việt (VI)

**SYNTH-CHIP-SILICON** là nền tảng mô phỏng thiết kế vi mạch bán dẫn (Electronic Design Automation - EDA) đa vật lý cấp doanh nghiệp, thiết kế chuyên biệt cho các bộ tăng tốc AI công suất kilowatt (`300W - 1,200W` TDP) sản xuất trên tiến trình `5nm FinFET`, `3nm GAA (N3E)`, `2nm GAA (N2 Nanosheet)` và `A14 (1.4nm)`.

Hệ thống giải quyết đồng thời **6 bức tường vật lý và kinh tế tape-out** của siêu chip AI hiện đại ngay trong một buồng sạch 3D ISO-Class-1 tương tác thời gian thực, đạt **độ tương đương toán học 1:1 (bit-deterministic parity)** giữa dịch vụ backend **Python 3.12 FastAPI (`services/silicon-eda-python/`)** và phiên bản **TypeScript Browser Twin (`web/synth-eda-studio/`)** chạy tức thì không cần khởi động máy chủ (zero cold-start) trên GitHub Pages.

### English (EN)

**SYNTH-CHIP-SILICON** is a multi-physics semiconductor Electronic Design Automation (EDA) studio modeling the complete physical, electrical, lithographic, and FinOps tape-out envelope of kilowatt-class AI accelerators (`300W - 1,200W` compute TDP + `8x HBM4` 16-Hi stacks) across `5nm FinFET`, `3nm GAA (N3E)`, `2nm GAA (N2)`, and `A14 (1.4nm)` foundry nodes.

It combines a real-time **ISO-Class-1 Cleanroom 3D Living World Stage** (Three.js + 5 bespoke GLSL shaders + procedural PBR + 4-phase wafer fab choreography) with a **1:1 deterministic dual-runtime physics core** cross-verified between its **Python 3.12 FastAPI** microservice and **TypeScript / React 18** static browser twin via shared cross-language golden vectors (`tests/golden_vectors.json`).

---

## 2. Bài Toán Thực Tế Trong Ngành Bán Dẫn / Real-World Domain Problem

Các siêu chip huấn luyện và suy luận AI thế hệ mới đối mặt với 6 rào cản kỹ thuật ràng buộc lẫn nhau (coupled physical walls) mà những công cụ mô phỏng đơn lẻ không thể phản ánh trọn vẹn:

1. **Sụp đổ tỷ lệ yield ở trần reticle (`814 mm2` Monolithic Yield Wall):**
   Một die đơn khối `814 mm2` (`25.0 mm x 32.56 mm`) nằm sát giới hạn quang khắc EUV (`858 mm2`), chỉ xếp được `65` die thô trên một tấm wafer `300 mm` (loại trừ viền `3.0 mm`, rãnh cắt `80 um`). Tại mật độ khuyết tật thực tế `D0 = 0.20 defects/cm2` ở tiến trình `3nm GAA`, tỷ lệ yield theo mô hình Stapper Negative Binomial (`alpha = 2.5`) rơi xuống `28.5%`, đẩy chi phí silicon mỗi gói chip vượt `$1,345`.
2. **Mật độ nhiệt kilowatt trên 2.5D CoWoS-L và nhiễu nhiệt HBM4:**
   Đặt `700W - 1,200W` chip tính toán kề cạnh `8` chồng bộ nhớ `HBM4` 16-Hi (`35W/stack = 280W`) và các cầu nối `UCIe 2.0` LSI trên interposer `64 mm x 64 mm` tạo nhiễu nhiệt ngang nghiêm trọng. Khi `Tj_max > 105 C`, chip bị giảm xung khẩn cấp (thermal throttling); khi `HBM4_max > 85 C`, chuẩn JEDEC bắt buộc nhân đôi tần suất làm tươi (`2x tREFI`), làm suy giảm `8.5%` băng thông bộ nhớ khả dụng.
3. **Sụt áp IR-Drop và mòn điện di (Electromigration) ở dòng điện 1,600 A:**
   Cấp `1,200W` tại điện áp lõi `0.75 V` buộc dòng điện `1,600 A` đi xuyên qua 15 lớp kim loại BEOL mặt trước (`FSPDN M1-M15`). Sụt áp IR-Drop vượt ngưỡng đóng timing `5.0% VDD` (`37.5 mV`), đồng thời mật độ dòng `J` tăng cao khiến tuổi thọ mòn điện di theo **Phương trình Black (`MTTF`)** tụt dưới mức tối thiểu `10 năm` của trung tâm dữ liệu.
4. **Bùng nổ số mặt nạ EUV 0.33 NA và cong vênh nhiệt CoWoS-L tại reflow 260 C:**
   Ở tiến trình `2nm` và `A14 (1.4nm)`, máy EUV `0.33 NA` chạm giới hạn nhiễu xạ Rayleigh (`13.09 nm` half-pitch ở `k1 = 0.32`), buộc phải quang khắc đa lớp (`34 -> 46` mặt nạ EUV, chi phí `$285k/mask`). Đồng thời, đế hữu cơ ABF (`CTE 15.5 ppm/C`, gấp `6x` silicon `2.6 ppm/C`) trên gói chip `4.5x - 5.5x` reticle (`100 x 120 mm`) bị cong vênh `181.6 - 258.9 um` trong lò hàn C4 `260 C`, vượt xa ngưỡng **JEDEC `150 um`** và gây lỗi mối hàn lạnh (Cold-Joint / Non-Wet Open).
5. **Suy giảm timing Elmore RC và vòng lặp rò điện nhiệt CMOS:**
   Khi thu nhỏ dây dẫn BEOL (`5nm -> 3nm -> 2nm`), điện trở dây tăng nhanh, làm trễ `Elmore RC` tăng siêu tuyến tính theo chiều dài dây dự báo từ **Định luật Rent**. Nhiệt độ `Tj` và sụt áp IR-Drop làm xấu `WNS / TNS / Fmax`, trong khi dòng rò dưới ngưỡng `I_leak` tăng theo hàm mũ theo `Tj`, tiềm ẩn nguy cơ **thermal runaway** nếu tản nhiệt không đủ.
6. **Rào cản tiếp cận công cụ EDA cấp sản xuất:**
   Các bộ giải FEA/STA truyền thống đòi hỏi cụm máy chủ đắt đỏ và khó chia sẻ trực quan. `SYNTH-CHIP-SILICON` đưa bộ giải tất định 1:1 vào trình duyệt với độ trễ phản hồi tức thì, đồng thời vẫn duy trì dịch vụ FastAPI đóng gói Docker + OpenAPI 3.1.0 cho tích hợp CI/CD.

---

## 3. Mục Tiêu Hệ Thống & Năng Lực Chủ Lực / System Goals & Flagship Capabilities

| Module / Miền Vật Lý | Mô Tả Tiếng Việt (VI) | English Engineering Specification (EN) |
| :--- | :--- | :--- |
| **3D Cleanroom Hero Stage** | Buồng sạch ISO-Class-1 3D trực quan hóa gói chip CoWoS-L, đĩa wafer 300mm, 5 shader GLSL và 4 pha Living World | Interactive Three.js ISO-1 Cleanroom with 5 custom GLSL shaders, dual pre-baked PMREM IBL, 4 camera presets, raycast selection & 0 PointLights |
| **16x16 Thermal FEA** | Bộ giải sai phân hữu hạn Gauss-Seidel SOR (`omega = 1.45`), bảo toàn năng lượng `< 1e-3 W` | 2.5D CoWoS-L `16x16` (`4.0 mm/cell`) nodal diffusion across 80 compute + 48 HBM4 + UCIe cells, Air/Liquid/Immersion cooling & `+300W` Power Virus |
| **300mm Wafer FinOps** | Xếp die 4 góc chính xác trên wafer 300mm, so sánh yield Stapper NB / Murphy / Poisson | Exact 4-corner circular stepping (`R_eff = 147.0 mm`, `80 um` scribe), deterministic 32-bit LCG defect map, `D0` sweep (`0.05 -> 0.45 def/cm2`) |
| **Rent, Elmore STA & CMOS** | Dự báo chiều dài dây BEOL, phân tích slack `WNS/TNS/Fmax` 8 endpoint và vòng lặp rò điện nhiệt | Rent's Rule (`T = k*N^p`), distributed Elmore RC timing with IR/Tj OCV derating, fixed-point `P_dyn + P_leak(Tj)` thermal runaway solver |
| **BSPDN & Black's EM** | So sánh FSPDN vs Intel PowerVia vs TSMC A16 Super Power Rail ở `400A - 1,600A` | Static + dynamic `di/dt` IR-drop (`5.0% VDD` gate), M1/M2 current density `J`, Black's Equation MTTF (`10 yr` gate), Liberty/SDC 2.1 export |
| **High-NA EUV & Warpage** | Quang học Rayleigh `0.55 NA` vs `0.33 NA`, EPE ngẫu nhiên và cong vênh đế ABF vs Glass Core TGV | Rayleigh `CD = k1*lambda/NA`, mask NRE volume crossover, `1/sqrt(dose)` EPE, Timoshenko plate warpage vs `150 um` JEDEC limit |
| **UCIe 2.0 & EDA Export** | Tính băng thông đường bờ `Tbps/mm`, năng lượng `pJ/bit` và xuất tệp chuẩn công nghiệp | `UCIe-S (100um)` / `UCIe-A (25um)` / `UCIe-3D (9um)` + `8x HBM4 (131.07 Tbps)`, DEF 5.8, Liberty/SDC 2.1, OpenAccess 2.2 JSON & A4 PDF |

---

## 4. Thế Giới Sống 3D Buồng Sạch ISO-1 / Wave 21A Context-Authentic Fab Robotics

Khác với mô hình 3D tĩnh thông thường, sân khấu trung tâm (`SiliconCleanroomStage3D.tsx` + `livingCleanroomActors.ts` + `cleanroomActivityDirector.ts`) vận hành một dây chuyền quang khắc - kiểm định buồng sạch tự động hoàn toàn đúng tỷ lệ bán dẫn ISO-1 gồm **5 thực thể robot & quang học được điều phối tất định (deterministic choreography)**:

1. **Articulated 6-DOF EFEM Wafer-Handling Robot (`EfemWaferHandlingRobot6DOF`):** Tay máy phòng sạch 6 bậc tự do vỏ gốm trắng viền vàng anodized với trụ nâng Z-lift, khớp vai/khuỷu/cổ tay cân bằng tự động và càng hút chân không Bernoulli phát sáng xanh lam, nhẹ nhàng nâng và định vị đĩa silicon 300mm tán sắc cầu vồng từ cassette FOUP lên bàn chân không EUV ở pha `01 FOUP Load` và thu gọn an toàn khi chiếu tia EUV.
2. **Motorized Dual-Axis Micro-Probe Metrology Gantry & Sapphire Laser Thermal-IR Scanner (`MicroProbeMetrologyGantry`):** Giàn trượt tuyến tính 2 trục X/Z gắn trên bàn quang học phía Đông với cần ống lồng 2 tầng, 4 kim đo Kelvin mạ vàng hạ bằng bộ truyền động áp điện (piezo) và đầu quang học tinh thể sapphire kết hợp cảm biến nhiệt hồng ngoại dao động trực tiếp trên 4 chiplet (`DIE-NW..SE`) ở pha `03 Metrology QC` và bắn laser phân hạng KGD xanh ngọc/hổ phách ở pha `04 Yield Bin`.
3. **300mm FOUP Wafer Cassette Load-Port (`Foup300mmLoadPort`):** Hộp chứa FOUP tiêu chuẩn 300mm với 6 đĩa wafer đa sắc bên trong, cửa trượt mở đồng bộ, ngàm treo OHT mạ vàng và đèn hiệu đổi màu theo pha (`Amber -> Violet -> Cyan -> Emerald`).
4. **Autonomous Glass Yield & EUV Metrology Kiosk (`YieldEuvTelemetryKiosk`):** Trạm màn hình kính phát sáng tự động `512x320` hiển thị bản đồ yield wafer 300mm, chỉ số `KGD YIELD`, liều lượng `EUV 13.5nm`, độ cong vênh `WARPAGE`, sóng kiểm định và vòng sàn xanh ngọc xác nhận sign-off.
5. **Active Optical Metrology & KGD Laser Binning FX (`CleanroomLithoMetrologyFx`):** Chùm tia quang khắc `13.5 nm EUV` tím-xanh-vàng kèm khe quét reticle, lưới laser `Metrology QC` xanh lam quét từng cột die, khung laser phân hạng KGD xanh ngọc (`BIN-1`) / hổ phách (`BIN-2`) và 3 vòng xanh ngọc `Yield Bin` xác nhận đạt chuẩn tape-out.

---

## 5. Giá Trị Kinh Doanh & Kỹ Thuật / Business & Engineering ROI

| Chỉ Số Định Lượng / Metric | Phương Án Cũ / Baseline | Giải Pháp Tối Ưu / Optimized Architecture | Giá Trị Đạt Được / Verified Gain |
| :--- | :--- | :--- | :--- |
| **300mm Wafer Gross DPW (3nm)** | Monolithic `814 mm2`: `65 DPW` (`77.9%` util) | `4x 205 mm2` Chiplets: `294 DPW` (`88.8%` util) | **+352% gross dies/wafer**, **-37.9% đến -55.1%** chi phí gói chip |
| **1,200W CoWoS-L Peak `Tj_max`** | Monolithic + Immersion: `113.99 C` (Throttle FAIL) | `4x` Chiplets + Immersion: `94.88 C` (`HBM4 79.0 C`) | **-19.1 C đỉnh nhiệt lõi**, vượt cả 2 cổng `105 C` & `85 C` |
| **PDN IR-Drop (`700W - 1,200W`)** | Frontside FSPDN `M1-M15`: `5.48% - 9.39% VDD` (FAIL) | BSPDN Intel PowerVia / TSMC SPR: `1.93% - 3.31% VDD` | **-64.8% đến -68.6% IR-Drop**, giải phóng `+18% - 22%` tầng M1/M2 |
| **Electromigration Reliability** | FSPDN @ `700W, 98 C`: `6.33 yr` (`< 10 yr` FAIL) | PowerVia / SPR @ `1,200W, 94.9 C`: `16.79 / 28.02 yr` | **2.6x - 4.4x** trên ngưỡng chuẩn độ tin cậy 10 năm datacenter |
| **High-NA EUV (`0.55 NA`) Masks** | Low-NA `0.33 NA` multi-patterning (`25 -> 46` masks) | High-NA `0.55 NA` single-expose (`17 -> 27` masks) | **-32.0% đến -41.3% số mặt nạ**, tiết kiệm tới **$5.42M NRE** (A14) |
| **5.5x Reticle Reflow Warpage** | Organic CoWoS-L ABF (`100x120 mm`): `258.89 um` (FAIL) | Glass Core TGV (`E = 72 GPa`, `CTE 5.8`): `46.27 um` | **-82.13% cong vênh**, biên an toàn **> 3.2x** dưới ngưỡng `150 um` JEDEC |
