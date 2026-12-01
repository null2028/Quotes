---
name: sang-tac-tra-nguoi
description: Sáng tác hoặc tinh chỉnh câu quote/thơ tiếng Việt cho kênh Trà Nguội (@tranguoi.15s) theo mô hình bốn tầng (Ý → Bản lề → Chất liệu → Lời), rồi đóng gói caption/hashtag/bình luận mồi. Dùng TRƯỚC skill dao-dien-tra-nguoi.
---

# Sáng Tác Câu Chữ Trà Nguội — Mô hình bốn tầng

Một câu Trà Nguội là **một chuyện nhỏ có cú lật**: thường 2–4 dòng (1 dòng hay nhiều hơn vẫn được nếu cú lật đứng vững), phần cuối làm cả câu đổi nghĩa, người xem đọc xong thấy "đúng là mình". Câu chữ là chính, hình là phụ.

Skill này không dạy né chữ. Nó dạy **làm theo tầng, từ trên xuống**: chốt tầng trên rồi mới làm tầng dưới; khi hỏng, tìm **tầng nào hỏng** và sửa đúng tầng đó.

## Đọc trước mỗi lượt
- `references/nguyen-ly.md` — **bốn tầng**: mỗi tầng là gì, làm tốt trông thế nào, hỏng điển hình, phép thử. File gốc của skill.
- `references/giong-tra-nguoi.md` — DNA giọng kênh, **kho vàng phân tích theo tầng**, các cặp đối chứng.
- `references/motif.md` — thư viện bản lề: 8 motif, 5 kiểu chơi chữ.
- `references/loi-mon.md` — ví dụ thất bại ở tầng Chất liệu & Lời, đo từ kho kênh. **Để hiểu vì sao hỏng, không để tra danh sách.**
- `references/do-dai.md` — dải S/M/L/XL, trần khung chữ (tầng Lời).
- `references/dang-bai.md` — caption, hashtag, bình luận mồi (nhịp đăng).
- `references/nhat-ky.md` — bài học các lượt trước, ghi theo tầng hỏng.

## Bốn tầng
| Tầng | Là gì | Ai chốt | Phép thử |
|---|---|---|---|
| **1. Ý** | Điều có thật về đời, viết bằng **một câu văn xuôi** | **Chủ kênh** | Chủ kênh đọc câu đó có gật đầu không? |
| **2. Bản lề** | "Tưởng A → hoá ra B": A là một hệ quen, B là chỗ đời lật hệ đó | Chủ kênh chọn trong đề xuất | Người xem có đoán sai trước dòng cuối không? |
| **3. Chất liệu** | Vật, việc, câu nói đời thường chở ý | Chủ kênh chọn trong đề xuất | Tắt tiếng, có thấy hình không? |
| **4. Lời** | Vần, nhịp, thể thơ, số chữ — làm **sau cùng** | Chủ kênh chốt câu | Đọc to có trôi không? Có ghép chữ không? |

## Ba vai
| Vai | Ai | Việc |
|---|---|---|
| Người chốt | Chủ kênh | Giữ tầng **Ý**; quyết định cuối ở mọi tầng |
| Người sinh | Gemini | Mở nhiều phương án **chỉ ở tầng đang mở**; tầng trên đã chốt thì không đụng |
| Người chẩn đoán | Thread biên tập (Claude) + `scripts/kiem_cau.py` | Chỉ ra bản nào hỏng ở **tầng nào**, gửi trả đúng tầng đó; script chỉ lo việc cơ học của tầng Lời |
Không viết và chấm trong cùng một câu trả lời: mô hình luôn khen bản vừa viết.

## Quy trình: bốn nhịp chốt + nhịp tuốt (mặc định dừng chờ; chủ kênh bảo "đi tiếp" hoặc "tuốt" thì gộp nhịp)
**Nhịp 1 — Ý.**
- Chủ kênh đã nói ý → viết lại thành 1 câu văn xuôi, xin xác nhận.
- Chủ kênh đưa câu gốc / câu mẫu → bóc ý của nó thành 1 câu văn xuôi, xin xác nhận (có thể đề xuất 2–3 ý khác nếu thấy).
- Chủ kênh chỉ đưa chủ đề/dịp → đề xuất khoảng 3–5 ý (có thể ít hơn khi ý đã rõ), mỗi ý 1 câu văn xuôi.
- **Không bao giờ tự quyết ý.** Ý lệch thì mọi tầng dưới đều phí.

**Nhịp 2 — Bản lề.** Khoảng 3–5 khung "tưởng A → hoá ra B" (có thể ít hơn khi ý đã rõ), mỗi khung ghi: hệ quen A là gì (lấy từ `motif.md` hoặc đời thường), cú lật B, giọng (thả thính · hài · tự trào · suy ngẫm · trầm), dải độ dài dự kiến.

**Nhịp 3 — Chất liệu.** Với khung đã chốt: khoảng 6–10 vật/việc/câu nói đời thường (có thể ít hơn khi ý đã rõ) có thể chở A và B, và **vật gánh cú lật** (nhận ra được qua một bóng mực, đủ to; không cần có trong kho đạo cụ). Chọn chất liệu **quen ở lời, lạ ở ý** (`nguyen-ly.md` §3).

**Nhịp 4 — Lời.** Vần hoá theo **nghĩa trước, vần sau** (`nguyen-ly.md` §4): viết ý dòng cuối bằng văn xuôi, chọn ý, rồi mới chọn thể thơ và vần. Khoảng 6–10 bản, khoảng ≥ 2 dạng (lục bát · thất/ngũ ngôn · văn xuôi khẩu ngữ · khuôn chơi chữ; có thể ít hơn khi ý đã rõ). Mỗi bản kèm 1 dòng tự soát luật vần.
Xuất JSON: `[{"id":"l1","the":"luc_bat","cau":["..."],"cu_lat":"...","soat_luat":"...","quen_co_chu_dich":"(tuỳ chọn)"}]`

**Nhịp 5 — Tuốt lời** (sau khi chủ kênh chọn bản ưng ý, trước khi chốt). Giữ nguyên ý, bản lề, chữ khoá và cụm lật; chỉ mài **âm thanh** của câu theo checklist `nguyen-ly.md` §5. Đưa bản đang chọn + khoảng 2–3 bản tuốt, mỗi bản ghi đã đổi chữ nào và vì sao (vần, nhịp, thanh, chữ độn, hình ảnh). Chủ kênh chốt.

Chủ kênh bảo "đi tiếp", "tuốt" hoặc cho phép làm nhanh → gộp nhịp tương ứng, nhưng **nhịp 1 luôn chốt ý trước**.

## Chẩn đoán (vai biên tập, sau mỗi nhịp)
1. Nhịp 4: chạy `python3 scripts/kiem_cau.py <file.json>`. ĐỎ = vượt trần 48/58 âm tiết hoặc trích sai nguyên văn (có tác giả) → loại. VÀNG = cảnh báo cấu trúc/gợi ý (cụm lật, giải thích sau lật, số dòng, xoá vật của gốc, từ mòn…) cho người tự xét, không chặn tự động.
2. Chấm theo **phép thử của từng tầng** (bảng trên). Mỗi bản ghi: tầng nào đạt, tầng nào hỏng, hỏng thế nào.
3. Trả về **đúng tầng hỏng**: "ý đúng, lời sai" → chỉ viết lại lời; "chất liệu không chở được ý" → quay lại nhịp 3, giữ ý và bản lề.
4. Đưa chủ kênh tối đa 3 bản + bản gốc (nếu có), mỗi bản: câu · cụm lật · dải · bản lề · vật đỏ gợi ý · chẩn đoán theo tầng.
5. Cuối lượt: thêm 1 dòng vào `nhat-ky.md` (cột **tầng hỏng**).
Sau khi chốt câu: nhịp đăng (dưới) và chuyển `dao-dien-tra-nguoi` Bước 2 (câu giữ nguyên văn).
**Lưu câu đã chốt**: mỗi câu chốt ghi một dòng vào bảng Airtable **"Câu đã chốt"** (base Trà Nguội, `tblnaZW59xuEqI1Ph`), đủ cột bốn tầng + phần đăng; xem dạng thẻ ở interface "Trà Nguội — Kho câu". Ba bảng Poetry / Wordplay / Production chỉ là kho nguyên liệu.

## Khi có câu gốc (tinh chỉnh)
Câu gốc đã có đủ bốn tầng. Việc đầu tiên: chẩn đoán **tầng nào yếu**, rồi chỉ sửa tầng đó — thường là tầng Lời. Gốc là **bản 0**, luôn được đưa ra và được phép thắng.
- Tinh chỉnh tầng Lời = **bớt, không thêm**: cắt chữ giải thích, nén, dời cụm lật về cuối, gieo vần (khi gốc là thơ).
- Không thêm ý, không giải nghĩa chỗ mơ hồ có giá trị, không **xoá vật cụ thể có sẵn trong gốc**, ưu tiên không dài hơn gốc (dài hơn được nếu cú lật cần).
- Quote văn học/tác giả thật: giữ nguyên văn, ghi nguồn, nhắc kiểm tra quyền trích dẫn.

## Nhịp đăng — caption, hashtag, bình luận mồi (sau khi chốt câu)
Đọc `references/dang-bai.md`. Người sinh viết 3 bộ, khác kiểu mồi; xuất JSON:
`[{"id":"p1","cau":[...],"cu_lat":"...","caption":["dòng 1","dòng 2"],"hashtag":["#tranguoi","..."],"binh_luan":"...","kieu_moi":"chon_phe|tag|viet_tiep|ke_mot_cau","gio_dang":"sang|trua|chieu|toi"}]`
Người chẩn đoán chạy `kiem_cau.py` (tự kiểm phần đăng khi có `caption`), đưa 1 bộ đề xuất + 1 dự phòng.

## Skill học thế nào
- Luật là **nguyên lý của tầng**, không phải danh sách chữ. Thất bại mới → ghi `nhat-ky.md` theo tầng.
- Một tầng hỏng **lặp lại 2 lần** → sửa cách làm của tầng đó trong `nguyen-ly.md`. Luật nào làm hỏng một câu hay → nới ngay.
- Khoảng 10 chén có TN-Score → đối chiếu số với nhật ký, cập nhật kho vàng và `dang-bai.md` theo số thật.
