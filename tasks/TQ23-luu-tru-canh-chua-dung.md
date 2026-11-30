# TQ23 — Lưu trữ đợt hai: mọi cảnh chưa Chén nào dùng

Chủ kênh quyết (30/11): chỉ giữ cảnh đã được Chén tham chiếu; mọi cảnh khác chuyển vào Lưu trữ (không xoá, khôi phục được).

Đọc trước: tasks/TQ22-kho-canh-luu-tru.md, `scripts/kho-canh-luu-tru.mjs`, `server/sceneManagerService.ts` (`findReferencesForScenes`).

## Làm gì (KHÔNG thêm cơ chế mới, KHÔNG sửa code engine)
1. Dùng đúng chốt chặn tham chiếu của TQ22 để lập danh sách: mọi cảnh trong `data/stage-scripts.json` mà `findReferencesForScenes` trả về rỗng → ghi `qa-artifacts-ci/TQ23-luu-tru-2/danh-sach.txt` (mỗi dòng 1 sceneId). Dự kiến ~132 cảnh; nếu lệch nhiều, in lý do rồi dừng, không áp dụng.
2. `npx tsx scripts/kho-canh-luu-tru.mjs --file qa-artifacts-ci/TQ23-luu-tru-2/danh-sach.txt --dry-run`, kiểm tra; sau đó `--apply` MỘT lần.
3. Nếu script chưa có cờ tiện, được phép thêm cờ `--chua-dung` (mặc định tắt) chỉ để sinh danh sách ở bước 1; ghi vào mục ĐỀ XUẤT nếu thêm.

## Dữ liệu — QUAN TRỌNG
KHÔNG `git add data/`. Chỉ sửa tệp trên đĩa; Điều phối sẽ xem diff và commit dữ liệu riêng. Trước khi apply, sao lưu `data/stage-scripts.json` và `data/stage-scripts-archive.json` vào `qa-artifacts-ci/TQ23-luu-tru-2/truoc/`.

## Bằng chứng (tasks/REPORT-TF.md)
- Trước/sau: số cảnh kho chính, kho lưu trữ, tổng = 193 (không mất cảnh; sha256 từng cảnh chuyển khớp).
- 35/35 cảnh đang tham chiếu vẫn phân giải được.
- Bit-exact: Chén 19 và Chén 32 f=600 trước/sau (diffPx = 0).
- `typecheck`, `qa:ci` xanh. Dòng "Thay đổi hành vi": không (chỉ dữ liệu).
