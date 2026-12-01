# Ghi chú thiết kế — nền giấy Trà Nguội (Vòng 3)

## Hướng thiết kế

Vòng này ưu tiên nhận diện bằng mắt: xem thoáng qua phải thấy bề mặt giấy. A/B/C có ba cấu trúc chủ đạo khác nhau nhưng cùng màu kem trà. Ánh xiên nhẹ đã bake vào bề mặt để làm lộ relief; engine vẫn có thể vẽ ánh sáng và vignette riêng. Hướng nguồn sáng là từ trên trái, khoảng 30°.

- **A — giấy dó thủ công:** sợi dài thưa 30–200 px, rộng 1–2 px, hướng rải tự nhiên; thêm vài đốm tạp rất nhỏ. Formation mềm dưới lớp sợi.
- **B — giấy dày có gợn:** mảng formation và gợn cockle rộng, đọc rõ ở ảnh cận; không phủ hạt mịn.
- **C — giấy từng gấp:** sợi nhẹ, formation mờ và hai nếp gấp cong rất nhẹ chạy xuyên khung.

Độ đậm đề xuất: **nhẹ** cho chữ nhiều; **vừa** khi chữ thưa. Không tăng vân bằng cách phủ hạt đều.

## Cách tạo và kiểm bằng mắt

Tạo bằng mã sinh ảnh trong môi trường làm việc (không dùng ảnh AI). Mỗi tấm là height field phi tuần hoàn gồm ba tầng: sợi/mạng xơ, formation tạo cụm sáng tối và cockle ở quy mô lớn. Tính độ dốc của bề mặt theo hướng sáng xiên trên trái, rồi bake relief nhẹ vào sắc độ kem. Không dùng Gaussian noise phủ đều, không lặp ô, không vignette. Nếp gấp C được tạo như hai dải cao độ rộng, không phải vạch kẻ.

`xem-nhanh.png` có ba hàng; mỗi hàng gồm toàn khung thu nhỏ, vùng cận 400×400 px ở đúng tỉ lệ 1:1, và ảnh relief đơn sắc lấy từ height field. Ảnh relief được tăng tương phản để xem cấu trúc, không phải màu hay độ đậm xuất ra của tấm giấy.

## Tự kiểm số

Đo trên PNG đã lưu, độ sáng xấp xỉ Rec.709. `Std HF6` là độ lệch chuẩn sau khi trừ bản Gaussian blur bán kính 6 px; `Std LF24` là độ lệch chuẩn của bản Gaussian blur bán kính 24 px, dùng để theo dõi formation. Chênh tâm/góc so vùng giữa 20% khung với trung bình bốn góc, mỗi góc 10% khung.

| Tệp | Kích thước / tỉ lệ | RGB trung bình | Std tổng | Std HF6 | Std LF24 | Tâm so với 4 góc |
|---|---:|---:|---:|---:|---:|---:|
| `tam-giay-A.png` | 1080×1920 / 9:16 | (240.52, 233.52, 223.52) | 3.08 | 1.08 | 2.05 | 0.05% |
| `tam-giay-B.png` | 1080×1920 / 9:16 | (240.53, 233.53, 223.53) | 2.76 | 0.68 | 2.22 | 0.57% |
| `tam-giay-C.png` | 1080×1920 / 9:16 | (240.52, 233.52, 223.52) | 2.89 | 0.68 | 2.08 | 1.44% |

Cả ba đúng 9:16, màu kem trà với kênh lục xấp xỉ 234, hạt tần số cao dưới 1.5/255 và chênh tâm/góc dưới 3%. Formation tần số thấp xấp xỉ 2–3/255. Ảnh cận được lưu trên contact sheet để chủ kênh kiểm tra cấu trúc bằng mắt ở tỉ lệ 1:1.

Ba tấm trung tính không có chữ, logo, watermark, nhân vật hay vật thể. Hai ảnh đích `bang-mau-dich-1/2.png` giữ nguyên từ vòng trước; vòng này chỉ làm lại ba tấm giấy, ghi chú và contact sheet theo phạm vi được giao.
