# TQ3 — Nền giấy có chất liệu + ánh sáng (thay nền gradient + hạt động)

Agent: Antigravity (A). ĐIỀU KIỆN BẮT ĐẦU: (1) TQ2 đã xong; (2) TD1 (GPT) đã xong và điều phối đã duyệt tài sản trong `public/nen-giay/` (xem README ở đó). Thiếu tài sản → DỪNG, báo chủ kênh, không tự tạo thay.

## Vì sao (đọc kỹ để hiểu ý đồ)
Nền hiện tại = gradient tròn + hạt `feTurbulence` di động (`MinimalistBackground.tsx`). Chủ kênh thấy "tô màu", thiếu chất giấy. Video tham chiếu (kênh "mở nhỏ thôi", đã phân tích) cho thấy cảm giác cao cấp đến từ NỀN TĨNH có chất liệu thật + ánh sáng có hướng + bóng đổ dưới vật; hầu như không có chuyển động nền. Nền tĩnh cũng rẻ cho bộ nén (khung sau gần như không đổi) và giúp bản đăng TikTok đỡ nhoè hơn hạt động.

## Cách chia việc (thiết kế do chủ kênh + GPT làm trước, Gemini chỉ thực thi)
- `tam-giay-*.png` = CHẤT LIỆU trung tính. Engine tự thêm ánh sáng/vignette/bóng (vì mỗi chén, mỗi theme sáng/tối khác nhau).
- `bang-mau-dich-*.png` = cảm giác ĐÍCH để mắt đối chiếu. KHÔNG dùng làm nền, KHÔNG sao chép nguyên.
- Đọc `ghi-chu-thiet-ke.md` nếu có.

## Làm
1. Kiểm tra tài sản: kích thước, tỉ lệ 9:16, không có vệt sáng/vignette/vật thể cài sẵn trong tấm giấy. Báo nếu sai (không tự sửa nghiêng về "làm lại thiết kế").
2. Thêm lớp nền giấy TĨNH vào `MinimalistBackground.tsx` (mở rộng cơ chế nền hiện có, KHÔNG dựng nền thứ hai): đặt tấm giấy lên màu nền theo palette bằng chế độ trộn (thử `multiply`/`soft-light`/`overlay`), độ đậm là tham số `paperStrength`. Chọn tấm A/B/C theo seed chén (kèm lật ngang/dịch nhẹ) để các chén không giống hệt nhau. Dùng `staticFile`/`<Img>` đúng cách của Remotion, chờ ảnh tải xong trước khi render (`delayRender`).
3. Ánh sáng do engine vẽ, tĩnh: một vệt sáng chéo rất mờ (gradient tuyến tính/elip, hướng theo seed, biên độ nhỏ) + vignette giữ như hiện có. Bóng đổ mềm dưới Lữ khách và vật đỏ (tĩnh, mờ, không che chữ). Mọi thứ phải nằm DƯỚI chữ và không vượt vùng an toàn của chữ.
4. Hạt động cũ: tắt khi bật nền giấy (không chồng hai lớp hạt). Giữ bụi giấy `motes` nếu không làm bẩn.
5. Công tắc: biến môi trường `TN_NEN=giay` bật nền giấy; không đặt = nền hiện tại y nguyên (mặc định KHÔNG đổi). `TN_NEN_STRENGTH` (nhẹ=0.6 / vừa=1.0 / đậm=1.5, mặc định 1.0).
6. Render Chén 21 (cùng props/seed, profile xuất mặc định mới sau TQ2) ra `videos/thu-chat-luong/`: `chen21-nen-cu.mp4` (đối chứng), `chen21-giay-nhe.mp4`, `chen21-giay-vua.mp4`, `chen21-giay-dam.mp4`. Báo MB/kbps/thời gian render từng bản.
7. Ảnh so khung 100%: vùng nền phẳng + viền chữ + vùng nhân vật, từ 4 bản, ghép cạnh `qa-artifacts-ci/TQ3-*.png`; cạnh bảng màu đích để chủ kênh đối chiếu. Đo lại độ lệch chữ theo khung (nhớ TF4c): lớp nền KHÔNG được ép chữ lên lớp GPU riêng (không `willChange`).
8. Kiểm: chữ + vật đỏ vẫn đủ tương phản (tỷ số tương phản chữ/nền không giảm dưới mức hiện tại), độ rõ nét đạo cụ, validator không cảnh báo mới.

## KHÔNG làm
Tự tạo/chỉnh tài sản thiết kế · dùng ảnh đích làm nền · đổi mặc định · đụng chữ/typography/Gói Chén/parser/validator · thêm chuyển động nền mới · cây lá/bóng lá (không thuộc bản sắc Trà Nguội) · đổi chuẩn xuất.

## Nghiệm thu
typecheck + ui:build + qa:ci xanh; 4 file video + bảng số + ảnh so khung; mặc định (không đặt biến) ra nền cũ không đổi; BAN-DO-HE-THONG sửa dòng nền (`MinimalistBackground`) + REPORT "Thay đổi hành vi"; mục ĐỀ XUẤT cho mọi thứ ngoài phạm vi. Chủ kênh đăng 4 bản "Chỉ mình tôi" so trong TikTok rồi mới chọn mặc định.

---
## Ghi chú điều phối sau khi duyệt TD1 vòng 2 (20/11 19:00)
- Tài sản đã duyệt: `public/nen-giay/tam-giay-A/B/C.png` + 2 ảnh đích. Đo thật: std tần số cao A 4.07, B 4.34, C 3.09; tâm/góc < 0.4%.
- Tấm C (loang mây) hơi lốm đốm ở khung to; khi đặt dưới chữ có thể giống vết ố. Mặc định chọn A hoặc B; chỉ dùng C ở độ đậm nhẹ và kiểm trên ảnh 100% vùng chữ. Báo kết luận.
- Ảnh đích: CHỈ lấy cảm giác ánh sáng + bóng mềm. HÌNH DẠNG nhân vật trong ảnh đích KHÔNG phải Lữ khách thật của engine → không bắt chước; bóng đổ phải bám Lữ khách/vật đỏ thật của engine.
- Camera đẩy ở cú lật (tới ~2x): kiểm lớp nền giấy có phóng theo camera không. Nếu có và nền bị mềm → báo (cần tấm 2160×3840 hoặc giữ nền đứng yên theo cảnh); không tự quyết, ghi vào ĐỀ XUẤT.
- Tấm chỉ 1080×1920; không tải thêm ảnh ngoài.

## CẬP NHẬT 19:10 — tấm vòng 2 BỊ TRẢ LẠI (nhìn ra tường, không ra giấy)
GPT đang làm lại tấm (vòng 3, đổi đặc tính: sợi/gợn/nếp thay vì hạt mịn). Gemini làm CƠ CHẾ (lớp tĩnh, blend, ánh sáng, bóng, env, zoom camera) và đừng tinh chỉnh độ đậm theo tấm A/B/C hiện tại; khi tấm mới về chỉ thay file cùng tên. Bản render so sánh chờ tấm mới.

## CẬP NHẬT 21/11 — ĐỔI TẤM DÙNG (thay cho mọi ghi chú về tam-giay-A/B/C)
- Tấm GPT vòng 3 (vệt mây tròn) bị loại. Dùng tấm nướng từ `paper()` của Remotion (TQ3b): `public/nen-giay/paper-remotion/p5.png` = tấm CHÍNH (sợi + loang, ra giấy rõ nhất ở ảnh cận); `p1.png` = tấm NHẸ (cho chữ dày); `p6.png` chỉ thử nếp gấp chéo. KHÔNG dùng p3 (nếp gấp dọc nhìn như vệt ghép/sọc, không giống nếp gấp).
- Bằng chứng quan trọng: ở toàn khung thu nhỏ (cỡ điện thoại), p1–p6 đều trông gần như phẳng; ảnh đích `bang-mau-dich-2.png` ra giấy nhờ biến thiên ÁNH SÁNG quy mô lớn (sáng-tối chéo, góc tối ~8–12%, bóng mềm). Vì vậy phần quyết định ra giấy là ánh sáng/ bóng do engine vẽ trong TQ3, tấm chỉ là chất liệu bên dưới. Đừng tăng độ nổi tấm để bù.
- Sơ đồ chạy: nền màu palette → tấm p5 (blend multiply/soft-light theo `paperStrength`) → ánh sáng chéo + vignette engine → bóng dưới Lữ khách/vật đỏ.
- Render so sánh 4 bản Chén 21 như cũ, thêm 1 bản dùng p1 ở mức vừa.
