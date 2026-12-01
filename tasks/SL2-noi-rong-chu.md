# SL2 — Nới rộng khối chữ thêm, chấp nhận lấn safe zone (model: Hydrogen)

Chủ kênh quyết định: nới khối chữ rộng hơn, chấp nhận lấn safe zone. Chủ kênh sẽ tự đánh giá khi xem video thật.
Mục tiêu: câu "Gặp cơn gió ngược vẫn ngang mặt trời" (khoảng 763px ở 42px Noto Serif) nằm trên 1 dòng ở chế độ Giữ cỡ (TN_CHU_CO=giu).

## Việc
1. `src/theme/palettes.ts`: `QUOTE_SAFE_LEFT` 104 → 80, `QUOTE_SAFE_RIGHT_X` 862 → 880. Khối rộng 800px, phần chữ khoảng 778px. Chỉ sửa 2 hằng số này; các chỗ khác đã suy ra từ chúng.
2. `studio-ui/src/components/LivePhonePreview.tsx`: tách 2 khung trong overlay:
   - Khung SAFE ĐA KÊNH chuẩn giữ ở X=[116..848] (để chủ kênh thấy chỗ lấn).
   - Khung KHỐI CHỮ vẽ theo hằng số mới.
   Không đổi vùng Shop.
3. Không đổi sân khấu, tiêu đề hay vị trí Y.

## Kiểm
- Preview Chén 36 ở 2 chế độ:
  - Giữ cỡ: 42px, dòng 2 nằm trên 1 dòng.
  - Thu (mặc định): 42px, không co.
- `npm run typecheck` và `npm run qa:ci` xanh; sửa check toạ độ cũ trong qa-gates nếu có.

## Báo cáo
`tasks/REPORT-SL2.md`: ngắn gọn, kèm ảnh preview. Commit chỉ các file của task.
