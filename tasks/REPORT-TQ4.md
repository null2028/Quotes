# REPORT TQ4 — Trả chế độ xuất mặc định về `base`

- **Ngày thực hiện**: 21/11/2026
- **Thay đổi hành vi**: Chế độ xuất MP4 mặc định trong `server/renderQueueService.ts` (`resolveExportProfileConfig`) đổi từ `hq` về **`base`** (`CRF 19/20`, `max 5M`, `buf 10M`, preset `medium`) do thử đăng riêng tư 3 bản Chén 21 lên TikTok và xem trên điện thoại không thấy khác biệt bằng mắt trong khi `hq` tốn dung lượng gấp ~4×. Đặt `TN_EXPORT_PROFILE=hq` vẫn dùng `hq` (`CRF 15`, `max 12M`, `buf 24M`, preset `slow`); giá trị lạ hoặc không đặt → `base`. Giữ nguyên `TN_GRAIN_BOOST` (mặc định `1`), không sửa `src/theme/palettes.ts` hay `src/components/MinimalistBackground.tsx`, không xóa video thử trong `videos/thu-chat-luong/`.

## Diff chính
- `server/renderQueueService.ts`: đảo nhánh điều kiện trong `resolveExportProfileConfig` (`normalized === 'hq'` mới trả về `hq`, còn lại trả về `base`), cập nhật comment đi kèm.
- `AGENTS.md`: cập nhật dòng `Chuẩn xuất video` về mặc định `base`, `TN_EXPORT_PROFILE=hq` để thử chất lượng cao.
- `docs/BAN-DO-HE-THONG.md`: cập nhật dòng `#29` (mặc định `base`, ghi rõ thay đổi hành vi 21/11 và lý do thử TikTok thật không thấy khác).

## Kết quả kiểm tra (`tsc` / test)
- Không có file test riêng sẵn cho `resolveExportProfileConfig`; đã chạy kiểm chứng trực tiếp `8/8` assertion (`unset` sáng/tối, `""`, `"unknown"`, `"hq"`, `"HQ"`, `resolveGrainBoost` mặc định `1` và `1.6`) → **`RESOLVER_ASSERTS_PASS (8/8)`**.
- `npm run typecheck` (`tsc --noEmit`): **0 lỗi**.
- `npm run qa:ci`: **PASS** (Gate 1 PASS, Gate 2 PASS `33/33` unit checks).
- `git diff src/`: **0 dòng** (không chạm `palettes.ts`, `MinimalistBackground.tsx`, hay nền giấy).
