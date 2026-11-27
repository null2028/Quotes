# Thư viện 7 tấm nền giấy (`TQ15` — mặc định TẮT)

Bộ 7 tấm nền giấy GPT đã lọc qua `TQ15a` / `TQ15b` (cỡ chuẩn `1080×1920`, chỉnh ánh sáng tần thấp `lp σ≈40px` và giữ nguyên thớ giấy `chi_tiet` bằng `scripts/nen-chinh-tam.mjs`).

## Danh sách 7 tấm & tham số tạo

| id | Tấm | Tệp nguồn | Mức chỉnh | Tham số (`scripts/nen-chinh-tam.mjs`) |
| :--- | :--- | :--- | :--- | :--- |
| `g3` | G3 rèm mỏng | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/G3-rem-mong.png` | gốc | không chỉnh (`cp` nguyên bản) |
| `g4` | G4 một vệt | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/G4-mot-vet.png` | gốc | không chỉnh (`cp` nguyên bản) |
| `g5` | G5 chiều muộn | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/G5-chieu-muon.png` | gốc | không chỉnh (`cp` nguyên bản) |
| `h5` | H5 mành thưa | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4/H5-manh-thua.png` | gốc | không chỉnh (`cp` nguyên bản) |
| `g1` | G1 khung cửa | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/G1-khung-cua.png` | mạnh | `--as 0.78 --sm 28` |
| `h1` | H1 góc chạm | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4/H1-goc-cham.png` | nhẹ | `--ah 0.60` |
| `h6` | H6 kính mờ | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4/H6-kinh-mo.png` | nhẹ | `--ah 0.88` |

## Cơ chế xoay vòng & kích hoạt (`TN_NEN_TAM`)

- **Mặc định TẮT** (khi không đặt `TN_NEN_TAM=ts...` hoặc không chọn `paperOverride` trong Studio UI thì `MINIMAL_LIGHT` giữ nguyên `p5`, `strength=0.6`).
- Khi bật `TN_NEN_TAM=ts`:
  - Thứ tự xoay vòng 7 tấm: `g3, g5, h5, g1, h6, h1, g4`.
  - Công thức chọn tất định theo `jobId`: `index = (hashPaperSeed(jobId) >>> 9) % 7`.
  - Lật ngang nhân đôi kiểu: `paperFlipX = (hashPaperSeed(jobId) & 1) === 1` (`scaleX(-1)`).
- Có thể ép cố định 1 tấm bằng `TN_NEN_TAM=ts:<id>` (ví dụ `ts:g5`).
- Khi dùng `ts` / `ts:<id>`: ánh sáng đã nướng sẵn trong tấm nên engine tự ép `paperLight = 'off'` (bỏ qua `TN_NEN_SANG`) và không áp `TN_NEN_MAU`, chữ/mực nhân (`multiply`) lên tấm nền, không đụng sân khấu.
