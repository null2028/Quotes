> **ĐÃ HUỶ 23/11** — chủ kênh: làm vậy là quá rối, chỉ cần GIỮ HÌNH GỐC và chỉnh cho đúng tư thế. Thay bằng `tasks/TB3-tra-hinh-goc-ngoi-truc-dien.md` (Gemini, không cần GPT). TD3 v1 giữ làm tham khảo.

# TD3b — Gọn lại dáng ngồi trực diện: CHỐT B1 (em) + A1 (anh) + tay chìa hoa của A2 (Agent D — GPT, chỉ làm hình)

Câu lệnh giao: `Đọc tasks/TD3b-gon-dang-ngoi-truc-dien.md và làm.`
Sau khi xong, chủ kênh báo điều phối "done TD3b" → điều phối duyệt → viết TB3 cho Gemini chép vào rig.

## Bối cảnh ngắn
TD3 (v1) đã xong: `docs/thiet-ke/ngoi-truc-dien/` (4 SVG A1/A2/B1/B2 + sheet + ghi chú). Chủ kênh/điều phối đánh giá:
- **B1 (em, sách dựng nghiêng, nền giấy lộ qua hai trang sách) là tốt nhất.**
- **A1 (anh, áo choàng liền)** giữ đúng chất bóng mực nhưng hơi tròn như quả trứng, cẳng chân dài mảnh.
- **A2**: nét tay chữ S + búp hoa 3 cánh đẹp, dùng cho khoảnh khắc cú lật. Phần thân A2 (cắt hông) không dùng.
- Cả 4 bản v1 dùng 11–16 hình/dáng: nhiều hơn mức "đơn giản" chủ kênh muốn. Phần NGUYÊN TẮC CHỦ ĐẠO bên dưới được bổ sung SAU khi bạn làm v1, nên đọc kỹ.
Chủ kênh: "nét vẽ đơn giản mà ĐÚNG TƯ THẾ mới chuẩn". Bản TB2 bị chê thô vì thêm chi tiết.

## Vai trò & ranh giới (như TD3)
Chỉ làm hình + ghi chú. KHÔNG sửa code, KHÔNG chạm `src/`, `server/`, `studio-ui/`, `data/`, `.agents/`, `tasks/`. Chỉ ghi vào `docs/thiet-ke/ngoi-truc-dien/v2/` (tạo mới, KHÔNG ghi đè v1). Nếu không tự lưu được: liệt kê chính xác tên file cần lưu, đừng nhờ chủ kênh sửa tên.

## NGUYÊN TẮC CHỦ ĐẠO: ĐƠN GIẢN NHƯNG ĐÚNG TƯ THẾ
- **Bài kiểm "tô đen hết":** tô đặc toàn bộ nhân vật thành một mảng đen; vẫn phải đọc ra "người ngồi trên ghế" và "đang cúi đọc / đang chồm tới".
- **Ngân sách nét (cứng):** anh trạng thái nghỉ ≤ 6 hình (áo, đầu, 2 chân, tối đa 2 hình phụ); em đọc sách ≤ 8 hình (áo, đầu, đuôi ngựa, 2 chân, sách tối đa 3 hình). Cấm: nếp áo xám, đổ bóng, chấm, gạch chéo, viền kép, khe sáng, viền `bg` quanh bộ phận.
- **Tư thế do đường bao quyết định:** gấu áo nằm trên mặt ghế (đáy áo xoè ra như đang ngồi lên), hai cẳng chân NGẮN thò dưới mép ghế, hơi tách; đầu hạ = cúi/chồm.
- **Tỷ lệ:** thân ngồi rộng ≈ 12–13 đơn vị (bằng Lữ khách nhìn ngang, KHÔNG 15.6), đầu r ≈ 4.2–4.5, tổng cao ngồi ≈ 46–50 đơn vị. Cẳng chân ngắn hơn v1 khoảng 1/4.
- **Tay:** trạng thái nghỉ KHÔNG vẽ tay (hai tay ẩn trong áo hoặc sau sách). Chỉ trạng thái chìa hoa mới có MỘT nét tay cong chữ S (như A2).
- Màu: chỉ `#1E1B18`, `#6B6259` (rất hạn chế), `#CE472E` (hoa). Không filter/gradient/mask.

## Cần giao (vào `docs/thiet-ke/ngoi-truc-dien/v2/`)
### 1. Anh — `anh-A1.svg` (một file, nhiều trạng thái bằng nhóm bật/tắt)
Nhóm `<g>` đặt tên cố định, gốc `(0,0)` = giữa hông tại mặt ghế, y âm hướng lên, đất ở y = +14 (như v1):
- `anh-nghi` (trạng thái nghỉ): áo liền, đầu, 2 chân. Ngồi thẳng nhẹ, đầu hơi hạ.
- `anh-chom`: cùng thân, đầu hạ thêm ~2.5 đơn vị và dịch nhẹ ra trước (dùng cho `leanDeg` dương). Có thể chỉ là phiên bản của riêng nhóm đầu + đỉnh áo.
- `anh-chia-hoa`: thêm nhóm `arm-give` (MỘT đường chữ S từ vai ra phía bên) + nhóm `hoa` (búp hoa 3 lớp cánh `#CE472E` đơn giản hoá từ A2, ≤ 3 hình, cỡ vừa tầm bàn tay, KHÔNG to hơn đầu).
Mỗi trạng thái nói rõ nhóm nào hiện.
### 2. Em — `em-B1.svg`
- `em-doc`: áo, đầu cúi, đuôi ngựa (1 hình), 2 chân, `sach` dựng nghiêng chữ V để lộ nền giấy qua hai trang (giữ ý B1), hai tay ẩn sau mép sách.
- `em-ha-sach`: sách hạ xuống đặt thấp trên đùi, đầu ngẩng/quay sang trái (hướng anh) — dùng cho đoạn cuối "em hạ sách xuống và nhìn hoa". Chỉ cần đầu + vị trí sách khác `em-doc`, thân giữ nguyên.
### 3. `sheet-v2.png`
Nền giấy kem `#F1EAE0`, ghế băng phía sau. Với mỗi trạng thái (anh-nghi, anh-chom, anh-chia-hoa, em-doc, em-ha-sach) vẽ 3 hàng: (a) phóng 6×, (b) CỠ THẬT trong khung video (cao ~50u trong khung 416×250), (c) **"tô đen hết"** (mọi hình tô `#1E1B18`, không viền, ở cỡ thật) để kiểm tra đọc tư thế. Đặt hai nhân vật cạnh nhau trên cùng một ghế ở ô cuối, cỡ thật, ở trạng thái cú lật (anh chìa hoa, em đọc sách) để duyệt cảnh tổng thể.
### 4. `ghi-chu-v2.md`
(a) Từng thay đổi so với v1 (đã bỏ gì, thu gì); (b) đếm số hình mỗi trạng thái so với ngân sách; (c) kết quả bài "tô đen hết" từng trạng thái, thành thật nếu có trạng thái chưa đạt; (d) **chỉ dẫn chép vào code cho Gemini (TB3):** danh sách tên nhóm, bảng toạ độ tham số hoá được (đầu hạ bao nhiêu theo `leanDeg`, vị trí sách giữa 2 trạng thái, độ dày nét theo vai trò), và điều rig hiện tại cần để vẽ ĐÚNG bản này (chỉ nêu cái thật sự cần). Mục tiêu của TB3 là CHÉP NGUYÊN đường vẽ từ SVG, không sinh giải phẫu.

## Nghiệm thu (điều phối + chủ kênh duyệt bằng mắt)
- [ ] Số hình trong ngân sách; không còn nếp xám/viền kép/khe sáng.
- [ ] "Tô đen hết" ở cỡ thật vẫn đọc: anh ngồi chồm, em cúi đọc.
- [ ] Ô cuối (hai người cạnh nhau, cú lật) nhìn tự nhiên, hoa nhỏ vừa tay, không che đầu em.
- [ ] SVG mở được, đúng gốc toạ độ, tên nhóm đúng bảng ở mục 1–2.
