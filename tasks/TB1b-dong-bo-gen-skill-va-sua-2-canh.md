# TB1b — Đồng bộ `gen:skill` với bảng bối cảnh + sửa 2 cảnh thử yếu

Agent A (Gemini) làm. Điều phối: Claude. 21/11. Tiếp nối TB1 (6cec14a).

## Vì sao
1. `scripts/gen-stage-skill.mjs` (dòng ~563) ghi đè `SKILL.md` từ hằng `SKILL_MD_CONTENT`, và chỉ nén 6 file vào `dao-dien-tra-nguoi.zip`. Ai chạy `npm run gen:skill` lần sau sẽ làm MẤT mục trỏ 5 dòng TB1 thêm vào `SKILL.md`, và `boi-canh-goi-mo.md` không vào zip.
2. Xem 3 ảnh thử của TB1:
   - `TB1-doi-dem-trang.png`: tốt, 0 cảnh báo, trăng + đồi + vật đỏ rõ.
   - `TB1-bo-nuoc.png`: "nước" chỉ là một nét lượn rất mờ, không đọc ra bờ nước; thuyền gần như không thấy; vật đỏ là quả cầu nằm trên nét lượn, không rõ là gì. Có cảnh báo vàng `FLOATING_OBJECT@1.50s`.
   - `TB1-trong-nha-mua.png`: mưa gần như không thấy, cửa sổ nhỏ mờ; ở các khung cú lật (P3→P8, cuối video) KHÔNG thấy vật đỏ nào trên hình (chỉ có chữ đỏ), trong khi báo cáo ghi "laptop_do nằm gọn trên bàn". Có cảnh báo vàng `FLOATING_OBJECT@2.50s`.
   Bảng `boi-canh-goi-mo.md` đang đánh dấu mục 1 và 2 là "đã thử preview" — chưa đúng với ảnh.

## Mục tiêu
`gen:skill` không còn làm mất mục trỏ/zip; hai cảnh thử yếu được sửa cho đọc ra, hoặc bảng ghi trung thực là "cần chỉnh".

## Phạm vi được sửa
- `scripts/gen-stage-skill.mjs` (đưa mục trỏ TB1 vào `SKILL_MD_CONTENT`, thêm `boi-canh-goi-mo.md` vào danh sách nén zip; KHÔNG đổi cách sinh `lan-tu-do.md`/`thu-vien.md`).
- `.agents/skills/dao-dien-tra-nguoi/` (SKILL.md, references/boi-canh-goi-mo.md, `dao-dien-tra-nguoi.zip` do `gen:skill` tạo lại).
- `qa-artifacts-ci/TB1b-*`, `docs/BAN-DO-HE-THONG.md` (nếu dòng #23 cần), `docs/NHAT-KY-QUYET-DINH.md` (1 dòng).
**Không được sửa:** `src/`, `server/`, `studio-ui/`, `data/`, skill `sang-tac-tra-nguoi`.

## Việc cần làm
1. Sửa `gen-stage-skill.mjs` như trên. Chạy `npm run gen:skill`. Chứng minh: `git diff` cho thấy `SKILL.md` GIỮ mục trỏ TB1 (không mất), `lan-tu-do.md` và `thu-vien.md` không đổi nội dung ngoài phần sinh bình thường, `unzip -l dao-dien-tra-nguoi.zip` có `boi-canh-goi-mo.md`.
2. Làm lại cảnh **Bờ nước (`Lực hút`)**: nước phải ĐỌC ra là nước ngay ở khung nhỏ (ví dụ mảng nước có vài nét gợn rõ độ đậm hơn, mép bờ rõ), thuyền nhìn thấy được, vật đỏ là một vật cụ thể (không phải quả cầu trơn). Xử lý cảnh báo `FLOATING_OBJECT` (thuyền/vật phải có mặt đỡ), hoặc giải thích vì sao là báo nhầm.
3. Làm lại cảnh **Trong nhà mưa (`Lỗi tại em`)**: phải THẤY vật đỏ ở khung cuối và các khung sau cú lật (đúng 1 vật đỏ, diện tích ≥ ngưỡng `MIN_RED_AREA_PX2`), mưa nhìn thấy được qua cửa sổ, cửa sổ đủ rõ. Xử lý cảnh báo `FLOATING_OBJECT`.
4. Mỗi cảnh xuất lại preview vào `qa-artifacts-ci/TB1b-bo-nuoc.*` và `TB1b-trong-nha-mua.*`. Ghi vào báo cáo bằng chứng đo được: diện tích vật đỏ ở khung cuối (px²) của từng cảnh, số cảnh báo vàng còn lại.
5. Cập nhật `boi-canh-goi-mo.md`: chỉ giữ nhãn "đã thử preview" cho mục nào ảnh thật sự đọc ra; mục không làm tới nơi thì ghi "cần chỉnh: <lý do>". Ghi chú rút ra (ví dụ "nước cần mảng đậm hơn nét mảnh", "khí quyển mưa phải đặt trong khung cửa sổ") thêm vào mục "Nhắc nhanh", dạng gợi ý gu, KHÔNG thành luật chặn.
6. Dòng nhật ký 21/11.

## Ràng buộc
- Không thêm validator/luật chặn/hành vi ngầm cho engine. Nếu thấy engine cần gì (ví dụ prop nước, mưa trong khung cửa sổ) ghi vào `docs/DE-XUAT.md`, mặc định TẮT; KHÔNG làm trong task này.
- Không nhập vào Chén, không ghi `data/cups/*.json`, không dựng video.
- Không gom `.agents/skills/sang-tac-tra-nguoi/`, `data/`, `docs/TON-DONG.md`, `docs/thiet-ke/`, `public/nen-giay/`, `_to_delete/` vào commit.
- `npm run typecheck`, `npm run qa:ci` xanh.

## Tiêu chí ĐẠT
- [ ] Chạy `npm run gen:skill` xong, `SKILL.md` vẫn có mục trỏ TB1; zip có `boi-canh-goi-mo.md`.
- [ ] Ảnh `TB1b-*`: nhìn ra nước (cảnh 1), thấy vật đỏ + mưa (cảnh 2); số px² vật đỏ ghi trong báo cáo.
- [ ] Bảng bối cảnh không còn nhãn "đã thử preview" sai sự thật.
- [ ] Không file nào ngoài phạm vi bị đổi.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TB1b": diff `gen-stage-skill.mjs`, bằng chứng `unzip -l`, đường dẫn 2 ảnh mới + số đo, dòng "Thay đổi hành vi" (ghi: không đổi hành vi engine). Commit CHỈ file của task. Xong thì báo "done" kèm đường dẫn file thật.
