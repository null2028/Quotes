# TK3 — Luồng "Kho câu → Gemini → Dán Gói Chén" còn 2 chạm (UX)

Agent A (Gemini) làm. Điều phối: Claude. 21/11. Chủ kênh yêu cầu (đã xem UI thật): quá nhiều bước; phần cài Skill chen vào luồng dán.

## Luồng thật của chủ kênh
1. Chọn câu trong Kho câu đã chốt. 2. Copy câu sang Gemini (bên ngoài). 3. Gemini trả JSON. 4. Quay lại Studio bấm "Dán Gói Chén từ Gemini".
Hiện tại bước 4 tốn: Tạo chén ▾ → Dán Gói Chén từ Gemini → (hộp thoại) chọn "Tạo mới/Cập nhật" (mặc định `create_new`, có thể tạo Chén trùng và mất liên kết Câu gốc nếu quên đổi) → dán → bấm nạp; và hộp thoại có 3 đường dán trùng lặp (nút "Dán thẳng từ Clipboard", ô Cmd+V, nút "Tạo Chén Mới & Xem Ngay"), tab "Cài Gemini Skill" + link tải .zip ở chân hộp (chỉ cần 1 lần), dấu commit + mô tả dài ở đầu, công tắc headroom ngay giữa.

## Mục tiêu
Trường hợp thường: 2 chạm trong Studio (chép câu khi dựng; nạp khi quay lại), không hộp thoại. Hộp thoại chỉ mở khi cần quyết định/lỗi.

## Việc làm (studio-ui; không đổi logic `studioApi.importBundle` ngoài mức cần)
1. **Dựng chén tự chép câu.** Trong `handleBuildCupFromCauDaChot` (App.tsx), sau khi dựng/chọn Chén thành công, ghi vào clipboard CHÍNH XÁC chuỗi câu như chủ kênh đang copy (trường "Câu" của Kho câu, nguyên văn, giữ xuống dòng), kèm thông báo "Đã chép câu — dán sang Gemini". Thêm nút nhỏ "Chép câu" cho Chén đã có `cauDaChot` (không dựng lại). Không chép gì khác, không thêm tiền tố nếu chưa được yêu cầu.
2. **Nút nạp 1 chạm.** Nâng "Dán Gói Chén từ Gemini" thành hành động hàng đầu trong `CupQueueSidebar` (ví dụ nút tách riêng cạnh "Tạo chén ▾", hoặc mục đầu của menu nhưng bấm là chạy ngay; chọn cách ít đổi bố cục nhất). Bấm → đọc clipboard (`navigator.clipboard.readText()`, cần cử chỉ người dùng), chạy kiểm hợp lệ có sẵn (cùng đường mà hộp thoại đang dùng cho live preview), và:
   - Hợp lệ + xác định được đích → nạp ngay vào preview, báo "Đã nạp vào Chén N — <tên> (đã cập nhật | tạo mới)".
   - Không đọc được clipboard / không có JSON / có lỗi → mở hộp thoại gọn (mục 4) với nội dung đã dán và lỗi hiện rõ.
3. **Chọn đích có quy tắc rõ, không đoán ngầm.** So văn bản câu của JSON (`segments` chuẩn hoá bỏ ký hiệu nhịp, dấu câu, hoa/thường) với Chén đang mở:
   - Cùng câu → CẬP NHẬT vào Chén đang mở (ghi đè kịch bản; giữ `cauDaChot`, số Chén, liên kết Airtable).
   - Khác câu → TẠO Chén mới.
   - Chén đang mở có `cauDaChot` mà chưa từng có kịch bản đạo diễn (mới dựng) → CẬP NHẬT (đây là ca chính: dựng từ Kho câu rồi nạp).
   Thông báo sau nạp luôn nêu rõ đã cập nhật hay tạo mới + một nút "Đảo lại: tạo mới" / "Đảo lại: cập nhật" nếu thực tế dùng đường kia.
   Ghi đè lên Chén đã có kịch bản đạo diễn khác câu thì KHÔNG ghi đè (rule trên đã chuyển sang tạo mới). Ghi đè cùng câu (thử kịch bản 1,2,3): cho phép, nhưng giữ một bản sao lưu bản trước trong phiên để "Hoàn tác" (nếu `studioApi` có sẵn cách cập nhật Chén thì dùng; nếu không có, nói rõ trong REPORT và bỏ nút Hoàn tác, đừng dựng cơ chế lưu mới).
4. **Hộp thoại gọn (chỉ khi cần).** Một việc duy nhất: dán và nạp.
   - Bỏ tab "Cài Gemini Skill" khỏi hộp; chuyển phần cài Skill thành hộp riêng nhỏ, mở từ mục "Cài Skill Gemini" ở cuối menu Tạo chén ▾ (nội dung cũ giữ nguyên, chỉ đổi chỗ mở).
   - Bỏ link ".zip" ở chân hộp dán.
   - Một ô dán tự lấy tiêu điểm; một dòng trạng thái kiểm hợp lệ; một nút chính "Nạp vào Chén N" (nút phụ nhỏ: "Tạo Chén mới thay vì cập nhật" khi quy tắc chọn cập nhật, và ngược lại).
   - Dấu commit + giờ server: giữ nhưng thu nhỏ ở chân hộp; bỏ mô tả dài và chữ "(0.1s)", "(1-Click)".
   - Công tắc "Tự nâng mái hiên/vòm che" (headroom): mặc định BẬT như cũ, nhưng cho vào mục "Nâng cao" thu gọn.
5. Giữ "Từ Kho câu" làm mặc định của Tạo chén ▾; giữ "Từ chữ thô".

## Ràng buộc (AGENTS.md)
- Không có hành vi ngầm: mọi nạp đều có thông báo nói rõ đích; không ghi đè Chén đã có kịch bản khác câu.
- Không đụng engine/render/timeline; không đổi định dạng Gói Chén; không thêm biến môi trường.
- Cập nhật BAN-DO-HE-THONG (dòng UI Kho câu / nạp Gói Chén) + "Thay đổi hành vi" (mặc định hộp thoại và quy tắc chọn đích đổi ngày 21/11).
- Không gom `data/`, `.agents/`, `docs/TON-DONG.md`, `_to_delete/` vào commit.

## Kiểm
`npm run typecheck`, `npm run ui:build`, `npm run qa:ci`. Mô tả bằng chữ (hoặc chụp màn hình vào `qa-artifacts-ci/TK3-*.png` nếu chụp được) 4 kịch bản: (a) dựng từ Kho câu → dán JSON cùng câu → cập nhật; (b) dán JSON khác câu → tạo mới; (c) clipboard không phải JSON → hộp thoại gọn có lỗi; (d) dán lại JSON cùng câu → cập nhật + hoàn tác (nếu có). Đếm số chạm của luồng (a) trước và sau.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TK3": diff chính, số chạm trước/sau, 4 kịch bản, giới hạn (hoàn tác, quyền clipboard). Commit chỉ file của task. Xong thì báo "done".
