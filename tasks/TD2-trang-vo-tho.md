# TD2 — Thiết kế "trang vở viết thơ" cho vùng tiêu đề + vùng quote (Agent D = GPT, CHỈ thiết kế)

Điều phối: Claude. 21/11. Giao theo yêu cầu chủ kênh: "thử xem".

## Ý tưởng của chủ kênh
Nền video không chỉ là tờ giấy mà là MỘT TRANG VỞ ĐỂ VIẾT THƠ (vở học trò Việt Nam: dòng kẻ ngang mờ, lề đỏ). Quy tắc then chốt của chủ kênh:
- PHẦN TRÊN (khung sân khấu animation, y = 342..832) KHÔNG thêm bất kỳ chi tiết trang vở nào: đó là không gian sáng tạo animation, để giấy trơn.
- Chỉ thiết kế cho 2 vùng: (1) TIÊU ĐỀ trên cùng (header), (2) khối QUOTE bên dưới.

## Bản đồ vùng (px, khung 1080×1920 — số thật từ `src/theme/palettes.ts`)
- Header: x 132..948, y 268..320. Hiện đã có chữ "CHÉN 21 — TÊN BÀI" cỡ nhỏ, một vạch mảnh dưới chữ và một chấm đỏ cuối vạch; header tan dần giữa video.
- Sân khấu animation: x 132..948, y 342..832 — CẤM chạm.
- Vùng quote + "• TRÀ NGUỘI": x 116..848 (rộng 732), y 862..1538. Chữ serif, khối chữ có thanh đỏ dọc bên trái (cao bằng khối chữ), cỡ chữ 38–48 px tuỳ Chén, độ cao dòng khiến khoảng cách dòng thực ≈ 75 px ở Chén 21 (đo: đáy chữ các dòng ở y 1053, 1128, 1203, 1278). Khối chữ không bắt đầu ở y 862 mà thấp hơn (Chén 21 bắt đầu ~1024); phần y 862..~1000 và dưới "• TRÀ NGUỘI" là trang trống.
- TikTok che: đáy ~180px (y > 1740) và cột phải x > ~960; không đặt chi tiết quan trọng ở đó.

## Cơ sở dùng
- Chất liệu giấy ĐÃ có (do code, không phải việc của bạn): `public/nen-giay/paper-remotion/p5.png` (tấm chính), `p1.png` (nhẹ). Dùng p5 làm nền cho mọi ảnh mẫu.
- Ảnh khung thật để đặt lên: lấy từ `videos/thu-chat-luong/chen21-giay-vua.mp4` (giây 13 = đủ chữ; giây 1.2 = còn header). Ảnh mẫu điều phối đã thử: dòng kẻ ngang nằm DƯỚI chữ, đặt tại đáy-chữ + 5px, mực nâu ấm (104,88,70) alpha 12% / 20% / 30%, hai đầu mờ dần 60px, mờ dần xuống đáy từ y≈1420; kết quả: 12% gần như vô hình trên điện thoại, 20% là mức thấp nhất còn đọc được là "kẻ vở", 30% bắt đầu tranh với chữ.

## Việc cần làm (thiết kế, KHÔNG viết code engine, KHÔNG sửa `src/`)
Đề xuất 3 hướng, mỗi hướng một ảnh mẫu 1080×1920 trên khung Chén 21 (cùng giây 13) + một ảnh cận 100% vùng chữ:
1. **Kẻ ngang nhẹ**: chỉ dòng kẻ trong vùng quote (chạy qua phần trang trống phía dưới rồi mờ), chữ ngồi trên dòng kẻ. Khẳng định mức độ đậm/mảnh/màu/độ mờ hai đầu bạn thấy đúng nhất.
2. **Kẻ ngang + lề đỏ**: như 1, nhưng thanh đỏ dọc bên trái kéo dài suốt vùng quote (y 862..1538) thành lề vở; thử xem lề đỏ mảnh/mờ hơn thanh đỏ hiện tại có hợp không, hay giữ nguyên thanh đỏ chỉ cao bằng khối chữ.
3. **Gợi tối giản**: chỉ vài dòng kẻ ngay quanh khối chữ (khoảng 2 dòng trên, 3 dòng dưới) rồi tan hẳn, không phủ cả vùng.
Cho CẢ BA hướng: thử thêm một biến thể màu kẻ (nâu ấm vs xám xanh nhạt "mực vở học trò") và chọn một, nêu lý do bằng mắt trên khung nhỏ.
Header: thiết kế gợi ý duy nhất (nếu cần) cho dòng tiêu đề như tiêu đề trang vở (ví dụ vạch mảnh có sẵn kéo dài hơn, hoặc không đổi). Nếu không cần, ghi rõ "giữ nguyên" và vì sao.
Biến thể chủ đề tối (WARM_NOIR, nền ~#1B1714): một ảnh mẫu "trang vở đêm" cho hướng bạn chọn nhất (kẻ nhạt trên nền tối). Tối đa 1 ảnh.

## Kiểm cho điện thoại (bắt buộc)
- Với hướng bạn chọn: xuất bản thu nhỏ 360×640 và bản nén JPEG chất lượng ~40 rồi phóng lại 1080 để mô phỏng nén TikTok; báo dòng kẻ còn nhìn thấy hay không và chữ còn đọc dễ không.
- Dòng kẻ chỉ được nằm TRONG vùng quote và header; kiểm không phủ sân khấu y 342..832.

## Cách dòng kẻ phải bám chữ (để Gemini làm sau)
Khoảng cách dòng kẻ KHÔNG cố định: bằng đúng (cỡ chữ × độ cao dòng) của từng Chén, và chữ phải ngồi trên dòng kẻ (đáy chữ ≈ dòng kẻ − 5px, đuôi dấu cắt qua dòng như vở thật). Ghi trong ghi chú thiết kế công thức thiết kế ở dạng tham số (khoảng cách, độ lệch, độ đậm, độ mờ, vùng mờ) để Gemini dùng; nêu sẵn các số cho Chén 21 làm ví dụ.

## Ràng buộc (như Agent D, `tasks/TD1-thiet-ke-nen-giay.md`)
- Chỉ ghi trong `public/nen-giay/trang-vo/` (ảnh mẫu) và `docs/thiet-ke/` (ghi chú). KHÔNG chạm `src/`, `server/`, `data/`, `tasks/` (trừ nhận việc).
- Ảnh mẫu tạo bằng code/vẽ vector (không dùng ảnh AI sinh ra cho thành phần dòng kẻ, vì thành phần này sẽ do engine vẽ lại bằng code; mẫu chỉ để chốt thông số).
- Không chữ lạ: dùng đúng chữ quote Chén 21 có trong khung thật; không logo, watermark.
- Ghi vào `docs/thiet-ke/trang-vo-ghi-chu.md`: lựa chọn đề xuất, các thông số, lý do bằng mắt, mô phỏng nén, và câu trả lời 3 câu chủ kênh còn chưa quyết: (a) mức đậm kẻ, (b) có kéo thanh đỏ thành lề không, (c) có làm bản tối không.
Xong thì báo "done".
