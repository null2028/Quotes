# Ghi chú thiết kế — nền giấy Trà Nguội (Vòng 2)

## Hướng sáng và ảnh đích

- Ba tấm `tam-giay-A/B/C.png` chỉ mang chất liệu trung tính; engine tự quyết định ánh sáng khi sử dụng.
- `bang-mau-dich-1.png`: ánh vàng chéo từ góc trên trái (khoảng 10 giờ) về phía dưới phải. Bóng mềm rõ dưới Lữ khách bóng mực. Hình dáng nhân vật là áo choàng đặc, không mắt, không nét mặt.
- `bang-mau-dich-2.png`: đảo hướng ánh từ góc trên phải (khoảng 2 giờ), bóng đổ mềm về phía dưới trái. Dùng một điểm đỏ chu sa nhỏ; bốn dòng serif phía dưới là chữ giả lập để kiểm tra độ đọc, không phải nội dung đăng.
- Hai vùng nền được lấy mẫu ở hai góc đối diện, mỗi vùng 140×140 px, tránh điểm nhấn. Chênh sáng giữa vùng sáng và vùng tối: ảnh đích 1 **8.10%**, ảnh đích 2 **8.17%**.
- Độ đậm vân đề xuất: **nhẹ** mặc định; **vừa** cho cảnh ít chữ; không dùng đậm.

## Không nên có

Không vệt nắng gắt, vignette nặng, điểm sáng giữa khung, bóng lá/cây lá, đỏ rực, vật thể/nhân vật trên A/B/C, chữ/logo/watermark trên ảnh chất liệu, đường nứt hoặc gân lớn tương phản cao, vết bẩn. Hai ảnh đích chỉ để mắt đối chiếu, không dùng làm nền engine.

## Prompt đã dùng

**A — thớ mịn:** “Straight-on macro scan of fine Vietnamese dó paper, warm pale tea cream centered at #F1EAE0. Very fine evenly distributed short fibers and soft pulp speckle, subtle tactile surface visible at 100%, no long ridges, no cracks. Uniform diffuse flat light, no gradient, no vignette, no shadow, no hotspot. Low contrast under dark text. No objects, text, leaves, logo, stains, watermark.”

**B — sợi dài:** “Straight-on macro scan of Vietnamese dó paper in warm pale tea cream. Delicate fine long fibers running in loose sparse vertical-diagonal directions, visibly different from tiny speckled paper; soft even distribution, low contrast, tactile at 100%, clean beneath text. Uniform diffuse neutral illumination; no gradient, vignette, shadow, hotspot, large ridges, cracks, marks, stains. No objects, text, logo, leaves, watermark.”

**C — loang mây:** “Straight-on scan of Vietnamese dó paper in warm pale tea cream. Softly mottled cloud-like pulp variation, fine quiet mottling over delicate matte paper tooth, irregular but very gentle small-scale clouds; no visible fibers or seams dominating. Even diffuse light, no gradient, vignette, shadow, hotspot. Low contrast, tactile at 100%. No objects, text, logo, leaves, cracks, marks, stains, watermark.”

Các ảnh đích dùng cùng chất giấy, thêm ánh chéo vàng dịu, viền tối cực nhẹ và bóng mềm. Một ảnh có bóng mực Lữ khách áo choàng, ảnh còn lại có điểm đỏ nhỏ và bốn dòng serif giả lập.

## Tự kiểm số

Đo trực tiếp trên PNG 1080×1920. Độ lệch chuẩn tần số cao được tính trên độ sáng tuyến tính xấp xỉ Rec.709 sau khi trừ bản làm mờ Gaussian bán kính 6 px; độ lệch chuẩn tổng tính trên cùng kênh sáng. Chênh tâm/góc là độ sáng trung bình vùng giữa 20% so với trung bình bốn vùng góc, mỗi vùng chiếm 10% chiều rộng và chiều cao.

| Tệp | Kích thước / tỉ lệ | RGB trung bình | Std tổng | Std tần số cao (Gaussian 6 px) | Tâm so với 4 góc |
|---|---:|---:|---:|---:|---:|
| `tam-giay-A.png` — thớ mịn | 1080×1920 / 9:16 | (240.52, 233.52, 223.52) | 4.228 | 4.065 | 0.270% |
| `tam-giay-B.png` — sợi dài | 1080×1920 / 9:16 | (240.49, 233.50, 223.50) | 4.984 | 4.338 | 0.278% |
| `tam-giay-C.png` — loang mây | 1080×1920 / 9:16 | (240.50, 233.50, 223.50) | 4.061 | 3.087 | 0.348% |

Cả ba tấm đạt std tổng 3–5, std tần số cao 3.0–4.5, và chênh tâm/góc dưới 3%. Màu gần kem trà mục tiêu #F1EAE0; kênh lục đạt xấp xỉ 234. A/B/C dùng ba cấu trúc thớ riêng để nhận ra khác biệt ngay ở contact sheet.

Không có chữ, logo, watermark hoặc vật thể trong ba tấm trung tính. `xem-nhanh.png` gồm đủ 5 ảnh, có nhãn để phân biệt biến thể.
