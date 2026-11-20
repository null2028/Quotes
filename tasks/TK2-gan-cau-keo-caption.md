# TK2 — "Gắn câu" cho chén cũ + kéo Caption/Hashtag/Bình luận mồi từ Airtable

CHỈ LÀM SAU khi TK1 xong và chủ kênh đã thử "Dựng chén" thật. Agent: Antigravity (A).

## Làm
1. Nút "Gắn câu" trên chén cũ: chọn 1 câu trong Kho (kể cả câu đã có chén nếu chủ kênh muốn gắn thêm), ghi `cauDaChot` vào metadata cup + liên kết Airtable (idempotent, như TK1).
2. Bước đăng: với chén có `cauDaChot`, nút "Lấy từ Airtable" kéo Caption fldB29bRhmY25WmRP, Hashtag fldDB04iBPnth4gKt, Bình luận mồi fldLJLwFnwXQadMOx, Giờ đăng fldRyukoHf3BL4YOm (Sáng/Trưa/Chiều/Tối).
3. ĐỔ VÀO ĐÚNG đường TC1 (`customCaption`, `seedComment`, `gioDang`; `extractSkillPublishingFields`/`mapGioDangToPublishSlot`/`auditPublishingCopy`). Không tạo kiểm tra thứ hai; cảnh báo vàng hiện như cũ. Chỉ điền khi ô đang trống hoặc chủ kênh bấm ghi đè. Hashtag là chuỗi "#a #b" → mảng.
4. Nút copy cho 3 mục. Chỉ đọc từ Airtable, không ghi ngược caption.

## KHÔNG làm
Cột "Kiểu mồi" · công thức Trạng thái · PAT lên server.

## Nghiệm thu
Thử trên "Phò mã" và "Câu dặn" (đã có caption/mồi); cảnh báo (a)–(f) vẫn chạy; build + qa gate xanh; REPORT có "Thay đổi hành vi".
