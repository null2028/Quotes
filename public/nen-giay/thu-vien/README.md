# Thư viện tấm nền giấy (`TQ15` · `TQ21` · `TQ35` · `TQ49`)

Bộ 5 tấm nền giấy xoay vòng chính thức + 1 tấm chỉ-ép `b1` (cỡ chuẩn `1080×1920`, giữ sRGB; các tấm xoay vòng chỉnh ánh sáng tần thấp `lp σ≈40px` và giữ nguyên thớ giấy `chi_tiet` bằng `scripts/nen-chinh-tam.mjs`). Ngày 02/12 (`TQ35`), 2 tấm `h5` và `g1` đã được loại khỏi xoay vòng và chuyển sang `public/nen-giay/thu-vien-loai/`.

## Danh sách 5 tấm xoay vòng + tấm chỉ-ép (`b1`) & tham số tạo

| id | Tấm | Tệp nguồn | Chế độ | Mức chỉnh / Tham số tạo |
| :--- | :--- | :--- | :--- | :--- |
| `g3` | G3 rèm mỏng | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/G3-rem-mong.png` | xoay vòng · lật | gốc (`cp` nguyên bản) |
| `g4` | G4 một vệt | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/G4-mot-vet.png` | xoay vòng · lật | gốc (`cp` nguyên bản) |
| `g5` | G5 chiều muộn | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/G5-chieu-muon.png` | xoay vòng · lật | gốc (`cp` nguyên bản) |
| `h1` | H1 góc chạm | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4/H1-goc-cham.png` | xoay vòng · lật | nhẹ (`--ah 0.60`) |
| `h6` | H6 kính mờ | `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4/H6-kinh-mo.png` | xoay vòng · lật | nhẹ (`--ah 0.88`) |
| `b1` | B1 giấy trên bàn gỗ (thay 06/12: tờ giấy mép xơ chốt với GPT ngày 05/12; bản trước lấy từ `b-manh.png`, xem lịch sử git) | `public/nen-giay/nen-rieng/nen-giay-thu-mep-2160x3840.png` (`2160×3840`, md5 `8df9cabde7b3b88a99a2b33d0e181c0a`) | **chỉ ép, không xoay vòng, không lật (`flipX=false`)** | thu nhỏ `1080×1920` Lanczos giữ sRGB không crop (`ffmpeg -i nen-giay-thu-mep-2160x3840.png -vf scale=1080:1920:flags=lanczos -pix_fmt rgb24 b1.png`); mặt nạ `muc/b1.png` + `muc/b1-in.png` qua `scripts/nen-chinh-tam.mjs --muc-one` |
| `bia/b1` | Nền bìa riêng B1 (`TQ54`) | `docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-3/bia-b1-A.png` (`2160×3840`) | **chỉ dùng cho bìa `coverStyle='sach'` trên `ts:b1`, không vào Ép tấm / xoay vòng, không lật** | thu nhỏ `1080×1920` Lanczos giữ sRGB không crop (`ffmpeg -i docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-3/bia-b1-A.png -vf scale=1080:1920:flags=lanczos -pix_fmt rgb24 public/nen-giay/thu-vien/bia/b1.png`); mặt nạ `bia/muc/b1.png` + `bia/muc/b1-in.png` qua `scripts/nen-chinh-tam.mjs --muc-one` |

## Tấm đã loại (cất tại `public/nen-giay/thu-vien-loai/`, KHÔNG xoá)

| id | Tấm | Ngày loại | Lý do loại & tương thích ngược (`TQ35`) |
| :--- | :--- | :--- | :--- |
| `h5` | H5 mành thưa | `02/12` (`TQ35`) | Vân dọc mạnh làm rối chữ & tranh; chuyển `h5.png` và `muc/h5.png` sang `public/nen-giay/thu-vien-loai/` để phòng hồi phục. `ts:h5` rơi về xoay vòng `'ts'` kèm log `[nen-giay]`. |
| `g1` | G1 khung cửa | `02/12` (`TQ35`) | Vệt khung hình học quá rõ, áp đảo bố cục tối giản; chuyển `g1.png` và `muc/g1.png` sang `public/nen-giay/thu-vien-loai/` để phòng hồi phục. `ts:g1` rơi về xoay vòng `'ts'` kèm log `[nen-giay]`. |

## Cơ chế xoay vòng & kích hoạt (`TN_NEN_TAM`)

- **Mặc định từ TQ21 (30/11)**: `MINIMAL_LIGHT` (trừ 7 Chén cũ đã đăng `quote-001..007` giữ `p5`) mặc định dùng `TN_NEN_TAM=ts` (đặt `TN_NEN_TAM=p5` hoặc `TN_NEN=cu` để quay lại nền cũ).
- Khi bật `TN_NEN_TAM=ts`:
  - Thứ tự xoay vòng 5 tấm: `g3, g5, h6, h1, g4`.
  - Công thức chọn tất định theo `jobId`: `index = (hashPaperSeed(jobId) >>> 9) % 5`.
  - Lật ngang nhân đôi kiểu: `paperFlipX = (hashPaperSeed(jobId) & 1) === 1` (`scaleX(-1)`).
- Có thể ép cố định 1 tấm bằng `TN_NEN_TAM=ts:<id>` (ví dụ `ts:g5`). Nếu truyền `ts:h5` hoặc `ts:g1`, engine tự rơi về xoay vòng `'ts'` và in `[nen-giay] ts:<id> đã bị loại (TQ35), dùng xoay vòng`.
- Khi dùng `ts` / `ts:<id>`: ánh sáng đã nướng sẵn trong tấm nên engine tự ép `paperLight = 'off'` (bỏ qua `TN_NEN_SANG`) và không áp `TN_NEN_MAU`, chữ/mực nhân (`multiply`) lên tấm nền, không đụng sân khấu.
- **Kho nền riêng (`TQ46`)**: ảnh người dùng tự nạp qua ô "Thử nền giấy" nằm riêng tại `public/nen-giay/nen-rieng/<id>.png` (chọn tường minh bằng `ts:rieng:<id>`, không lật ngang `flipX = false`, mặt nạ mực tại `public/nen-giay/nen-rieng/muc/<id>.png`), **không** đưa vào 5 tấm xoay vòng của `PAPER_LIBRARY_IDS`.
