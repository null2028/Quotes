# TQ32 — Chốt `TN_KHOI=ngang` (tâm x=480) làm MẶC ĐỊNH

Chủ kênh duyệt (30/11) sau khi xem ảnh so sánh TQ31: căn khối chữ **giữa vùng chữ 80–880** thay cho căn dính lề trái. Chỉ chốt `ngang`; `ngang+khe` (khe dọc 110px) vẫn là tuỳ chọn tắt, KHÔNG đổi.

## Đổi gì (đổi mặc định, không thêm cơ chế)
- Khi không đặt `TN_KHOI` (hoặc rỗng, hoặc giá trị lạ) → hành vi = **`ngang`** (thay cho `cu`). Mọi đường dựng đã đọc `TN_KHOI` ở TQ30 (Studio, render, `npm run preview`, `stage-preview`, `qa-gates-ci`) dùng chung hàm chuẩn hoá giá trị, nên chỉ sửa mặc định ở đó.
- **`TN_KHOI=cu`** quay lại đúng hành vi trước TQ30 (bit-exact). `ngang+khe` giữ nguyên.
- Giữ nguyên các miễn trừ: 7 Chén cũ `quote-001..007` và layout khác `CLASSIC_TOP_STAGE` luôn dùng `cu`.
- Bìa (`coverMode`) không đổi.
- Ghi log trạng thái `[khoi-chu]` như hiện có; `metadata.json` ghi `quoteBlockAlign` kể cả khi là mặc định mới `ngang` (để biết video nào dựng theo hành vi nào).

## Bằng chứng (REPORT-TF.md)
- Không đặt `TN_KHOI`: Chén 19 và 32 f=600 khớp `TN_KHOI=ngang` bit-exact (`diffPx=0`), và khác `TN_KHOI=cu` đúng ở vùng chữ (in `diffPx`, ảnh).
- `TN_KHOI=cu`: Chén 19 và 32 f=600 `diffPx=0` so với `TQ24/before-*.png` (đường lui còn nguyên).
- Chén legacy 007 `diffPx=0` ở cả hai chế độ. Bảng 5 Chén `L..R`/tâm khớp TQ31.
- Cập nhật unit test `4h8`, dòng #19 + #29/ghi chú trong BAN-DO (mặc định mới, cách quay lại `TN_KHOI=cu`) và dòng "Thay đổi hành vi" nêu rõ: **video xuất lại từ nay có khối chữ dịch ngang; video đã xuất không đổi**.
- `typecheck`, `qa:ci` xanh.
