# GPT1 — Thiết kế nền giấy + ánh sáng xuyên chéo cho video Trà Nguội (dán nguyên văn cho GPT, kèm 4 ảnh 1–4)

## Vai trò và mục tiêu
Bạn là nhà thiết kế nền (background designer). Hãy tạo ra các ảnh nền giấy có ánh sáng tự nhiên cho video thơ ngắn dọc 9:16 (1080×1920) của kênh TikTok "Trà Nguội". Nền sẽ nằm dưới một minh hoạ nhỏ (sân khấu) và khối chữ thơ. Ảnh phải đẹp và "thật" như một bức ảnh chụp tờ giấy dưới nắng, nhưng yên tĩnh, không chi tiết nặng.

## 4 ảnh đính kèm và cách dùng
1. THAM-CHIEU: ảnh mẫu từ một video TikTok mình thích (tờ giấy dày kem, nắng xuyên chéo, bóng đổ mềm, chữ như in lên giấy). Học cảm giác CHẤT LIỆU và ÁNH SÁNG. KHÔNG bắt chước nền tối, mép giấy xé, kẹp giấy, chữ, hay cây phía trước: nền của mình là giấy phủ KÍN cả khung.
2. KHUNG-VIDEO-HIEN-TAI: khung video thật bây giờ (nền còn phẳng). Cho thấy NỘI DUNG sẽ nằm trên nền: minh hoạ nhỏ ở trên, 4–6 dòng chữ ở giữa-dưới. Nền mới sẽ thay nền phẳng này.
3. SO-DO-VI-TRI: sơ đồ vị trí các vùng nội dung và 3 vệt sáng-tối. CHỈ để hiểu vị trí. Đừng vẽ lại các khung, nhãn chữ hay đường kẻ trong sơ đồ.
4. KHONG-LAM-NHU-THE: ví dụ SAI của mình: giấy sần như da/vữa, có bóng lá. Không muốn hạt sần, không muốn bóng lá.

## Chất liệu
- Giấy bông (cotton rag) trắng kem ấm, sợi mịn, không đều, mờ (matte), loang rất nhẹ như giấy thủ công.
- Bề mặt êm. KHÔNG nốt gồ/dập nổi, KHÔNG kiểu da, vữa, vỏ cam, KHÔNG nếp gấp, KHÔNG nhăn, KHÔNG mép giấy.
- Vùng được chiếu sáng: kem ấm khoảng RGB (224, 210, 192). Không ngả vàng nâu, không xám.

## Ánh sáng (quan trọng nhất)
- Một nguồn nắng tự nhiên NGOÀI khung ở góc TRÊN-PHẢI, chiếu chéo qua tờ giấy như nắng qua cửa sổ hoặc rèm mỏng.
- Các dải sáng-tối mép MỀM, chạy từ trên-phải xuống dưới-trái khoảng 55° so với phương ngang. Mép chuyển tiếp mềm (khoảng 80–150 px trên ảnh rộng 1080 px), không bao giờ cứng như mành lá sách.
- Tổng cộng 3 dải bóng (toạ độ theo % của ảnh 9:16 cuối cùng):
  1) Dải nhạt, ngắn ở góc trên-trái: cắt cạnh trên ở khoảng 37% tính từ trái, cắt cạnh trái ở khoảng 30% tính từ trên. Tối hơn vùng sáng khoảng 8%.
  2) Dải ĐẬM NHẤT: vào ở cạnh phải khoảng 22% từ trên, ra ở cạnh dưới khoảng 4% từ trái. Rộng khoảng 130 px. Tối hơn vùng sáng khoảng 20%.
  3) Dải vừa: vào ở cạnh phải khoảng 51% từ trên, ra ở cạnh dưới khoảng 40% từ trái. Tối hơn khoảng 12%.
- Giữa dải 1 và dải 2 là hành lang sáng rộng chạy qua phần trên-giữa khung.
- Màu bóng: nâu-xám ấm trung tính, khoảng RGB (178, 164, 148). KHÔNG ngả hồng, tím, xanh, ô-liu.
- Vignette nhẹ: góc và mép tối hơn 6–10%.

## Vùng nội dung (theo % chiều cao ảnh): phải rất êm
- 0–9%: bị giao diện TikTok che.
- 14–17%: dòng tiêu đề nhỏ (header).
- 18–43%: sân khấu có minh hoạ nhỏ (nằm trong hành lang sáng, x từ 12% đến 88%).
- 45–80%: khối chữ thơ (x từ 11% đến 78%). Dải đậm nhất đi chéo qua khối này nhưng không được làm chữ khó đọc.
- 80–100%: bị caption TikTok che; cột nút phải (x > 79%, y 47–80%) cũng bị che.
- Trong vùng 14–80% chiều cao: CHỈ có gradient sáng/tối mềm và sợi giấy rất mịn. Không chi tiết sắc, không đốm, không vân nổi bật.

## Tuyệt đối không có
Lá, cành, cây, khung cửa sổ hay song cửa, đồ vật, bàn tay, chữ, logo, watermark, nền bàn, mép giấy, nếp gấp, vết bẩn, kẹp giấy.

## Kích thước và số lượng
- Tỉ lệ 9:16, càng cao độ phân giải càng tốt (lý tưởng 1080×1920 trở lên).
- Nếu công cụ chỉ ra được 2:3 (ví dụ 1024×1536): mình sẽ cắt đều hai bên về 9:16, nên đặt các dải theo đúng % ở trên rồi để phần 8% mỗi bên mép chỉ là giấy êm.
- Tạo 4 biến thể:
  A) ánh sáng tự nhiên rõ nét vừa phải (đúng như mô tả).
  B) mềm hơn, ít tương phản hơn (dải đậm nhất chỉ tối khoảng 14%).
  C) CHỈ MỘT dải sáng rộng chéo thay vì ba dải.
  D) như A nhưng ấm hơn một chút.
- Mỗi ảnh gửi kèm prompt bạn đã dùng, để mình tinh chỉnh tiếp.
- Ảnh nên là ảnh đơn, không chia ô, không viền, không chữ.
