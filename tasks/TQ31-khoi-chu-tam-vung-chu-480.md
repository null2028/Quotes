# TQ31 — `TN_KHOI`: tâm khối chữ về giữa vùng chữ (x=480), không theo hình x=540

Chủ kênh (30/11, sau TQ30): căn theo hình x=540 chưa đúng ý. Ý đúng: **khối nằm giữa vùng chữ 80–880 (tâm x=480)**, giữ lề đỏ + căn trái trong khối, **mép trái không nhỏ hơn 80** (điểm giới hạn bên trái). Đây chính là đề xuất #13 trong `docs/DE-XUAT.md`, nay được chọn.

Chỉ đổi hằng số/công thức của `computeQuoteBlockPlacement` (TQ30), không dựng cơ chế mới.

## Đổi gì
- `QUOTE_BLOCK_TARGET_CENTER_X`: **540 → 480** (nên suy ra từ `(QUOTE_SAFE_LEFT + QUOTE_SAFE_RIGHT_X) / 2` thay vì số cứng).
- Công thức giữ dạng `left = clamp(480 − W/2, 80, 880 − W)`. Với `W ≤ 800` thì `480 − W/2 ≤ 880 − W` nên mép phải không bao giờ vượt 880; `W = 800` cho `left = 80`. Bỏ ghi chú "trượt khi W ≥ 680" (không còn điểm gấp khúc), sửa chú thích/BAN-DO #19 cho khớp.
- `TN_KHOI=ngang+khe` (khe dọc 110px) và mặc định `cu` giữ nguyên. Cập nhật `docs/DE-XUAT.md` #13: đánh dấu đã chọn làm TQ31.
- Chén legacy 001..007 và layout khác `CLASSIC_TOP_STAGE` vẫn bỏ qua như TQ30.

## Bằng chứng (REPORT-TF.md)
- Bit-exact khi không đặt `TN_KHOI`: Chén 19 và 32 f=600 `diffPx=0`.
- Bảng 5 Chén (17, 10, 32, 23, 07) với `ngang` mới: in `W`, `L..R`, tâm khối (phải = 480 khi `W < 800`). Ví dụ kỳ vọng Chén 17: `W=528` → `216..744`.
- Ảnh ghép 5 Chén × 2 cột (`cu` / `ngang` mới) + vạch tâm x=480 và x=540, lưu `qa-artifacts-ci/TQ31-khoi/`. Đo: không chữ nào `x < 80` hay `> 880`, không đè hình.
- `typecheck`, `qa:ci` xanh; thay đổi hành vi: chỉ đổi tâm mục tiêu của `TN_KHOI=ngang`/`ngang+khe` (mặc định vẫn tắt).
