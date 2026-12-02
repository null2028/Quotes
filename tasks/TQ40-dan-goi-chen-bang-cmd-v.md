# TQ40 — Dán Gói Chén bằng Cmd+V ở bất kỳ đâu trong Studio (không cần bấm nút)

## Vì sao
Chủ kênh (2/12): thao tác "Dán Gói Chén" hằng ngày chưa thuận tay, vướng nhất là **phải bấm nút**. Muốn copy từ Gemini xong về Studio nhấn **Cmd+V** là nhận luôn.

## Mở rộng cơ chế sẵn có (không dựng cơ chế thứ hai)
`App.tsx` đã có `handleQuickPasteGemini` (đọc clipboard bằng `navigator.clipboard.readText`, kiểm bằng `sanitizeAndNormalizeCupBundle`, chọn đích bằng `resolveBundleImportTarget`, nhập bằng `executeGeminiImport`, lỗi thì `handleOpenManualGeminiImport`). Giữ nguyên toàn bộ logic đó.

## Làm gì
1. **Tách** phần sau bước đọc clipboard thành một hàm dùng chung `importBundleFromText(text)` (chuyển nguyên logic hiện có: `sanitizeAndNormalizeCupBundle` → `resolveBundleImportTarget` → `executeGeminiImport` → xử lý lỗi/mở hộp thoại). Nút "Dán Gói Chén" gọi hàm này sau khi đọc clipboard như cũ; hành vi của nút **không đổi**.
2. **Nghe sự kiện `paste`** ở cấp `window`/`document` trong `App.tsx`. Dùng `event.clipboardData.getData('text')`: không bật hộp xin quyền clipboard, không cần `navigator.clipboard`.
3. **Chỉ kích hoạt khi cả bốn điều kiện đúng**, nếu không thì **không làm gì và không chặn dán thường**:
   - Không có ô nhập đang focus (`input`, `textarea`, `select`, phần tử `contenteditable`).
   - Không có hộp thoại/modal nào đang mở (Gemini import, Airtable, Kho Cảnh, v.v.).
   - Không đang chạy import (`quickPastingGemini`/đang nhập).
   - Văn bản trông giống Gói Chén: sau `trim`, bắt đầu bằng `{` hoặc có khối ```json, và chứa `stageScript` hoặc khoá câu/đoạn mà `sanitizeAndNormalizeCupBundle` đang nhận. Dán chữ thường/ngoài ý muốn thì bỏ qua im lặng.
4. Đủ điều kiện thì `preventDefault()` rồi `importBundleFromText(text)`. Lỗi kiểm hợp lệ: mở hộp thoại kèm nội dung và thông báo lỗi giống nút hiện tại. Thành công: dùng đúng thông báo thành công đã có của nút (kèm lý do chọn đích: tạo Chén mới hay ghi vào Chén đang mở, lấy từ `resolveBundleImportTarget`).
5. **Gợi ý trên nút**: tooltip/phụ chú của "Dán Gói Chén" ghi "hoặc nhấn Cmd+V ở bất kỳ đâu". Không thêm nút/tuỳ chọn mới.
6. **Công tắc tắt** (không có giao diện): `localStorage` khoá `tn.pasteImport = "0"` thì bỏ qua sự kiện paste; mặc định bật.
7. Không đổi: logic chọn đích (`resolveBundleImportTarget`), nội dung Gói Chén, Airtable, render, các luồng "Tạo chén" khác.

## Bằng chứng (REPORT-TF.md)
- Chụp/ghi các ca trên Studio thật: (a) copy một Gói Chén thật từ Gemini, click ra vùng trống, Cmd+V: nhập thành công, thông báo hiện lý do chọn đích; (b) Cmd+V khi đang gõ trong textarea (Nội dung câu, Caption…): dán chữ bình thường, không nhập Gói; (c) Cmd+V chữ thường ngoài ô nhập: không có gì xảy ra; (d) Gói Chén lỗi (thiếu khoá/JSON hỏng): hộp thoại mở kèm lỗi; (e) hộp thoại đang mở: không nhập ngầm; (f) bấm nút "Dán Gói Chén": vẫn chạy như trước (cùng kết quả như (a) với cùng clipboard); (g) `tn.pasteImport="0"`: Cmd+V không nhập.
- Xác nhận cùng một Gói dán bằng nút và bằng Cmd+V cho kết quả giống hệt (cùng Chén đích, cùng nội dung).
- `git diff --stat` chỉ trong `studio-ui/src/**`. `typecheck`, `ui:build`, `qa:ci` xanh. Thay đổi hành vi: thêm nhận Gói Chén bằng Cmd+V; cập nhật BAN-DO (dòng Studio/nhập Gói Chén).
