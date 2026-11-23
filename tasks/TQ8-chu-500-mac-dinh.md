# TQ8 — Chữ quote độ đậm `500` thành MẶC ĐỊNH (chủ kênh đã chọn)

Agent A (Gemini) làm. Điều phối: Claude. 23/11.

## Quyết định của chủ kênh
Sau khi xem 3 bản Chén 23 (`cu` / `500` / `500s40`), chủ kênh CHỌN **`500`** = thân 500, pivot/bold 700, sàn thơ 38px. `500s40` bị loại (làm "quay!" rớt dòng nối, 5 Chén thêm dòng nối).

## Việc làm
1. Đổi mặc định khi KHÔNG đặt `TN_CHU` thành `500` (nơi đọc: `server/renderQueueService.ts` ~dòng 241–245, cấu hình: `resolveQuoteTextStyleConfig()` trong `src/theme/palettes.ts`). Đổi ở MỘT chỗ, không rải thêm hằng số. Giữ `TN_CHU=cu` để quay lại chữ cũ (400/600), giữ `TN_CHU=500s40` như cũ để thử. Không đổi font, màu, layout, vùng quote.
2. Đảm bảo đường xem trước/Studio/Remotion preview cũng dùng cùng mặc định `500` (không để preview chữ 400 mà xuất ra chữ 500). Kiểm bằng cách chỉ ra nơi preview đọc cấu hình, ghi vào báo cáo.
3. Kiểm lại mọi Chén theo mặc định MỚI (không đặt `TN_CHU`), bảng như TQ7 nhưng chỉ cột `500` so với cũ: cỡ chữ, số dòng nối, chạm trần đáy y=1538. Theo TQ7 dự kiến: Chén 22 `h1→h2`, Chén 15 và 21 `40→39px`, Chén 26 `42→41px`; xác nhận đúng như vậy, và ghi mọi Chén khác nếu lệch.
4. Chén 22 (Phò mã) có dòng nối tăng: xuất ảnh khung cuối (không dựng video) trước/sau vào `qa-artifacts-ci/TQ8-chen22-truoc-sau.png`, kiểm tay không đè chữ, không tràn trần y=1538.
5. Cập nhật `AGENTS.md` (dòng chuẩn xuất/chữ nếu có), `docs/BAN-DO-HE-THONG.md` (dòng #19: mặc định mới, `TN_CHU=cu` để quay lại, mục "Thay đổi hành vi"), `docs/NHAT-KY-QUYET-DINH.md` (1 dòng 23/11).
6. Sửa/thêm unit test trong `scripts/qa-gates-ci.mjs`: không đặt `TN_CHU` → 500/700/sàn 38; `TN_CHU=cu` → 400/600/sàn 38; `500s40` giữ nguyên.

## Ràng buộc
- Chỉ áp cho các lần xuất SAU; video đã đăng không bị ảnh hưởng. Không dựng lại video nào trừ khi cần đo (nếu cần ghi vào `videos/thu-chat-luong/`, không ghi đè bản có sẵn).
- Không sửa `data/cups/*.json`. Không thêm tuỳ chọn Studio UI.
- Không gom `data/`, `.agents/`, `docs/TON-DONG.md`, `docs/DE-XUAT.md`, `docs/thiet-ke/`, `_tmp_review/`, `_to_delete/` vào commit.
- `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` xanh.

## Tiêu chí ĐẠT
- [ ] Không đặt `TN_CHU` → khung xuất khớp bản `chen23-chu-500` (so SHA-256/0 px trên 3 khung mẫu Chén 23 giữa mặc định mới và `TN_CHU=500` tường minh).
- [ ] `TN_CHU=cu` → khung xuất giống hệt mặc định cũ trước TQ8 (0 px trên 1 khung mẫu).
- [ ] Bảng Chén × mặc định mới; ảnh trước/sau Chén 22 sạch.
- [ ] Preview và xuất dùng cùng mặc định.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TQ8": diff chính, bảng, đường dẫn ảnh, dòng "Thay đổi hành vi". Commit CHỈ file của task. Xong thì báo "done" kèm đường dẫn file thật.
