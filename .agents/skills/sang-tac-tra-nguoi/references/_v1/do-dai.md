# Độ dài — dải S/M/L/XL và trần khung chữ

> Dùng ở tầng Lời. Thời lượng video do engine tự tính; giới hạn thật là khung chữ.

Nguồn: `docs/nghien-cuu/Nghiên Cứu Tốc Độ Hiện Chữ Thị Giác & Thời Lượng Động…` và `visualDnaResolver.ts`.
| Dải | Âm tiết | Video ≈ | Hợp với | Ghi chú cho bước đạo diễn |
|---|---|---|---|---|
| **S — Chớp vị** | 6–13 | 8.5–11.5s | châm ngôn 2 vế, chơi chữ một nhát | 1 cử chỉ duy nhất |
| **M — Chuẩn thơ** | 14–28 | 12–16s | thơ 4 câu, **thả thính (toàn bộ kho vàng)**, hài công sở | 3 hồi chuẩn |
| **L — Tự sự** | 29–42 | 16–19.5s | chiêm nghiệm mở rộng, đối thoại, thơ dài | cần thêm 1 biến chuyển sân khấu phụ giữa bài |
| **XL — Văn học** | 43–58 | 19.5–24s | **chỉ** trích dẫn nguyên tác có tên tác giả | sân khấu tĩnh, 2 nhịp vi mô |
Trần cứng:
- Tự sáng tác **≤ 48 âm tiết** (≈ 7 dòng hiển thị); trích dẫn có tác giả **≤ 58** (≈ 8 dòng hiển thị). Vượt trần → khối chữ dính đáy khung, thành "bức tường chữ".
- Mỗi dòng hiển thị chứa ~7–8 âm tiết ở cỡ chữ 42 px; một phần tử `cau` dài 20 âm tiết sẽ tự xuống thành 3 dòng hiển thị.
- Trên 28 âm tiết, engine tự loại layout hẹp `ASYMMETRIC_THIRD` (không ảnh hưởng 3 bố cục chọn được trong Gói Chén).
- Gói Chén vẫn giới hạn **2–4 phần tử `cau`**: câu dài thì mỗi phần tử dài hơn, không thêm phần tử.
Luật chọn dải:
- **Dài hơn phải đáng.** Lên dải L chỉ khi ý cần không gian (đối thoại, hai vế cần dựng kỹ), không phải vì chưa cắt. "Kiệm lời" = không có chữ thừa, không có nghĩa là ngắn.
- Thả thính / hài / chơi chữ: mặc định dải **M** (hoặc S). Cú lật hài chết khi phải chờ.
- Trích dẫn văn học: giữ nguyên văn, dải nào cũng được miễn ≤ 58.

Chế độ B: chỉ được mang sang từ câu mẫu **dòng 2 (kiểu chơi chữ) và dòng 3 (bản lề)**. Mọi chất liệu (bối cảnh, vật, nghề, chữ) phải mới.

