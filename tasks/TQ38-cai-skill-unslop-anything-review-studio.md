# TQ38 — Cài skill `unslop-anything` (MIT) và chạy REVIEW giao diện Studio (chỉ chẩn đoán, KHÔNG sửa code)

Nguồn: https://github.com/erkamyaman/unslop-anything (giấy phép MIT, tác giả Erkam Yaman). Theo trang chính: agent skill tìm và sửa giao diện/UX trông "do AI tạo ra"; có chế độ **Review** (chỉ chẩn đoán, cho điểm thang 24, không sửa code), **Treat** (chẩn đoán, sửa, kiểm tra lại, so trước/sau), **Style** (áp phong cách có sẵn), và bộ **detector** 33 quy tắc đọc mã nguồn (`npx unslop-anything detect <thư mục>`). Chủ kênh muốn dùng nó để review và điều chỉnh UI/UX.

## Phạm vi (rất quan trọng)
- Chỉ áp cho **giao diện Studio**: `studio-ui/src/**` (React/Vite). **KHÔNG** áp cho video, bìa, engine Remotion (`src/**`), nền giấy, chữ quote, bố cục sân khấu: đó là ngôn ngữ hình ảnh của kênh, không phải app UI, và đã được chủ kênh duyệt bằng mắt từng bước.
- Mục đích gốc của dự án giữ nguyên: máy chỉ chặn vỡ hình; gu và nhịp là ghi chú, không phải luật.

## Làm gì
1. **Kiểm trước khi chạy** (nguồn bên thứ ba): đọc `package.json` (scripts, `bin`, dependencies, có `postinstall`/lệnh mạng không), `cli/`, `skills/unslop-anything/SKILL.md` và `scripts/`. Báo ngắn trong REPORT: gói ghi file nào, ở đâu, có gọi mạng hay không, phụ thuộc nào. Có điều gì lạ (ghi ngoài thư mục skill/dự án, gọi mạng không lý do, tải mã khác) thì **dừng, không cài**, báo lại.
2. **Cài theo dự án, không cài toàn cục**: ưu tiên `npx unslop-anything --dir .agents/skills` (đúng thư mục skill mà Antigravity đang dùng cho `dao-dien-tra-nguoi` và `sang-tac-tra-nguoi`). Nếu lệnh ghi ra chỗ khác (ví dụ `~/.claude`, `~/.agents` toàn cục), không chấp nhận: chép thủ công `skills/unslop-anything` vào `.agents/skills/unslop-anything`. Trang gốc không nhắc Antigravity nên đường đi này là suy luận; báo lại Antigravity có nhận skill không (xuất hiện trong danh sách skill).
3. **Chỉ commit thư mục skill mới** (`.agents/skills/unslop-anything/**`). Thư mục `.agents/skills/` còn các thay đổi chưa commit của việc khác (`sang-tac-tra-nguoi`): không `git add .agents/skills` chung, không đụng chúng. Nếu cài sinh `.unslop-anything/chart.md` ở gốc repo: **không commit** trong task này, để chủ kênh duyệt nội dung (quy tắc thương hiệu) trước.
4. **Chạy Review trên `studio-ui/src`** (chế độ Review, không phải Treat; không sửa dù chỉ một dòng). Có thể chạy `npx unslop-anything detect studio-ui/src/` để lấy phát hiện của detector. Thang điểm 24 kèm danh sách phát hiện xếp theo mức độ, mỗi mục ghi `file:dòng` và ví dụ cụ thể trong Studio.
5. Ghi kết quả vào `tasks/REPORT-TF.md` (mục TQ38) và lưu bản đầy đủ ở `docs/REVIEW-STUDIO-UI.md` (mới). Phần "nên sửa trước" tối đa 5 mục, ưu tiên mục ảnh hưởng thao tác hằng ngày của chủ kênh (Sidebar Chén, ô nhạc nền, bìa, Thử nền giấy). Mỗi mục ghi **vì sao** và **tốn bao nhiêu công**.
6. **Không có hành vi ngầm**: không bật chế độ Treat, không áp Style, không tự sửa theo gợi ý. Mọi đề xuất sửa ghi vào `docs/DE-XUAT.md`, mặc định chưa làm.

## Bằng chứng (REPORT-TF.md)
- Kết quả bước 1 (gói ghi gì, có gọi mạng không).
- Lệnh đã chạy, đường dẫn skill đã cài, ảnh/dòng chứng minh Antigravity thấy skill (hoặc ghi rõ không thấy).
- Điểm /24 và 5 mục nên sửa trước; xác nhận `git status` không có thay đổi ở `studio-ui/src/**` sau khi chạy.
- `typecheck`, `ui:build` xanh (chứng minh chưa đổi mã). Thay đổi hành vi: không có; chỉ thêm skill và tài liệu review.
