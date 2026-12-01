# Thử nghiệm trang vở vật lý — TD2

## Đề xuất hình ảnh

Bản này thử kết hợp nền giấy p5 hiện có với các dấu hiệu của một cuốn vở thật: dòng kẻ xám xanh in đều, lề đỏ đơn, dòng kẻ gặp lề thay vì tan ở hai đầu. Giữ khung Chén 21 ở giây 13,0; chỉ thêm kẻ trong vùng quote. Thanh đỏ dọc cũ được thay bằng một đường lề mảnh liên tục, không tạo thêm đường đỏ song song.

## Thông số mẫu

- Nền: `public/nen-giay/paper-remotion/p5.png`.
- Dòng ngang: x=119..848, rộng 2 px; mực xám xanh ấm `#7E8E91`, alpha 20%; mực được pha trực tiếp lên bề mặt p5.
- Lề: x=119, y=862..1538; 2 px, đỏ đất dịu `#BF7763`, alpha 24%.
- Khoảng cách dòng: 75 px, bằng cỡ chữ × line height của Chén 21.
- Vị trí dòng kẻ: y=908, 983 (hai dòng trên), 1058, 1133, 1208, 1283 (theo đáy chữ +5 px), 1358, 1433, 1508. Dòng dưới footer vẫn theo cùng lưới trang.
- Không làm mờ hai đầu hay fade ở đáy; đây là nét mực in đều trên trang giấy. Không có kẻ trong sân khấu y=342..832.

## Kiểm tra điện thoại

Thu mẫu xuống 360×640, lưu JPEG chất lượng 40 rồi phóng lại 1080×1920. Sau nén q40, đoạn kẻ nằm trên nền trống cạnh dòng quote đầu còn chênh khoảng **5,55 mức sáng** so với hai hàng lân cận: vẫn nhận ra là dòng vở nhưng mảnh. Bốn dòng thơ vẫn dễ đọc ở bản 360×640; nén làm mềm nhẹ sợi giấy và mép chữ.

## Tệp thử nghiệm

Trong `public/nen-giay/trang-vo/`:

- `thu-vat-ly-v1.png`: mẫu đầy đủ 1080×1920.
- `thu-vat-ly-v1-can-100.png`: cận toàn vùng quote ở tỉ lệ 1:1.
- `thu-vat-ly-v1-360x640.png`: bản điện thoại.
- `thu-vat-ly-v1-jpeg40.jpg`: bản điện thoại nén q40.
- `thu-vat-ly-v1-jpeg40-phong-1080.jpg`: bản q40 được phóng lại 1080×1920.
- `thu-vat-ly-so-sanh.png`, `thu-vat-ly-so-sanh-can.png`: so với bản trước (kẻ nâu ấm, mờ đầu dòng, giữ thanh đỏ ngắn).

Đây là mẫu thiết kế để duyệt bằng mắt; chưa thay đổi engine hay các tệp khác.
