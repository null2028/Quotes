# TQ27 — Bìa "nhãn hộp trà": thu nhỏ tiêu đề cho tinh tế (chỉ đổi hằng số)

Chủ kênh (30/11): tiêu đề bìa đang quá to, thô; chỉ cần người lướt đọc được. So sánh mắt trên lưới 125px và 250px: chọn **76px / trọng 500** (cỡ nhỏ nhất vẫn rõ ở 125px; 64px là sàn mỏng).

Chỉ sửa hằng số trong `COVER_NHAN_LAYOUT` (`src/theme/coverLayout.ts`) và những chỗ đọc nó. KHÔNG đổi khung, hàng "CHÉN XX", "TRÀ NGUỘI", cửa sổ hình, chân nhân vật y=960, nền, hay video.

## Đổi gì
- Tiêu đề 1 dòng: **104px → 76px**, vẫn Noto Serif trọng **500**, giãn chữ 0.04em, tâm y=1115. Một dòng nếu vừa 800px.
- Tiêu đề 2 dòng: **92px → 68px**, hai dòng cân, giữ khối cân quanh y=1115: tâm y = **1075 và 1155** (cách dòng 80px).
- Sàn co chữ: **80px → 56px** (dưới sàn mà vẫn tràn → cảnh báo vàng như cũ).
- Đồng bộ mọi nơi dùng hằng số cũ: test TQ26 `4h7` trong `qa-gates-ci.mjs`, bảng trong BAN-DO #20 (cập nhật số), ghi chú REPORT.
- Giữ `coverStyle='lon'` y nguyên (không đụng).

## Bằng chứng (REPORT-TF.md)
- Bit-exact: video Chén 19 và 32 f=600 `diffPx=0`; `coverStyle='lon'` Chén 17/32 sha256 khớp TQ25.
- Xuất lại 8 bìa như TQ26 (Chén 15, 17, 19, 21, 32, 11, 08 và ca 2 dòng "KHỎE TƯNG CÔNG VIỆC"): in cỡ chữ, số dòng, tương phản (phải ≥ 4.5:1), cảnh báo.
- Lưới 8 ô 125×167 + phóng 2× + lớp phủ vùng cắt 3:4 và 1:1, lưu `qa-artifacts-ci/TQ27-bia/`. Đo: tiêu đề không chạm nét kẻ y=1300 hay cửa sổ hình (y≤985).
- `typecheck`, `qa:ci` xanh. Thay đổi hành vi: chỉ đổi cỡ chữ tiêu đề bìa `nhan` (đã cập nhật BAN-DO #20).
