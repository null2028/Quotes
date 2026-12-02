# TQ43 — Trả tên file MP4 và bìa về "Chén XX - Title" (vòng thử nghiệm đã kết thúc)

Làm SAU TQ41 và TQ42 (TQ41 đã đặt tên bìa `chen-XX-bia.png`; task này đổi tên đó). Nếu Gemini chưa bắt đầu TQ41, có thể gộp: làm TQ41 với tên bìa mới ngay.

## Vì sao
Chủ kênh (2/12): tên file MP4 và bìa để lại như cũ, `Chén xxx - Title`, vì vòng thử nghiệm đã kết thúc. Hiện MP4 mang hậu tố thử nghiệm dài, ví dụ `Chén 45 - Đông chạm hiên-ts-g5-off-xam-mvua-fdan-cgiu (nhac).mp4`, và bìa tên `chen-45-bia.png`.

## Làm gì
1. **MP4**: `resolveCupExportFileName` (`server/renderQueueService.ts` ~140) và chỗ gọi (~831–843): bỏ `paperSuffix` khỏi **tên file**. Tên thường là `Chén XX - Title.mp4` (dùng `formatCupBaseFileName`). Giữ nguyên hậu tố ` (nhac)` khi có nhạc nền (TQ24: bản nhạc xuất riêng, không đè bản sạch).
   - Thông tin nền giấy/chế độ đã nằm trong tên cũ phải **không mất**: ghi chuỗi `formatPaperOverrideSuffix(...)` vào `metadata.json` (trường mới `paperSuffix`) nếu chưa có trường tương đương; không làm mất dữ liệu nào đang ghi.
   - Kiểm mọi nơi đọc tên file video theo mẫu cũ (grep `videoFileName`, `.mp4`, `seo-master`, `thu-chat-luong`, UI `videoDownloadName`, API trả `videoUrl`) để không vỡ liên kết hoặc dò file.
2. **Bìa**: `renderCupCoverToFile` (~1685) đổi `coverFile` từ `chen-XX-bia.png` thành `Chén XX - Title.png` (cùng `formatCupBaseFileName`, cùng lọc ký tự cấm). Ghi vào `output/<cup>/` và `videos/bia/` như hiện nay, `metadata.coverFile` và `coverUrl` (có `encodeURIComponent`) khớp tên mới. Xuất lại thì **ghi đè** cùng tên.
3. **Dọn file cũ**: bước dọn `-cover.png` di sản vẫn giữ; thêm dọn `chen-XX-bia.png` cũ của đúng Chén đó khi xuất bìa mới (tránh hai bìa một Chén). Không đụng bìa của Chén khác, không xoá hàng loạt.
4. **Chống đè nhầm**: `Chén XX - Title.mp4` và `Chén XX - Title.png` khác đuôi nên không đè nhau; xác nhận bản `(nhac).mp4` vẫn không đè bản sạch.
5. Cập nhật mọi chỗ hiển thị tên bìa trong Studio (dòng "Bìa: …" của TQ41, tooltip, CLI `npm run bia`, log) theo tên mới. Cập nhật `docs/BAN-DO-HE-THONG.md` (các dòng nhắc `chen-XX-bia.png` và mẫu tên video) và dòng "Thay đổi hành vi".

## Không làm
Không đổi nội dung render, không đổi thư mục, không đổi tên hàng loạt file đã xuất trước đây (file cũ giữ nguyên). Việc đổi tên hàng loạt nếu cần ghi vào `docs/DE-XUAT.md`, mặc định tắt.

## Bằng chứng (REPORT-TF.md)
- Xuất 2 Chén thật (một Chén thường, một Chén có nhạc nền): in tên file MP4 và bìa ở `output/<cup>/`, `videos/`, `videos/bia/`; tên đúng `Chén XX - Title.mp4`, `Chén XX - Title (nhac).mp4`, `Chén XX - Title.png`.
- `metadata.json` có `coverFile` mới và thông tin nền giấy không mất.
- Xuất lại cùng Chén: ghi đè, không phát sinh file trùng; bìa `chen-XX-bia.png` cũ của Chén đó đã được dọn.
- UI: nút tải/dòng bìa/liên kết video vẫn mở đúng file có dấu tiếng Việt và khoảng trắng.
- `typecheck`, `qa:ci` xanh; `git diff --stat` chỉ trong các file nêu trên cộng docs.
