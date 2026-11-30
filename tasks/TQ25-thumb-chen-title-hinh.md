# TQ25 — Xuất ảnh bìa (thumbnail): "CHÉN XX" + tiêu đề + hình cảnh lấy từ kịch bản đạo diễn

Chủ kênh chốt (30/11): thumbnail chỉ gồm **số Chén + tiêu đề + hình animation đã chọn từ chính kịch bản đạo diễn**, KHÔNG tạo cảnh riêng, KHÔNG có câu thơ. Chỉ bố cục lại và render theo tiêu chí dưới. Tiêu đề dài được xuống 2 dòng.

**Làm SAU TQ24** (cùng chạm `videoSchema.ts`, `renderQueueService.ts`, `App.tsx`). Nếu TQ24 chưa commit thì dừng và báo.

Đọc trước: AGENTS.md, BAN-DO-HE-THONG (dòng #20 Ảnh Bìa, #19 chữ), `src/engine/timelineSync.ts` (`recommendedCoverFrame`, `pivotFrame`), `src/components/MinimalistBackground.tsx` (header), `src/components/AdaptiveTypography.tsx` (khối chữ + ấn "• TRÀ NGUỘI"), `scripts/sl2-verify.mjs` (mẫu dùng `renderStill`).

## Mục đích
Người lướt lưới profile (TikTok, Instagram) chỉ thấy tile ~125px: ở cỡ đó chỉ chữ rất lớn đọc được. Bìa hiện tại là khung hình cắt từ video (chữ nhỏ, hình nhỏ, dồn lên trên). Cần một bìa có chủ ý: tiêu đề lớn, hình cảnh lớn hơn, nằm giữa vùng an toàn, không lộ câu chốt.

## Làm gì (mở rộng cơ chế Ảnh Bìa #20, KHÔNG dựng hệ thống thứ hai)
1. **Chế độ bìa trong composition hiện có**: thêm prop `coverMode` (mặc định `false`, không ảnh hưởng video). Khi `true`: ẩn khối câu thơ, header cũ, ấn triện; giữ nguyên nền giấy (cùng tấm/seed như video của Chén đó), cùng hình cảnh/StageScript. Không đổi logic phát cảnh.
2. **Khung lấy hình**: mặc định `recommendedCoverFrame` (luôn nhỏ hơn `pivotFrame`, để không lộ chuyển động chốt). Cho ghi đè bằng `coverFrame` (giây hoặc frame) ở `cup.props`, tuỳ chọn, mặc định không có. Nếu `coverFrame >= pivotFrame` → cảnh báo vàng, không chặn.
3. **Bố cục** (hằng số gom 1 chỗ, chỉnh được, vì vùng cắt thật của TikTok chưa đo):
   - Canvas 1080×1920. Vùng an toàn chung `x 34..1046`, `y 240..1680` (cắt 3:4). Mọi phần tử chính nằm trong vùng này; để sẵn biến cho vùng chặt hơn `y 420..1500` (nếu TikTok cắt 1:1).
   - **Cụm hình cảnh**: phóng khoảng 1.3–1.5 lần quanh tâm sân khấu (tự kẹp để khung bao hình nằm trong `x 60..1020`), đặt phần trên của vùng an toàn, trọng tâm khoảng `y 780`.
   - **"CHÉN XX"**: Be Vietnam Pro 600, cỡ ~56px, giãn chữ, kèm chấm đỏ nhỏ (dấu nhận diện hiện có).
   - **Tiêu đề** (`props.title`): chữ chính của kênh (theo `TN_CHU_FONT`, mặc định Noto Serif), cỡ lớn ~120–140px, căn giữa, ngay dưới "CHÉN XX". Tối đa 2 dòng, tự xuống dòng khi dài, co nhẹ có sàn ~88px. Hết sàn vẫn tràn → cảnh báo vàng.
   - Không có phần tử nào ngoài các thứ trên.
4. **Máy chỉ chặn vỡ hình**: khung bao hình cảnh ra ngoài vùng an toàn; tiêu đề tràn khỏi vùng; tiêu đề đè lên hình. Đẹp/không đẹp là việc của mắt chủ kênh.
5. **Xuất**: `renderStill` 1080×1920 PNG. Tên `chen-XX-bia.png` (KHÔNG dùng hậu tố `-cover.png` vì bước dọn file trong `renderQueueService.ts` sẽ xoá) lưu trong thư mục output của Chén và bản sao ở `videos/bia/`. Đường vào: nút "Xuất bìa" trong Studio (Chén đang chọn) qua một route mới gọn `POST /api/cups/:id/cover`, và lệnh `npm run bia -- <cupId>` dùng chung hàm. Chén chưa có `title` → không xuất, báo rõ.
6. `metadata.json` ghi `coverFile`, `coverFrame`, `coverSafeZone`. BAN-DO #20 + "Thay đổi hành vi": thêm chế độ bìa, mặc định tắt.

## KHÔNG làm
- Không thêm câu thơ/hook lên bìa, không tạo hình mới, không đụng Gói Chén/StageScript, không tự đăng, không đổi video (render video không dùng `coverMode`).

## Bằng chứng (tasks/REPORT-TF.md)
- Bit-exact: Chén 19 và Chén 32 f=600 video trước/sau → `diffPx = 0` (chứng minh `coverMode` tắt không đổi gì).
- Xuất bìa cho 5 Chén khác dạng cảnh: 15, 17, 19, 21, 32. Một tờ ghép: (a) lưới 6 ô cỡ thật 125px×167, (b) từng bìa phóng 3×, (c) mỗi bìa có lớp phủ vùng cắt 3:4 và 1:1. Lưu `qa-artifacts-ci/TQ25-bia/`.
- Thử tiêu đề dài ("Khỏe tưng công việc") ra 2 dòng đúng; thử tiêu đề rất dài → cảnh báo vàng; thử `coverFrame` sau pivot → cảnh báo.
- Kiểm tra số liệu: khung bao hình của mỗi bìa nằm trong `x 34..1046, y 240..1680` (in số).
- `typecheck`, `ui:build`, `qa:ci` xanh. Ảnh chụp nút "Xuất bìa" trong Studio.
