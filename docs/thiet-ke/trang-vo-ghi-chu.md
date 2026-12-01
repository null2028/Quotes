# Trang vở viết thơ — ghi chú thiết kế TD2

## Phạm vi và nguồn ảnh

Sáu mẫu sáng dùng nền `public/nen-giay/paper-remotion/p5.png`, ghép nội dung thật từ khung 13,0 giây của `videos/thu-chat-luong/chen21-giay-vua.mp4`. Mỗi hướng có màu kẻ nâu ấm và xám xanh nhạt. Ảnh cận là crop nguyên pixel (732×676) của vùng quote, không phóng/thu. Vùng sân khấu y=342..832 không có dòng kẻ; đã so ảnh đầu ra với khung gốc, sai khác trong vùng này bằng 0 pixel.

## Lựa chọn đề xuất

**Đề xuất Hướng 3 — gợi tối giản, kẻ nâu ấm.** Nhìn trên ảnh thu nhỏ, đường kẻ chỉ đóng khung phần thơ, không biến cả trang thành giấy học sinh. Nâu ấm hòa với giấy kem và mực nâu đen tốt hơn xám xanh; màu xám xanh gợi vở học trò rõ hơn nhưng lạnh và nổi hơn trong khung. Độ đậm 20% là đủ thấy ở vùng chữ mà không tranh với nét serif.

- **(a) Mức đậm kẻ:** 20%, nét 2 px ở khung 1080×1920; hai đầu mỗi dòng tan trong 60 px.
- **(b) Kéo thanh đỏ thành lề:** Không. Giữ thanh đỏ hiện tại, chỉ cao bằng khối quote. Mẫu Hướng 2 có thử lề đỏ mảnh/mờ kéo từ y=862 đến 1538; nó làm khung thơ giống trang vở rõ hơn nhưng tạo một trục đỏ dài, cạnh tranh với điểm nhấn câu chữ.
- **(c) Bản tối:** Có. Đã tạo một mẫu “trang vở đêm” cho Hướng 3, giấy gần `#1B1714`, kẻ màu kem nhạt.

## Quy tắc kẻ để dùng lại

Với mỗi dòng thơ, đặt đường kẻ theo đáy chữ:

`y_kẻ[i] = y_đáy_chữ[i] + 5 px`

Khoảng cách giữa hai dòng kẻ chính bằng đúng khoảng cách dòng của Chén:

`Δy_kẻ = cỡ_chữ × line_height`

Số minh họa Chén 21: đáy chữ tại y=1053, 1128, 1203, 1278; đường kẻ tương ứng tại **1058, 1133, 1208, 1283** (Δy=75 px). Vùng ngang x=116..848; mỗi đầu tan dần 60 px. Không kẻ vào sân khấu. Với Hướng 3 thêm hai dòng thưa phía trên tại y=874, 949 và ba dòng dưới tại y=1358, 1433, 1508; các dòng dưới giảm dần độ đậm và toàn bộ fade về 0 ở y=1538, bắt đầu fade từ khoảng y=1420.

| Tham số | Đề xuất |
|---|---|
| Màu kẻ chính | Nâu ấm `#685846` |
| Màu so sánh | Xám xanh nhạt `#7E9297` |
| Alpha trên 4 dòng chữ | 20% |
| Độ dày | 2 px tại 1080×1920 |
| Fade hai đầu | 60 px mỗi đầu |
| Fade đáy trang | y≈1420 → y=1538 |
| Phạm vi kẻ | Chỉ vùng quote x=116..848, y=862..1538 |

## Kết quả xem trên điện thoại

Bản chọn đã thu xuống 360×640, lưu JPEG chất lượng 40, rồi phóng lại 1080×1920 bằng Lanczos. Trong vùng nền trống ngay bên phải dòng thơ đầu, đường kẻ còn chênh khoảng **9 mức sáng** so với hai hàng lân cận sau JPEG q40; ở 360×640 bản PNG chênh khoảng 10,5 mức. Kẻ vẫn nhìn ra nhưng nhẹ. Bốn dòng thơ vẫn đọc được dễ; ảnh nén làm bề mặt giấy và mép chữ mềm đi, không làm lẫn chữ với kẻ.

## Header

**Giữ nguyên.** Ở khung 1,2 giây, header đã có đường mảnh dài gần hết vùng an toàn và chấm đỏ ở cuối, đủ gợi tiêu đề trang vở. Không thêm dòng kẻ ngang khác quanh header để tránh lặp lại dấu gạch và chấm.

## Tệp mẫu

Trong `public/nen-giay/trang-vo/`:

- `huong-1-ke-ngang-{nau,xam-xanh}.png` và hai ảnh `can-100-...`: kẻ ngang dịu, tiếp tục qua vùng trống rồi mờ dần.
- `huong-2-le-do-{nau,xam-xanh}.png` và hai ảnh `can-100-...`: như Hướng 1, thử kéo lề đỏ.
- `huong-3-goi-toi-gian-{nau,xam-xanh}.png` và hai ảnh `can-100-...`: 2 dòng trên, 3 dòng dưới, tan quanh khối thơ.
- `so-sanh-toan-khung.png`, `so-sanh-can-100.png`: bảng so sánh sáu biến thể.
- `huong-3-nau-360x640.png`, `huong-3-nau-jpeg40.jpg`, `huong-3-nau-jpeg40-phong-1080.jpg`: kiểm tra điện thoại và nén.
- `trang-vo-dem-huong-3.png`: một mẫu tối cho hướng đề xuất.
