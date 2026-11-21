# TB1 — Bảng bối cảnh gợi mở cho skill đạo diễn (làn tự do)

Agent A (Gemini) làm. Điều phối: Claude. 21/11.

## Vì sao
Chủ kênh thấy bối cảnh các Chén gần đây giống nhau. Đối chiếu `scriptGoc` Chén 19–24: đạo cụ đổi theo từng câu, nhưng bối cảnh gần như một kiểu (sân khấu nhìn ngang, một đường đất phẳng/dốc nhẹ, Lữ khách đi dọc đường, mặt trời nhỏ hoặc gió, 1 vật đỏ bật ở cú lật). Chỉ Chén 21 (`cliff_gap`) và 22 (`stairs`) đổi địa hình. Chưa Chén nào dùng trong nhà, bờ nước, đêm, mưa, cầu thang đứng.
Engine ĐÃ hỗ trợ: địa hình `hill`, `fork`, `water_shore`, `custom_path`, `stairs`, `cliff_gap`; khí quyển `rain`, `birds`, `sun`, `wind`, `leaves`…; vật tự vẽ bằng `shapes[]`. Nguyên nhân là skill đạo diễn chưa dẫn AI ra khỏi lối quen, KHÔNG phải thiếu cơ chế.

## Mục tiêu
Skill `dao-dien-tra-nguoi` có một bảng bối cảnh gợi mở bằng văn bản, để lần sau AI đạo diễn chọn bối cảnh khác kiểu 3 Chén gần nhất mà vẫn không vỡ hình. KHÔNG sửa engine.

## Phạm vi được sửa
- `.agents/skills/dao-dien-tra-nguoi/SKILL.md` (thêm 1 mục ngắn trỏ tới bảng mới)
- file MỚI `.agents/skills/dao-dien-tra-nguoi/references/boi-canh-goi-mo.md`
- `docs/BAN-DO-HE-THONG.md` (1 dòng), `docs/NHAT-KY-QUYET-DINH.md` (1 dòng)
**Không được sửa:** `src/`, `server/`, `studio-ui/`, `scripts/gen-stage-skill.mjs`, `references/lan-tu-do.md` (file này SINH TỰ ĐỘNG bằng `npm run gen:skill`, sửa tay sẽ bị ghi đè), `data/`, `dao-dien-tra-nguoi.zip`, skill `sang-tac-tra-nguoi`.
Trước khi sửa `SKILL.md`: đọc `scripts/gen-stage-skill.mjs`, xác nhận `gen:skill` không ghi đè `SKILL.md` và `boi-canh-goi-mo.md`. Nếu có thì dừng và báo.

## Việc cần làm
1. Đọc `docs/BAN-DO-HE-THONG.md` (luật 1): xác nhận chưa có cơ chế nào cùng việc. Ghi kết quả vào báo cáo.
2. Đọc `data/cups/quote-019..024.json` (`scriptGoc`) và `references/lan-tu-do.md`, `references/thu-vien.md`. Lập bảng 1 dòng/Chén: địa hình, khí quyển, vật nền, vật đỏ, thời điểm trong ngày. Đưa bảng này vào báo cáo làm bằng chứng.
3. Viết `references/boi-canh-goi-mo.md`, tiếng Việt, ngắn gọn, gồm:
   - **Bảng 10–14 bối cảnh gợi mở.** Mỗi mục có: tên; `terrain.type` + gợi ý tham số (chỉ dùng loại engine đã có); khí quyển hợp; 1–3 vật nền (dùng `type` có trong `thu-vien.md`, hoặc gợi ý vẽ `shapes[]`); chỗ đặt vật đỏ để không bị che; kiểu câu thơ hợp. Ví dụ hướng: bến đò/bờ nước, hiên nhà ngày mưa, ga tàu chiều muộn, cầu thang/bậc đá lên cao, cánh đồng/đê, ngã ba đường (`fork`), đồi cao nhìn xa (`hill`), quán nhỏ ven phố, trong nhà gần cửa sổ, đêm có trăng. Bối cảnh nào chưa chắc vẽ được trong khung `y ∈ [126..376]` thì ghi rõ "cần thử preview".
   - **Mục "Thoát lối quen"**: 3–4 câu nhắc (a) xem 3 Chén gần nhất trước khi chọn, nên đổi ít nhất địa hình HOẶC khí quyển HOẶC thời điểm trong ngày; (b) mặt trời nhỏ/gió là lựa chọn, không phải mặc định; (c) Lữ khách không nhất thiết đi dọc đường; (d) bối cảnh phục vụ nghĩa câu, không đổi chỉ để khác.
   - Ghi rõ: đây là GHI CHÚ GU, KHÔNG phải luật chặn.
4. Thêm vào `SKILL.md` một mục ngắn (≤ 6 dòng) trỏ tới `references/boi-canh-goi-mo.md`, đặt ở bước chọn bối cảnh/ý tưởng. Không viết lại các mục khác.
5. Thử thật, ít nhất 3 bối cảnh MỚI trong bảng (khác nhau về địa hình), mỗi bối cảnh viết 1 StageScript `che_do: "tu_do"` cho 1 câu có sẵn ở Kho câu, chạy preview tự xem. Lưu vào `qa-artifacts-ci/TB1-*` (JSON + ảnh preview). KHÔNG nhập vào Chén, KHÔNG ghi `data/cups/*.json`. Chỉ cần: qua kiểm tra không chặn cứng, ảnh không vỡ hình. Bối cảnh nào không qua thì sửa mô tả trong bảng hoặc đánh dấu "cần thử preview", không ép vào bảng như đã kiểm chứng.
6. Cập nhật `docs/BAN-DO-HE-THONG.md` (1 dòng: skill đạo diễn có bảng bối cảnh gợi mở, KHÔNG phải cơ chế engine) và `docs/NHAT-KY-QUYET-DINH.md` (1 dòng ngày 21/11).

## Ràng buộc
- Không thêm validator, không thêm luật chặn, không thêm hành vi ngầm cho engine. Điều muốn thêm cho engine ghi vào `docs/DE-XUAT.md`, mặc định TẮT.
- Không dựng video. Không đổi theme/nền giấy.
- Không gom `.agents/skills/sang-tac-tra-nguoi/`, `data/`, `docs/TON-DONG.md`, `docs/thiet-ke/`, `public/nen-giay/`, `_to_delete/` vào commit.
- `npm run typecheck`, `npm run qa:ci` phải xanh nếu có chạm code/QA; nếu chỉ sửa tài liệu thì ghi rõ "không chạm code" và vẫn chạy `qa:ci`.

## Tiêu chí ĐẠT
- [ ] `references/boi-canh-goi-mo.md` có ≥ 10 bối cảnh, mỗi mục đủ 5 trường nêu ở việc 3; chỉ dùng `terrain.type`/khí quyển/vật mà engine hỗ trợ.
- [ ] ≥ 3 bối cảnh MỚI có StageScript thử + ảnh preview thật, qua kiểm tra không chặn cứng, khác nhau về địa hình.
- [ ] `SKILL.md` chỉ thêm mục trỏ ≤ 6 dòng; `lan-tu-do.md` không bị sửa tay (git diff chứng minh).
- [ ] Không file nào ngoài phạm vi bị đổi.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TB1": bảng đối chiếu Chén 19–24, danh sách bối cảnh trong bảng, đường dẫn JSON + ảnh preview của ≥ 3 thử nghiệm, kết quả kiểm tra, dòng "Thay đổi hành vi" (ghi: không đổi hành vi engine). Commit CHỈ file của task. Xong thì báo "done".
