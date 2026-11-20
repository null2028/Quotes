# TQ1 — Xuất THỬ 3 mức chất lượng để so trên TikTok (không đổi cấu hình mặc định)

Agent: Antigravity (A). Đây là THỬ NGHIỆM. Mặc định xuất của Studio giữ NGUYÊN (CRF 19/20, max 5M, buf 10M, preset medium, noise theo theme).

## Vì sao
Chủ kênh thấy video trên TikTok mềm/nhoè hơn bản render (viền chữ, nét nhân vật, nền bệt). Nội dung phẳng + nét mảnh dễ bị TikTok nén lại. Cần số liệu: tăng bitrate nguồn và nhiễu hạt có cải thiện bản đăng không.

## Làm
1. Trong `server/renderQueueService.ts` thêm CHỈ MỘT biến môi trường `TN_EXPORT_PROFILE` (không đặt = hành vi hiện tại, y nguyên từng tham số):
   - `base`: như hiện tại (đối chứng).
   - `hq`: crf 15, encodingMaxRate 12M, encodingBufferSize 24M, x264Preset slow, giữ mọi cờ khác (bt709, High L4.2, gop = fps, aq-mode).
   - `hq-grain`: như `hq` + hạt `noise=c0s=3:c0f=t+u` cho MỌI theme (kể cả nền sáng). Nếu ffmpeg không có filter noise → báo rõ trong REPORT, KHÔNG âm thầm bỏ qua.
2. Render ĐÚNG cùng 1 chén (Chén 21 "Câu dặn", cùng props/seed) 3 lần, mỗi lần 1 profile. Lưu ra `videos/thu-chat-luong/` tên `chen21-base.mp4`, `chen21-hq.mp4`, `chen21-hq-grain.mp4`. Không ghi đè video xuất chính, không cập nhật Airtable, không đổi trạng thái chén.
3. Với mỗi file báo bảng: kích thước MB, bitrate trung bình (ffprobe), profile/level, có áp noise không (đọc `noiseFilterApplied` trong metadata), LUFS (chỉ ghi nhận, không sửa).
4. Cắt 3 khung giống nhau (ví dụ giây 2, 6, 11) từ cả 3 file, ghép cạnh nhau, phóng 100% vùng chữ + vùng nhân vật vào `qa-artifacts-ci/TQ1-*.png`. Tính SSIM/PSNR của hq và hq-grain so với `base` (chỉ để tham khảo; mắt quyết).
5. Cập nhật docs: AGENTS.md mục chuẩn xuất ghi đúng thực tế hiện tại (CRF 19/20 + max 5M + buf 10M, không phải "10 Mbps") và nói "đang thử profile hq (TQ1)". Không đổi giá trị mặc định.

## KHÔNG làm
Đổi mặc định xuất · thêm profile khác · sửa loudness · render lại chén khác · push Airtable.

## Nghiệm thu
3 file + bảng số + ảnh so khung; REPORT có "Thay đổi hành vi: chỉ thêm biến TN_EXPORT_PROFILE, mặc định không đổi"; BAN-DO-HE-THONG sửa dòng cơ chế xuất; typecheck + qa:ci xanh. Chủ kênh sẽ đăng 3 bản ở chế độ "Chỉ mình tôi" để so trên điện thoại rồi mới quyết đổi chuẩn.
