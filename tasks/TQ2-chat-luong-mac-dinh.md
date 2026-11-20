# TQ2 — Đưa mức xuất `hq` thành mặc định + dọn bộ lọc hạt chết + thử hạt trong engine

Agent: Antigravity (A). Chủ kênh ĐÃ QUYẾT (18:20): làm cả hai việc — nguồn video quá nghèo thông tin (≈1,0 Mbps) và hạt.

## Phát hiện của điều phối (đọc trước khi làm)
- Engine ĐÃ có lớp hạt riêng: `src/components/MinimalistBackground.tsx` (SVG `feTurbulence`, độ mờ `palette.grainOpacity` ≈ 0.055–0.064, dịch chuyển theo khung hình).
- Bộ lọc hạt của ffmpeg (`noise=...` trong `renderQueueService.ts`) KHÔNG BAO GIỜ chạy (binary Remotion không có filter `noise`) và là cơ chế THỨ HAI trùng việc (AGENTS luật 1). Không cài ffmpeg khác, không thêm cơ chế hạt thứ ba.
- TQ1: `base` ≈ 1,0 Mbps video, `hq` ≈ 4,1 Mbps (SSIM 0.991 so với base).

## Làm
1. Mặc định xuất = hồ sơ `hq` (CRF 15, max 12M, buf 24M, preset slow, giữ nguyên bt709, High L4.2, gop = fps, aq-mode). `TN_EXPORT_PROFILE=base` vẫn có để quay về cũ. Đo và báo thời gian render trước/sau (slow chậm hơn bao nhiêu), dung lượng trung bình.
2. XOÁ nhánh `noise=...` ffmpeg đã chết (cùng `checkFfmpegSupportsNoiseFilter`, `noiseFilterApplied`, `noiseFilterWarning`) và hồ sơ `hq-grain`; dọn AGENTS.md + BAN-DO-HE-THONG (#29 và mục chuẩn xuất) cho đúng thực tế: "hạt do engine vẽ (feTurbulence), không dùng ffmpeg noise".
3. Thử hạt trong engine, mặc định KHÔNG đổi: thêm biến `TN_GRAIN_BOOST` (số nhân cho `palette.grainOpacity`, mặc định 1). KHÔNG đổi giá trị trong `palettes.ts`.
4. Render Chén 21 (cùng props/seed) ra `videos/thu-chat-luong/`: `chen21-hq-grain1.0.mp4` và `chen21-hq-grain1.6.mp4` (TN_GRAIN_BOOST=1.6). Báo bảng MB, kbps; ảnh so khung 100% vùng nền phẳng (kiểm bệt màu/banding) và vùng chữ. Kiểm hạt 1.6 KHÔNG tạo cảm giác bẩn/rung chữ (nhớ TF4c: lớp hạt không được kéo chữ lên lớp GPU riêng; đo lại độ lệch chữ theo khung nếu đụng tới lớp hạt).
5. Cập nhật BAN-DO-HE-THONG + REPORT "Thay đổi hành vi": mặc định xuất đổi sang hq.

## KHÔNG làm
Đổi giá trị hạt mặc định · cài/đổi binary ffmpeg · thêm filter ffmpeg mới · đổi loudness · render chén khác · push Airtable.

## Nghiệm thu
typecheck + ui:build + qa:ci xanh; render mặc định (không đặt biến) ra đúng hq (kbps ≈ 4 Mbps); 2 file thử + ảnh so khung; `grep noise` trong renderQueueService không còn; REPORT có bằng chứng.
