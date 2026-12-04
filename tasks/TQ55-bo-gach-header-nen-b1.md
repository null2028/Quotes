# TQ55 — Bỏ gạch dưới header video trên nền `b1`

Sửa nhỏ trên TQ52 (`PaperHeaderOverlay` trong `src/components/MinimalistBackground.tsx`, cờ `isB1Header`; dòng #20 `BAN-DO-HE-THONG.md`).

## Vì sao
Chủ kênh (4/12) xem video thật trên `b1`: gạch dưới header "CHÉN XX — TIÊU ĐỀ" (TQ52, chạy theo bề rộng chữ) không hợp lý. Bỏ hẳn.

## Làm gì
1. Khi `isB1Header` (nền `ts:b1`): **không vẽ gạch** dưới header. Giữ nguyên chấm đỏ treo trước "CHÉN" (tâm x≈116), chữ ở x=132, cỡ/màu/vị trí và nhịp hiện/tan.
2. Mọi nền khác: header giữ nguyên (gạch dài x132–948 như cũ), bit-exact.
3. Xoá phần code chỉ còn phục vụ gạch `b1` nếu không còn nơi dùng; không đụng chỗ khác.
4. Cập nhật `docs/BAN-DO-HE-THONG.md` #20 + dòng "Thay đổi hành vi".

## Bằng chứng (`qa-artifacts-ci/TQ55-header-b1/`, báo cáo ≤ 5 dòng)
- Chén 21 trên `ts:b1` + `TN_MUC=in`: crop dải header (khung hiện đủ, khoảng `t=1.0s`): không còn gạch, chấm và chữ đúng vị trí cũ (so pixel vùng chữ + chấm với bản TQ52: khớp).
- Dải header của một Chén trên `ts` xoay vòng và `ts:g3`: khớp từng pixel với `HEAD` trước task.
- `typecheck`, `ui:build`, `qa:ci` xanh.
