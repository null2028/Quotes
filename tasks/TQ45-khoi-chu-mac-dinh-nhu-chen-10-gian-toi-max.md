# TQ45 — Khối chữ: mặc định như Chén 10 (trước khi sửa), chỉ giãn khi câu dài, giãn tối đa như hiện tại

Sửa TRÊN cơ chế sẵn có `TN_KHOI` / `computeQuoteBlockPlacement` (`src/theme/palettes.ts`) và `AdaptiveTypography.tsx`. KHÔNG dựng cơ chế thứ hai. Đây là task đổi vị trí khối chữ của Chén mới (có chủ đích), không đổi bất cứ thứ gì khác trong video.

## Vì sao
Chủ kênh (2/12): muốn giữ mức canh như những Chén trước khi sửa, lấy Chén 10 làm chuẩn tham chiếu. Câu vừa khung thì để nguyên như cũ. Chỉ khi câu dài vượt khung mặc định thì khối mới giãn dần, tuỳ mức dài, tới tối đa như hiện tại. Hiện `ngang` (TQ31/TQ32) đặt khối ở tâm 480 nên câu ngắn bị đẩy khỏi vị trí cũ.

## Mốc đo thật (Chén 10, video 14/11, khung 13s, `Chén 10 - Người nhà.mp4`)
- Mép trái chữ/mép khối = **x = 132** (mọi dòng), mép phải dòng dài nhất = 779. Khối nhận định mặc định cũ: `marginLeft 132`, `quoteBlockWidth 732` (x 132..864), chữ rộng tối đa 700 (cũ) tức tối đa 710 với rãnh cọ 22px hiện nay.
- Hiện tại: tối đa `X=[80..880]` (800px, chữ 778px), `ngang` căn tâm 480.

## Làm gì
1. **Khung mặc định = như Chén 10**: khối rộng `W_mac_dinh = 732` (x 132..864), `left = 132`. Câu có `W_khoi = ceil(dòngDàiNhất) + railOffset(22) ≤ 732` thì `left = 132` cố định, KHÔNG căn tâm, KHÔNG phụ thuộc độ ngắn của câu (đúng hành vi cũ của Chén 10).
2. **Giãn tuỳ mức khi câu dài**: khi `W_khoi > 732`, giãn khối liên tục theo đúng mức cần, `W = min(W_khoi, 800)`. Vị trí nội suy tuyến tính giữa hai đầu: `W=732 → left=132` và `W=800 → left=80` (mép phải `left+W` đi từ 864 tới 880, không vượt 880). Công thức đề xuất: `left = round(132 − (W − 732) × 52/68)`. Không nhảy bậc.
3. **Hết giãn mới co chữ**: chỉ khi `W_khoi > 800` mới chạy đường co chữ hiện có (thơ co đều tới sàn `38px`, rồi thụt dòng nối `1em` ở 38px). Không đổi cơ chế co chữ, sàn 38px, bước 1px, 1 dòng/câu thơ. Nghĩa là câu 710–778px chữ rộng giờ được giãn khối thay vì co chữ như hiện tại.
4. **Cấu hình**: thêm giá trị `TN_KHOI=co` (khung co giãn) vào ĐÚNG cơ chế `TN_KHOI` (cùng parser `resolveQuoteBlockAlign`, cùng dòng log `[khoi-chu]`), đặt làm **mặc định**. Giữ nguyên `cu`, `ngang`, `ngang+khe` để chọn lại bằng env khi cần (`ngang` KHÔNG còn là mặc định). Chén 001–007 và Chén không thuộc `CLASSIC_TOP_STAGE` vẫn miễn trừ như hiện nay.
5. Phạm vi vị trí: chỉ trục ngang của khối chữ (`left`, `width`). Không đổi `containerTop`, khe dọc dưới sân khấu, `typographyTop`, tiêu đề, "• TRÀ NGUỘI", bìa, sân khấu, nền, thời gian.
6. Cập nhật `docs/BAN-DO-HE-THONG.md` dòng #19 (khối chữ) và dòng "Thay đổi hành vi".

## Không làm
Không đổi sàn 38px, cỡ chữ gốc 42px, nhịp hiện chữ, font, màu. Không thêm công tắc ngoài `TN_KHOI`. Không sửa Chén đã xuất (video cũ giữ nguyên); nếu cần dựng lại Chén cũ thì chủ kênh tự xuất lại.

## Bằng chứng (REPORT-TF.md)
Dùng khung render thật (Remotion), đo `left`/mép phải bằng pixel (ngưỡng ink như phép đo trên), bảng số kèm ảnh:
- **Chén 10**: sau khi sửa, mép trái chữ = **132**, mép phải dòng dài nhất = 779 (±1px so với video 14/11). Ảnh cạnh ảnh cũ.
- **Một câu ngắn** (≈ 6–10 âm tiết): mép trái vẫn 132 (không dịch về 480).
- **4 câu chạy dọc dải dài** với `W_khoi` lần lượt xấp xỉ 700, 740, 780, 800 (+ một câu `> 800` có co chữ): bảng `W_khoi → left, mép phải, cỡ chữ`; mép phải ≤ 880 mọi trường hợp; `left` tăng/giảm liên tục (không nhảy), `W ≤ 800 → cỡ chữ 42 không co`.
- Chén 21 (đã dùng ở bài kiểm rung chữ): cỡ chữ và độ ổn định `σ` không xấu đi.
- Chén legacy `quote-001..007`: khung cuối khớp từng pixel với `HEAD` trước task.
- `TN_KHOI=ngang` và `TN_KHOI=cu` vẫn cho đúng kết quả cũ (so với commit trước task).
- `typecheck`, `ui:build`, `qa:ci` xanh; unit test mới cho hàm tính `left(W)` (các điểm 700, 732, 766, 800, 900). `git diff --stat` chỉ trong `src/theme/palettes.ts`, `src/components/AdaptiveTypography.tsx`, test, docs. Thay đổi hành vi: mặc định khối chữ của Chén mới chuyển từ căn tâm 480 sang khung mặc định x=132 giãn tới 80..880 khi câu dài.
