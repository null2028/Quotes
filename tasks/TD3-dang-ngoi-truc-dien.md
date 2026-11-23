# TD3 — Thiết kế dáng NGỒI TRỰC DIỆN thanh thoát cho Lữ khách và em (Agent D — GPT, chỉ làm hình, không viết code)

Câu lệnh giao: `Đọc tasks/TD3-dang-ngoi-truc-dien.md và làm.`
Sau khi xong, chủ kênh báo điều phối "done TD3" → điều phối duyệt ảnh → mới giao Gemini chuyển bản được chọn vào rig (task TB3).
TD2 (trang vở) vẫn TẠM DỪNG; không làm 2 task thiết kế cùng lúc, TD3 chỉ chạy khi chủ kênh giao.

## Vì sao
Chủ kênh duyệt kết quả TB2 (`qa-artifacts-ci/TB2-danh-xung-sau.png`, kịch bản "Danh xưng": anh và em ngồi trực diện trên ghế băng công viên) và nhận xét: **nét vẽ khá thô, không thanh thoát, không tự nhiên**. Điều phối phóng to khung thấy các điểm có thể gây cảm giác đó (chỉ là giả thuyết, Agent D tự nhìn và kết luận):
- thân áo choàng khi ngồi là khối đen nhìn nặng, có lớp mờ lổn nhổn; đầu thì đặc phẳng;
- đầu gối là hai mấu nhỏ tách bằng khe sáng nên nhìn như khối vuông/quần soóc;
- cẳng chân là que thẳng mảnh, đầu gối có chấm đen tròn;
- cuốn sách là ô xám phẳng đè lên thân;
- tay là một đường thẳng cứng từ vai, không có độ cong của cẳng tay/bàn tay.

## NGUYÊN TẮC CHỦ ĐẠO (chủ kênh nhấn mạnh 23/11): ĐƠN GIẢN NHƯNG ĐÚNG TƯ THẾ
Cái làm TB2 thô là THÊM CHI TIẾT (mấu đầu gối, chấm đen, đường tay, lớp mờ). Bóng mực tối giản chỉ đọc được bằng HÌNH KHỐI + TƯ THẾ, không bằng chi tiết giải phẫu. Bắt buộc:
- **Bài kiểm "tô đen hết":** tô đặc toàn bộ nhân vật thành một mảng đen, người xem vẫn phải đọc ra "người ngồi trên ghế" và "người đang cúi đọc / đang chồm tới". Nếu chỉ đọc được khi có chi tiết, bỏ phương án đó.
- **Ngân sách nét:** mỗi nhân vật tối đa ~6 `<path>`/hình (áo, đầu, đuôi ngựa nếu có, hai chân, và cùng lắm 1–2 nét tay). Không đổ bóng, không chấm, không gạch chéo, không viền kép, không khe sáng.
- **Tư thế do ĐƯỜNG BAO quyết định:** gấu áo nằm trên đường mặt ghế (đáy áo rộng ra như đang ngồi lên), hai chân ngắn thò dưới mép ghế hơi tách ra, đầu hạ/cúi/chồm để nói chồm hay đọc. Ưu tiên 1 đường cong dứt khoát hơn 3 nét nhỏ.
- Tay: nếu cần thì MỘT nét cong mềm (cẳng tay) hoặc để vật (sách, hoa) che bàn tay; không vẽ bàn tay chi tiết.
- Sách: một hình sáng, sạch, đọc được ngay ở cỡ thật, không phải ô xám đè lên thân.
Ghi chú cuối `ghi-chu.md` nói thêm: nếu thấy mặt trực diện khó đẹp trong ngôn ngữ bóng mực, đề xuất phương án THAY (ví dụ ngồi 3/4 hoặc hai người ngồi cạnh nhau nhìn ngang) và vẽ thêm 1 bản đối chiếu.

## Vai trò & ranh giới (đọc kỹ)
- Agent D chỉ làm TÀI SẢN HÌNH + ghi chú thiết kế. KHÔNG sửa code, KHÔNG chạm `src/`, `server/`, `studio-ui/`, `data/`, `.agents/`, `tasks/`, `docs/BAN-DO-HE-THONG.md`.
- Chỉ được ghi vào `docs/thiet-ke/ngoi-truc-dien/` (tạo mới). Đọc được mọi thứ.
- Nếu không tự lưu được file vào thư mục dự án: nói rõ cho chủ kênh, liệt kê chính xác tên file cần lưu, KHÔNG nhờ chủ kênh sửa tên giữa chừng.

## Đọc trước
- `AGENTS.md` (bản sắc kênh), `docs/thiet-ke/` (chuẩn nét cũ nếu có).
- `src/kit/CloakedTraveler.tsx`: chuẩn nét hiện tại của Lữ khách. Nhánh nhìn ngang (`left`/`right`) là mức nét tham chiếu (chủ kênh chưa phàn nàn về nhánh này; nếu Agent D thấy nhánh ngang cũng chưa đạt thì nói rõ trong ghi chú) — dáng mới phải ngang tầm hoặc hơn. Nhánh `isFront` là cái đang bị chê (áo choàng chuông `frontCloakD`, đầu, hai chân).
- `qa-artifacts-ci/TB2-danh-xung-truoc.png`, `TB2-danh-xung-sau.png` và `qa-artifacts-ci/TB2-danh-xung-v2.json` để biết cảnh dùng nó.
- Một cảnh ngồi nghiêng đã duyệt để so nét: `qa-artifacts-ci/TB1b-trong-nha-mua.png`.

## Bản sắc cần giữ
Kênh `@tranguoi.15s`, "Chút thơ, chút đời, chút ngẫm". Bóng mực tối giản của Lữ khách (áo choàng, đầu tròn), nét mảnh, mực đen nâu `#1E1B18`, nền giấy kem, MỘT điểm nhấn đỏ chu sa `#CE472E`. Tĩnh, lặng, tinh tế. KHÔNG đổi nhân vật thành hình hoạt hoạ có mặt mũi; vẫn là bóng mực nhưng dáng phải sống: biết ngồi, biết cúi, biết chồm.

## Cần giao (vào `docs/thiet-ke/ngoi-truc-dien/`)
### A. Hai dáng, mỗi dáng 2 phương án (A1/A2, B1/B2)
1. **Anh (Lữ khách) ngồi trực diện trên ghế băng, chồm nhẹ ra trước**, hai khuỷu tay đặt hờ lên đùi hoặc một tay chìa ra phía bên (chìa hoa). Chủ ý cho ra "người thật đang ngồi ghế công viên": trọng tâm đổ về phía trước, đầu gối đưa ra, bàn chân đặt vững.
2. **Em (có đuôi ngựa) ngồi trực diện, cúi đầu đọc cuốn sách mở cầm trước ngực**, hai tay đỡ hai mép sách, vai hơi thu.
Mỗi phương án nên khác nhau thật về cách xử lý (ví dụ A1 thân choàng liền, A2 thân choàng chia lớp ở đùi; B1 sách dựng nghiêng nhẹ, B2 sách đặt thấp trên đùi), không phải đổi màu.
### B. Định dạng
- `ngoi-truc-dien-sheet.png`: một tấm so sánh, nền giấy kem, 4 phương án cạnh nhau, **mỗi phương án vẽ ở hai cỡ**: cỡ thật trong cảnh (Lữ khách ngồi cao khoảng 50 đơn vị trong khung 416×250, tức nhìn nhỏ như trong video) và cỡ phóng 6×. Phải thấy rõ ở cả hai cỡ. Có ghế băng đặt phía sau để thấy quan hệ đầu gối/mặt ghế.
- `ngoi-truc-dien-<ten>.svg` cho từng phương án (A1, A2, B1, B2): SVG sạch, gốc toạ độ `(0,0)` = giữa hông tại mặt ghế, `y` âm hướng lên, đơn vị cùng thang với `CloakedTraveler` (Lữ khách đứng cao ~63–70 đơn vị). Tách NHÓM đặt tên: `cloak`, `head`, `ponytail` (nếu có), `thigh-knee-L/R`, `shin-foot-L/R`, `arm-L/R`, `book`/`hand-prop`. Chỉ dùng `<path>` và hình cơ bản; nét dùng độ dày theo vai trò (ghi chú rõ: nét chính / nét phụ / nét mảnh) để Gemini chuyển được sang `stroke` theo `role`. Không dùng filter, gradient, mask, ảnh nhúng, mã màu ngoài `#1E1B18`, một màu phụ xám mực, và `#CE472E` (chỉ nếu phương án có vật đỏ).
### C. Ghi chú thiết kế — `ghi-chu.md`
Trả lời: (a) điều gì khiến bản TB2 bị thô (xác nhận hoặc bác giả thuyết ở trên, nêu nguyên nhân thật); (b) vì sao mỗi phương án thanh thoát hơn, nét chính nằm ở đâu; (c) khuyến nghị 1 phương án cho mỗi dáng và lý do; (d) những gì rig hiện tại KHÔNG làm được nếu muốn đạt bản vẽ (ví dụ cần nét tay cong, cần lớp đùi riêng, cần đầu cúi), để Gemini biết phải mở rộng gì; (e) prompt/chỉ dẫn đã dùng để làm lại được.

## Không làm
Không đổi bản sắc nhân vật, không vẽ mặt, không thêm màu, không vẽ phông cảnh ngoài ghế băng làm tham chiếu, không đụng bất kỳ file nào ngoài `docs/thiet-ke/ngoi-truc-dien/`.

## Nghiệm thu (điều phối duyệt)
- [ ] Sheet nhìn ở cỡ thật vẫn thấy: ngồi trên ghế, đầu gối ra trước, em cúi đọc, anh chồm; nét thanh, không khối đen nặng.
- [ ] 4 SVG mở được, đúng gốc toạ độ, có đủ nhóm đặt tên, chỉ dùng màu cho phép.
- [ ] `ghi-chu.md` trả lời đủ (a)–(e).
Chủ kênh chọn bằng mắt phương án nào; chỉ khi đó điều phối viết TB3 cho Gemini.
