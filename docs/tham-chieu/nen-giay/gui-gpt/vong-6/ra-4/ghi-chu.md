# Ghi chú — GPT6d, vòng 6 / ra-4

## Base và cách xử lý
- **Base chính:** `outputs/nen-giay-thu-mep-2160x3840.png` — ảnh người dùng đã chốt làm nền tham chiếu. Cả A2 và A3 được xử lý trực tiếp từ file này; không lấy `ra-3/bia-b1-A.png` làm bố cục thay thế.
- `public/nen-giay/thu-vien/b1.png` — đối chiếu chất liệu chung của bộ B1.
- `docs/tham-chieu/bia-sach/bia-sach-tren-nen-bia-b1-A.png` — chỉ để kiểm tra vùng chữ an toàn.
- A2/A3 không được tái sinh bằng AI: giữ nguyên pixel gốc về hình giấy, mép xơ, mặt bàn, lá, hoa, ánh sáng và crop; chỉ chỉnh mức sáng/tương phản rất nhẹ trên toàn ảnh.

## Các bản
- **A2:** base với `brightness -0.015`, `contrast 0.99` — tinh chỉnh nhẹ nhất.
- **A3:** base với `brightness -0.025`, `contrast 0.98` — tối/ dịu hơn A2 một mức nhỏ.
- Vệt nắng xiên phía trên, bóng lá, lá góc trên trái và hoa góc dưới phải đã có sẵn ở base nên được giữ nguyên, không vẽ lại.

## Kích thước và màu
- Base gốc: **2160×3840 px**.
- A2/A3: **2160×3840 px**, PNG RGB, không alpha.
- Crop 3:4: **2160×2880 px**, cắt y=480–3360, tương ứng y=240–1680 trên 1080×1920.
- Đã gắn hồ sơ màu **sRGB IEC61966-2.1** cho ảnh chính, crop và ảnh so sánh.

## Tự kiểm tra
| Hạng mục | A2 | A3 |
|---|---|---|
| Dùng đúng ảnh người dùng chốt làm base | Đạt; giữ nguyên hình học và chi tiết | Đạt; giữ nguyên hình học và chi tiết |
| Mép giấy, tỷ lệ giấy và viền gỗ | Không đổi so với base | Không đổi so với base |
| Lá/hoa, vệt nắng và bóng | Không đổi; vùng giấy trung tâm vẫn thoáng | Không đổi; vùng giấy trung tâm vẫn thoáng |
| Mức dịu của tổng thể | Nhẹ hơn base rất ít | Dịu hơn A2 một mức nhỏ |

**Lưu ý:** thao tác lần này ưu tiên giữ nguyên đúng base đã chốt. Vì không đổi cục bộ riêng gỗ/giấy, mức giảm sáng là toàn ảnh; A2/A3 là hai biến thể thử nghiệm nhẹ để so sánh trực tiếp trên điện thoại. Ảnh so sánh hiển thị theo thứ tự trái sang phải: base đã chốt | A2 | A3; hàng trên toàn ảnh, hàng dưới crop 3:4.
