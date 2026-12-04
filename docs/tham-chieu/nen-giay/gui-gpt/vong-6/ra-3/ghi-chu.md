# Ghi chú tự kiểm — GPT6c nền bìa b1

## Công cụ và đầu vào
- Công cụ: image_gen tích hợp trong Codex; tạo 4 lượt, chọn 2 kết quả tốt nhất (lượt 3 làm A, lượt 2 làm B).
- Ảnh tham chiếu đã đưa vào công cụ: `public/nen-giay/nen-rieng/b-manh.png` (chất liệu); `docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-2/buoc-2-canvas-tam.png` (bố cục); `docs/tham-chieu/nen-giay/gui-gpt/vong-6/3-SO-DO-BIA-vung-giay-va-noi-dung.png` (sơ đồ vùng).
- Cỡ gốc công cụ: 941×1672 px, RGB. Chuẩn hóa thành 1080×1920, sau đó phóng Lanczos lên 2160×3840 px; không alpha.
- `so-sanh-voi-goc.png`: thứ tự từ trái qua phải là ảnh gốc, A, B.

## Prompt A
Tạo ảnh chụp thật nhìn thẳng từ trên xuống, cùng tông ảnh tham chiếu: giấy dó/giấy bông kem trà ấm, dày, thớ sợi rõ, mép xơ tự nhiên trên bàn gỗ nâu ấm sẫm, vân gỗ mềm và ít tương phản. Khung dọc 9:16; giấy chiếm khoảng 89% chiều ngang và từ 16% đến 84% chiều cao; khi cắt 12.5%–87.5% chiều cao còn viền gỗ mỏng đều khoảng 5.5%. Giữ trống vùng header y28–31%, cửa sổ x11–89%, y33–51%, vùng tên y55–70%; giấy sáng dịu đều. Nắng chiều xiên từ trên-phải, vệt nắng và bóng lá mờ, mạnh hơn ở rìa. Lá xanh mờ ở góc trên-trái và hoa trắng nhỏ mờ ở góc dưới-phải, hầu hết ngoài crop. Không chữ, đồ vật, logo, nếp gấp, gỗ cam/đỏ, vân sắc, lá/hoa nét hoặc bóng đậm trên vùng nội dung.

## Prompt B
Ảnh chụp mới nhìn từ trên xuống, dùng Image 1 làm chuẩn trực tiếp cho giấy, gỗ, nắng và lá hoa; Image 2 và 3 làm hướng dẫn bố cục. Tờ giấy dó kem trà có thớ nổi và mép xơ trên gỗ nâu ấm trầm, vân gỗ mềm ít tương phản. Khung 9:16, giấy chiếm 89% ngang, từ 16% đến 84% dọc; crop 12.5%–87.5% có viền gỗ đều khoảng 5.5%. Để trống header 28–31%, vùng chữ x11–89%, y33–51%, vùng tên y55–70%; giấy sáng dịu. Nắng chiều xiên trên-phải, bóng lá mờ chỉ rõ hơn ở mép. Lá xanh mờ ở trên-trái, hoa trắng mờ ở dưới-phải, chủ yếu trên gỗ. Không chữ, ký hiệu, logo, watermark, vật thể phụ, nếp gấp, gỗ đỏ/cam, vân sắc, lá nét hay bóng sâu giữa vùng chữ.

## Tự chấm so với ảnh gốc
| Hạng mục | Kết quả | Lý do |
|---|---|---|
| Giấy | Chưa đạt hoàn toàn | Màu kem, thớ nổi và mép xơ dày đạt; hoa văn thớ còn hơi lặp, giấy sáng hơn ảnh gốc. |
| Nắng | Đạt | Nắng xiên ấm từ trên-phải và vùng giữa đủ dịu để đặt chữ. |
| Gỗ | Chưa | Tông nâu trầm đúng hướng nhưng vân còn rõ/sắc hơn nền gỗ trong ảnh gốc. |
| Lá/hoa | Đạt | Cả hai có lá xanh và hoa trắng nhỏ mờ phông ở góc; B ló vào crop nhiều hơn A. |
| Tông | Chưa hoàn toàn | Tổng thể ấm và tương phản gần, nhưng giấy sáng và gỗ giàu chi tiết hơn ảnh gốc. |

## Crop và viền gỗ
Cắt từ bản 1080×1920 tại y=240–1680 thành 1080×1440 px. Đo xấp xỉ theo mép xơ ngoài cùng:
- A: trái 58 px, phải 57 px, trên 61 px, dưới 51 px; chênh lớn nhất 10 px.
- B: trái 59 px, phải 58 px, trên 60 px, dưới 60 px; chênh lớn nhất 2 px.
- Không thấy bóng đậm hoặc hoa/lá phủ vùng nội dung; B chỉ có một chút lá ở sát góc dưới-phải của crop.

Hai bản được giữ là kết quả tốt nhất trong 4 lượt. Đã kiểm tra ảnh ghép sau khi sửa dải bàn ở mép dưới B; PNG cuối có hồ sơ sRGB IEC61966-2.1, RGB 8-bit, không alpha. Các mục chưa đạt ở bảng trên được ghi nhận để người duyệt cân nhắc.
