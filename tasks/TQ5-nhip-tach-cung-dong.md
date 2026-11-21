# TQ5 — Nhịp "tách trên cùng một dòng" (" / ") nhanh hơn, không cộng dồn khoảng nghỉ

Agent A (Gemini) làm. Điều phối: Claude. 21/11. Chủ kênh yêu cầu (đã xem thật trên điện thoại): giữ nguyên chữ "Nhà em… / còn tuyển phò mã không?" nhưng người xem đang phải chờ quá lâu giữa hai mảnh.

## Bằng chứng (đo bằng `computeTimelineSync`, Chén 22 `quote-022`)
- "Nhà em…" hiện giây 8.87, "còn tuyển phò mã không?" hiện giây 10.82 → cách **1.95s**; chữ lật (pivot) 11.17s; tổng 18s.
- Nguyên nhân trong `src/engine/timelineSync.ts`, hàm `computeElasticBeatScheduleSec`: `dt = tAnchorSec + cur.syllables*tauSylSec` rồi CỘNG `tPausePunctSec` (vì "…") rồi CỘNG `tPrePivotSec` (vì nhịp sau chứa pivot). Với `CONTEMPLATIVE_POEM`: 0.5 + 2×0.32 + 0.3 + 0.5 = 1.94s. Hai khoảng nghỉ (ngắt vì dấu + nín thở trước pivot) tính đôi cho cùng một chỗ, và phần đệm cố định 0.8s lớn hơn thời gian đọc 2 âm tiết.
- Thử nghiệm: bỏ "…" (chỉ còn pivot-pause) → 1.65s. Chủ kênh muốn giữ "…" và nhanh hơn nữa.

## Việc làm
Chỉ đổi cho trường hợp: nhịp kế tiếp là mảnh tách bằng " / " TRONG CÙNG MỘT DÒNG HIỂN THỊ (`plan` có nhiều mảnh nhịp cùng dòng, xem `parseSegmentBeatStructure` / `buildLineAndBeatPlan`). Các nhịp khác (xuống dòng thật, nhịp đầu dòng) giữ nguyên công thức cũ từng chữ số.
Khi nhịp kế là mảnh tách cùng dòng:
1. Không cộng dồn: khoảng nghỉ = `max(tPausePunctSec nếu cur kết bằng dấu ngắt, tPrePivotSec nếu next chứa pivot)`, không phải tổng.
2. Giảm phần neo đầu nhịp cho nhịp ngay trước mảnh tách cùng dòng: dùng `tAnchorSec * 0.5` thay vì `tAnchorSec` (mắt đã ở đúng dòng, không cần thời gian đặt lại thị giác).
3. Giữ sàn `tFadeSec + 0.15` như cũ.
Mục tiêu số: Chén 22 → khoảng cách "Nhà em…" → "còn tuyển phò mã không?" ≈ **1.4s** (±0.1), "…" vẫn hiện nguyên.

## Ràng buộc (AGENTS.md)
- Đây là thay đổi hành vi nhịp có chủ đích của chủ kênh. Ghi vào BAN-DO-HE-THONG dòng timeline + mục "Thay đổi hành vi", nêu rõ phạm vi: chỉ nhịp tách cùng dòng.
- Nhánh `legacyTiming` (quote-001..007) KHÔNG đổi một khung hình: chứng minh bằng so `computeTimelineSync` trước/sau cho 7 Chén cũ (bằng nhau từng frame).
- Với MỌI Chén trong `data/cups/*.json` có dấu " / " trong `segments`: lập bảng trước/sau (thời điểm hiện hai mảnh, pivotFrame, durationInFrames, tổng giây). Báo nếu Chén nào bị đổi tổng thời lượng; KHÔNG tự dựng lại video nào, KHÔNG sửa `data/cups/*.json`.
- Không thêm biến môi trường/tuỳ chọn mới; không đụng hồ sơ nhịp (`AUTO_PACING_PROFILES`) ngoài đúng logic trên.
- Chạy `npm run typecheck`, `npm run qa:ci`.

## Báo cáo
Ghi vào cuối `tasks/REPORT-TF.md` mục "TQ5" ngắn: diff chính, bảng trước/sau Chén 22 và các Chén có " / ", xác nhận 7 Chén cũ không đổi, typecheck/qa:ci. Commit chỉ file của task (không gom `data/`, `.agents/`, `docs/TON-DONG.md`, `_to_delete/`). Xong thì báo "done".
