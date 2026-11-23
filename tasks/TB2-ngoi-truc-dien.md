# TB2 — Tư thế NGỒI TRỰC DIỆN cho 2 nhân vật (ghế băng công viên: em đọc sách, anh ngồi chồm ra trước)

Agent A (Gemini) làm. Điều phối: Claude. 23/11.

## Yêu cầu của chủ kênh
Cho kịch bản "Danh xưng" (đã có ở `data/cups/quote-027.json`, bản dán ở `qa-artifacts-ci/TB2-danh-xung-in.json`): hai nhân vật NGỒI TRỰC DIỆN (nhìn thẳng ra người xem) như hai người ngồi trên ghế công viên thật. Em cầm sách mở đọc. Anh cũng ngồi ghế, hướng mặt ra trước, dáng người chồm nhẹ ra phía trước.

## Bằng chứng hiện trạng (preview `qa-artifacts-ci/TB2-danh-xung-truoc.png`, commit 7e54cbb)
- Schema đã có `facing: "front"`, nhưng nhánh `isFront` trong `src/kit/CloakedTraveler.tsx` (~dòng 396) chỉ vẽ: áo choàng hình chuông + đầu tròn + 2 cẳng chân thẳng đứng. KHÔNG phân biệt đứng/ngồi (chỉ hạ hông 1.2px), không có đầu cúi, không có tay, không có đầu gối đưa ra trước. Nên hai người nhìn như 2 cột đen đứng cạnh ghế, không ra "ngồi như người thật".
- Cuốn sách của em (`cuon_sach_em`, ~24×11 đơn vị) gần như không thấy được ở khung nhỏ; không có tay nào cầm nó.
- Hoa hồng (~40 đơn vị) to hơn cả đầu em, phủ lên đầu em ở cú lật → 4 cảnh báo `OVERLAP_COLLISION` (t=2.5s, 9.5s, 9.68s×2).

## Mục tiêu
Tư thế ngồi trực diện ĐỌC ĐƯỢC là người đang ngồi ghế, ngay ở khung preview nhỏ. Mở rộng rig có sẵn, KHÔNG dựng rig thứ hai.

## Phạm vi được sửa
`src/kit/CloakedTraveler.tsx` (chỉ nhánh `isFront` + phần dùng chung tối thiểu), `src/stage/stageScriptSchema.ts` (chỉ nếu thật sự cần thêm giá trị pose), `src/stage/trackCompiler.ts` / `stageValidator.ts` (chỉ nếu cần để mô-đun mới chạy, vd tọa độ tay/sách), `scripts/gen-stage-skill.mjs` + chạy `npm run gen:skill` (cập nhật `lan-tu-do.md`; GIỮ mục trỏ TB1 trong `SKILL_MD_CONTENT`), `scripts/qa-gates-ci.mjs`, `docs/BAN-DO-HE-THONG.md`, `docs/NHAT-KY-QUYET-DINH.md`, `qa-artifacts-ci/TB2-*`.
**Không được sửa:** `data/cups/*.json` (kể cả `quote-027`), mọi nhánh vẽ NGỒI NGHIÊNG (`facing: left|right`), engine nền/giấy/chữ, skill `sang-tac-tra-nguoi`.

## Việc cần làm
1. Đọc `docs/BAN-DO-HE-THONG.md` (luật 1): rig nhân vật là `CloakedTraveler`; ghi vào báo cáo xác nhận ĐANG mở rộng cơ chế sẵn có.
2. Nhánh `isFront` khi ngồi (`effectiveSit` ≥ 0.5, tức `pose: "sit_lean"` hoặc `sitProgress ≥ 0.5`): vẽ dáng ngồi thật:
   - Đùi nhìn từ trước bị rút ngắn: hai ĐẦU GỐI nhô ra trước thân (hai nét/mấu ngắn hai bên thấp phía dưới gấu áo, hơi tách ra), cẳng chân thẳng xuống chạm đất, bàn chân nhỏ. Hông đặt trên mặt ghế (đã có `seatedOn`).
   - `leanDeg` dương = chồm ra trước: đầu hạ thấp và áp sát vai hơn (tối đa ~2.5 đơn vị), phần thân trên nén nhẹ; âm = ngả ra sau nhẹ. Giữ nguyên nghĩa `leanDeg` cũ cho tư thế đứng.
   - Có thể thêm 1 giá trị pose cho đầu cúi nhìn xuống (ví dụ `look_down`) dùng trọng số như `look_up`; chỉ thêm vào enum nếu không biểu diễn được bằng tham số có sẵn. Nếu thêm: cập nhật schema + validator + `gen:skill`, ghi trong báo cáo.
   - Tay: khi nhân vật ngồi trực diện CÓ vật neo `anchorType: "hand"` → vẽ 2 cẳng tay ngắn từ vai tới vật (em cầm sách trước ngực); KHÔNG có vật cầm → hai tay đặt hờ trên đùi/đầu gối. Nét tay cùng độ dày/màu với chân (`limbMult`).
3. Cuốn sách mở trực diện: dựng lại prop mẫu (tự vẽ `shapes[]` hoặc thêm vào `thu-vien.md` nếu thuộc kho) đủ lớn để thấy ở khung nhỏ (~1.5–1.8× hiện tại), nằm đúng trước ngực em, hai tay chạm hai mép sách.
4. Viết lại cảnh `Danh xưng` thành `qa-artifacts-ci/TB2-danh-xung-v2.json` (KHÔNG ghi vào `data/`): giữ ý (em đọc sách, anh nhích gần hai nhịp, tới cú lật anh chìa hoa hồng), nhưng:
   - hoa hồng nhỏ lại (vừa tầm bàn tay, không to hơn đầu), đặt ở khoảng trống giữa hai người/phía trước sách, KHÔNG che đầu em;
   - xử lý hết 4 cảnh báo `OVERLAP_COLLISION` hoặc giải thích từng cái nếu là báo nhầm;
   - đúng 1 vật đỏ; diện tích vật đỏ khung cuối ≥ `MIN_RED_AREA_PX2`;
   - việc anh xoay sang chìa hoa (`facing: right`) phải KHÔNG gây "nhảy hình" khó chịu: xem lại khung P1→P4; nếu chuyển front→right bị giật, ưu tiên cách khác (giữ front, chìa hoa bằng tay), nếu cần sửa rig thì ghi rõ.
5. Xuất preview mới `qa-artifacts-ci/TB2-danh-xung-sau.png` (cùng câu, so với `TB2-danh-xung-truoc.png`). Chủ kênh sẽ duyệt bằng mắt.
6. Cập nhật `docs/BAN-DO-HE-THONG.md` (dòng rig nhân vật), `docs/NHAT-KY-QUYET-DINH.md` (1 dòng 23/11), chạy `npm run gen:skill`, báo diff chỉ gồm phần mới.
7. Unit test trong `scripts/qa-gates-ci.mjs`: facing front + sit → vẽ đầu gối/đầu cúi/tay theo điều kiện; facing front + đứng → KHÔNG đổi.

## Ràng buộc
- KHÔNG đổi hành vi bất kỳ Chén nào đang có. Chứng minh bit-exact: (a) một khung của mỗi Chén ngồi nghiêng có sẵn (vd `qa-artifacts-ci/TB1b-trong-nha-mua.json` hoặc Chén 20) giống hệt trước khi sửa; (b) một khung front ĐỨNG (nếu có) giống hệt; (c) 3 khung Chén 23 và Chén 22 giống hệt. Ghi SHA/0 px vào báo cáo.
- Không thêm luật chặn mới/validator mới. Ghi đề xuất thêm vào `docs/DE-XUAT.md`, mặc định TẮT. Không sửa `data/cups/quote-027.json` (chủ kênh/điều phối quyết khi nào nhập bản v2).
- Không gom `data/`, `.agents/skills/sang-tac-tra-nguoi/`, `docs/TON-DONG.md`, `docs/DE-XUAT.md` (trừ phần task này thêm), `docs/thiet-ke/`, `public/nen-giay/`, `_tmp_review/`, `_to_delete/` vào commit.
- `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` xanh.

## Tiêu chí ĐẠT
- [ ] Preview `TB2-danh-xung-sau.png`: nhìn ở khung nhỏ vẫn thấy: hai người NGỒI trên ghế (đầu gối ra trước), em cúi đọc sách có tay cầm, anh chồm ra trước; không còn 2 cột đứng.
- [ ] 0 cảnh báo `OVERLAP_COLLISION` (hoặc từng cái có giải thích), hoa không che đầu em, 1 vật đỏ ≥ ngưỡng diện tích.
- [ ] Bit-exact các Chén/khung đã nêu; unit test mới xanh.
- [ ] `gen:skill` giữ mục trỏ TB1; `lan-tu-do.md` chỉ đổi phần liên quan pose/tay.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TB2": mô tả thay đổi rig theo từng mục 2/3, đường dẫn 2 ảnh trước/sau, bảng bit-exact, bảng 4 cảnh báo cũ → xử lý, dòng "Thay đổi hành vi" (ghi rõ: chỉ áp khi `facing: front` + ngồi). Commit CHỈ file của task. Xong thì báo "done" kèm đường dẫn file thật.
