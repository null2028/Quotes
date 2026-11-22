# TQ7 — Chữ quote nhìn mảnh trên TikTok: dựng 3 bản thử để chủ kênh chọn bằng mắt

## Bối cảnh
Chủ kênh xem thực tế trên TikTok thấy chữ quote mảnh. Thread Đạo diễn đã đo: màu không phải vấn đề (#1E1B18, ~14:1). Font vẫn Noto Serif; thân weight 400, pivot 600 (`AdaptiveTypography.tsx`). Hai nguyên nhân: (1) serif 400 có nét thanh rất mảnh, nén TikTok làm mất trước; (2) từ TF4, thơ dòng dài co đều xuống sàn 38px (`typography.minFontSize` trong `src/theme/palettes.ts`) nên các bài thất ngôn gần đây (Chén 23) chữ nhỏ rõ so với Chén 18.

Nguyên tắc: chủ kênh quyết bằng mắt trên TikTok (đăng riêng tư). Task này CHỈ dựng cơ chế thử + 3 bản video, KHÔNG đổi mặc định.

## Việc cần làm
1. **Cơ chế chọn kiểu chữ qua env `TN_CHU`** (mặc định không đặt = hành vi hiện tại, y hệt từng bit; cùng cách `TN_NEN` đã làm trong `server/renderQueueService.ts`):
   - `cu` (mặc định): thân 400, pivot/bold 600, sàn thơ 38px.
   - `500`: thân 500, pivot/bold 700, sàn 38px.
   - `500s40`: thân 500, pivot/bold 700, sàn thơ 40px.
2. **Nạp thêm weight 700** cho Noto Serif (normal) ở `AdaptiveTypography.tsx` (hiện nạp 400/500/600); italic giữ nguyên trừ khi chữ nghiêng đang dùng pivot/bold.
3. **Đo bề rộng theo đúng weight đang dùng**: `measureStyledLineWidthPx` (dòng ~265, ~298 đang cứng 400/600) và `estimateFallbackTextWidthPx` (dòng ~210, `weightMul`) phải nhận weight theo `TN_CHU`, để không tràn dòng khi chữ đậm hơn. Không còn hằng số 400/600 rải rác: gom về một chỗ đọc cấu hình kiểu chữ.
4. **Kiểm toàn bộ Chén hiện có (kiểu TQ5, không chỉ Chén 23)**: với mỗi trong 3 chế độ, bảng cho mọi `data/cups/*.json`: cỡ chữ cuối cùng, số dòng bị tràn/xuống dòng nối (hanging indent), có chạm trần đáy y=1538 không. Cảnh báo riêng chén nào ở `500s40` bị xuống dòng nối mà ở `cu` thì không.
5. **Dựng 3 video thử Chén 23 (Góc nghiêng, `quote-023`)** vào `videos/thu-chat-luong/chen23-chu-cu.mp4`, `chen23-chu-500.mp4`, `chen23-chu-500s40.mp4` (cùng hồ sơ xuất mặc định `base`, nền mặc định hiện tại, không đổi gì khác). Làm thêm 1 ảnh `qa-artifacts-ci/TQ7-so-chu.png`: cắt vùng quote của khung cuối, 3 cột cạnh nhau, phóng 1.22× để mô phỏng TikTok.
6. Đo rung chữ dọc TF4c cho cả 3 chế độ (phải vẫn đạt như hiện tại).

## Không làm
Không đổi mặc định, không đổi font, không đổi màu, không đổi layout/vùng quote, không sửa `data/cups/*.json`, không dựng lại chén đã đăng. Không thêm tuỳ chọn vào Studio UI (chờ chủ kênh chọn xong mới tính).

## Nghiệm thu (ghi vào `tasks/REPORT-TF.md`, mục TQ7)
- Không đặt `TN_CHU` → khung xuất giống hệt trước (so hash khung hoặc sai khác 0 px trên 3 khung mẫu).
- Bảng cỡ chữ/dòng nối của mọi Chén × 3 chế độ; ghi rõ chén nào đổi.
- 3 video + ảnh so chữ; `typecheck`, `ui:build`, `qa:ci` xanh; cập nhật `docs/BAN-DO-HE-THONG.md`; commit chỉ file của task.
