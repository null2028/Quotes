# Tài sản thiết kế nền giấy (TQ3)

Agent D (GPT) làm theo tasks/TD1-thiet-ke-nen-giay.md và lưu thẳng vào đây; điều phối duyệt rồi mới giao TQ3.

## Bộ file mong đợi
| File | Vai trò | Dùng trong engine? |
|---|---|---|
| `tam-giay-A.png`, `tam-giay-B.png`, `tam-giay-C.png` | Tấm chất giấy TRUNG TÍNH (không vệt sáng, không vignette, không màu cam đậm), 1080×1920 hoặc lớn hơn cùng tỉ lệ 9:16 | CÓ (lớp nền tĩnh) |
| `tam-toi-A.png` (tuỳ chọn) | Phiên bản cho nền tối (WARM_NOIR) | CÓ nếu có |
| `bang-mau-dich-1.png`, `bang-mau-dich-2.png` | Ảnh ĐÍCH: nền giấy + ánh sáng + bóng, thể hiện cảm giác mong muốn | KHÔNG — chỉ để đối chiếu mắt |
| `ghi-chu-thiet-ke.md` | Ghi chú của chủ kênh (hướng sáng, độ đậm mong muốn) | Gemini đọc |

Quy ước: ánh sáng/bóng/vignette do ENGINE vẽ (đổi theo từng chén và theme), tấm giấy chỉ cung cấp chất liệu.
