# GPT6b — Nền bìa `b1` cho ô 3:4: SỬA TRÊN ẢNH THẬT (giữ nguyên tờ giấy), không vẽ mới

Làm lại GPT6. Lần trước ảnh bị **vẽ mới từ chữ** (giấy phẳng, mất nắng và bóng lá, gỗ cam kiểu ảnh kho, hoa nét căng, lại phóng từ 941×1672): KHÔNG dùng được. Lần này tờ giấy phải là **đúng pixel của ảnh thật**; AI chỉ được vẽ phần mặt bàn quanh giấy.

Việc chỉ về ẢNH. KHÔNG sửa code dự án, KHÔNG ghi ngoài `docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-2/`. Script phụ trợ (Python/PIL/numpy/ffmpeg) để trong chính `ra-2/`.

## Nguồn
- **Ảnh gốc độ phân giải cao**: `public/nen-giay/nen-rieng/b-manh.png` (2160×3840, đây là nguồn của tấm `b1`). Chỉ ĐỌC.
- Tham chiếu: `docs/tham-chieu/nen-giay/gui-gpt/vong-6/` (`0-NEN-B1-hien-tai.png`, `1-BIA-HIEN-TAI-chen-21.png`, `3-SO-DO-BIA-vung-giay-va-noi-dung.png`). Đọc lại yêu cầu bố cục ở `tasks/GPT6-nen-bia-b1-giay-tren-ban-go.md` (tờ giấy x 60–1020, y 300–1620 trên khung 1080×1920; viền gỗ ~60px đều bốn phía trong ô cắt y 240–1680; vùng nội dung sạch).

## Vì sao không co đều được
Tờ giấy gốc cao và hẹp (~1032×1664 trên khung 1080×1920). Khung đích ~960×1320. Co đều thì hai bên gỗ dày. Phải **co không đều**: ngang ≈ 0,93, dọc ≈ 0,79 (tính lại theo mép giấy đo thật).

## Các bước (làm đúng thứ tự, mỗi bước lưu ảnh trung gian vào `ra-2/buoc-N-*.png`)
1. **Tách tờ giấy bằng code**: dựng mặt nạ tờ giấy từ `b-manh.png` (ngưỡng sáng + làm sạch hình thái, giữ trọn mép răng cưa và bóng tiếp xúc sát mép ~6–10px). Lưu mặt nạ.
2. **Co không đều bằng code** (Lanczos) tờ giấy + mặt nạ về khung đích (trên canvas 2160×3840: x 120–2040, y 600–3240). Nắng xiên và bóng lá trên giấy đi theo, KHÔNG xoá, KHÔNG làm phẳng. Đặt lên canvas 2160×3840, phần ngoài giấy tô tạm màu gỗ trung bình.
3. **Vẽ phần mặt bàn bằng AI ở chế độ SỬA ẢNH CÓ ẢNH ĐẦU VÀO + MẶT NẠ** (inpainting): ảnh đầu vào là canvas bước 2, mặt nạ = mọi thứ NGOÀI tờ giấy. Nội dung cần vẽ: mặt bàn gỗ nâu ấm cùng chất gỗ, cùng hướng nắng chiều từ trên-phải và cùng các vệt nắng như phần gỗ trong `b-manh.png`; lá xanh mờ phông ở góc trên-trái, hoa trắng mờ phông ở góc dưới-phải (giống `b-manh.png`), chủ yếu ngoài ô cắt 3:4.
   - **Nếu công cụ tạo ảnh của bạn KHÔNG nhận được ảnh đầu vào/mặt nạ** (chỉ nhận chữ): DỪNG, ghi rõ vào `ra-2/ghi-chu.md` "công cụ không hỗ trợ sửa ảnh có đầu vào", nộp các bước 1–2, KHÔNG tự vẽ mới từ chữ.
   - Nếu chỉ sửa được ở độ phân giải thấp hơn: sửa ở cỡ lớn nhất có thể; phóng lên **chỉ phần gỗ** (gỗ mờ nắng không cần nét như giấy).
4. **Dán lại tờ giấy thật lên trên** (code): đè đúng pixel giấy của bước 2 lên kết quả bước 3 theo mặt nạ, hoà mép 2–3px để không lộ đường cắt; giữ bóng tiếp xúc nhẹ của giấy lên gỗ.
5. Làm **hai bản A/B** khác nhau ở phần gỗ/lá/hoa (giấy giống hệt nhau).

## Tự kiểm (bắt buộc, ghi số vào `ghi-chu.md`; sai thì làm lại)
- **Giấy là ảnh thật**: trong mặt nạ giấy, chênh lệch so với ảnh bước 2 = 0 (trừ dải hoà mép 2–3px).
- **Viền gỗ trong ô cắt y 240–1680** (đo trên bản thu về 1080×1920): trên/dưới/trái/phải, mỗi cạnh 45–80px, chênh nhau ≤ 20px.
- **Vùng nội dung** (header y540–590, cửa sổ hình x120–960 y640–985, khối tên y1060–1340): không có lá/hoa/gỗ lấn vào; độ sáng không có mảng tối mới.
- **Liền mạch**: không đường ghép thấy được ở 100% giữa gỗ AI và mép giấy; gỗ không lặp đối xứng.
- Ảnh xuất 2160×3840 PNG sRGB, không alpha.

## Trả (trong `ra-2/`)
`bia-b1-A.png`, `bia-b1-B.png`, `bia-b1-A-cat-3x4.png`, `bia-b1-B-cat-3x4.png`, `mat-na-giay.png`, các `buoc-N-*.png`, script đã dùng, `ghi-chu.md` (công cụ/chế độ AI đã dùng, prompt, số tự kiểm). Không giải thích dài. Xong báo "done".
