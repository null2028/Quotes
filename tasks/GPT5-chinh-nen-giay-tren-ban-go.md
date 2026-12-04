# GPT5 — Chỉnh ảnh nền "giấy dó trên bàn gỗ": nâng độ phân giải + nâng sáng vùng bóng

Việc chỉ về ẢNH. KHÔNG sửa code, không sửa file nào ngoài thư mục `ra/` bên dưới.

## Bối cảnh
Chủ kênh chọn một ảnh giấy dó đặt trên bàn gỗ (có bóng lá và hoa phông mờ) để dùng THỬ làm nền đặc biệt cho video dọc 9:16 (1080×1920) của kênh Trà Nguội. Bố cục và không khí đã chọn, **chỉ CHỈNH, không vẽ lại.** Đây là ngoại lệ có chủ đích cho đúng ảnh này; các brief cũ "không bóng lá, không bàn" vẫn áp dụng cho thư viện, đừng áp ngược lại.

Trên nền này video đặt: chữ mực đen nâu `#1E1B18`, chữ phụ nâu xám `#6B6259`, một vật đỏ chu sa `#CE472E`, hình Lữ khách bằng mực đen.

## Tệp
- **Ảnh gốc (đọc)**: `docs/tham-chieu/nen-giay/gui-gpt/vong-5/1-ANH-GOC-941x1672-giay-tren-ban-go.png` (941×1672, quá nhỏ).
- **Sơ đồ vùng nội dung (đọc)**: `docs/tham-chieu/nen-giay/gui-gpt/vong-5/2-SO-DO-VUNG-NOI-DUNG-tren-nen-nay.png`. Chữ và hình trong sơ đồ chỉ là mẫu giả lập chỉ vị trí, không phải thứ cần vẽ. Khung xanh dương: dải tiêu đề. Xanh lá: sân khấu. Hồng: khối chữ thơ.
- **Đầu ra (ghi)**: thư mục `docs/tham-chieu/nen-giay/gui-gpt/vong-5/ra/` (tạo nếu chưa có).

## Số đo hiện trạng (đo thật, ảnh quy về 1080×1920) và mục tiêu
| Chỉ số | Hiện tại | Cần |
|---|---|---|
| Tương phản chữ mực, dải tiêu đề (tệ nhất) | 5,8 | ≥ 7 |
| Tương phản chữ mực, sân khấu (tệ nhất) | 6,5 | ≥ 7 |
| Tương phản chữ mực, khối chữ (tệ nhất) | 8,1 | giữ ≥ 8 |
| Vật đỏ/nền, trung vị (chỗ bóng tệ nhất) | 2,8 (1,6–1,75) | ≥ 3 (≥ 2) |
| Chữ phụ nâu xám/nền, trung vị | 3,2–3,7 | ≥ 4,5 |

## Cần làm (theo thứ tự ưu tiên)
1. **Độ phân giải.** Xuất đúng 9:16, không viền, không cắt lệch. Mục tiêu **2160×3840**, tối thiểu **1080×1920**. Phóng lên giữ thớ giấy thật: vân sợi sắc tự nhiên, không "nhựa", không bệt, không quầng sáng ở mép răng cưa, không hạt nhiễu mới. Nếu không xuất thẳng được 2160×3840 thì xuất kích thước lớn nhất có thể và ghi rõ kích thước thật.
2. **Nâng sáng vùng bóng (quan trọng nhất).** Làm bóng lá MỀM và NHẠT đi rõ rệt nhưng vẫn còn dấu vết nắng xuyên lá. Nâng vùng bóng khoảng 8–10% về phía màu giấy chung, nâng nhẹ sáng tổng mặt giấy trong vùng nội dung khoảng 5–8%. Giảm nhẹ độ vàng-cam để màu giấy là **kem trà ấm**, không ngả cam (để đỏ chu sa nổi hơn). Không làm tối thêm chỗ nào, không thêm bóng mới, không xoá hẳn bóng.
3. **Vùng nội dung** (theo % chiều cao khung 9:16): 14–17% dải tiêu đề (cần sáng nhất sau chỉnh); 18–43% sân khấu (sáng và êm, không điểm nhấn mạnh); 45–80% khối chữ thơ (giữ hoặc sáng hơn chút, không thêm chi tiết). Lá xanh góc trái-trên chỉ chiếm 0–13% chiều cao, hoa góc phải-dưới chỉ từ 75% trở xuống: giữ đúng phạm vi, không để lan vào vùng nội dung.
4. **Giữ nguyên**: hình dạng, vị trí, mép răng cưa của tờ giấy; vân giấy; bàn gỗ tối bao quanh; lá xanh và hoa trắng mờ. Không thêm chữ, đồ vật, hoa văn, khung, logo, nếp gấp, vết ố. Không đổi góc nhìn, không crop, không xoay, không lật.

## Điều kiện để dùng được (tự kiểm; vi phạm thì làm lại, đừng gửi tấm hỏng)
- Đúng 9:16, không viền, ghi rõ kích thước.
- Dải tiêu đề: chỗ tối nhất vẫn sáng rõ, không còn mảng bóng tối thấy được trên nền kem.
- Sân khấu: không còn mảng bóng nặng, chuyển sáng-tối êm.
- Màu giấy kem trà, không ngả cam.
- Mép răng cưa sắc, không quầng sáng. Thớ giấy thật, không bệt, không lặp họa tiết.
- Không có chi tiết mới nào so với ảnh gốc.

## Trả
Lưu vào `ra/`, PNG sRGB, không kênh alpha:
- `A-nhe.png`: chỉ nâng sáng vùng bóng khoảng 8–10% và nâng sáng tổng nhẹ; bóng lá vẫn thấy rõ nhưng nhạt hơn.
- `B-manh.png`: bóng lá chỉ còn thoáng (gợn sáng-tối rất mờ ở góc trái-trên), sáng tổng nâng thêm; vẫn còn cảm giác nắng.
- `ghi-chu.md`: kích thước thực của từng ảnh + prompt/lệnh đã dùng. Không giải thích dài.

Xong thì báo "done". Việc đo lại bốn chỉ số, chọn bản và nạp vào Studio (TQ46) do người điều phối làm, không phải việc của task này.
