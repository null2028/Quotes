# TX1 — Nút thử "đuôi ngắn" (TN_DUOI), mặc định TẮT

**Mục tiêu:** có một công tắc thử để rút phần lắng SAU chữ cuối/câu lật (hậu vị) xuống dưới sàn 3,0s hiện tại, nhằm chủ kênh đăng thử và so tỷ lệ xem hết. Không đặt biến thì mọi thứ y hệt hiện nay.

**Bối cảnh (đã có bằng chứng đọc từ code):** thời lượng đàn hồi do `src/engine/timelineSync.ts` tính; đuôi = `profile.tDwellSec` (thơ 4.5s / văn xuôi 4.6s / hài 3.6s) + `TYPO_LOOP_FADE_SECONDS` (0.8s). Có sàn cứng 3.0s ở `maxPivotFrame` (dòng ~771) và `pivotFrame` dự phòng (dòng ~809), và `minDwellSec` (dòng ~644). Công tắc kiểu này đã có mẫu: `TN_NEN`, `TN_CHU` (`server/renderQueueService.ts` + `videoSchema.ts` + `scripts/stage-preview.mjs`). MỞ RỘNG đúng mẫu đó, KHÔNG dựng cơ chế thứ hai (luật 1). Đây là điều chủ kênh đã yêu cầu thử, không phải ngầm.

**Phạm vi được sửa:** `src/engine/timelineSync.ts`, `src/schemas/videoSchema.ts`, `server/renderQueueService.ts`, `scripts/stage-preview.mjs` (và `scripts/check-goi*` nếu chỗ đó dựng timeline riêng), `docs/BAN-DO-HE-THONG.md`, `AGENTS.md` (1 dòng), `docs/THUAT-TOAN-NHIP-CHU-VA-THOI-LUONG.md` (1 đoạn ngắn), `docs/DE-XUAT.md` (chỉ nếu có điều cần đề xuất).
**Không được sửa:** `data/*` (cups, stage-scripts), kịch bản sân khấu, skill đạo diễn, `CloakedTraveler.tsx`, mờ ra cuối (`outroDissolve` 1.35s) và vòng lặp (`loopWindow` 1.5s, `seamlessLoopBlend`) — GIỮ NGUYÊN.

**Việc cần làm:**
1. Thêm biến môi trường `TN_DUOI`: không đặt hoặc `cu` = hành vi hiện tại; đặt số giây (ví dụ `2.5`) = ghi đè `tDwellSec` bằng số đó. Kẹp trong `[1.5, 5.0]`; giá trị không hợp lệ thì bỏ qua (coi như `cu`) và in 1 cảnh báo.
2. Truyền qua đúng đường của `TN_CHU`: prop tùy chọn trong `videoSchema.ts` (ví dụ `dwellOverrideSec`, `undefined` mặc định), thêm ở cả 3 chỗ `renderQueueService.ts` đang gắn `quoteTextStyle`, và đọc trong `stage-preview.mjs`.
3. Trong `timelineSync.ts`, khi có giá trị ghi đè: (a) dùng nó thay `profile.tDwellSec` ở `rawTotalSec` và `minDwellSec`; (b) hạ sàn 3.0s ở `maxPivotFrame`/`pivotFrame` dự phòng xuống `min(3.0, giá trị ghi đè + TYPO_LOOP_FADE_SECONDS)`. Khi KHÔNG ghi đè, các biểu thức phải ra đúng số cũ.
4. Khi có `TN_DUOI`, in 1 dòng log đầu mỗi lần render/preview: `TN_DUOI=<giây> (đuôi thử nghiệm)` để chủ kênh biết video nào là bản thử. Không ghi vào hồ sơ Chén, không đổi tên file.
5. Cập nhật `docs/BAN-DO-HE-THONG.md` (mục 7 thời lượng đàn hồi: thêm công tắc `TN_DUOI`, mặc định tắt) và dòng "Thay đổi hành vi" trong báo cáo.

**Luật áp dụng:** 4 luật làm việc; công tắc mặc định TẮT; kịch bản neo mốc tương đối nên không được sửa.

**Tiêu chí ĐẠT (đo được, kèm bằng chứng thật):**
- [ ] Bit-exact khi KHÔNG đặt `TN_DUOI`: với tất cả chén hiện có, in bảng `durationInFrames`, `pivotFrame`, `fadeDurationFrames` trước/sau code mới, phải trùng 100%; thêm SHA-256 của 3 khung mẫu (khung 180/640/cuối) cho Chén 22 và Chén 23, `0 px` sai khác.
- [ ] Với `TN_DUOI=2.5`: in bảng cho cùng các chén gồm thời lượng cũ → mới, `pivotFrame` cũ → mới, mức rút (giây). Ghi rõ chén nào KHÔNG rút được (do bị kẹp sàn 8.5s hay `FIXED`).
- [ ] `check-goi` với `TN_DUOI=2.5` trên 3 chén thuộc 3 hồ sơ nhịp khác nhau (thơ, văn xuôi, hài): 0 lỗi chặn; liệt kê cảnh báo vàng mới nếu có (đặc biệt TEMPO/`PIVOT_DELAY`), KHÔNG tự sửa luật.
- [ ] `npm run preview` với `TN_DUOI=2.5` ra ảnh khung cuối 1 chén; đối chiếu mờ ra cuối và vòng lặp vẫn hoạt động (khung cuối ≈ khung đầu như cũ).
- [ ] `typecheck`, `ui:build`, `qa:ci` xanh; thêm 1 unit check cho hàm kẹp/phân giải `TN_DUOI`.
- [ ] Ghi vào báo cáo đúng câu lệnh để chủ kênh bật: ví dụ `TN_DUOI=2.5 <lệnh khởi động server/render>`.

**Báo cáo:** viết vào cuối `tasks/REPORT-TF.md` (mục TX1), có mục "Thay đổi hành vi" và "ĐỀ XUẤT" (mặc định TẮT). Không commit file ngoài phạm vi. Xong thì báo "done".
