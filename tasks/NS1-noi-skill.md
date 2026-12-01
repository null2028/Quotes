# NS1 — Nới skill cho Gemini sáng tạo tự do (model: Neon)

Mục đích gốc: AI tự do sáng tạo · máy chỉ chặn VỠ (toạ độ, đồ vật, tràn chữ) · mắt duyệt ý. 
Việc của task: đổi các chữ "PHẢI/SAI/đúng N" không thuộc nhóm VỠ thành GỢI Ý. KHÔNG thêm luật mới.

## Giữ nguyên là luật cứng (chỉ những cái này)
- Đúng 1 vật đỏ (kể cả đỏ ẩn).
- Cảnh không tràn lên tiêu đề hay khối chữ.
- Câu trích có tác giả: giữ nguyên văn.
- Có cú lật ở cuối (đây là bản sắc kênh). Dạng lật tự do.

## A. Skill đạo diễn — sửa trong `scripts/gen-stage-skill.mjs` (SKILL_MD_CONTENT), rồi `npm run gen:skill`
1. Bước 1 và Bước 2: "3 phương án" → "2–3 phương án; được thêm 1 phương án lệch chuẩn nếu thấy hay".
2. Câu "chỉ bị giới hạn bởi kho đạo cụ tầng A/B/C" → "Kho đạo cụ là nguồn tham khảo; làn tự do được vẽ đồ mới".
3. Đổi 8 mục bắt buộc thành "Gợi ý cân nhắc" (giữ nội dung, bỏ giọng ra lệnh):
   - Mục 3: vật đỏ "thường mạnh nhất khi nằm ở cụm lật hoặc dòng cuối", không phải "phải".
   - Mục 4: có người thứ hai → "có thể" vẽ nhân vật thứ hai, hoặc gợi bằng vật hay khoảng trống.
   - Mục 5: bỏ chữ "trang trí là SAI" → "tránh đồ thừa làm loãng ý".
   - Mục 7: giữ nguyên vì là luật cứng.
4. TỰ KIỂM: bỏ "PA1 phải dùng ≥2/3 hình ảnh mạnh". Giữ phép thử 3 giây như câu hỏi tự hỏi, không phải cổng chặn.
5. Dải độ dài S/M/L/XL: ghi rõ "để ước nhịp, không phải trần sáng tác". Trần 48/58 giữ nguyên.

## B. Skill sáng tác — `.agents/skills/sang-tac-tra-nguoi/SKILL.md` (sửa trực tiếp)
1. "2–4 dòng" → "thường 2–4 dòng; 1 dòng hay nhiều hơn vẫn được nếu cú lật đứng vững".
2. "mỗi nhịp DỪNG chờ chủ kênh" → "mặc định dừng chờ; chủ kênh bảo 'đi tiếp' hoặc 'tuốt' thì gộp nhịp".
3. Các con số cố định (3–5 khung, 6–10 chất liệu, 6–10 bản, ≥2 dạng) → "khoảng", có thể ít hơn khi ý đã rõ.
4. Tinh chỉnh "không dài hơn gốc" → "ưu tiên không dài hơn gốc; dài hơn được nếu cú lật cần".
5. `scripts/kiem_cau.py`: ĐỎ chỉ giữ cho vượt trần 48/58 và trích sai nguyên văn. Các lỗi cấu trúc khác (cụm lật sai chỗ, giải thích sau lật, xoá vật của gốc) hạ xuống VÀNG (cảnh báo, không chặn).

## C. Bỏ khoá 28 âm còn sót trong code
- `src/engine/visualDnaResolver.ts`: `ASYMMETRIC_THIRD_MAX_SYLLABLES = 28`. Bỏ điều kiện âm tiết; chỉ giữ điều kiện nhân vật hoặc MACRO_PROP. Tràn chữ đã có validator chặn.
- `studio-ui/src/components/StoryDirectorDesk.tsx`: bỏ nhãn "Khóa >28 âm"; tooltip "14–28 … trần 40" → hiện 4 dải và trần 48/58.
- `src/engine/timelineSync.ts:639` nhãn "Chuẩn vàng (14–28 âm)" → "M (14–28 âm)".
- `scripts/qa-gates-ci.mjs`: sửa check P1 B.3 và test trần 40 cho khớp. Không xoá test khác.

## Kiểm
- `npm run gen:skill` chạy được; `npx tsc --noEmit` sạch; `node scripts/qa-gates-ci.mjs` xanh.
- `grep -rn "PHẢI\|là SAI" .agents/skills/dao-dien-tra-nguoi/SKILL.md` chỉ còn ở luật vật đỏ hoặc tràn chữ.
- Chạy `python3 .agents/skills/sang-tac-tra-nguoi/scripts/kiem_cau.py` với 1 câu 2 dòng và 1 câu 1 dòng: không ĐỎ.

## Báo cáo
`tasks/REPORT-NS1.md`: liệt kê file đã sửa, mỗi chỗ 1 dòng trước→sau. Commit chỉ các file trên.
