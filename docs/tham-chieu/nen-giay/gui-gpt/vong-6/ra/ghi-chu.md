# Bìa nền B1

- `bia-b1-A.png`, `bia-b1-B.png`: 2160×3840 px, PNG RGB, gắn profile sRGB, không alpha.
- Hai ảnh cắt xem nhanh: 2160×2880 px, vùng y=480–3360 trên khung 2160×3840 (tương ứng y=240–1680 trên khung 1080×1920).
- Nguồn tạo: ảnh tham chiếu `0-NEN-B1-hien-tai.png`; tạo ảnh bằng ImageGen, sau đó phóng Lanczos từ 941×1672 lên 2160×3840 và cắt 3:4 bằng FFmpeg. Ảnh sinh được tạo ở RGB, không alpha; gắn profile sRGB.

## Prompt chung
Ảnh nền tĩnh bìa dọc 9:16, chụp thẳng xuống mặt bàn gỗ nâu ấm liền mạch. Một tờ giấy dó kem trà, mép răng cưa tự nhiên hơi xô lệch, bóng tiếp xúc rất nhẹ. Bố cục theo khung 1080×1920: giấy khoảng x=60–1020, y=300–1620; khi cắt y=240–1680, viền gỗ mỏng đều khoảng 60 px bốn phía, chênh không quá 20 px. Phần giấy sạch, sáng đều ở vùng header y=540–590, cửa sổ hình x=120–960/y=640–985 và tên/phụ đề y=1060–1340. Nắng chiều xiên êm từ trên-phải, giấy kem ấm không cam, gỗ nâu ấm; lá xanh mờ góc trên-trái, hoa trắng mờ góc dưới-phải, chủ yếu ngoài vùng cắt và không đè giấy/nội dung. Chất liệu sợi giấy thật, vân gỗ tự nhiên không lặp. Không chữ, logo, đồ vật khác, khung, nếp gấp mới, quầng sáng, vết ố hay bóng lá đậm.

## Biến thể
- A: lá chỉ ló nhẹ vào góc trên-trái vùng cắt; tờ giấy nghiêng nhẹ theo chiều kim đồng hồ.
- B: lá ló rõ hơn một chút; tờ giấy dịch nhẹ sang trái và nghiêng rất nhẹ ngược chiều kim đồng hồ.

## Lệnh hậu kỳ
`ffmpeg -i <nguồn.png> -vf "scale=2160:3840:flags=lanczos,format=rgb24" -frames:v 1 <bia-b1-X.png>`

`ffmpeg -i <bia-b1-X.png> -vf "crop=2160:2880:0:480" -frames:v 1 <bia-b1-X-cat-3x4.png>`
