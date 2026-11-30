# TQ22 — Kho cảnh: "Lưu trữ" thay vì xoá (tách cảnh không dùng ra khỏi gói render)

Đọc trước: AGENTS.md, BAN-DO-HE-THONG (mục registry StageScript, dòng #16, #23), `src/stage/stageScriptRegistry.ts`, `server/sceneManagerService.ts`, các route `/api/scenes/*` và `/api/stage-scripts/*` trong `server/index.ts`.

## Vấn đề (đã đo ngày 30/11)
`data/stage-scripts.json` có 193 cảnh (1.46 MB); chỉ 35 cảnh được Chén nào tham chiếu, 158 cảnh (khoảng 80% dung lượng) không ai dùng; 12 cảnh có 25 bản `_V2.._V6`, trong đó 22 bản cũ đã có bản mới hơn và không ai dùng. Mỗi lần render đều nạp cả file vào gói Remotion. Cần cách dọn **không mất dữ liệu**.

## Làm gì (mở rộng quản lý cảnh sẵn có, KHÔNG dựng hệ thống thứ hai)
1. **Kho lưu trữ**: tạo `data/stage-scripts-archive.json` (cùng cấu trúc `{ [sceneId]: StageScript }`). `stageScriptRegistry.ts` và mọi đường dựng/render chỉ nạp `stage-scripts.json` chính; KHÔNG import kho lưu trữ vào gói Remotion/Studio runtime.
2. **API + server** (trong `sceneManagerService.ts`/`server/index.ts`, theo kiểu route hiện có): `POST /api/stage-scripts/:sceneId/archive` và `/restore`. Chuyển nguyên văn (không sửa nội dung), ghi tạm rồi đổi tên để không hỏng file nếu ngắt giữa chừng.
3. **Chốt chặn an toàn**: KHÔNG cho lưu trữ cảnh đang được tham chiếu — quét `data/cups/*.json` (kể cả `scriptGoc`/`goiChenGoc`/mọi trường chứa tên cảnh), `docs/goi-mau/*.json`, `.agents/skills/**`, `scripts/qa-gates-ci.mjs` và ID cảnh nhắc trong test. Nếu có tham chiếu → từ chối, nói rõ ai tham chiếu.
4. **Khi Chén tham chiếu cảnh nằm trong lưu trữ** (ví dụ khôi phục dữ liệu cũ): Studio hiện cảnh báo rõ "Cảnh X nằm trong Lưu trữ" kèm nút Khôi phục, KHÔNG để render im lặng ra cảnh trống.
5. **Studio UI** (dùng giao diện quản lý cảnh hiện có, nơi liệt kê/xoá cảnh): thêm bộ lọc/tab "Lưu trữ", nút "Lưu trữ" (cảnh chưa ai dùng) và "Khôi phục". Không tự động hoá gì.
6. **Script dọn đợt đầu** `scripts/kho-canh-luu-tru.mjs`: `--dry-run` (mặc định) in danh sách; `--apply` mới ghi. Gồm 2 chế độ:
   - `--cu-co-ban-moi`: tự chọn các bản `_Vn` cũ khi cùng cảnh có bản số lớn hơn VÀ không bị tham chiếu (dự kiến đúng 22 bản; nếu số khác, in lý do). Lưu danh sách `qa-artifacts-ci/TQ22-kho-canh/danh-sach-cu.md`.
   - `--id <a,b,c>` hoặc `--file <txt>`: lưu trữ đúng danh sách chủ kênh đưa (dùng cho đợt cảnh nháp sau khi chủ kênh xem thumbnail).
7. **Tờ thumbnail cho mắt chủ kênh** (CHỈ SINH ẢNH): với mọi cảnh chưa tham chiếu còn lại (sau bước 6, dự kiến ~136), dựng 1 khung tại pivot bằng đường preview hiện có (`scripts/stage-preview.mjs`, resvg, không cần Remotion), ghép thành các tờ ~30 ô, mỗi ô ghi `sceneId` + `tu_do`/cũ + cảnh báo (nếu có). Lưu `qa-artifacts-ci/TQ22-kho-canh/to-<n>.png`. Cảnh nào dựng lỗi thì liệt kê, không bỏ qua.
8. Cập nhật BAN-DO-HE-THONG (mục registry) + "Thay đổi hành vi": kho chính chỉ chứa cảnh đang dùng + cảnh giữ lại; engine không còn thấy cảnh đã lưu trữ.

## Dữ liệu `data/` — QUAN TRỌNG
`data/stage-scripts.json` và `data/cups/` đang có thay đổi chưa commit do Studio/chủ kênh. **KHÔNG commit `data/**`**, và KHÔNG `git add data/`. Script `--apply` chỉ sửa tệp đang có trên đĩa; Điều phối sẽ xem diff rồi commit phần dữ liệu riêng. Chỉ commit code + `tasks/REPORT-TF.md` + `docs/BAN-DO-HE-THONG.md`. Chạy `--apply` đợt `--cu-co-ban-moi` MỘT lần ở cuối nhiệm vụ để lấy bằng chứng, rồi báo rõ đã chạy.

## Bằng chứng cần có (REPORT-TF.md)
- Trước/sau: số cảnh ở file chính, dung lượng file chính, số cảnh ở lưu trữ, tổng = 193 (không mất cảnh nào; sha256 từng cảnh được chuyển trùng bản gốc).
- 35 cảnh đang tham chiếu: tất cả vẫn phân giải được (script in 35/35 OK).
- Round trip: lưu trữ 1 cảnh thử rồi khôi phục → nội dung giống hệt (sha256).
- Chốt chặn: thử lưu trữ 1 cảnh đang được Chén dùng → bị từ chối, in lý do.
- Bit-exact: khung Chén 19 (`tu_do`) và Chén 32 f=600 trước/sau (sha256 + diffPx = 0); `check-goi` cho `q001` và `SCRIPT_C19` vẫn ✅.
- Ảnh các tờ thumbnail (số tờ, số cảnh dựng lỗi).
- `typecheck`, `ui:build`, `qa:ci` xanh; unit test cho chốt chặn tham chiếu và cho phép/cấm lưu trữ.

## ĐỀ XUẤT (không làm, mặc định TẮT)
Nhãn "gợi ý lưu trữ" cho bản `_Vn` cũ khi Chén đã chuyển sang bản mới; khi Gemini sửa cảnh thì ghi đè cùng ID thay vì tạo `_Vn+1`; tên hiển thị tiếng Việt cho cảnh.

## Không làm
Không xoá cảnh nào; không sửa nội dung cảnh; không đổi cách phân giải cảnh của Chén; không thêm trường vào cup JSON. Đừng đụng `.agents/`, `docs/DE-XUAT.md`, `docs/NHAT-KY-QUYET-DINH.md`, `public/nen-giay/ghi-chu-thiet-ke.md`, `tam-giay-*.png`.
