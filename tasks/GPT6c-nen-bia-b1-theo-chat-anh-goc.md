# GPT6c — Nền bìa `b1` cho ô 3:4: vẽ MỚI nhưng giữ ĐÚNG CHẤT ảnh gốc (dùng ảnh tham chiếu làm đầu vào)

Thay GPT6/GPT6b. Công cụ ảnh của bạn nhận ảnh tham chiếu nhưng không nhận mặt nạ, nên **không cần giữ đúng pixel**. Yêu cầu: ảnh mới phải **cùng chất** ảnh gốc (người xem thấy như cùng một buổi chụp, cùng tờ giấy, cùng bàn, cùng nắng), chỉ khác **bố cục** để làm bìa TikTok.

Việc chỉ về ẢNH. Ghi vào `docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-3/`. Không sửa gì khác.

## Ảnh đầu vào (BẮT BUỘC đưa vào công cụ tạo ảnh làm tham chiếu, không chỉ mô tả bằng chữ)
1. `public/nen-giay/nen-rieng/b-manh.png`: **ảnh chuẩn về chất** (giấy, gỗ, nắng, lá, hoa).
2. `docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-2/` canvas bước 2 (tờ giấy thật đã co về đúng khung đích) nếu có: **ảnh chuẩn về bố cục**.
3. `docs/tham-chieu/nen-giay/gui-gpt/vong-6/3-SO-DO-BIA-vung-giay-va-noi-dung.png`: sơ đồ vùng.
Nếu công cụ chỉ nhận một ảnh: đưa ảnh 1, mô tả bố cục bằng chữ.

## Giữ ĐÚNG CHẤT (so trực tiếp với `b-manh.png`; đây là những điểm bản GPT6 lần trước làm sai)
- **Giấy**: giấy dó/giấy bông thủ công màu kem trà ấm, thớ sợi nổi rõ, mép **răng cưa xơ tự nhiên** dày dặn như ảnh gốc; KHÔNG phẳng, KHÔNG giấy in bình thường.
- **Nắng**: nắng chiều ấm xiên từ trên-phải, có **vệt nắng và bóng lá mềm, mờ** rơi trên cả gỗ và giấy (nhẹ hơn ảnh gốc trong vùng nội dung). KHÔNG ánh sáng đều phẳng kiểu studio.
- **Gỗ**: nâu ấm **sẫm, trầm, hơi tối**, vân mềm, có chỗ chìm trong bóng; KHÔNG gỗ cam/đỏ, KHÔNG mắt gỗ sắc nét kiểu ảnh kho.
- **Lá và hoa**: **mờ phông, nhoè** (ở tiền cảnh, ngoài độ nét) như ảnh gốc; lá xanh ở góc trên-trái, hoa trắng nhỏ ở góc dưới-phải. KHÔNG nét căng.
- Tông tổng thể, độ tương phản, độ ấm giống ảnh gốc; góc chụp thẳng từ trên xuống.

## Bố cục mới (khung 1080×1920; ảnh xuất cao hơn thì quy đổi)
- Tờ giấy khoảng **x 60–1020, y 300–1620** (tỉ lệ "béo" hơn ảnh gốc). Khi cắt **y 240–1680** (ô 3:4 trang cá nhân), thấy **viền gỗ mỏng ~60px đều bốn phía**.
- Vùng nội dung trên giấy **sạch, sáng đều, chỉ có nắng rất êm**: header y540–590, cửa sổ hình x120–960 × y640–985, khối tên y1060–1340. Bóng lá đậm chỉ ở rìa giấy/ngoài giấy.
- Lá/hoa chủ yếu trên gỗ và ngoài ô 3:4, được ló nhẹ vào góc ô 3:4, không đè giấy quá ~40px.
- Không chữ, logo, đồ vật khác, khung, nếp gấp mới.

## Độ phân giải
Tạo ở cỡ lớn nhất công cụ cho phép, tỉ lệ 9:16. Phóng lên 2160×3840 (Lanczos chấp nhận được cho bìa). Ghi rõ cỡ gốc khi tạo.

## Tự kiểm trước khi nộp (ghi vào `ghi-chu.md`; bản nào trượt thì làm lại, tối đa 4 lượt, nộp 2 bản tốt nhất)
- Đặt cạnh `b-manh.png` (ghép 2 ảnh `so-sanh-voi-goc.png`): giấy, gỗ, nắng, lá, hoa có "cùng một buổi chụp" không. Tự chấm từng mục: giấy / nắng / gỗ / lá-hoa / tông (đạt hoặc chưa, một câu lý do).
- Cắt y 240–1680 (trên bản 1080×1920): đo viền gỗ 4 cạnh (px), chênh ≤ 20px.
- Vùng nội dung không có bóng đậm, lá, hoa.

## Trả (`ra-3/`)
`bia-b1-A.png`, `bia-b1-B.png` (2160×3840 PNG sRGB, không alpha), `*-cat-3x4.png`, `so-sanh-voi-goc.png`, `ghi-chu.md` (công cụ, ảnh đầu vào đã đưa, prompt, cỡ gốc, bảng tự chấm). Không giải thích dài. Xong báo "done".
