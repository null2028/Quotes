# TQ24 — Mang lại "chọn file nhạc nền" (tuỳ chọn, mặc định TẮT) để thử YouTube Shorts / Instagram

Chủ kênh yêu cầu (30/11): chọn được file nhạc nền khi dựng Chén, để thử đăng YouTube Shorts, Instagram. TikTok vẫn giữ bản sạch như cũ.

Đọc trước: AGENTS.md, docs/BAN-DO-HE-THONG.md (dòng #21 Foley/BGM), `src/components/BgmController.tsx`, `src/engine/foleyEngine.ts`, `server/renderQueueService.ts` (khối `audioResult`, `enforceAudioTrack`, tên file đầu ra), `scripts/qa-gates-ci.mjs` (Gate 1 quét `.mp3`), `studio-ui/src/components/LivePhonePreview.tsx` (nơi hiện `activeAudioMode`).

## Bối cảnh cần tôn trọng
- Từ v8.3.1 dự án cố ý KHÔNG trộn `.mp3` vào MP4 và có Gate 1 chặn file `.mp3` trong kho mã. Tính năng này phải **mở rộng cơ chế `bgm` hiện có** (không dựng hệ âm thanh thứ hai), mặc định tắt, và **không làm đổi một bit nào** của Chén không chọn nhạc.
- Nhạc là tài sản của chủ kênh, không commit vào git.

## Làm gì
1. **Thư mục nhạc**: `nhac-nen/` ở gốc dự án (thêm vào `.gitignore`). Hỗ trợ `.mp3 .wav .m4a`. Gate 1 chỉ được bỏ qua ĐÚNG thư mục này (không nới lỏng chỗ khác); mọi `.mp3` ngoài đó vẫn bị chặn.
2. **API server** (theo kiểu route hiện có): `GET /api/nhac-nen` liệt kê file (tên, dung lượng, thời lượng bằng ffprobe) và `POST /api/nhac-nen` tải file lên (từ Studio, lưu vào `nhac-nen/`, chặn tên lạ/đường dẫn thoát thư mục, giới hạn dung lượng hợp lý). Phục vụ file cho nghe thử trong Studio.
3. **Trường dữ liệu** trong `bgm` (videoSchema, mọi trường tuỳ chọn, mặc định không có): `trackFile?: string`, `trackStartSec` (mặc định 0), `trackGainDb` (mặc định -18 so với mức chuẩn, chủ kênh chỉnh được), `trackMode: 'MIX' | 'ONLY'` (MIX = nhạc + foley hiện có; ONLY = chỉ nhạc; mặc định MIX). Fade vào 0.4s, fade ra 1.2s cố định.
4. **Studio UI** (cạnh phần chọn âm thanh sẵn có): ô chọn file nhạc (danh sách + nút tải lên), ô thời điểm bắt đầu, thanh âm lượng, nút "Không dùng nhạc". Nghe thử được cùng bản xem trước. Không chọn gì = hành vi cũ.
5. **Render**: khi có `trackFile`, server tiền xử lý bằng ffmpeg (cắt từ `trackStartSec`, đủ độ dài Chén + đuôi, fade, chuẩn hoá về -14 LUFS rồi áp `trackGainDb`; trộn với foley nếu MIX) ra WAV trong `public/audio/` như đường foley hiện tại, và Remotion phát đúng file đó (không thêm đường phát thứ hai). Nếu file ngắn hơn đoạn cần: dừng với lỗi rõ ràng, KHÔNG tự lặp. Audio bitrate 192k khi có nhạc.
6. **Tên file đầu ra**: Chén có nhạc xuất ra `videos/Chén XX - Tên (nhac).mp4` (hậu tố cố định), KHÔNG ghi đè bản sạch và KHÔNG vào `videos/seo-master/`. metadata.json ghi `trackFile`, `trackStartSec`, `trackGainDb`, `trackMode`.
7. BAN-DO-HE-THONG (dòng #21) + "Thay đổi hành vi": ghi tuỳ chọn mới, mặc định TẮT.

## KHÔNG làm
- Không tải nhạc từ mạng, không gợi ý bài, không tự đăng lên nền tảng nào, không kiểm tra bản quyền (việc của chủ kênh).
- Không đổi mặc định âm thanh của Chén hiện có.

## Bằng chứng (tasks/REPORT-TF.md)
- Bit-exact: Chén 19 và Chén 32 không chọn nhạc render trước/sau → sha256 khung hình + âm thanh trùng (hoặc nêu rõ nếu container khác nhau chỉ ở metadata).
- Render thật 1 Chén có nhạc (dùng file thử tự sinh bằng ffmpeg, KHÔNG dùng nhạc có bản quyền): `ffprobe` (codec, kênh, bitrate), LUFS tích hợp ≈ -14, true peak ≤ -1 dBTP, có fade, tên `(nhac)`, metadata đúng.
- Thử file ngắn hơn cần → báo lỗi đúng; thử tên file chứa `../` → bị chặn.
- `qa:ci` xanh: Gate 1 vẫn bắt `.mp3` đặt ngoài `nhac-nen/` (chứng minh bằng 1 file thử rồi xoá).
- `typecheck`, `ui:build` xanh. Ảnh chụp ô chọn nhạc trong Studio.
