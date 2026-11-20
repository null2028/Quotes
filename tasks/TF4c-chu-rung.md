# TF4c-chu-rung — Khối chữ rung 15Hz ở Chén 21 (hồi quy sau TF4)

Đây là SỬA LỖI HỒI QUY, không thêm luật hay cơ chế mới. Giữ nguyên diện mạo chữ: cỡ, vị trí, nhịp hiện của Chén 19/20 không được đổi.

## Bằng chứng (đo trên video thật, `videos/Chén 21 - Câu dặn.mp4`, xuất lại vẫn bị)
- Cả 3–4 dòng chữ dao động DỌC ±0.5px theo chu kỳ đúng 4 khung (60fps → 15Hz): Y tâm dòng 1 lặp `33.0, 32.5, 32.0, 32.5, 33.0…` suốt 2.9s→hết video. Nền giấy, hình vẽ, camera đứng yên.
- Khối chữ Chén 18/19/20 (xuất TRƯỚC TF4, commit 696a623) đứng yên: σ ≈ 0.015px. Chén 21 (xuất sau TF4): σ ≈ 0.09px, gấp 6–8 lần.
- Chén 21 là thơ (POEM) có dòng dài "Văn dạy chấm phẩy đặt đâu cho tròn." → vòng co cỡ chữ của TF4 có thể đang chạy.

## Nghi vấn gốc (cần kiểm chứng, đừng tin ngay)
`src/components/AdaptiveTypography.tsx` sau TF4: cỡ chữ `quoteFontSize` (vòng `while ... measureMaxLineWidthAt(...)`), `lineHeight`, `rowGapPx` được tính LẠI Ở MỖI KHUNG bằng đo DOM (`getDomTextMeasurer`, span ẩn) / Canvas / ước lượng. Nếu kết quả đo khác nhau giữa các tab render song song (font chưa nạp, hoặc chênh làm tròn ở ngưỡng `poemFitWidthPx`) thì cỡ chữ/độ cao dòng nhảy 1px theo khung → chu kỳ bằng số tab song song (chu kỳ 4 = 4 tab?).

## Việc làm
1. Tái hiện: render 8 khung liền nhau (ví dụ khung 240–247 của Chén 21) bằng luồng thật (Remotion hoặc `stage-preview.mjs`). Tạm log `quoteFontSize`, `lineHeight`, `rowGapPx`, kết quả đo mỗi khung để thấy đại lượng nào đổi theo khung/tab. Xoá log sau khi xong.
2. Sửa GỐC: cỡ chữ/độ cao dòng phải là hàm tất định của (câu chữ, font, hình học khối), tính một lần, không phụ thuộc trạng thái đo theo khung hay theo tab (ví dụ useMemo theo câu chữ + đợi font nạp xong bằng delayRender, hoặc đo bằng nguồn không phụ thuộc DOM). Nếu nguyên nhân thật khác nghi vấn trên thì sửa đúng nguyên nhân tìm được.
3. Không đổi: nhịp hiện chữ (TF6), khối chữ 116..848, sàn 38px, màu, vị trí. Chỉ đổi cái gây rung.

## Nghiệm thu (bằng chứng thật, luật 4 của AGENTS.md)
- Xuất lại Chén 21. Đo Y tâm khối chữ từ khung 3.0s trở đi: σ ≤ 0.02px, khoảng dao động ≤ 0.1px (cùng mức Chén 19/20). Đính kèm số đo + ảnh khung phóng to 4 khung liền nhau.
- Xuất lại Chén 20 (hoặc 19) và so sánh: vị trí/cỡ chữ KHÔNG đổi so với bản đã đăng (sai khác ≤ 1px).
- `npm run typecheck` sạch; chạy lại `check-goi` nếu đụng.
- Cập nhật dòng liên quan trong `docs/BAN-DO-HE-THONG.md` nếu hành vi tính cỡ chữ đổi; ghi mục "Thay đổi hành vi" trong `tasks/REPORT-TF.md`.
- Chỉ commit file của task này; KHÔNG đụng `.agents/skills/sang-tac-tra-nguoi/`, `data/*`, `docs/TON-DONG.md` (thuộc thread khác).
