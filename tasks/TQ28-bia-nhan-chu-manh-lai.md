# TQ28 — Bìa "nhãn hộp trà": chữ mảnh và nhỏ lại cho thanh nhã (chỉ đổi hằng số)

Chủ kênh (30/11, sau TQ27): hàng "CHÉN XX", "TRÀ NGUỘI" và tiêu đề vẫn **to và đậm, thô**. Cần đủ đọc nhưng thanh nhã hơn. Nguyên nhân chính là **độ đậm** (600/500), chưa phải chỉ cỡ chữ.

Chỉ sửa hằng số trong `COVER_NHAN_LAYOUT` (`src/theme/coverLayout.ts`) và chỗ đọc nó (`CoverOverlay.tsx`). KHÔNG đổi khung, cửa sổ hình, chân nhân vật y=960, nền, nét kẻ y=1300, `coverStyle='lon'`, hay video.

## Đổi gì (giá trị đề xuất; AI đạo diễn không liên quan)
| Phần tử | Trước (TQ27) | Sau (TQ28) |
|---|---|---|
| "CHÉN XX" (Be Vietnam Pro) | 52px, trọng 600, giãn 0.18em | **36px, trọng 400, giãn 0.24em**, tâm y=566 giữ nguyên |
| Tiêu đề 1 dòng (Noto Serif / `TN_CHU_FONT`) | 76px, trọng 500 | **68px, trọng 400**, giãn 0.05em, tâm y=1115 |
| Tiêu đề 2 dòng | 68px, tâm 1075/1155 | **62px, trọng 400**, tâm **1081/1149** (cách dòng 68px) |
| Sàn co chữ | 56px | **50px** (dưới sàn vẫn tràn → cảnh báo vàng như cũ) |
| "• TRÀ NGUỘI" (Be Vietnam Pro) | 28px, trọng 500, giãn 0.36em | **22px, trọng 400, giãn 0.40em**, tâm y=1355; chấm đỏ **10px**, cách chữ 12px (vẫn là vật đỏ duy nhất) |

Màu mực không đổi. Chữ mảnh hơn nên **tương phản phải vẫn ≥ 4.5:1** trên cả 8 bìa (nếu bìa tối Chén 08 tụt, nâng riêng độ đậm bìa đó, không đổi chung).

## Việc cần kiểm trước khi đổi
- Remotion `loadFont` chỉ nạp đúng các trọng đã khai. Kiểm xem **Noto Serif 400 và Be Vietnam Pro 400** đã được nạp trong bản bìa chưa; nếu chưa, thêm vào danh sách trọng nạp (CHỈ cho đường bìa `nhan`, không đổi trọng nạp của video). Đo lại độ rộng chữ vì trọng 400 hẹp hơn 500: bảng `estimateCoverTextWidthPx` phải dùng đúng trọng mới, không để lệch giữa ước lượng và render.
- Đồng bộ mọi nơi dùng hằng số cũ: test `4h7` TQ26/TQ27 trong `qa-gates-ci.mjs`, bảng #20 trong BAN-DO, ghi chú REPORT.

## Bằng chứng (REPORT-TF.md)
- Bit-exact: video Chén 19 và 32 f=600 `diffPx=0`; `coverStyle='lon'` Chén 17 khớp TQ25.
- Xuất lại 8 bìa như TQ27 (Chén 15, 17, 19, 21, 32, 11, 08 và ca 2 dòng "KHỎE TƯNG CÔNG VIỆC"): in cỡ chữ, số dòng, tương phản, cảnh báo.
- Lưới 8 ô 125×167 + phóng 2×, lưu `qa-artifacts-ci/TQ28-bia/`. Thêm **một ảnh so sánh cạnh nhau TQ27 và TQ28** của cùng 2 bìa (Chén 17 và 08) để chủ kênh nhìn.
- Một ảnh phụ (KHÔNG đổi mặc định): biến thể B với "CHÉN XX" và "TRÀ NGUỘI" trọng **300** (nếu font có), cùng 2 bìa, để chủ kênh chọn bằng mắt.
- `typecheck`, `qa:ci` xanh. Thay đổi hành vi: chỉ đổi cỡ và độ đậm chữ bìa `nhan` (cập nhật BAN-DO #20).
