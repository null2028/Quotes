# TQ5 — Nhịp hiện chữ: mỗi ranh giới chỉ một khoảng nghỉ, neo đầu nhịp chỉ khi xuống dòng thật

Agent A (Gemini) làm. Điều phối: Claude. 21/11. Chủ kênh đã đồng ý nguyên lý (08:30). Đây là sửa CHUNG cách tính nhịp, không vá riêng Chén nào.

## Vì sao (bằng chứng thật)
Chén 22 "Nhà em… / còn tuyển phò mã không?": "Nhà em…" hiện 8.87s, mảnh sau hiện 10.82s → cách 1.95s; xem thật trên điện thoại thấy người đọc bị chờ. Chủ kênh muốn chỉ là "ngập ngừng một chút rồi hiện" (thử 1.4s vẫn thấy dài).
Nguyên nhân (`src/engine/timelineSync.ts`, `computeElasticBeatScheduleSec`): `dt = tAnchorSec + syllables*tauSylSec`, rồi CỘNG `tPausePunctSec` (nhịp trước kết bằng . ! ? … : ;), rồi CỘNG `tPrePivotSec` (nhịp sau chứa pivot). CONTEMPLATIVE_POEM: 0.5 + 2×0.32 + 0.3 + 0.5 = 1.94s. Hai khoảng nghỉ tính đôi cho cùng một chỗ ngắt, và neo đầu nhịp (thời gian mắt đặt lại ở dòng mới) bị tính cả khi mảnh sau nằm cùng dòng mà mắt đã ở đúng chỗ.

## Nguyên lý chủ kênh đã duyệt
Người đọc dừng MỘT lần tại MỘT ranh giới; neo đầu nhịp chỉ cần khi mắt phải chuyển sang dòng mới.

## Việc làm — chỉ trong `computeElasticBeatScheduleSec`
Cho mỗi ranh giới giữa nhịp `cur` và `next`:
1. Khoảng nghỉ = `max(punctPause, prePivotPause)` với `punctPause = cur.hasStrongPauseAfter ? tPausePunctSec : 0`, `prePivotPause = next.containsPivot ? tPrePivotSec : 0`. Không cộng dồn. Áp cho MỌI ranh giới.
2. Neo đầu nhịp: nếu `next` là mảnh tách bằng " / " nằm CÙNG DÒNG hiển thị với `cur` → `anchor = 0` (không cộng `tAnchorSec`); nếu `next` mở dòng mới → giữ nguyên `tAnchorSec`. (Lấy thông tin cùng dòng từ `buildLineAndBeatPlan` / `parseSegmentBeatStructure`; nếu `BeatMetrics` chưa có thì thêm trường nhỏ, không đổi cấu trúc khác.)
3. `dt = anchor + cur.syllables*tauSylSec + khoảng nghỉ`; GIỮ sàn `tFadeSec + 0.15`, GIỮ `spanScale`/trần 24s như cũ.
Chén 22 sau sửa: 0 + 2×0.32 + 0.5 = 1.14s → sàn `tFadeSec+0.15` = 1.10s không chạm → khoảng cách ≈ 1.14s. (Đây là số tính tay; Gemini đo lại bằng `computeTimelineSync`.)
Không đổi `AUTO_PACING_PROFILES`, không thêm biến môi trường, không thêm tuỳ chọn.

## Phạm vi ảnh hưởng (chủ kênh xác nhận: Chén ĐÃ ĐĂNG, kể cả 7 Chén cũ, không cần bảo toàn)
Các Chén đã lên kênh sẽ không dựng lại, nên không cần chứng minh chúng không đổi. Vẫn làm bảng trước/sau để chủ kênh thấy mức đổi:
- Với MỌI Chén trong `data/cups/*.json`: tổng giây trước/sau, pivotFrame trước/sau, số ranh giới đổi; riêng Chén 22 báo khoảng "Nhà em…" → mảnh sau trước/sau.
- Báo Chén nào chạm trần 24s hoặc bị co `spanScale` trước/sau, và Chén nào KHÔNG đổi gì.
KHÔNG tự dựng lại video nào, KHÔNG sửa `data/cups/*.json`.

## Ràng buộc (AGENTS.md)
- Đây là thay đổi hành vi nhịp có chủ đích: ghi vào BAN-DO-HE-THONG (dòng timeline/nhịp) + mục "Thay đổi hành vi", ghi rõ nguyên lý và ngày 21/11.
- Một nơi tính duy nhất; viết comment ngắn nêu nguyên lý trên ngay trong hàm.
- Nhánh `legacyTiming` (`isLegacyTimingCup`) nằm ngoài hàm này nên không đổi; không cần sửa.
- Chạy `npm run typecheck`, `npm run qa:ci`; nếu có test nhịp thì cập nhật cho đúng, báo rõ test nào đổi và vì sao.

## Báo cáo
Ghi vào cuối `tasks/REPORT-TF.md` mục "TQ5": diff chính, bảng trước/sau (toàn bộ Chén + riêng Chén 22), typecheck/qa:ci. Commit chỉ file của task (không gom `data/`, `.agents/`, `docs/TON-DONG.md`, `_to_delete/`). Xong thì báo "done".
