# TQ39 — Sửa nhanh giao diện Studio: mục 2, 4, 5 của `docs/REVIEW-STUDIO-UI.md`

Chủ kênh duyệt (2/12): làm gộp **mục 2, 4, 5** (rủi ro thấp, ~3.5h). Mục 1 (Sidebar Chén) và mục 3 (ô Nhạc nền): **chủ kênh quyết định KHÔNG cần điều chỉnh**; trong `docs/DE-XUAT.md` đổi trạng thái hai mục này thành "không làm (chủ kênh 2/12)", không sửa mã. Chỉ sửa giao diện `studio-ui/src/**`. KHÔNG bật chế độ Treat/Style của skill, KHÔNG áp phong cách có sẵn, KHÔNG đổi màu thương hiệu, KHÔNG đụng video/bìa/engine (`src/**`).

Nguyên tắc chung: mỗi sửa phải nhỏ, giữ nguyên hành vi và bố cục tổng thể; không thêm tính năng. Chỗ nào không chắc, để nguyên và ghi vào `docs/DE-XUAT.md`.

## Mục 2 — "Thử nền giấy" & nút Xuất bìa (`PaperTestPanel.tsx` ~380–485, `LivePhonePreview.tsx` ~1805–1865)
- Nhãn hàng cột đang `w-9` quá hẹp: mở rộng (khoảng `w-14`) cho đủ chữ, không xuống dòng xấu.
- Khi nền là `ts`, hai hàng `Sáng` và `Màu` bị khoá: ẩn hoặc gộp gọn, thay bằng một dòng chú thích ngắn (ví dụ "đã khoá theo nền ts"). Không bỏ logic khoá.
- Mở "Thử nền giấy" không được đẩy **Xuất bìa** và **Caption TikTok** khuất khỏi cửa sổ ở chiều cao 920px. Cách làm ưu tiên: neo nút "Xuất bìa" (cùng ô "Kiểu bìa") ở vị trí cố định gần Preview, hoặc thu gọn khối thử nền mặc định. Chọn cách nhỏ nhất, không dựng bố cục mới.

## Mục 4 — Focus và nhãn ô nhập (`LivePhonePreview.tsx` ~1112/1242/1826, `StoryDirectorDesk.tsx` ~1344, 15 chỗ `placeholder-label`)
- Chỗ nào đang `focus:outline-none` mà không có thay thế: thêm vòng focus nhìn rõ khi dùng bàn phím (`focus-visible:ring-2` kèm màu hiện có của Studio), không đổi diện mạo khi dùng chuột.
- 15 ô nhập chỉ có `placeholder`: thêm nhãn truy cập được (`aria-label` hoặc `<label>` ẩn trực quan `sr-only`), **không đổi chữ hiển thị hay bố cục**.

## Mục 5 — Chữ kỹ thuật và icon thừa (`StoryDirectorDesk.tsx` ~1428/3023, `PaperTestPanel.tsx` ~320)
- Chữ tiếng Anh kỹ thuật như `Universal Stage Script Engine · Seamless Loop`: đổi thành tiếng Việt gọn (ví dụ "Kịch bản sân khấu · Vòng lặp liền mạch"). Chỉ nhãn hiển thị, không đổi tên biến/khoá/API.
- Giảm icon trang trí thừa: bỏ các icon lấp lánh (sparkle) chỉ để làm đẹp. **GIỮ** 🍵 và mọi emoji/biểu tượng mang nghĩa trạng thái hoặc thương hiệu (đã đăng, lỗi, cảnh báo, "Đã xuất MP4"…). Không chắc là trang trí hay mang nghĩa thì **giữ** và liệt kê trong REPORT.

## Bằng chứng (REPORT-TF.md)
- Ảnh trước/sau cùng cỡ cửa sổ (1440 và 1280×800, hoặc 920px cao): Thử nền giấy mở thì **Xuất bìa** và **Caption** vẫn thấy.
- Kiểm bàn phím: Tab đi qua các ô và nút đã sửa, vòng focus hiện rõ; ghi tên các ô nhập đã có nhãn (đối chiếu số 15).
- Chạy lại `node .agents/skills/unslop-anything/scripts/detect.js studio-ui/src --platform web --json`: in số hit trước (116) và sau theo từng quy tắc (`placeholder-label`, `focus-removed`, `sparkle-icon`, `buzzword-copy`).
- Danh sách mọi dòng chữ đã đổi (cũ → mới) và mọi icon đã bỏ/giữ.
- `git diff --stat` chỉ trong `studio-ui/src/**`, `src/**` không đổi. `typecheck`, `ui:build`, `qa:ci` xanh. Thay đổi hành vi: không có (chỉ nhãn, focus, bố cục nhỏ); cập nhật trạng thái mục 2, 4, 5 trong `docs/DE-XUAT.md` thành "đã làm TQ39".
