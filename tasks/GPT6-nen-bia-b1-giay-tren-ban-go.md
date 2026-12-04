# GPT6 — Thiết kế ảnh NỀN BÌA riêng cho tấm `b1` (giấy dó trên bàn gỗ), tối ưu cho ô 3:4 trên trang cá nhân

Việc chỉ về ẢNH. KHÔNG sửa code, KHÔNG sửa file nào ngoài thư mục `ra/` bên dưới.

## Bối cảnh
Kênh thơ ngắn Trà Nguội dùng tấm nền `b1` (tờ giấy dó trên bàn gỗ, nắng xuyên lá, lá xanh góc trên-trái, hoa trắng mờ góc dưới-phải) cho video. Bìa video (ảnh tĩnh 1080×1920) cũng dùng tấm này, nhưng trên lưới trang cá nhân TikTok, bìa bị cắt còn **3:4 (y 240–1680)**: mất hẳn gỗ trên và dưới, tờ giấy gần như tràn ô, mất cảm giác "một tấm thiệp đặt trên bàn". Thử co cả ảnh lại thì viền gỗ hai bên trái/phải lại quá dày so với trên/dưới.

Cần một **ảnh nền riêng cho bìa**, cùng chất liệu, cùng ánh sáng, cùng không khí với `b1`, nhưng **bố cục tính cho ô 3:4**: trong ô 3:4, tờ giấy được bao bởi một viền mặt bàn **mỏng và đều bốn phía**.

## Tệp (đọc)
Thư mục `docs/tham-chieu/nen-giay/gui-gpt/vong-6/`:
- `0-NEN-B1-hien-tai.png`: tấm `b1` (1080×1920), chuẩn về chất giấy, mép răng cưa, gỗ, nắng, lá, hoa. Giữ tinh thần này.
- `1-BIA-HIEN-TAI-chen-21.png`: bìa hiện tại do máy dựng trên `b1` (chữ, hình và vị trí chữ để biết vùng nội dung).
- `2-Y-TUONG-co-80-go-gia.png`: ý tưởng điều phối dựng tạm (co cả bìa 80%, gỗ bù là **gỗ giả ghép**, KHÔNG học theo phần gỗ đó). Chỉ để thấy cảm giác mong muốn ở hàng cắt 3:4, và thấy viền hai bên bị dày.
- `3-SO-DO-BIA-vung-giay-va-noi-dung.png`: sơ đồ đích (toạ độ trên khung 1080×1920).

## Yêu cầu bố cục (theo khung 1080×1920; ảnh xuất 2160×3840 thì nhân đôi)
1. **Tờ giấy** (mép răng cưa thật như `b1`): chiếm khoảng **x 60–1020, y 300–1620**. Trong ô 3:4 (y 240–1680) viền gỗ quanh giấy **~60px đều bốn phía** (trên/dưới/trái/phải chênh nhau không quá ~20px). Mép giấy tự nhiên, hơi xô lệch, KHÔNG phải hình chữ nhật hoàn hảo; có bóng đổ rất nhẹ lên gỗ như ảnh `b1`.
2. **Vùng nội dung trên giấy phải sạch và sáng đều** (máy sẽ đặt chữ/hình vào): header y≈540–590, cửa sổ hình x120–960 × y640–985, khối tên/phụ đề/số y≈1060–1340. Không bóng lá đậm, không vết ố, không thớ quá gắt trong các vùng này; nắng xiên nhẹ được phép nhưng phải êm.
3. **Ngoài ô 3:4** (y<240 và y>1680): vẫn là mặt bàn gỗ liền mạch cùng ánh sáng, để khi xem đủ 9:16 không lộ "ảnh ghép".
4. **Lá xanh** góc trên-trái và **hoa trắng mờ** góc dưới-phải (phông mờ như `b1`): đặt chủ yếu trên phần gỗ và ngoài ô 3:4; được ló nhẹ vào góc ô 3:4 cho sống động, nhưng **không đè lên tờ giấy quá ~40px** và không gần vùng nội dung.
5. **Màu và ánh sáng** khớp `b1` (kem trà ấm, không ngả cam; gỗ nâu ấm; nắng chiều xiên từ trên-phải). Tương phản cho chữ mực `#1E1B18`, chữ phụ `#6B6259`, chấm đỏ `#CE472E` trên giấy ít nhất như `b1`.
6. Không chữ, không logo, không đồ vật khác, không khung vẽ, không nếp gấp mới.

## Điều kiện để dùng được (tự kiểm; vi phạm thì làm lại, đừng gửi bản hỏng)
- Đúng 9:16, 2160×3840 (tối thiểu 1080×1920), PNG sRGB, không alpha, ghi rõ kích thước thật.
- Cắt thử y 240–1680 (trên khung 1080×1920): viền gỗ thấy đủ bốn phía, đều.
- Vùng nội dung sạch, sáng đều. Mép giấy sắc, không quầng sáng. Thớ giấy thật, không bệt, không lặp họa tiết. Gỗ thật, không lặp đối xứng.

## Trả
Lưu vào `docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra/`:
- `bia-b1-A.png`, `bia-b1-B.png`: hai bản khác nhau nhẹ (ví dụ vị trí/độ ló của lá và hoa, độ xô lệch của tờ giấy).
- `bia-b1-A-cat-3x4.png`, `bia-b1-B-cat-3x4.png`: bản cắt y 240–1680 để duyệt nhanh.
- `ghi-chu.md`: kích thước thật, prompt/lệnh đã dùng. Không giải thích dài.

Xong báo "done". Việc đo, chọn bản và đưa vào máy dựng bìa do điều phối giao task riêng.
