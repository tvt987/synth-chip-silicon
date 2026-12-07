# 02 - Hướng Dẫn Sử Dụng / User Guide

> **Interactive Walkthrough: ISO-1 Cleanroom 3D Cockpit, Wave 18 Living World Sequence, CoWoS-L Thermal FEA, Elmore STA & 5 Deep EDA Workbenches**

---

## 1. Bố Cục Buồng Lái EDA / Cockpit Layout Overview

Giao diện `SYNTH-CHIP-SILICON v4.0` được tổ chức thành 4 vùng chức năng liên kết thời gian thực (live reactive state):

1. **ISO-1 Cleanroom Top Bar (Thanh điều khiển trên cùng):**
   - Hiển thị 5 chỉ số KPI sống: `Tj Max (C)`, `HBM4 Max (C)`, `WNS (ps)`, `IR-Drop (%)`, và `4x FINOPS` (`-%` tiết kiệm chi phí chiplet).
   - Huy hiệu đánh giá `SIGNOFF PASS` / `HBM 2x WARN` / `THERMAL FAIL`, nút mở tài liệu **`Docs & Tech`**, bảng phím tắt `Shortcuts (?)`, và bộ chuyển song ngữ `EN / VI`.
2. **Left Silicon Package Tree Rail (Thanh trái - có thể thu gọn):**
   - Chọn kiến trúc floorplan (`4x 205mm2`, `2x 410mm2`, `Mono 814mm2`) kèm số `DPW` trực tiếp.
   - Chọn tiến trình foundry (`5nm`, `3nm`, `2nm`).
   - Cây linh kiện 3D (`DIE-NW/NE/SW/SE`, `UCIE-LSI-N`, `HBM4_W1`, `300mm Wafer`) và phím chuyển nhanh tới 5 phòng thí nghiệm chuyên sâu bên dưới.
3. **Center Interactive 3D Cleanroom Viewport (Sân khấu 3D trung tâm):**
   - Chiếm `> 63%` chiều rộng khung hình desktop, tích hợp thanh điều khiển camera/chế độ phía trên, thẻ callout chiếu 3D động, thanh **Wave 18 Cleanroom Fab Living Sequence** và dải màu nhiệt `35 C -> 120 C+` ở đáy.
4. **Right Hardware Inspector & Live Control Rail (Thanh phải - có thể thu gọn):**
   - Thẻ telemetry của linh kiện đang chọn (`Peak Tj`, `HBM4 Max`, `IR-Drop`, `EM MTTF`, `Elmore RC`, `CMOS Power`).
   - Công tắc **`Power Virus (+300W)`** và **`Coldplate Cutaway`**, thanh trượt `Compute TDP (300W - 1200W)`, chế độ tản nhiệt (`Air`, `Liquid`, `Immersion`), xung nhịp `Clock (1.8 - 5.2 GHz)` & điện áp `VDD (0.65 / 0.75 / 0.85 V)`, cùng 3 kịch bản 1-click.

---

## 2. Điều Khiển Sân Khấu 3D & Camera / 3D Stage Controls & Camera Presets

### 2.1 Camera Presets & Navigation (Góc máy & Điều hướng)

| Điều Khiển / Control | Chức Năng & Hành Vi / Behavior |
| :--- | :--- |
| **`CoWoS Iso`** (`cam-cowos_iso`) | Góc nhìn 3/4 toàn cảnh buồng sạch ISO-1: gói chip CoWoS-L, wafer 300mm, Robot EFEM 6 bậc, Cassette FOUP, Giàn Kim Đo Metrology 2 trục và Trạm Kính Telemetry. |
| **`Die Top`** (`cam-die_top`) | Góc chiếu thẳng đứng từ trên xuống để soi bố cục chiplet, cầu UCIe và trường nhiệt `16x16`. |
| **`Coldplate Cutaway`** (`cam-coldplate_cutaway`) | Xoay góc cận cảnh bên hông và tự động bật mặt cắt vi kênh chất lỏng (`ColdplateSectionGLSL`) để quan sát dòng chảy làm mát. |
| **`Interposer Side`** (`cam-interposer_side`) | Góc ngang thấp để quan sát độ cong vênh nhiệt (Timoshenko parabolic dome warpage) và các lớp đế silicon/interposer. |
| **Pointer Orbit Drag** | Giữ chuột trái và kéo trên sân khấu 3D để xoay quỹ đạo camera quanh gói chip. |
| **Modifier-Gated Zoom** | Giữ **`Ctrl` / `Cmd` / `Alt` + Lăn chuột** (hoặc bấm nút **`+` / `-`**) để phóng to/thu nhỏ; lăn chuột thường luôn cuộn trang mượt mà (Rule 12 anti-scroll-trap). |
| **Direct Raycast Selection** | Click trực tiếp vào từng chiplet, chồng `HBM4`, cầu `UCIe` hoặc đĩa `300mm Wafer` để hiển thị thẻ callout 3D và đồng bộ thanh Inspector phải. |

### 2.2 Inspection Modes & Chaos Tools (Chế độ soi & Công cụ thử nghiệm)

- **`Floorplan` (`mode-floorplan`):** Hiển thị bề mặt gương silicon, mạng phân phối xung nhịp H-tree (`ClockTreeSpineGLSL`) và ánh sáng buồng sạch amber (`CleanroomAmberPMREM`).
- **`EUV Litho` (`mode-euv_litho`):** Chuyển sang buồng tối quang học actinic (`EuvMetrologyPMREM`), tự động kích hoạt pha **`02 EUV 13.5nm`** để trình diễn chùm tia quang khắc tím-xanh-vàng quét qua lưới die.
- **`Thermal IR` (`mode-thermal_ir`):** Bật lớp phủ nhiệt hóa hồng ngoại từ lưới `16x16` Gauss-Seidel SOR kèm đường đẳng nhiệt (isotherm contours) và bản đồ sụt áp IR-Drop.
- **`Coldplate Cutaway` (`toggle-coldplate`):** Bật/tắt mặt cắt luồng chất lỏng tản nhiệt (`Liquid Coldplate` vs `Two-Phase Immersion` có bọt khí sôi).
- **`+300W Power Virus` (`toggle-virus`):** Tiêm xung nhiệt cục bộ `+300W` thẳng vào die đang chọn (ví dụ `CHIPLET-NW`), tự động bật `Thermal IR` để kiểm chứng phản ứng `Tj_max > 105 C` và cảnh báo `THERMAL FAIL`.

---

## 3. Chu Trình Robot Buồng Sạch Tự Động / Wave 21A Cleanroom Fab Sequence

Thanh **Cleanroom Fab Living Sequence** ở đáy màn hình 3D cho phép quan sát tự động (chu kỳ `28.9s`, điều khiển qua nút `Auto Cycle`) hoặc khóa thủ công vào từng pha:

| Pha / Phase | Thời Lượng | Màu Pha | Hoạt Động Của 5 Thực Thể Robot 3D / Automated Fab Choreography |
| :--- | :---: | :--- | :--- |
| **`01 FOUP Load`** (`foup_load`) | `7.5 s` | Amber `#f59e0b` | Cửa kính FOUP trượt mở; **6-DOF EFEM Wafer Robot** vỏ gốm trắng viền vàng anodized vươn tay máy bật càng chân không xanh lam đưa đĩa silicon 300mm tán sắc cầu vồng lên bàn EUV; **Dual-Axis Metrology Gantry** đỗ chờ an toàn ở biên Đông. |
| **`02 EUV 13.5nm`** (`euv_expose`) | `7.0 s` | Violet `#a78bfa` | **EFEM Wafer Robot** và **Metrology Gantry** thu gọn hoàn toàn về vị trí chờ; chùm tia **13.5nm EUV Exposure** (nón quang học tím + trục xanh lam + khe reticle) quét xuyên lưới chiplet; trạm telemetry và đèn beacon chuyển sang tím actinic. |
| **`03 Metrology QC`** (`metrology_qc`) | `7.2 s` | Cyan `#38bdf8` | **Dual-Axis Micro-Probe Metrology Gantry** vươn cần ống lồng 2 tầng quét trực tiếp qua 4 chiplet (`DIE-NW..SE`), hạ 4 kim đo vàng Kelvin chạm pad kiểm định đồng thời dao động đầu **Sapphire Thermal-IR Scanner** cùng lưới laser **Metrology QC** xanh lam. |
| **`04 Yield Bin`** (`yield_bin`) | `7.2 s` | Emerald `#34d399` | Đầu quang học sapphire quét qua 4 chiplet bắn dấu laser phân hạng KGD xanh ngọc (`BIN-1`) & hổ phách (`BIN-2`) lên từng die, kích hoạt 3 vòng xanh ngọc đồng tâm **Yield Bin** cùng vòng sàn trạm telemetry xác nhận `BIN-1 / BIN-2 KGD`. |

---

## 4. Quy Trình Thực Hành Từng Bước / Step-by-Step Engineering Workflows

### Workflow 1: CoWoS-L Thermal FEA & Power Virus Survival

1. Tại thanh phải (`Quick Scenarios`), bấm **`1200W Immersion Pass`**: hệ thống chọn `4x 205mm2`, `1,200W` TDP và `Two-Phase Immersion (0.038 C/W)`. Quan sát `Tj Max = 94.9 C` (`< 105 C`) và `HBM4 Max = 79.0 C` (`< 85 C`) -> huy hiệu **`SIGNOFF PASS`**.
2. Bấm **`Mono 1200W Throttle`**: chuyển sang `Mono 814mm2` ở cùng `1,200W` và `Immersion`. Mật độ nhiệt dồn vào tâm die đẩy `Tj Max` lên `114.0 C` -> **`THERMAL FAIL`**, chứng minh lợi thế tản nhiệt của kiến trúc 4 chiplet phân tán.
3. Quay lại `4x 205mm2` (`700W`, `Liquid`), bấm **`Inject +300W Power Virus`** để mô phỏng đột biến tải cục bộ trên die đang chọn và kiểm tra biên nhiệt.

### Workflow 2: Rent's Rule, Elmore STA & CMOS Thermal-Leakage Lab

1. Cuộn xuống khu vực **Deep EDA Engineering Workbench** (hoặc bấm phím **`1`**) để mở module **STA & Thermal**.
2. Kéo thanh trượt **Clock Frequency (`1.8 - 5.2 GHz`)**, **Rent Exponent `p` (`0.40 - 0.85`)** và **Activity Factor `alpha` (`0.05 - 1.0`)**.
3. Đối chiếu `Avg Wirelength (um)`, `Total BEOL (km)`, **`Elmore RC Delay (ps)`**, **`WNS / TNS (ps)`** trên 8 endpoint, **`Fmax (GHz)`**, và kiểm tra xem `CMOS Dynamic + Subthreshold Leakage` có kích hoạt cảnh báo **Thermal Runaway** khi chuyển sang tản nhiệt `Air (0.22 C/W)` hay không.

### Workflow 3: 300mm Wafer Yield FinOps & Disaggregation

1. Bấm phím **`2`** (hoặc chọn `Open Wafer FinOps`) để mở module **300mm Wafer FinOps**.
2. Chuyển đổi tiến trình **`5nm / 3nm / 2nm`** và kéo thanh **`Defect Density D0 (0.05 - 0.45 def/cm2)`**.
3. Bấm **`Cycle Wafer Seed`** để xoay qua 3 hạt giống LCG tất định (`42031337`, `88104219`, `13379001`), so sánh trực tiếp bản đồ die lỗi (clustered defects) và biểu đồ tiết kiệm `35% - 55%` chi phí/gói chip giữa `4x 205mm2` (`294 DPW`) và `Mono 814mm2` (`65 DPW`).

### Workflow 4: BSPDN IR-Drop & Black's Equation EM Sign-Off

1. Bấm phím **`3`** để mở module **BSPDN & EM**.
2. Thử lần lượt 3 preset 1-click:
   - **`FSPDN Fail`**: `700W (933 A)`, `98 C`, mặt trước `M1-M15` -> `IR-Drop = 5.48% VDD` (`> 5%` FAIL) & `EM MTTF = 6.33 yr` (`< 10 yr` FAIL).
   - **`PowerVia Pass`**: `1,200W (1,600 A)`, `Intel PowerVia` + `Immersion (94.9 C)` -> `IR-Drop = 3.31% VDD` & `EM MTTF = 16.79 yr` (`POWER_SIGNOFF_PASS`).
   - **`EM Thermal Stress`**: Bật chế độ `Manual Tj = 125 C` & `di/dt = 1.25x` để quan sát tác động hàm mũ Arrhenius lên tuổi thọ EM.
3. Bấm **`Export Liberty JSON`** hoặc **`Export SDC 2.1`** để tải tệp ràng buộc timing OCV.

### Workflow 5: High-NA EUV (`0.55 NA`), CoWoS Warpage & EDA Artifact Export

1. Bấm phím **`4`** (**High-NA & Warpage**): thử **`A14 Organic Fail`** (`5.5x` reticle `100x120 mm`, `260 C` reflow -> `258.9 um > 150 um JEDEC` FAIL) rồi chuyển sang **`A14 Glass Core Pass`** (`Glass Core TGV` giảm cong vênh `82.1%` xuống `46.3 um` -> `TAPEOUT_READY`).
2. Bấm phím **`5`** (**UCIe & DEF 5.8**): so sánh `UCIe-S (100um)`, `UCIe-A CoWoS-L (25um)` và `UCIe-3D SoIC-X (9um)`, đồng thời xuất tệp **DEF 5.8**, **OpenAccess 2.2 JSON (`.oa.json`)**, hoặc in báo cáo **A4 PDF**.

---

## 5. Bảng Phím Tắt / Keyboard Shortcuts

| Phím / Key | Chức Năng / Action |
| :--- | :--- |
| **`1` - `5`** | Chuyển nhanh giữa 5 module Deep EDA Lab (`STA/Thermal`, `Wafer FinOps`, `BSPDN/EM`, `High-NA/Warpage`, `UCIe/DEF`). |
| **`Space`** | Tạm dừng / Tiếp tục vòng lặp mô phỏng 3D (`Play / Pause`, đưa GPU về `0%` khi dừng). |
| **`R`** | Đưa camera 3D về góc chuẩn `CoWoS Iso`. |
| **`L`** | Chuyển đổi nhanh ngôn ngữ giao diện `EN <-> VI`. |
| **`?`** | Mở / Đóng bảng hướng dẫn phím tắt nhanh. |
| **`Escape`** | Đóng hộp thoại Phím tắt hoặc khung đọc Tài liệu (`ProjectDocsDrawer`). |
