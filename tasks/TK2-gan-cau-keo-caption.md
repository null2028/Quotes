# TK2 — Dựng chén tự mang Caption / Hashtag / Bình luận mồi / Giờ đăng từ Kho câu (+ "Gắn câu" cho chén cũ)

Agent A (Gemini) làm. Điều phối: Claude. 21/11 (viết lại sau khi TK1/TK1b/TK3 đã chạy thật).

## Vấn đề chủ kênh gặp (đã xác nhận trong code)
Dựng chén từ Kho câu xong, các ô Caption và Bình luận mồi trong Studio TRỐNG, dù bản ghi Câu đã chốt trong Airtable đã có caption/mồi (ví dụ "Câu dặn" có Caption đầy đủ, Giờ đăng "Trưa"; "Nốt ruồi" có Caption, Giờ đăng "Tối").
Nguyên nhân: `parseCauDaChotRecord` (`studio-ui/src/airtableCupTracker.ts`) KHÔNG đọc 4 trường Caption `fldB29bRhmY25WmRP`, Hashtag `fldDB04iBPnth4gKt`, Bình luận mồi `fldLJLwFnwXQadMOx`, Giờ đăng `fldRyukoHf3BL4YOm`; `buildCupPayloadFromCauDaChot` chỉ điền `segments`/`pivotWord`/`title`. Hệ quả phụ: Chén 24 "Nốt ruồi" có Giờ đăng "Tối" ở Câu đã chốt nhưng Tủ Chén ghi mặc định "Trưa–Chiều".

## Việc làm
1. **Đọc thêm 4 trường** vào `CauDaChotRecord` (`types.ts`) và `parseCauDaChotRecord`: `caption` (văn bản), `hashtag` (chuỗi "#a #b" → giữ chuỗi gốc, tách mảng khi dùng), `binhLuanMoi` (văn bản), `gioDang` (tên lựa chọn Sáng/Trưa/Chiều/Tối). Thêm các field id vào `CAU_DA_CHOT_FIELDS`. Kho câu đã lấy bằng `returnFieldsByFieldId=true` nên không cần đổi truy vấn; kiểm tra lại.
2. **Dựng chén tự điền.** Trong `buildCupPayloadFromCauDaChot`, đưa vào `props` đúng các trường mà đường TC1 đang dùng: `customCaption`, `seedComment`, `gioDang` (và hashtag nằm trong cùng chuỗi caption như đường TC1 hiện làm; xem `extractSkillPublishingFields`, `mapGioDangToPublishSlot`, `resolveCupCaption`, `auditPublishingCopy`). Cảnh báo vàng của `auditPublishingCopy` chạy như cũ. Không tạo kiểm tra thứ hai. Giờ đăng phải ra `publishSlot` đúng (Tối → slot Tối) để Tủ Chén không còn ghi mặc định sai.
3. **Nạp Gói Chén không làm mất.** Khi `overwrite_cup` hoặc `create_new` từ JSON Gemini: nếu Gói Chén CÓ caption/seedComment/gioDang thì giá trị của Gói Chén thắng (mới nhất, do đạo diễn viết); nếu KHÔNG có thì GIỮ giá trị đã điền từ Airtable (không xoá). Báo rõ trong thông báo sau nạp khi giữ lại.
4. **Nút "Lấy từ Airtable"** (cho Chén có `cauDaChot`, ở bước đăng): đọc lại bản ghi Câu đã chốt tươi và điền bốn trường; chỉ điền ô đang trống, nếu ô đã có chữ khác thì hỏi "Ghi đè?" (một câu, không ngầm). Dùng để làm mới khi chủ kênh sửa caption bên Airtable sau khi đã dựng chén.
5. **"Gắn câu" cho Chén cũ** (như `Phò mã` quote-022 nay không có Câu gốc cục bộ): nút chọn 1 câu trong Kho (kể cả câu đã có chén nếu chủ kênh muốn), ghi `cauDaChot` vào metadata Chén + liên kết Airtable idempotent (như TK1: nếu đã liên kết thì báo, không ghi trùng), rồi tự chạy bước 4. Với Chén mà Airtable đã trỏ tới sẵn (ví dụ Phò mã ↔ Chén 22), chỉ cần gắn metadata cục bộ, không tạo liên kết trùng.
6. **Nút copy** cho 3 mục (Caption, Hashtag, Bình luận mồi) ở bước đăng nếu chưa có nút sẵn. Chỉ đọc từ Airtable, KHÔNG ghi ngược caption (Tủ Chén vẫn ghi như hiện tại).

## KHÔNG làm
Cột "Kiểu mồi" · công thức Trạng thái · đưa PAT lên server · đổi định dạng Gói Chén · đổi `auditPublishingCopy`/engine.

## Ràng buộc (AGENTS.md)
Không hành vi ngầm: mọi điền tự động có thông báo ngắn ("Đã lấy caption, bình luận mồi, giờ đăng từ Kho câu"). Cập nhật BAN-DO-HE-THONG dòng #28 + "Thay đổi hành vi 21/11". Không gom `data/`, `.agents/`, `docs/TON-DONG.md`, `_to_delete/`, `public/nen-giay/tam-giay-*`, `docs/thiet-ke/` vào commit.

## Nghiệm thu (đối chiếu Airtable thật)
- Dựng lại từ Kho câu một câu có caption (ví dụ "Câu dặn" nếu còn câu chưa dựng, hoặc thử bằng "Gắn câu" lên Chén 23): ô Caption, Bình luận mồi, Giờ đăng không trống; Giờ đăng đúng với Airtable.
- Chén 24 "Nốt ruồi": sau "Lấy từ Airtable" slot ra "Tối".
- Nạp Gói Chén cùng câu lên Chén đã điền: caption/mồi/giờ đăng không bị xoá khi Gói Chén không có.
- `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` xanh; thêm kiểm cho phần phân tích 4 trường và quy tắc ưu tiên (Gói Chén thắng khi có, giữ khi không).
- REPORT (cuối `tasks/REPORT-TF.md`, mục "TK2"): diff chính, "Thay đổi hành vi", kết quả từng ca trên.
Commit chỉ file của task. Xong thì báo "done".
