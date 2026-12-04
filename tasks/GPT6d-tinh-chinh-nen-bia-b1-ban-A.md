# GPT6d — Tinh chỉnh nền bìa `b1` bản A (vòng cuối)

Tiếp GPT6c. Chủ kênh đã chốt **bản A** (`docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-3/bia-b1-A.png`). Vòng này chỉ **tinh chỉnh bản A**, giữ nguyên bố cục và mọi điểm đã đạt. Việc chỉ về ẢNH, ghi vào `docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-4/`, không sửa gì khác.

## Ảnh đầu vào (đưa vào công cụ làm tham chiếu)
1. `ra-3/bia-b1-A.png`: **ảnh nền phải giữ** (bố cục, vị trí và hình tờ giấy, viền gỗ đều ~60px trong ô cắt y 240–1680).
2. `public/nen-giay/thu-vien/b1.png`: **chuẩn về chất** (giấy, gỗ, nắng, bóng lá, lá, hoa) mà video đang dùng; bìa phải trông như cùng buổi chụp với video.
3. `docs/tham-chieu/bia-sach/bia-sach-tren-nen-bia-b1-A.png`: bìa đã ghép chữ lên bản A, để thấy vùng chữ cần tránh.

Ưu tiên SỬA bản A (dùng nó làm ảnh đầu vào chính). Nếu công cụ phải tạo lại, giữ bố cục bản A sát nhất có thể và đo lại mục "Giữ nguyên".

## Bốn điểm cần chỉnh
1. **Gỗ trầm hơn**: vân gỗ mềm, ít tương phản, tối và ấm như gỗ trong `b1.png`; bớt các vệt vân sáng sắc. Không đỏ/cam.
2. **Giấy khớp `b1` hơn**: giảm sáng giấy ~3–5% cho cùng độ sáng/tông kem trà với giấy trong `b1.png`; phá hoa văn thớ bị lặp (thớ ngẫu nhiên, chỗ dày chỗ thưa như `b1`).
3. **Nắng/bóng lá trên giấy**: thêm một vệt nắng xiên và bóng lá **rất mềm** rơi lên **rìa** tờ giấy (góc trên-phải và/hoặc mép trên-trái), như ánh sáng trong `b1.png`. **Tuyệt đối không** chạm vùng nội dung: header y540–590, cửa sổ hình x120–960 × y640–985, khối tên y1060–1340 (toạ độ khung 1080×1920). Trong các vùng này độ sáng chênh tối đa ~5%.
4. **Lá/hoa ló vào ô 3:4**: lá xanh mờ phông ló vào **góc trên-trái** ô cắt (y 240–1680), hoa trắng mờ ló vào **góc dưới-phải**, đủ thấy trên thumbnail. Chỉ nằm trên gỗ hoặc chạm mép giấy tối đa ~40px; không tới vùng nội dung.

## Giữ nguyên (tự kiểm, đo trên bản 1080×1920)
- Tờ giấy ≈ x 60–1020, y 300–1620; viền gỗ trong ô cắt mỗi cạnh 45–80px, chênh ≤ 20px.
- Mép giấy răng cưa xơ, thớ thật, không vệt kéo/đường ghép (lỗi của bản B lần trước).
- 2160×3840 PNG sRGB, không alpha (phóng Lanczos từ cỡ gốc công cụ được chấp nhận; ghi cỡ gốc).

## Trả (`ra-4/`)
`bia-b1-A2.png` (bản chính) và `bia-b1-A3.png` (một biến thể khác nhẹ ở lá/nắng), mỗi bản kèm `*-cat-3x4.png`; `so-sanh-A-A2-A3.png` (bản A cũ | A2 | A3 cạnh nhau, cả khung và bản cắt 3:4); `ghi-chu.md` (ảnh đầu vào, prompt, cỡ gốc, bảng tự chấm 4 điểm chỉnh + phần "Giữ nguyên" có số). Không giải thích dài. Xong báo "done".
