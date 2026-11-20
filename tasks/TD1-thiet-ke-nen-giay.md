# TD1 — Thiết kế tài sản nền giấy cho Trà Nguội (Agent D — GPT, chỉ làm hình, không viết code)

Câu lệnh giao: `Đọc tasks/TD1-thiet-ke-nen-giay.md và làm.`
Sau khi xong, chủ kênh báo điều phối "done TD1" → điều phối duyệt ảnh → mới giao TQ3 cho Gemini.

## Vai trò & ranh giới (đọc kỹ)
- Agent D chỉ làm TÀI SẢN HÌNH ẢNH + ghi chú thiết kế. KHÔNG sửa code, KHÔNG sửa AGENTS.md/docs/BAN-DO-HE-THONG.md, KHÔNG chạm `src/`, `server/`, `studio-ui/`, `data/`, `.agents/`.
- Chỉ được ghi vào: `public/nen-giay/` (file thiết kế) và `docs/thiet-ke/` (nếu cần ghi chú thêm). Đọc được mọi thứ.
- Đọc trước: `AGENTS.md` (mục bản sắc kênh), `public/nen-giay/README.md`, `tasks/TQ3-nen-giay.md` (để biết Gemini sẽ dùng file thế nào).
- Nếu không tự lưu file được vào thư mục dự án: nói rõ cho chủ kênh, KHÔNG nhờ chủ kênh sửa tên giữa chừng; liệt kê chính xác tên file cần lưu.

## Bản sắc cần giữ
Kênh `@tranguoi.15s`, thơ/quote ngắn tiếng Việt, "Chút thơ, chút đời, chút ngẫm". Giấy dó/giấy thủ công kem trà ấm (tâm `#F1EAE0`, mép `#DFD5C5`), mực đen nâu `#1E1B18`, MỘT điểm nhấn đỏ chu sa `#CE472E`. Tĩnh, lặng, thủ công, sang; KHÔNG rực rỡ, KHÔNG cây lá/bóng lá, KHÔNG chữ, KHÔNG logo, KHÔNG nhân vật/vật thể trong tấm chất liệu.

## Cần giao (vào `public/nen-giay/`)
### A. Tấm chất giấy TRUNG TÍNH — dùng trong engine
- `tam-giay-A.png`, `tam-giay-B.png`, `tam-giay-C.png`: 3 tấm cùng họ giấy, khác nhau về vân; tỉ lệ 9:16, đúng 1080×1920 (nếu tạo to hơn: 2160×3840, tỉ lệ y hệt).
- Chỉ có CHẤT LIỆU: sợi giấy mảnh, vân loang rất nhẹ, độ nổi tinh tế. Chiếu sáng ĐỀU: không vệt nắng, không vignette, không bóng, không tâm sáng.
- Độ tương phản chất liệu thấp (chữ đen phải đọc rõ khi đặt lên).
- Tuỳ chọn (làm nếu còn sức): `tam-toi-A.png` cho nền tối (nâu gỗ ô long `#1B1714`), cùng tiêu chuẩn trung tính.
### B. Ảnh ĐÍCH — chỉ để mắt đối chiếu
- `bang-mau-dich-1.png`, `bang-mau-dich-2.png` (9:16, 1080×1920): cùng chất giấy nhưng CÓ ánh sáng chéo rất mờ ấm (giờ vàng), vignette nhẹ, và một vật nhỏ tối giản (bóng mực người đứng / vật đỏ) với bóng đổ mềm xuống mặt giấy. Chừa vùng chữ trống phía dưới.
- Đây là cảm giác mong muốn Gemini phải tiến gần bằng engine; KHÔNG dùng làm nền.
### C. Ghi chú thiết kế — `public/nen-giay/ghi-chu-thiet-ke.md`
Ghi: hướng sáng (góc, cạnh nào sáng), độ đậm vân khuyến nghị (nhẹ/vừa/đậm), cách ánh sáng phải đổi giữa 2 ảnh đích, các thứ KHÔNG nên có, prompt đã dùng (để làm lại được).

## Tự kiểm trước khi báo xong (ghi kết quả số vào ghi-chu-thiet-ke.md)
Với mỗi tấm trung tính (có thể dùng Python/PIL nếu có công cụ):
1. Kích thước + tỉ lệ đúng 9:16.
2. Trung tính: độ sáng trung bình vùng tâm so với 4 góc chênh < 3%; không có gradient ngang/dọc rõ.
3. Tông: màu trung bình nằm trong họ kem trà ấm (gần `#F1EAE0`, chênh nhẹ chấp nhận được; báo giá trị thật).
4. Độ tương phản vân: độ lệch chuẩn độ sáng nhỏ (khoảng 1–3% thang 255); không có điểm tối/sáng đột ngột, không vết bẩn lớn.
5. 3 tấm A/B/C khác nhau thật (không chỉ lật/xoay một tấm).
6. Không chữ, không logo, không vật thể, không watermark, không nhân vật/tác phẩm có bản quyền.

## Nghiệm thu
Đủ file A + B + C; bảng số tự kiểm; ảnh xem nhanh (contact sheet 5 ảnh) lưu `public/nen-giay/xem-nhanh.png`. KHÔNG báo xong nếu thiếu tự kiểm số. Điều phối sẽ xem ảnh và có thể trả về chỉnh.
