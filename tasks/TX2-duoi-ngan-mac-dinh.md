# TX2 — Đuôi ngắn 2.5s thành MẶC ĐỊNH (TN_DUOI=cu để về như cũ)

**Mục tiêu:** khi không đặt `TN_DUOI`, mọi nơi dựng timeline dùng hậu vị `2.5s` thay vì `tDwell` theo hồ sơ (thơ 4.5s / văn xuôi 4.6s / hài 3.6s). Đặt `TN_DUOI=cu` thì quay về đúng hành vi cũ (bit-exact như trước TX1). Đây là quyết định của chủ kênh (23/11): chọn mặc định mới, khi cần sẽ nói để đổi lại. Ghi vào nhật ký.

**Phạm vi được sửa:** `src/engine/timelineSync.ts` (`resolveDwellOverrideSec` + nơi dùng), `src/schemas/videoSchema.ts` (nếu cần), `server/renderQueueService.ts`, `scripts/stage-preview.mjs`, `scripts/check-goi.mjs`, `scripts/qa-gates-ci.mjs` (cập nhật baseline/unit check theo mặc định mới), `AGENTS.md`, `docs/BAN-DO-HE-THONG.md`, `docs/THUAT-TOAN-NHIP-CHU-VA-THOI-LUONG.md`, `docs/NHAT-KY-QUYET-DINH.md`.
**Không được sửa:** `data/*`, kịch bản sân khấu, skill đạo diễn, `CloakedTraveler.tsx`, mờ ra cuối `1.35s`, vòng lặp `1.5s`, 7 chén legacy `quote-001..007` (vẫn `15.0s`/`900f`, rút `0.0s`).

**Việc cần làm:**
1. Đổi mặc định: `TN_DUOI` không đặt/rỗng ⇒ `2.5`; `TN_DUOI=cu` ⇒ `undefined` (dùng `profile.tDwellSec` như cũ); số hợp lệ ⇒ kẹp `[1.5, 5.0]` như TX1; giá trị lỗi ⇒ cảnh báo và dùng mặc định mới `2.5`.
2. Mặc định phải áp NHẤT QUÁN ở mọi đường dựng timeline: Studio, render (cả `processRenderQueue` và `renderCupWithProfileToFile`), `check-goi`, `stage-preview`, và `qa-gates-ci`. Không có đường nào còn đọc `tDwellSec` cũ khi không đặt biến. Nếu có hàm dựng timeline ngoài các đường này (ví dụ UI Studio hiển thị thời lượng), nêu rõ trong báo cáo thay vì tự thêm.
3. Dòng log đầu mỗi lần render/preview/check: khi dùng mặc định in `Đuôi: 2.5s (mặc định) — TN_DUOI=cu để về như cũ`; khi `cu` in `Đuôi: theo hồ sơ nhịp (TN_DUOI=cu)`; khi số khác in như TX1.
4. Cập nhật `docs/BAN-DO-HE-THONG.md` (mục 7, và mục có nhắc sàn 3.0s), `docs/THUAT-TOAN-NHIP-CHU-VA-THOI-LUONG.md`, `AGENTS.md` (1 dòng), thêm 1 dòng vào `docs/NHAT-KY-QUYET-DINH.md` (ngày 23/11, quyết định chủ kênh, lý do: rút phần lắng sau chữ cuối để tăng tỷ lệ xem hết, đo thực tế bằng đăng thử).

**Tiêu chí ĐẠT (đo được, bằng chứng thật):**
- [ ] `TN_DUOI=cu`: bảng `durationInFrames`/`pivotFrame`/`fadeDurationFrames` của cả 27 chén trùng 100% với HEAD `54ac304` khi chạy `cu`, và SHA-256 3 khung (180/640/cuối) Chén 22 và 23 `0 px` sai khác.
- [ ] Không đặt biến: bảng cho cả 27 chén (cũ → mới, rút giây) khớp bảng TX1 `TN_DUOI=2.5` (REPORT-TF.md mục TX1 3a) từng dòng. 7 chén legacy vẫn `900f`.
- [ ] Với mặc định mới, `check-goi` trên 3 chén (thơ, văn xuôi, hài) 0 lỗi chặn; liệt kê cảnh báo mới nếu có.
- [ ] Render thử 1 chén thơ bằng pipeline thật (không biến môi trường): file ra có thời lượng đúng bảng (đo bằng `ffprobe`), khung đầu và khung cuối khớp nhau (vòng lặp).
- [ ] BONUS ĐO, KHÔNG SỬA: ở các chén có `pivotFrame` dịch sớm 0.4–0.7s khi rút (quote-009, 025, 026, 028), nêu nguyên nhân thật trong code (làm tròn 0.5s? co nhịp?) kèm số liệu. Không tự đổi gì; ghi vào ĐỀ XUẤT.
- [ ] `typecheck`, `ui:build`, `qa:ci` xanh (cập nhật unit check `resolveDwellOverrideSec` theo mặc định mới).

**Báo cáo:** cuối `tasks/REPORT-TF.md` (mục TX2), có "Thay đổi hành vi" và "ĐỀ XUẤT" (mặc định TẮT). Commit chỉ file của task. Xong thì báo "done".
