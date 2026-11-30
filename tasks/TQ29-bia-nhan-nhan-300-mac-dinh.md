# TQ29 — Bìa "nhãn hộp trà": chốt biến thể B (trọng 300) làm mặc định cho "CHÉN XX" và "TRÀ NGUỘI"

Chủ kênh (30/11) chọn **biến thể B** của TQ28: "CHÉN XX" và "• TRÀ NGUỘI" trọng **300**. Tiêu đề giữ 400 (68px một dòng, 62px hai dòng). Cỡ chữ, giãn chữ, vị trí không đổi.

Chỉ đổi mặc định, dùng đúng cơ chế TQ28 đã có (`coverLabelWeight`). KHÔNG dựng cơ chế mới, KHÔNG đổi khung, hình, nền, tiêu đề, `coverStyle='lon'`, hay video.

## Đổi gì
- `COVER_NHAN_LAYOUT.cupLabel.fontWeight` và `.brand.fontWeight`: **400 → 300**. `coverLabelWeight` vẫn là ghi đè tùy chọn (300 | 400); khi không truyền thì dùng 300 từ hằng số.
- `CoverOverlay` nạp Be Vietnam Pro trọng 300 mặc định cho đường `nhan` (đã làm được ở TQ28 cho biến thể B; chỉ đổi điều kiện mặc định). Đường `lon` và video thường không nạp thêm gì.
- `weightFactor` trong `estimateCoverTextWidthPx`: kiểm lại đúng cho trọng 300 (không dùng hệ số của 400 nếu độ rộng khác). Hai hàng này ngắn, chỉ cần không tràn khung.
- Đồng bộ test `4h7` trong `qa-gates-ci.mjs`, dòng #20 + "Thay đổi hành vi" trong BAN-DO (ghi: nhãn và tên kênh trọng 300 mặc định).

## Bằng chứng (REPORT-TF.md)
- Bit-exact: video Chén 19 và 32 f=600 `diffPx=0`; `coverStyle='lon'` Chén 17 khớp TQ25.
- Xuất lại 8 bìa như TQ28: in trọng chữ từng phần tử, tương phản (≥ 4.5:1, đặc biệt Chén 08 nền tối), cảnh báo.
- Lưới 8 ô 125×167 + phóng 2×, lưu `qa-artifacts-ci/TQ29-bia/`. Mắt kiểm: "CHÉN XX" và "TRÀ NGUỘI" vẫn đọc được ở ô 125px.
- `typecheck`, `qa:ci` xanh.
