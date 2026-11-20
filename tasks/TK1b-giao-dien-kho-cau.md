# TK1b — Dọn UX/UI hộp "Kho Nội Dung & Tủ Chén" (Airtable) trước khi chủ kênh dùng thử TK1

Agent: Antigravity (A). Chỉ sửa giao diện + nối đúng 1 đường "Dựng chén". KHÔNG đụng Gói Chén/parser/validator, KHÔNG thêm cơ chế đồng bộ mới.

## Vấn đề thấy trên màn hình thật (3 ảnh của chủ kênh, 16:31–16:32)
1. HAI đường cho cùng việc: tab "Câu đã chốt" trong hộp này có nút "Đẩy vào Chén" (đường cũ), còn tab "Kho câu" ở cột trái có "Dựng chén" (TK1). Đường cũ không ghi liên kết, không lưu `cauDaChot` → chén tạo từ đó mất nối với câu gốc. (vi phạm AGENTS luật 1)
2. Tab "Table 1 (3)" hiện chuỗi lỗi thô `{"state":"error","errorType":"emptyDependency",...}` + nút "Đẩy vào Chén" bấm được.
3. 6 tab ngang ngang hàng nhau, không phân vai: Câu đã chốt (nguồn chính) lẫn với Poetry 161, Wordplay 102, Production 69, Table 1 (rác). Tab Tủ Chén đổi sang chữ cam khi không chọn, tab chọn lại viền xanh/viền đen khác nhau → khó biết đang ở đâu.
4. Thẻ "Câu đã chốt" hiện Thể, Vần cuối, Ngày chốt, Ý, Dài nhưng THIẾU thứ chủ kênh cần để quyết: Cụm lật, Vật đỏ gợi ý, Loạt, Mảng, Thứ tự đăng, và trạng thái chén (đã có chén chưa).
5. Nút "Đồng bộ Tủ Chén (20)" trong khi tab ghi 21; thông báo xanh "Đã đồng bộ 20 Chén…" nằm mãi khi đổi tab.
6. Thẻ Tủ Chén: dòng "Bình luận mồi" và caption bị dồn thành chip dài, khó đọc; không có nút copy.
7. Nghi dữ liệu cũ: thẻ "Quỳ tím" hiện "…trung hoà cả tim anh" còn Airtable ghi "…trung hoà cả anh" → cache lệch bản thật. Kiểm: khi mở tab Câu đã chốt phải đọc tươi (hoặc hiện giờ đồng bộ + nút làm mới rõ ràng).

## Làm
A. Phân vai tab: hàng 1 (nổi bật) = "Kho câu" (Câu đã chốt) và "Tủ Chén & Lịch Đăng". Hàng 2 thu gọn "Nguồn khác ▾": Poetry, Wordplay, Production Library. BỎ "Table 1" khỏi danh sách (hoặc ẩn khi toàn bản ghi lỗi).
B. MỘT đường duy nhất: nút trên thẻ câu ở hộp này gọi CHÍNH hàm "Dựng chén" của TK1 (cùng `buildCupPayloadFromCauDaChot` + `linkCauDaChotToTuChen`). Xoá/vô hiệu "Đẩy vào Chén" cho bảng Câu đã chốt. (Poetry/Wordplay giữ đường cũ nếu đang dùng, ghi chú "chưa nối câu gốc".)
C. Thẻ câu: tiêu đề = Tên bài + huy hiệu Loạt; thân = trọn bài giữ xuống dòng; hàng phụ nhỏ: Cụm lật · Vật đỏ gợi ý · Mảng · Thứ tự đăng; huy hiệu trạng thái bên phải: "Chưa có chén" (nút "Dựng chén") / "Chén 22 · 🎬 Đã xuất MP4" (không nút, bấm để nhảy tới chén). Ẩn Vần/Dài/Ý vào dòng "Chi tiết ▾".
D. Thanh lọc cho Kho câu: Tất cả · Chưa có chén · Đã có chén; sắp theo Loạt → Thứ tự đăng.
E. Thẻ Tủ Chén: tách 3 khối rõ (Caption · Hashtag · Bình luận mồi), mỗi khối 1 nút Copy; chip nhỏ chỉ cho Trạng thái/Mã Chén/Khung giờ.
F. Một chỗ báo trạng thái: thông báo đồng bộ tự tắt sau ~5 giây hoặc khi đổi tab; số trên nút khớp số bản ghi tab; bảng lỗi hiện thông điệp tiếng Việt ngắn ("Bảng này chưa có dữ liệu hợp lệ") thay JSON.
G. Giữ phong cách hiện có (font serif tiêu đề, bảng màu kem/cam), tối đa dùng lại component cũ; không dựng thư viện UI mới.

H. (thêm sau khi xem cả trang) Chén có `cauDaChot` hiện huy hiệu "Câu gốc: <Tên bài> ↗" ngay dưới tiêu đề Ngăn 1 và trong khung "Tủ Chén & Lịch Đăng" cột phải; bấm mở câu trong Kho câu. Chén chưa gắn thì không hiện gì (TK2 mới thêm nút "Gắn câu").
I. Nút mở hộp Airtable trên đầu trang giữ nguyên nhưng đổi nhãn rõ vai: "Airtable · Kho & Tủ Chén (0/20 đã đăng)".

J. (CHỦ KÊNH ĐÃ DUYỆT 16:36) Gộp lối tạo chén cột trái + đầu trang thành 1 nút "Tạo chén ▾" với 3 nguồn: Kho câu (mặc định, mở tab Kho câu) / Dán Gói Gemini / Chữ thô. Giữ nguyên hành vi từng nguồn, chỉ gộp lối vào; nút "Nạp Gói Gemini" đầu trang cũng đi qua menu này. Đổi nhãn "Dán Gói Gemini (Xem Ngay)" → "Dán Gói Chén từ Gemini".

J. (chủ kênh ĐÃ DUYỆT 16:37) Gộp lối tạo chén: bỏ 4 nút rời (Dán Gói Gemini, Nạp Gói Gemini ở đầu trang, Tạo Nháp Từ Câu Chữ Thô, tab Kho câu như lối tạo) → MỘT nút "Tạo chén ▾" ở đầu cột trái với 3 nguồn:
   1. "Từ Kho câu" (mặc định, đưa lên đầu) → mở/chuyển sang tab Kho câu để chọn câu rồi Dựng chén.
   2. "Dán Gói Chén từ Gemini" (đúng chức năng Dán/Nạp Gói hiện có, gộp 2 nút làm 1, nhãn mới thay "(Xem Ngay)").
   3. "Từ chữ thô" (đúng chức năng Tạo Nháp hiện có).
   Chỉ gộp vị trí/nhãn, KHÔNG đổi logic từng đường; mọi đường cũ chạy y nguyên. Tab Kho câu vẫn là 1 trong 3 tab danh sách (Đang làm / Đã làm / Kho câu).
K. Khung Tủ Chén cột phải: gộp ô Mood trùng (danh sách chọn + ô chữ) thành 1, giữ giá trị đang lưu.

## KHÔNG làm
Gắn câu cho chén cũ, kéo caption từ Airtable vào chén (TK2) · PAT lên server · đổi cột Trạng thái.

## Nghiệm thu
- Chụp lại 3 màn: Kho câu, Tủ Chén, Nguồn khác (ảnh vào qa-artifacts-ci/TK1b-*.png).
- Đầu cột trái chỉ còn 1 nút "Tạo chén ▾" (3 nguồn), 3 đường cũ vẫn chạy được (thử mỗi đường 1 lần, ghi vào REPORT); chỉ còn 1 đường tạo chén từ câu đã chốt; grep không còn "Đẩy vào Chén" gắn với bảng Câu đã chốt.
- Dựng chén 1 câu thử (không cần PAT thì dùng dữ liệu cache, ghi rõ) rồi thẻ chuyển sang trạng thái "Chén N".
- typecheck + ui:build + qa:ci xanh; BAN-DO-HE-THONG sửa dòng #28; REPORT có "Thay đổi hành vi".
