# TQ54 — Bìa kiểu `sach` trên nền `b1` dùng ảnh nền bìa riêng `b1-bia` (viền gỗ đều trong ô 3:4)

Mở rộng ĐÚNG cơ chế bìa `sach` (TQ50: `src/theme/coverLayout.ts`, `src/components/CoverOverlay.tsx`, `server/renderQueueService.ts` `renderCupCoverToFile`; dòng #20 `BAN-DO-HE-THONG.md`) và thư viện nền (`src/theme/paperLibrary.ts`, `public/nen-giay/thu-vien/`). Không dựng cơ chế bìa hay kho nền thứ hai.

## Vì sao
Trên lưới trang cá nhân TikTok, bìa bị cắt 3:4 (y 240–1680): bìa `sach` trên `b1` mất gỗ trên/dưới, tờ giấy gần tràn ô. GPT6c đã thiết kế ảnh nền bìa riêng cùng chất `b1` nhưng tờ giấy "béo" hơn để trong ô 3:4 có viền gỗ ~60px đều bốn phía. Chủ kênh (4/12) chốt **bản A**.

## Nguồn & tham chiếu
- Ảnh đã chốt: `docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-3/bia-b1-A.png` (2160×3840; tờ giấy ≈ x 60–1020, y 300–1620 trên khung 1080×1920). Ghi chú của GPT: `ra-3/ghi-chu.md`.
- Mẫu đích (dựng tay, ghép đúng lớp chữ/cảnh bìa `sach` Chén 21 lên bản A): `docs/tham-chieu/bia-sach/bia-sach-tren-nen-bia-b1-A.png` và so sánh `docs/tham-chieu/bia-sach/bia-gpt6c-so-sanh.png` (cột giữa).

## Làm gì
1. **Tài sản**: lưu `public/nen-giay/thu-vien/bia/b1.png` = bản A thu về **1080×1920** (Lanczos, sRGB, giữ nguyên bản 2160 trong `docs/` làm gốc). Sinh mặt nạ mực `public/nen-giay/thu-vien/bia/muc/b1.png` và `b1-in.png` bằng `scripts/nen-chinh-tam.mjs` (đường sẵn có, cùng tham số `b1`). Ghi lệnh vào báo cáo và `public/nen-giay/thu-vien/README.md`.
2. **Chỉ bìa**: khi xuất bìa `coverStyle='sach'` và nền của Chén là `ts:b1`, **lớp nền giấy của bìa** dùng `thu-vien/bia/b1.png` (và mặt nạ mực tương ứng nếu đang chọn `TN_MUC`) thay cho `thu-vien/b1.png`. Không lật ngang.
3. **Bố cục bìa giữ nguyên** (header y≈566, cửa sổ cảnh x120–960 × y640–985, tên/phụ đề/số chén như TQ50); không co, không dịch. Kiểm mọi chữ/cảnh nằm trong tờ giấy của nền bìa (cách mép giấy ≥ 40px).
4. **Video không đổi**: khung video trên `ts:b1` vẫn dùng `thu-vien/b1.png`. Bìa `nhan`/`lon` và bìa trên nền khác không đổi.
5. Không thêm tấm này vào "Ép tấm" hay vòng xoay; đây là tài sản riêng của bìa.
6. Cập nhật `docs/BAN-DO-HE-THONG.md` #20 (bìa `sach` dùng nền bìa riêng khi có) + dòng "Thay đổi hành vi".

## Bằng chứng (`qa-artifacts-ci/TQ54-nen-bia-b1/`, báo cáo ≤ 10 dòng)
- Bìa `sach` thật (Chén 21, `ts:b1` + `TN_MUC=in`) đặt cạnh mẫu đích; bản cắt 3:4: đo viền gỗ 4 cạnh (px) và khoảng cách nhỏ nhất từ chữ/cảnh tới mép giấy.
- Thêm Chén 20 (tên 2 dòng) và một Chén không câu lật: chữ vẫn trong vùng giấy sạch.
- Xuất thật một video trên `ts:b1`: video dùng `b1.png` (khung video khớp từng pixel với `HEAD`), bìa tự xuất dùng nền bìa mới.
- **Bit-exact**: bìa `nhan` (nền `ts` xoay vòng) và `lon` khớp từng pixel với `HEAD` trước task.
- `typecheck`, `ui:build`, `qa:ci` xanh.
