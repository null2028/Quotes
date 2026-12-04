# TQ51 — Thử hồ sơ xuất `hq` (theo khuyến nghị TikTok 60fps) so với `base` để đăng thử

Task THỬ NGHIỆM, KHÔNG đổi mặc định, KHÔNG sửa code (trừ khi `hq` không chạy được: khi đó báo lại, không tự sửa). Dùng cơ chế có sẵn `TN_EXPORT_PROFILE` (`resolveExportProfileConfig`, `server/renderQueueService.ts` ~dòng 331; dòng #29 `BAN-DO-HE-THONG.md`).

## Vì sao
Chủ kênh (4/12) muốn TikTok giữ chất lượng gốc tốt nhất, không quan tâm dung lượng. TikTok luôn nén lại; file càng nhiều dữ liệu thì bản sau nén càng tốt. Khuyến nghị phổ biến cho 1080p 60fps là 10–15 Mbps. Hồ sơ mặc định `base` đang trần **5 Mbps** (CRF 19/20, preset medium) và TQ47 cho thấy nền giấy nhiều thớ chạm trần này. Hồ sơ `hq` có sẵn: CRF 15, max 12M, buf 24M, preset slow.

## Làm gì
1. Chén 21 (`quote-021`), nền `ts:b1`, `TN_MUC=in` (cấu hình đã duyệt ở TQ48/TQ49), xuất **2 bản**, mọi thứ khác giống hệt: `TN_EXPORT_PROFILE=base` và `TN_EXPORT_PROFILE=hq`.
2. **KHÔNG ghi đè** `output/quote-021/`, `videos/`, `videos/bia/`, Airtable, `data/cups/quote-021.json`. Ghi vào `qa-artifacts-ci/TQ51-hq/`, đặt tên rõ: `Chen 21 - base.mp4`, `Chen 21 - hq.mp4` (đây là bản để chủ kênh đăng thử).
3. Với mỗi bản, in bằng `ffprobe`: kích thước, bitrate trung bình và đỉnh (theo từng giây), fps, profile/level H.264, pix_fmt, màu (`bt709` primaries/transfer/matrix), âm thanh (codec, sample rate, bitrate), thời gian render.
4. Đo chất lượng so với nguồn không nén: render cùng Chén thành chuỗi PNG (hoặc dùng bản lossless tạm) rồi tính **SSIM và PSNR** của từng bản `base`/`hq` (toàn khung và riêng vùng khối chữ `x80–880 y862–1538`). Ghi bảng.
5. Mô phỏng TikTok nén lại: nén cả hai bản bằng H.264 ~2,5 Mbps (như TQ48), tính SSIM/PSNR so với nguồn, và crop 100% đặt cạnh nhau (dòng thơ, mặt trời đỏ, mép giấy răng cưa). Mục đích: xem `hq` có giữ hơn sau khi bị nén lại hay không.
6. Kiểm 2 bản đạt giới hạn kỹ thuật: H.264 level 4.2 đủ cho 12 Mbps ở 1080p60 (nếu không, báo lại, không tự đổi).

## Bằng chứng (báo cáo ≤ 10 dòng trong `tasks/REPORT-TF.md`, commit CHỈ file này)
Bảng ffprobe + SSIM/PSNR (trước và sau mô phỏng nén lại) + đường dẫn hai MP4 và ảnh crop. Kết luận ngắn có số. ĐỀ XUẤT (mặc định TẮT): có nên chuyển mặc định sang `hq`, hoặc thêm hồ sơ khác (ví dụ max 15M) nếu số cho thấy còn dư.

## Việc của chủ kênh sau task (để quyết bằng mắt, theo nguyên tắc dự án)
Đăng cả hai MP4 ở chế độ riêng tư ("Chỉ mình tôi"), bật "Upload HD", tắt Data Saver, cùng mạng. Xem trên điện thoại, rồi lưu lại cả hai video từ TikTok gửi điều phối để đo SSIM so với nguồn. Chỉ khi bản TikTok của `hq` tốt hơn rõ mới đổi mặc định (task riêng).
