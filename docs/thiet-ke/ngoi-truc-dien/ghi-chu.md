# Ghi Chú Thiết Kế — Dáng Ngồi Trực Diện Thanh Thoát (TD3)

> Tài sản trong thư mục `docs/thiet-ke/ngoi-truc-dien/`:
> - Tờ so sánh 2 cỡ (phóng 6× & cỡ thật trong khung video): `ngoi-truc-dien-sheet.png`
> - 4 file SVG gốc toạ độ `(0,0)` tại mặt ghế: `ngoi-truc-dien-A1.svg`, `ngoi-truc-dien-A2.svg`, `ngoi-truc-dien-B1.svg`, `ngoi-truc-dien-B2.svg`

---

## (a) Vì sao bản TB2 nhìn thô, nặng và chưa tự nhiên?

Phóng to `qa-artifacts-ci/TB2-danh-xung-sau.png` và đối chiếu với `src/kit/CloakedTraveler.tsx` (so với nhánh ngồi nghiêng `TB1b-trong-nha-mua.png`), **xác nhận phần lớn giả thuyết của điều phối** và chỉ rõ 5 nguyên nhân gốc:

1. **Tỷ lệ ngang quá rộng → khối đen nặng**: TB2 đặt `lapW = 11.4..12.2` (tổng rộng ~24.4u trên thân cao ~30u), rộng gần gấp đôi bề ngang Lữ khách nhìn ngang (~12–14u), khiến thân người thành khối chuông/thùng đặc nặng. *(Giả thuyết "thân đen nặng" — ĐÚNG.)*
2. **Mấu đầu gối tách bằng viền sáng quanh 2 khối riêng → giống quần soóc/lổn nhổn**: TB2 vẽ `leftKneeMoundD` / `rightKneeMoundD` có `stroke={bgColor}` bao kín cộng thêm 3 đường khe `bgColor` cắt ngang gấu áo; khi thu nhỏ về cỡ video, các nét sáng–tối xen kẽ nhau vỡ thành cụm lổn nhổn giống hai ống quần soóc vuông. *(Giả thuyết "mấu vuông/quần soóc & lổn nhổn" — ĐÚNG.)*
3. **Cẳng chân thẳng đứng 90° + bàn chân gạch ngang**: hai nét thẳng tắp `L ±7.2 0 L ±9.6 0` nhìn như chân ghế sắt `[ ]`, không có độ thu tự nhiên về cổ chân hay góc nghỉ của bàn chân. *(Giả thuyết "que thẳng mảnh" — ĐÚNG.)*
4. **Sách là một mảng xám đè lên khối đen**: `cuon_sach_em` vẽ chồng lên thân áo đen rộng hơn sách, ở cỡ nhỏ chỉ thấy một hình chữ nhật xám dính giữa ngực chứ không lộ dáng cánh mở của hai trang giấy. *(Giả thuyết "ô xám phẳng đè lên thân" — ĐÚNG.)*
5. **Tay là một nét cong đơn kèm viền sáng `bgColor` dày**: nét viền sáng bao ngoài cánh tay dán sát thân áo đen tạo cảm giác quai ấm/dây kẽm cứng, không có chuyển động vai → khuỷu → cổ tay mềm. *(Giả thuyết "tay cứng" — ĐÚNG.)*
6. **Ghi chú về nhánh nhìn ngang (`left`/`right`)**: qua `TB1b-trong-nha-mua.png`, nhánh ngồi nghiêng giữ tỷ lệ thon (~12–14u), đường lưng chữ C mượt và chân gập 2 xương rõ nên vẫn đạt chuẩn bản sắc; không cần sửa nhánh ngang trong phạm vi TB3.

---

## (b) Vì sao 4 phương án mới thanh thoát hơn — nét chính nằm ở đâu?

- **Thu gọn tỷ lệ chuẩn Trà Nguội**: bề rộng thân thu về **`13–15.6u`** (nữ `13.6u`, nam `15.6u`), đầu `r = 4.3–4.6u`, nét chân/tay mảnh hơn (`1.25–1.35` thay vì `1.6`), khôi phục cảm giác mảnh mai, tĩnh lặng của mực thuỷ mặc.
- **Bỏ hoàn toàn viền `bgColor` cắt nát đầu gối & tay**: đầu gối và cẳng tay hòa nhập tự nhiên bằng độ cong nét mực và độ đục loãng (`fill-opacity`) chứ không dùng nét trắng/kem khoét rãnh gây lổn nhổn ở cỡ nhỏ.
- **Chi tiết từng phương án**:
  - **A1 (Anh — áo choàng liền rủ mềm)**: 1 khối áo choàng liên tục vai xuôi, 2 nếp dọc mảnh `#6B6259`, 2 đầu gối bo tròn ẩn nhẹ dưới gấu áo, 2 cánh tay cong mềm từ vai xuống khuỷu tỳ gối; đầu hạ sát vai (`y = -31.4`) cho thấy trọng tâm đổ về trước ngay ở cỡ nhỏ.
  - **A2 (Anh — chia lớp đùi + chìa hoa đỏ)**: thân áo trên dừng ngang hông, 2 mảng đùi xám mực loãng (`#6B6259`, `0.24`) tách nhẹ khỏi thân giúp đọc rõ dáng đùi hướng ra trước; tay phải uốn chữ S mềm chìa **búp hoa hồng 3 lớp cánh `#CE472E`** thanh thoát thay cho chấm tròn.
  - **B1 (Em — sách mở dựng nghiêng trước ngực)**: vai nữ thu hẹp (`±3.8u`), thân áo tách khoảng sáng theo đúng dáng cánh mở chữ V của cuốn sách để **nền giấy kem lộ trực tiếp qua hai trang sách** (không dùng mảng xám đặc), hai tay ôm gọn mép ngoài sách, cẳng chân khép dịu.
  - **B2 (Em — sách đặt thấp trên đùi)**: thân áo trên liền mạch tối giản, đầu cúi sâu hơn (`y = -29.4`), sách mở đặt thấp trên đùi, hai cánh tay rủ dài mềm từ vai xuống giữ mép sách, cổ chân vắt nhẹ vào nhau tạo dáng trầm lắng rất đời.

---

## (c) Khuyến nghị chọn 1 phương án cho mỗi dáng

- **Dáng Anh: khuyến nghị `A1`** (kết hợp cánh tay phải vươn chữ S & búp hoa 3 cánh của `A2` khi đến cú lật chìa hoa).
  - *Lý do*: `A1` giữ trọn bản sắc áo choàng thuỷ mặc liền khối của Lữ khách Trà Nguội (không có đường cắt ngang hông dễ bị nhìn thành áo sơ mi + quần sáng như `A2` ở cỡ nhỏ), vẫn đọc rõ dáng chồm + đầu gối + hai tay đặt gối ở cả 6× lẫn cỡ thật.
- **Dáng Em: khuyến nghị `B1`** (nếu muốn thấy rõ hành động "đang đọc sách" ngay ở khung nhỏ của "Danh xưng"); **`B2`** là lựa chọn rất đẹp cho các câu chiêm nghiệm/trầm lắng hơn.
  - *Lý do*: ở cỡ thật trong khung video, cuốn sách dựng ngang ngực của `B1` tách hoàn toàn khỏi thanh ngang của mặt ghế băng (trong khi sách đặt thấp ở `B2` nằm sát thanh mặt ghế nên dễ bị lẫn nét với ghế nếu ghế đậm).

---

## (d) Những gì rig hiện tại KHÔNG làm được nếu muốn chuyển bản vẽ sang code (cho task TB3)

1. **Tỷ lệ bề ngang & độ dày nét riêng cho `frontSeated`**: `CloakedTraveler.tsx` đang dùng `lapW = 11.4..12.2` và `limbMult` cứng của dáng đứng; cần thu gọn về `~7.5–8.0` (nam) / `~6.8` (nữ) và bỏ toàn bộ `stroke={bgColor}` quanh đầu gối & tay.
2. **Cắt khoảng sáng của thân áo khi cầm sách (hoặc nền sách trùng màu nền giấy `palette.background`)**: hiện `CloakedTraveler` vẽ nguyên khối `cloak` đặc rồi prop sách vẽ đè lên ở lớp `fore`. Để đạt độ sáng thoáng của `B1`/`B2`, prop sách cần tô `fill: "bg"` (màu giấy nền thực tế, không viền xám đặc) với dáng cánh cong chữ V gọn, hoặc rig hỗ trợ `cloak` thu nhẹ/nhường không gian trước ngực.
3. **Đường cong tay 2 đoạn (vai → khuỷu → cổ tay) dạng cubic Bézier (`C`)**: rig hiện tại mới dùng 1 đường quadratic (`Q`) nên khuỷu tay bị tròn cứng; cần nâng lên cubic Bézier `C` có độ võng khuỷu tự nhiên (cả khi đặt gối lẫn khi vươn tay chìa hoa chữ S).
4. **Cẳng chân thu nhẹ về cổ chân & phân biệt dáng chân `lu_khach` vs `nguoi_b`**: hiện hai chân song song thẳng đứng `x = ±kneeX` cho cả hai vai; cần thêm độ cong nhẹ `C` cho ống chân + dáng chân khép/vắt nhẹ cho `role === "nguoi_b"` và mũi chân bo cong ngắn thay vì gạch ngang.
5. **Búp hoa nhiều cánh thanh thoát (ở mức prop cảnh)**: thay hình cầu đơn bằng 3 lớp cánh thuỷ mặc mảnh như `hand-prop` trong `A2`.

---

## (e) Chỉ dẫn / nguyên tắc dựng lại bản thiết kế

- **Hệ trục & tỷ lệ chuẩn**: `viewBox="-36 -46 72 66"`, gốc `(0,0)` đặt tại giữa hông trên mặt ghế băng, mặt đất tại `y = +14`, tổng chiều cao ngồi ~`48–50` đơn vị (khớp tỷ lệ ~`63–70` đơn vị khi đứng của `CloakedTraveler`).
- **Quy ước nhóm SVG bắt buộc**: tách riêng `<g id="cloak">`, `head`, `ponytail` (nữ), `thigh-knee-L/R`, `shin-foot-L/R`, `arm-L/R`, `book` / `hand-prop`; chỉ dùng `<path>`, `<circle>`, `<line>`; tuyệt đối không dùng `filter`/`gradient`/`mask`.
- **Bảng màu & vai trò nét**: chỉ dùng `#1E1B18` (mực chính), `#6B6259` (mực phụ), `#CE472E` (chỉ khi có vật đỏ); 3 bậc nét rõ (`chinh = 1.25–1.35`, `phu = 0.85–1.05`, `manh = 0.55`).
- **Kiểm chứng 2 cỡ bắt buộc**: luôn dựng song song **phóng 6×** (kiểm độ mượt đường Bézier & khớp vai/khuỷu/gối/ghế) và **cỡ thật 1.96px/đơn vị** (tương ứng khung `416×250` render ra `816×490` trong video `1080×1920`) trên nền giấy kem `#F1EAE0` có ghế băng tham chiếu phía sau.
