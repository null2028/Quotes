# TQ46 — Nạp ảnh nền riêng vào ô "Thử nền giấy" (mở rộng thư viện nền sẵn có)

Mở rộng ĐÚNG cơ chế nền thư viện `ts` (dòng #29 `BAN-DO-HE-THONG.md`: `src/theme/paperLibrary.ts`, `PaperTestPanel.tsx`, `renderQueueService.ts`, `public/nen-giay/thu-vien/`). KHÔNG dựng cơ chế nền thứ hai. Không đổi bất cứ pixel nào của Chén không dùng nền riêng.

## Vì sao
Chủ kênh (4/12) muốn chủ động thay ảnh nền: tự nạp một ảnh giấy mình chọn (ví dụ tờ giấy dó trên bàn gỗ có bóng lá) và dùng thử cho Chén. Hiện chỉ chọn được 5 tấm có sẵn (`g3,g5,h6,h1,g4`); thêm tấm mới phải sửa code và chép file tay.

## Phạm vi (chỉ làm đúng các việc dưới)
1. **Kho nền riêng**: thư mục `public/nen-giay/nen-rieng/<id>.png` (id = tên file không dấu, chữ thường, `a-z0-9-`, tối đa 40 ký tự). **Không thêm vào `PAPER_LIBRARY_IDS`** nên vòng xoay 5 tấm `ts` và công thức `(hashPaperSeed(jobId) >>> 9) % 5` KHÔNG đổi; nền riêng chỉ dùng khi chọn tường minh.
2. **Giá trị chọn mới**: `ts:rieng:<id>` trong `PAPER_TEXTURE_VALUES` / `resolveTsLibrarySheet` / `resolvePaperTextureFileTag` (mở rộng hàm có sẵn). Hành vi y như `ts:<id>`: ánh sáng đã nướng sẵn trong ảnh nên `paperLight = 'off'`, không áp `TN_NEN_MAU`, mực `multiply` lên tấm, không đụng sân khấu. **Không lật ngang** (`paperFlipX = false`) cho nền riêng, vì ảnh có lá/hoa cố định một góc. Id không còn trong kho → rơi về xoay vòng `'ts'` kèm log `[nen-giay] ts:rieng:<id> không tìm thấy, dùng xoay vòng` (không crash, giống cách xử lý `ts:h5`).
3. **Nạp ảnh trong Studio** (`PaperTestPanel.tsx`, thêm một mục "Nền riêng" dưới danh sách 5 tấm; không đổi các điều khiển khác):
   - Nút **"Nạp ảnh nền…"** (chọn file) và kéo thả vào mục này. Nhận `png`, `jpg`, `webp`.
   - Ngay sau khi nạp: hiện hàng nút chọn cho từng nền riêng (thumbnail nhỏ + tên) cạnh 5 tấm sẵn có, chọn thì badge "Đang thử nền: Nền riêng → <tên>".
   - API mới gọn: `GET /api/nen-rieng` (danh sách + thông số) và `POST /api/nen-rieng` (nạp). Chỉ nhận kết nối local như các API khác; làm sạch tên file, chặn `..`/đường dẫn, kiểm chữ ký file (magic bytes) chứ không tin đuôi, giới hạn 30MB, không ghi đè id đã có (báo lỗi rõ, hoặc thêm hậu tố `-2`).
4. **Kiểm khi nạp** (chạy trên server, trả về UI):
   - **Chặn cứng chỉ khi**: không đọc được ảnh; hoặc nhỏ hơn **1080×1920**; hoặc tỉ lệ lệch 9:16 quá 1%. Thông báo nói rõ kích thước thực, kích thước cần, nên phóng lên 2160×3840 (gợi ý một dòng).
   - **Chuẩn hoá**: ảnh lớn hơn 1080×1920 vẫn giữ bản gốc trong `nen-rieng/`, render dùng `cover` về 1080×1920 (không bóp méo). Nêu rõ trong báo cáo cách đã làm và thư viện ảnh đã dùng (đang có trong `package.json`, không thêm dependency nặng nếu không cần).
   - **Cảnh báo vàng (không chặn)** theo đo thật trên ảnh quy về 1080×1920, tính tại ba vùng: header `x132–948 y268–320`, sân khấu `x132–948 y342–832`, khối chữ `x80–880 y862–1538`: tương phản mực `#1E1B18` (tệ nhất p1 và trung vị), tương phản chữ phụ `#6B6259` (trung vị), tương phản vật đỏ `#CE472E` (trung vị và p1). Ngưỡng gợi ý cảnh báo: mực p1 < 7, chữ phụ trung vị < 4,5, đỏ trung vị < 2,5. Hiện bảng số này dưới thumbnail để chủ kênh tự quyết bằng mắt; KHÔNG tự sửa ảnh, KHÔNG chặn render vì tương phản. Dùng lại hàm đo tương phản sẵn có (`coverContrastRatio`/hàm luminance trong code), không viết bản thứ hai.
   - **Mực thớ giấy** (`muc/<id>.png`): nếu chọn mực khác `off` mà nền riêng chưa có mặt nạ, dùng lại logic mặt nạ của `scripts/nen-chinh-tam.mjs` (gọi hàm/lệnh có sẵn) để tạo khi nạp; nếu tạo lỗi thì ghi cảnh báo và dùng mực `off` kèm log, không làm hỏng render.
5. **Render & metadata** (`renderQueueService.ts`): `paperOverride.texture = 'ts:rieng:<id>'` đi qua đường `appliedOverride` sẵn có. `metadata.json` ghi `paperTexture: "ts:rieng:<id>"`, `paperSuffix` như TQ43, thêm `paperCustomFile` (tên file nền riêng). Tên file MP4/bìa vẫn `Chén XX - Title.mp4/.png` (TQ43). Nền riêng không đổi bất cứ thứ gì khác (khối chữ `TN_KHOI`, bìa tự xuất TQ41).
6. Chén không đặt nền riêng và 7 Chén cũ `quote-001..007`: không đổi.

## Không làm
Không ghim nền theo từng Chén (xem ĐỀ XUẤT). Không thêm nền riêng vào xoay vòng. Không nút xoá ảnh (nếu cần, ĐỀ XUẤT: chuyển sang `nen-rieng/da-go/`, không xoá thật). Không sửa màu chữ/bảng màu. Không sửa 5 tấm thư viện.

## ĐỀ XUẤT (mặc định TẮT, ghi vào `docs/DE-XUAT.md`)
1. Ghim nền riêng theo từng Chén (lưu vào `data/cups/*.json`), để xuất lại không phụ thuộc lựa chọn chung trong ô Thử nền giấy (hiện lựa chọn này lưu ở `localStorage` và áp cho mọi Chén xuất sau đó cho tới khi đặt lại).
2. Nút gỡ nền riêng (chuyển vào `nen-rieng/da-go/`).
3. Tự nâng sáng vùng bóng khi cảnh báo tương phản (tuyệt đối không bật mặc định).

## Bằng chứng (REPORT-TF.md)
- Dùng ảnh thử do tự tạo (ví dụ phóng tấm `g3` lên 2160×3840), KHÔNG dùng ảnh bản quyền; ảnh thật của chủ kênh sẽ nạp sau bằng giao diện. Dọn ảnh thử khỏi `nen-rieng/` sau khi chụp bằng chứng (hoặc ghi rõ nếu giữ).
- Ảnh giao diện (1440×920): mục "Nền riêng" trống, sau khi nạp (thumbnail + bảng đo), đang chọn (badge).
- Nạp bị chặn: (a) ảnh 900×1600 (nhỏ); (b) ảnh vuông; (c) file không phải ảnh đổi đuôi `.png`; (d) tên chứa `../`; mỗi trường hợp in thông báo thật.
- Nạp ảnh hợp lệ rồi render thật 1 Chén bằng `ts:rieng:<id>`: khung giữa + khung cuối, `metadata.json` (`paperTexture`, `paperCustomFile`, `paperSuffix`), tên file MP4 đúng TQ43, và chứng minh `ts` xoay vòng 5 tấm cho một Chén không chọn nền riêng cho kết quả bit-exact so với `HEAD` trước task (`diffPx = 0`).
- Id không tồn tại: rơi về xoay vòng + log `[nen-giay] ...`.
- `typecheck`, `ui:build`, `qa:ci` xanh; unit test mới cho phân giải `ts:rieng:<id>` và chặn đường dẫn. `git diff --stat` giới hạn trong `src/theme/paperLibrary.ts`, `server/**`, `studio-ui/src/**`, test, docs; mọi thay đổi trong `src/**` chỉ ở `paperLibrary.ts` và chỗ đọc nền tương ứng, cùng bằng chứng bit-exact. Cập nhật `docs/BAN-DO-HE-THONG.md` dòng #29 + `public/nen-giay/thu-vien/README.md` (một dòng nhắc kho `nen-rieng/`) và dòng "Thay đổi hành vi".
