# Báo Cáo NS1 — Nới Skill Cho Gemini Sáng Tạo Tự Do (25/11)

## 1. Danh sách file đã sửa (mỗi chỗ 1 dòng trước → sau)

### A. Skill đạo diễn
- **`scripts/gen-stage-skill.mjs`** (rồi chạy `npm run gen:skill` sinh lại `.agents/skills/dao-dien-tra-nguoi/SKILL.md`, `dao-dien-tra-nguoi.zip`, `sang-tac-tra-nguoi.zip`):
  - Bước 1 & Bước 2: `"3 phương án"` → `"2–3 phương án; được thêm 1 phương án lệch chuẩn nếu thấy hay"`.
  - Dải độ dài Bước 1: `"độ dài theo 4 dải S 6–13 · M 14–28 · L 29–42 · XL 43–58 âm tiết"` → ghi rõ `"để ước nhịp, không phải trần sáng tác"` (giữ trần khung chữ `48/58` và giữ nguyên văn câu có tác giả).
  - Nguyên tắc Bước 2: `"chỉ bị giới hạn bởi kho đạo cụ tầng A/B/C..."` → `"Kho đạo cụ là nguồn tham khảo; làn tự do được vẽ đồ mới"`.
  - 8 mục Bước 2: `"Mỗi phương án (đưa 3, xếp mạnh → yếu) ghi đủ"` → `"Gợi ý cân nhắc cho mỗi phương án"`, bỏ giọng ra lệnh ở mục 1–6 & 8:
    - Mục 3: `"Vật đỏ phải là..."` + `"Gán nghĩa vòng vo là SAI"` → `"thường mạnh nhất khi nằm ở cụm lật hoặc dòng cuối... tránh gán nghĩa vòng vo"`.
    - Mục 4: `"PHẢI có nhân vật thứ hai"` → `"có thể vẽ nhân vật thứ hai trên sân khấu, hoặc gợi bằng vật hay khoảng trống"`.
    - Mục 5: `"phải được nhân vật dùng... trang trí là SAI"` → `"ưu tiên đồ được nhân vật dùng, nhìn, hoặc mang nghĩa trong câu; tránh đồ thừa làm loãng ý"`.
    - Mục 7: giữ nguyên luật cứng `"Đúng 1 vật đỏ duy nhất và còn đỏ đến khung cuối"`.
  - TỰ KIỂM: bỏ `"Phương án số 1 phải dùng ít nhất 2 trong 3"` và `"Không thấy → đổi"`; giữ phép thử 3 giây như `"câu hỏi tự hỏi, không phải cổng chặn"`.

### B. Skill sáng tác
- **`.agents/skills/sang-tac-tra-nguoi/SKILL.md`**:
  - Mở đầu: `"2–4 dòng"` → `"thường 2–4 dòng (1 dòng hay nhiều hơn vẫn được nếu cú lật đứng vững)"`.
  - Quy trình: `"mỗi nhịp DỪNG chờ chủ kênh"` → `"mặc định dừng chờ; chủ kênh bảo 'đi tiếp' hoặc 'tuốt' thì gộp nhịp"`.
  - Con số cố định (Nhịp 1–5): `"3–5 ý / 3–5 khung / 6–10 vật / 6–10 bản, ít nhất 2 thể / 2–3 bản tuốt"` → thêm `"khoảng"` và `"có thể ít hơn khi ý đã rõ"`.
  - Tinh chỉnh: `"không dài hơn gốc"` → `"ưu tiên không dài hơn gốc (dài hơn được nếu cú lật cần)"`.
  - Chẩn đoán mục 1: cập nhật mô tả ĐỎ chỉ giữ vượt trần `48/58` và trích sai nguyên văn; các lỗi cấu trúc khác là VÀNG.
- **`.agents/skills/sang-tac-tra-nguoi/scripts/kiem_cau.py`**:
  - ĐỎ chỉ giữ: vượt trần `48` (tự sáng tác) / `58` (có `tac_gia`) và trích dẫn có `tac_gia` sai nguyên văn so với `goc`.
  - Hạ xuống VÀNG (không chặn): số dòng ngoài `2–4`, ước dòng hiển thị `> tran_dong`, thiếu `cu_lat`, cụm lật không ở dòng cuối, `Đ7` giải thích sau cụm lật, tinh chỉnh dài hơn gốc, `Đ8` xoá vật của gốc.

### C. Bỏ khoá 28 âm còn sót trong code
- **`src/engine/visualDnaResolver.ts`**: bỏ `ASYMMETRIC_THIRD_MAX_SYLLABLES = 28` và điều kiện `syllableCount > 28` trong `canUseAsymmetricThird()` (`blockedBySyllables = false`); chỉ giữ điều kiện nhân vật (`actorCount > 1 && actorSpanX > 56`) hoặc `MACRO_PROP`.
- **`studio-ui/src/components/StoryDirectorDesk.tsx`**: bỏ nhãn `"Khóa >28 âm"`, bỏ `disabledBySyllables` và cảnh báo khoá `>28 âm`; đổi tooltip `"Chuẩn nhịp đọc 15s: 14–28 âm tiết (trần tối đa 40 âm tiết)"` → `"4 dải ước nhịp: S 6–13 · M 14–28 · L 29–42 · XL 43–58 âm (trần khung chữ: 48 tự sáng tác / 58 có tác giả)"` và cập nhật banner vượt trần `48/58`.
- **`src/engine/timelineSync.ts`**: nhãn `'Chuẩn vàng (14–28 âm)'` → `'M (14–28 âm)'`; `'Sát trần (29–40 âm)'` → `'L/XL (29–48 âm)'`; `'Vượt trần (>40 âm)'` → `'Vượt trần (>48 âm)'`.
- **`scripts/qa-gates-ci.mjs`**: cập nhật `SYLLABLE_CEILING = 48` (từ `40`), cập nhật unit test trần `48`/`49` và check `P1 B.3` (bỏ khẳng định khoá 28 âm, giữ điều kiện nhân vật/`MACRO_PROP`).

## 2. Kết quả kiểm chứng thật
- `npm run gen:skill`: ✅ sinh sạch `SKILL.md` (`55` dòng ≤ 80), `dao-dien-tra-nguoi.zip` (`25.5 KB`), `sang-tac-tra-nguoi.zip` (`32.9 KB`).
- `grep -rn "PHẢI\|là SAI" .agents/skills/dao-dien-tra-nguoi/SKILL.md`: ✅ `0` kết quả.
- `python3 .agents/skills/sang-tac-tra-nguoi/scripts/kiem_cau.py`:
  - Câu 2 dòng (`"Sáng ra pha một chén trà/Ngồi xem lịch họp… hóa ra hết ngày."`, `--lat "hết ngày"`): exit `0`, không ĐỎ (`⚠️ ĐƯỢC (có vàng)`).
  - Câu 1 dòng (`"Chén trà nguội rồi… mà chuyện cũ vẫn còn ấm."`, `--lat "vẫn còn ấm"`): exit `0`, không ĐỎ (`⚠️ ĐƯỢC (có vàng)` — `VÀNG Số dòng 1`).
- `npx tsc --noEmit` (`npm run typecheck`): ✅ sạch `0` lỗi.
- `npm run ui:build`: ✅ xanh (`2.72s`).
- `npm run qa:ci`: ✅ **PASS** — Gate 1 PASS, Gate 2 PASS **`41/41`** unit checks (`0` lỗi cứng).
