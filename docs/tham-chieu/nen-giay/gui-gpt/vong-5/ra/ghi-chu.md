# Ghi chú xử lý

- `A-nhe.png`, `B-manh.png`: PNG RGB, hồ sơ sRGB IEC61966-2.1 được nhúng, không alpha; mỗi ảnh 2160×3840 px, tỷ lệ 9:16.
- Nguồn: `1-ANH-GOC-941x1672-giay-tren-ban-go.png` (941×1672). Phóng bằng FFmpeg `scale=2160:3840:flags=lanczos`; không crop, xoay hay lật. Tỷ lệ gốc lệch 9:16 khoảng 0,05%, nên scale ngang co rất nhẹ để giữ trọn khung.
- Không dùng AI super-resolution hay sinh chi tiết. Lanczos nội suy để đạt kích thước đích, giữ lại cấu trúc và thớ gốc. PNG xuất `rgb24`; sau đó nhúng hồ sơ màu bằng `sips --embedProfile '/System/Library/ColorSync/Profiles/sRGB Profile.icc'`.
- Tăng sáng dùng FFmpeg `format=gbrp,geq=...` trong vùng có feather (x 100–2060, y 300–3300 trên canvas 2160×3840). Cường độ sáng tổng: A 6%, B 8%. Công thức bóng: luminance `Y=0.2126R+0.7152G+0.0722B`; chỉ nâng điểm tối hơn ngưỡng Y=205, giảm dần theo chiều xuống khung; hòa tối đa 10% (A) / 22% (B) về kem sáng RGB (238,222,196). Kênh G/B được tăng nhẹ để giảm sắc vàng-cam; không kênh nào bị giảm.
- A giữ bóng lá rõ hơn; B làm bóng lá thoáng hơn. Không thêm chi tiết mới.
