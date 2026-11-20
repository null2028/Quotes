# TD1 — Thiết kế tài sản nền giấy cho Trà Nguội (Agent D — GPT, chỉ làm hình, không viết code)

Câu lệnh giao: `Đọc tasks/TD1-thiet-ke-nen-giay.md và làm.`
Sau khi xong, chủ kênh báo điều phối "done TD1" → điều phối duyệt ảnh → mới giao TQ3 cho Gemini.

## Vai trò & ranh giới (đọc kỹ)
- Agent D chỉ làm TÀI SẢN HÌNH ẢNH + ghi chú thiết kế. KHÔNG sửa code, KHÔNG sửa AGENTS.md/docs/BAN-DO-HE-THONG.md, KHÔNG chạm `src/`, `server/`, `studio-ui/`, `data/`, `.agents/`.
- Chỉ được ghi vào: `public/nen-giay/` (file thiết kế) và `docs/thiet-ke/` (nếu cần ghi chú thêm). Đọc được mọi thứ.
- Đọc trước: `AGENTS.md` (mục bản sắc kênh), `public/nen-giay/README.md`, `tasks/TQ3-nen-giay.md` (để biết Gemini sẽ dùng file thế nào).
- Nếu không tự lưu file được vào thư mục dự án: nói rõ cho chủ kênh, KHÔNG nhờ chủ kênh sửa tên giữa chừng; liệt kê chính xác tên file cần lưu.

## Bản sắc cần giữ
Kênh `@tranguoi.15s`, thơ/quote ngắn tiếng Việt, "Chút thơ, chút đời, chút ngẫm". Giấy dó/giấy thủ công kem trà ấm (tâm `#F1EAE0`, mép `#DFD5C5`), mực đen nâu `#1E1B18`, MỘT điểm nhấn đỏ chu sa `#CE472E`. Tĩnh, lặng, thủ công, sang; KHÔNG rực rỡ, KHÔNG cây lá/bóng lá, KHÔNG chữ, KHÔNG logo, KHÔNG nhân vật/vật thể trong tấm chất liệu.

## Cần giao (vào `public/nen-giay/`)
### A. Tấm chất giấy TRUNG TÍNH — dùng trong engine
- `tam-giay-A.png`, `tam-giay-B.png`, `tam-giay-C.png`: 3 tấm cùng họ giấy, khác nhau về vân; tỉ lệ 9:16, đúng 1080×1920 (nếu tạo to hơn: 2160×3840, tỉ lệ y hệt).
- Chỉ có CHẤT LIỆU: sợi giấy mảnh, vân loang rất nhẹ, độ nổi tinh tế. Chiếu sáng ĐỀU: không vệt nắng, không vignette, không bóng, không tâm sáng.
- Độ tương phản chất liệu thấp (chữ đen phải đọc rõ khi đặt lên).
- Tuỳ chọn (làm nếu còn sức): `tam-toi-A.png` cho nền tối (nâu gỗ ô long `#1B1714`), cùng tiêu chuẩn trung tính.
### B. Ảnh ĐÍCH — chỉ để mắt đối chiếu
- `bang-mau-dich-1.png`, `bang-mau-dich-2.png` (9:16, 1080×1920): cùng chất giấy nhưng CÓ ánh sáng chéo rất mờ ấm (giờ vàng), vignette nhẹ, và một vật nhỏ tối giản (bóng mực người đứng / vật đỏ) với bóng đổ mềm xuống mặt giấy. Chừa vùng chữ trống phía dưới.
- Đây là cảm giác mong muốn Gemini phải tiến gần bằng engine; KHÔNG dùng làm nền.
### C. Ghi chú thiết kế — `public/nen-giay/ghi-chu-thiet-ke.md`
Ghi: hướng sáng (góc, cạnh nào sáng), độ đậm vân khuyến nghị (nhẹ/vừa/đậm), cách ánh sáng phải đổi giữa 2 ảnh đích, các thứ KHÔNG nên có, prompt đã dùng (để làm lại được).

## Tự kiểm trước khi báo xong (ghi kết quả số vào ghi-chu-thiet-ke.md)
Với mỗi tấm trung tính (có thể dùng Python/PIL nếu có công cụ):
1. Kích thước + tỉ lệ đúng 9:16.
2. Trung tính: độ sáng trung bình vùng tâm so với 4 góc chênh < 3%; không có gradient ngang/dọc rõ.
3. Tông: màu trung bình nằm trong họ kem trà ấm (gần `#F1EAE0`, chênh nhẹ chấp nhận được; báo giá trị thật).
4. Độ tương phản vân: độ lệch chuẩn độ sáng nhỏ (khoảng 1–3% thang 255); không có điểm tối/sáng đột ngột, không vết bẩn lớn.
5. 3 tấm A/B/C khác nhau thật (không chỉ lật/xoay một tấm).
6. Không chữ, không logo, không vật thể, không watermark, không nhân vật/tác phẩm có bản quyền.

## Nghiệm thu
Đủ file A + B + C; bảng số tự kiểm; ảnh xem nhanh (contact sheet 5 ảnh) lưu `public/nen-giay/xem-nhanh.png`. KHÔNG báo xong nếu thiếu tự kiểm số. Điều phối sẽ xem ảnh và có thể trả về chỉnh.

---
# VÒNG 2 (điều phối duyệt 20/11 18:50 — chưa đạt, làm lại các mục dưới)

Nhận xét: tài sản đúng kỹ thuật theo tiêu chuẩn vòng 1, nhưng tiêu chuẩn vòng 1 do điều phối đặt QUÁ NHẸ. Đo trên tấm A: độ lệch chuẩn tần số cao (chi tiết thớ ~6px) = 1.18/255. Tường tham chiếu (video "mở nhỏ thôi") = 4.64/255, gấp ~4 lần. Ở mức 1.18, chất giấy sẽ biến mất sau khi TikTok nén; ảnh 1:1 trông như nền phẳng có vài đường nứt mờ. Contact sheet cho thấy 3 tấm gần như giống nhau.

## Sửa tiêu chuẩn (thay các con số vòng 1)
- Độ lệch chuẩn TẦN SỐ CAO (thớ/sợi, làm mờ Gaussian 6px rồi trừ): **3.0–4.5 / 255** (đo và báo số thật từng tấm).
- Độ lệch chuẩn tổng: 3–5 / 255. Chênh tâm/góc vẫn < 3% (vẫn trung tính, không vệt sáng).
- Vân phải NHÌN THẤY ở xem 100% trên màn hình điện thoại: mịn, đều, kiểu giấy dó/giấy thủ công có thớ nổi nhẹ (có thể giống tường trát mịn), KHÔNG phải vết nứt/đường gân lớn rải rác.
- Tông: kênh lục ≈ 234 (gần #F1EAE0 = 241,234,224). Hiện G≈230, B≈224, R≈243–245 → hơi hồng/nhạt. Chỉnh về kem trà ấm đúng nhận diện.
- 3 tấm A/B/C khác nhau RÕ ở xem nhanh (khác mật độ sợi, khác độ nổi) nhưng cùng họ giấy; cho một tấm "thớ mịn", một "thớ sợi dài", một "loang mây nhẹ".

## Ảnh đích (làm lại)
- Ánh sáng chéo phải NHÌN THẤY rõ hơn: vùng sáng nhất so với vùng tối nhất chênh khoảng 8–12% độ sáng (ảnh hiện gần như không thấy). Vẫn ấm, giờ vàng, kiềm chế, không rực.
- Bóng đổ mềm rõ hơn dưới vật; có thể thêm 1 vệt bóng cửa sổ/giấy dó rất mờ (KHÔNG bóng lá).
- Nhân vật: KHÔNG dùng hình người nữ có tay chân. Dùng Lữ khách đúng nhận diện kênh (xem `images/` và `src/components/CloakedTraveler.tsx`: bóng mực áo choàng, không mắt, cao 28% vùng hình) hoặc bỏ nhân vật, chỉ giữ vật đỏ chu sa nhỏ + bóng.
- Chừa vùng chữ thấp trống; đặt thử 4 dòng chữ serif giả lập vào MỘT bản đích để thấy độ đọc (ghi rõ đó là chữ giả lập).

## Giữ nguyên
Quy định ranh giới Agent D, tên file, tiêu chí trung tính (không vệt sáng/vignette trong tấm A/B/C), tự kiểm số, ghi chú thiết kế (cập nhật số mới + prompt mới).

---
## VÒNG 3 (20/11 19:10) — "ra tường, chưa ra giấy"
Chủ kênh xem vòng 2: nhìn như TƯỜNG TRÁT hơn là giấy. Lỗi do điều phối: thông số vòng 2 đòi hạt mịn tần số cao đều khắp khung — đó là dấu hiệu của tường/cát, không phải giấy. Số đo đạt nhưng mắt không đạt. Tiêu chí duy nhất của vòng này là MẮT: nhìn 1 giây phải nói "giấy".

Làm lại 3 tấm (A/B/C, vẫn 1080×1920, tông kem G≈234, không chữ, không vật thể):
1. GIẢM mạnh hạt mịn đẳng hướng (speckle). Chỉ giữ rất nhẹ (std tần số cao ≤ 1.5/255).
2. THÊM cấu trúc đặc trưng của giấy, mỗi tấm một kiểu chủ đạo:
   - A: giấy thủ công — sợi dài thưa (dài 30–200px, rộng 1–3px, đủ hướng), vài đốm tạp nhỏ màu sẫm/nhạt rải rất thưa.
   - B: giấy dày có gợn — mặt hơi nhấp nhô (cockle) nhìn rõ khi ánh sáng xiên, loang đậm nhạt theo độ dày (std tần số thấp ~2–3/255), KHÔNG hạt.
   - C: giấy từng được gấp — 1–2 nếp gấp rất mờ chạy xuyên khung (chênh sáng ≤ 3%), kèm sợi nhẹ.
3. Ánh sáng xiên nhẹ bake sẵn trong tấm chỉ để lộ độ gợn; không vignette nặng (engine tự làm).
4. Không lặp ô vuông; không mờ nhòe kiểu blur; không noise Gaussian phủ đều.
5. Tự kiểm: xem 100% một vùng 400×400 — phải thấy sợi/gợn/loang, KHÔNG thấy "cát" đều. Báo cách tạo (code hay ảnh AI) trong ghi-chu.
6. Ảnh xem-nhanh mới: mỗi tấm phóng 100% một vùng + toàn khung thu nhỏ.
Ghi đè file cũ cùng tên; không đụng ngoài `public/nen-giay/` và `docs/thiet-ke/`.

### Bổ sung vòng 3 (19:20) — tham chiếu từ nguồn ngoài, thay cho video tham chiếu
Chủ kênh bảo không cần dùng video "mở nhỏ thôi" làm tham chiếu; dùng nguồn đáng tin về giấy thật. Điều phối đã tra, rút ra:
- Bảo tàng/bảo tồn giấy (JAIC 1992, Harvard Art Museums, RIT): chất liệu giấy có BA tầng quy mô, không phải một lớp hạt:
  1. "Surface grain" (~1 mm²): sợi nằm cạnh nhau, chỉ thấy rõ khi ánh sáng xiên.
  2. "Formation" (~1 cm²): từng cụm hàng trăm sợi lệch nhau, thành mảng sáng tối LOANG, tương phản thấp, giống "bụi cây trên sườn đồi" khi soi qua ánh sáng. Đây là thứ mắt đọc là "giấy".
  3. "Cockle" (~10 cm): cả vùng cao/thấp, gợn lăn tăn rộng, thấy rõ nhất khi ánh sáng xiên.
- Giấy KHÔNG có hạt cát đều; lộ chất liệu nhờ ánh sáng xiên (raking light) làm hiện bóng đổ li ti của mạng sợi. Cách làm đáng tin: tạo HEIGHT FIELD (sợi + loang + gợn + nếp) rồi tính đổ bóng từ một hướng sáng, thay vì rắc nhiễu lên màu.
- Chi tiết "đúng giấy": sợi vẽ rời (hàng nghìn), nếp gấp/nhàu nhẹ, đốm tạp thưa, lớp sắc độ chạy chu kỳ KHÁC với lớp sợi để không lặp.

Điều chỉnh yêu cầu vòng 3:
- Mỗi tấm = height field 3 tầng (sợi + formation + cockle), sau đó đổ sáng xiên ~25–35° từ góc trên trái, lưu ra màu kem. Tầng formation chiếm phần lớn cảm giác, std tần số thấp 2–3/255, KHÔNG thêm noise đều.
- Xem-nhanh: mỗi tấm kèm 1 ảnh "chỉ height field đổ sáng" để kiểm cấu trúc.
