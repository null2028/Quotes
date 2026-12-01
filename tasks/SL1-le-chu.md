# SL1 — Nới lề khối chữ, giữ cỡ chữ (model: Neon)

Ca lỗi: câu lục bát "Gặp cơn gió ngược vẫn ngang mặt trời" bị gãy chữ "trời" xuống dòng. Chủ kênh muốn câu hiện đủ trên 1 dòng mà giữ cỡ chữ.

Giới hạn thật:
- Mép trái: iPhone 9:19.5 xén 97px mỗi bên (vùng thấy X=97..983). Lề trái hiện 116 nên chỉ còn ~19px để nới.
- Mép phải: cột nút TikTok bắt đầu từ ~876 (icon). Ranh 848 hiện đang để dư.

## Việc
1. Đo trước. Ghi vào báo cáo:
   - Bề rộng thật (px, font thật) của dòng dài nhất trong câu này ở cỡ chữ hiện tại.
   - Cỡ chữ đang dùng.
   - Vì sao TF4b-chu (thu đều về sàn 38px) không chạy mà lại gãy dòng.
2. Nới khối chữ: lề trái 116 → 104, mép phải 848 → 862 (rộng 732 → 758). Gom thành 1 hằng số ở `palettes.ts`, không rải số.
3. Thứ tự xử lý khi dòng vẫn dài hơn khối:
   - (a) Thu đều cả bài tối đa ~6%, không xuống dưới sàn 38.
   - (b) Nếu vẫn không vừa mới gãy dòng như hiện tại.
4. Cập nhật overlay Studio (`LivePhonePreview.tsx`): nhãn, comment và khung SAFE ĐA KÊNH theo số mới. Không đổi vùng Shop.
5. Không đổi sân khấu, tiêu đề hay vị trí Y.

## Kiểm
- Render preview câu trên (Chén hiện tại): dòng 2 nằm trên 1 dòng, cỡ chữ các dòng bằng nhau.
- Render lại 2 Chén cũ có câu ngắn: chữ không đổi cỡ.
- `npm run typecheck` và `npm run qa:ci` xanh.

## Báo cáo
`tasks/REPORT-SL1.md` gồm: số đo ở bước 1, ảnh preview trước/sau từ pipeline thật. Commit chỉ các file của task.
