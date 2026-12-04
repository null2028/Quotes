# TQ56 — Bỏ chấm đỏ ở header video trên nền `b1`

Sửa nhỏ tiếp TQ52/TQ55 (`PaperHeaderOverlay` trong `src/components/MinimalistBackground.tsx`, nhánh `isB1Header`; dòng #20 `BAN-DO-HE-THONG.md`).

## Vì sao
Chủ kênh (4/12): sau khi bỏ gạch (TQ55), bỏ nốt chấm đỏ treo trước "CHÉN" ở header video trên `b1`. Header chỉ còn chữ "CHÉN XX — TIÊU ĐỀ".

## Làm gì
1. Khi `isB1Header` (nền `ts:b1`): **không vẽ chấm đỏ** ở header (không vẽ ở đầu, cũng không vẽ lại ở bên phải). Chữ giữ nguyên x=132, cỡ, màu, tracking, vị trí dọc, nhịp hiện/tan.
2. Không đổi chữ ký "• TRÀ NGUỘI" sau quote (chấm đỏ ở đó giữ nguyên, TQ53), không đổi bìa `sach` (chấm đỏ ở header bìa giữ nguyên).
3. Mọi nền khác: header giữ nguyên (chấm đỏ bên phải + gạch dài), bit-exact.
4. Xoá phần code chỉ còn phục vụ chấm đỏ header `b1` nếu không còn nơi dùng.
5. Cập nhật `docs/BAN-DO-HE-THONG.md` #20 + dòng "Thay đổi hành vi".

## Bằng chứng (`qa-artifacts-ci/TQ56-header-b1/`, báo cáo ≤ 5 dòng)
- Chén 21 trên `ts:b1` + `TN_MUC=in`, khung header hiện đủ: crop dải header; vùng chữ khớp từng pixel với bản TQ55, vùng chấm cũ trùng nền giấy.
- Dải header một Chén trên `ts` xoay vòng và `ts:g3`: khớp từng pixel với `HEAD` trước task.
- `typecheck`, `ui:build`, `qa:ci` xanh.
