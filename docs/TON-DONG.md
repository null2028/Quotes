# VIỆC TỒN ĐỌNG & Ý TƯỞNG R&D (Dành cho giai đoạn sau T6–T7)

> Tài liệu lưu các hạng mục cải tiến chất lượng chữ, chuyển động và nét vẽ cho kênh **Trà Nguội (@tranguoi.15s)**. Chỉ triển khai khi chủ kênh giao việc sau khi chốt xong kế hoạch ổn định `T6–T7` trong `docs/KE-HOACH.md`.

## Ưu tiên 1 — Nhịp hiện chữ & Ngắt hơi dấu câu (`Caesura`)
- **Mục tiêu:** Thay cách chia đều khoảng cách dòng cứng (~`1.95s`/dòng) trong `src/engine/timelineSync.ts` bằng thời lượng tính theo số âm tiết thực tế từng dòng + nhịp nghỉ tự nhiên trước cú lật.
- **Hướng làm:**
  - Tham chiếu chuẩn tốc độ đọc từ [Netflix Vietnamese Timed Text Style Guide](https://partnerhelp.netflixstudios.com/hc/en-us/articles/220447048-Vietnamese-Timed-Text-Style-Guide) (`<= 20 ký tự/giây`) và [BBC Subtitles Guidelines](https://qc.ebu.io/references/12/) (`160–180 từ/phút`, tối thiểu `0.3s/từ`, không ngắt rời cụm nghĩa), giãn chậm hơn `35–45%` cho chất thơ chiêm nghiệm.
  - Cộng nhịp ngắt hơi (`caesura`): `+0.20s` sau dấu `,` / `;` và **`+0.40s–0.50s` ngay trước dấu `...` hoặc cụm `cu_lat`** ở dòng cuối để găm điểm rơi trước khi chữ và vật đỏ chuyển màu.
  - Thử nghiệm thấm mực theo cụm 2–3 âm tiết (nhịp thơ 2/2, 3/2) trong `src/components/AdaptiveTypography.tsx` dựa trên cấu trúc token của [`@remotion/captions`](https://www.remotion.dev/docs/captions/api), tránh kiểu gõ từng ký tự (`typewriter`) cứng nhắc.

## Ưu tiên 2 — Nhịp thở & Khí quyển tự nhiên với `@remotion/noise`
- **Mục tiêu:** Xoá cảm giác dao động lặp chu kỳ máy móc của `Math.sin` ở nhịp thở Lữ khách, làn khói trà (`steam`) và lá rơi (`leaves`).
- **Hướng làm:**
  - Dùng [`noise2D()`](https://www.remotion.dev/docs/noise/noise-2d) trong gói chính chủ [`@remotion/noise`](https://www.remotion.dev/docs/noise) truyền `seed` cố định theo `cupId` (ví dụ `noise2D(cupId, frame * 0.012, 0)`).
  - Giữ nguyên tính tất định 100% giữa các lần render MP4 mà vẫn tạo chuyển động êm, không lặp chu kỳ.

## Ưu tiên 3 — Quán tính mềm cho Lữ khách (`Second-Order Dynamics`)
- **Mục tiêu:** Khi Lữ khách dừng bước, ngồi xuống ghế hoặc cúi đầu ở `cu_lat`, tà áo và phần thân trên lắng dần có sức nặng thay vì khựng ngay tại frame cuối của cue.
- **Hướng làm:**
  - Áp dụng bộ lọc vi phân bậc hai (~15 dòng TypeScript với 3 tham số `f`, `ζ`, `r`) theo mô hình [Second-Order Dynamics của `t3ssel8r`](https://www.youtube.com/watch?v=KPoeNZZ6H4s) với hệ số cản quá tới hạn `ζ > 1` (không nảy), hoặc [`spring()` của Remotion](https://www.remotion.dev/docs/spring) (`damping: 200, mass: 1.4`) trong `src/stage/trackCompiler.ts`.

## Ưu tiên 4 — Nét cọ thanh đậm & Rung tự nhiên (`perfect-freehand` / `Rough.js`)
- **Mục tiêu:** Thử nghiệm cho mục *"hiệu ứng nét tự vẽ và rung tự nhiên"* nêu ở cuối `docs/KE-HOACH.md` mà vẫn giữ sự tối giản thuỷ mặc.
- **Hướng làm:**
  - **Nét bút lông thanh đậm:** Dùng [`steveruizok/perfect-freehand`](https://github.com/steveruizok/perfect-freehand) sinh đường bao cọ đầu tròn đuôi vuốt cho đường chân trời hoặc tà áo Lữ khách, kết hợp `evolvePath()` / `warpPath()` từ [`@remotion/paths`](https://www.remotion.dev/docs/paths/).
  - **Nét ký hoạ có kiểm soát `seed`:** Tham khảo [`rough-stuff/rough` (Rough.js)](https://github.com/rough-stuff/rough) với `roughness` nhỏ và `seed` cố định (hoặc đổi `seed` mỗi `8 frames` nếu cần chất *line boil* vẽ tay `7.5fps`), cùng cách chồng lớp wash mực nhạt bằng SVG thuần từ [`shan-shui-inf` của LingDong](https://github.day/resources/shan-shui-inf).

## Các việc tồn đọng kỹ thuật hiện hữu (từ `QUY-TRINH-LAM-VIEC.md`)
- Thống nhất độ dày nét của mọi đạo cụ bằng một hằng số chung trong `src/stage/stageConstants.ts` để vật nhỏ không bị bết nét khi thu nhỏ.
- Bổ sung động tác `go_phim` (gõ laptop khi ngồi bàn làm việc) và các động từ/nhân vật thứ hai sau bước kiểm kê `T6`.
