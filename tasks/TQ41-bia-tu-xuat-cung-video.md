# TQ41 — Bìa tự xuất cùng mỗi lần xuất video (bỏ nút "Xuất bìa")

## Vì sao
Chủ kênh (2/12): nút "Xuất bìa" biến mất sau TQ39, và vốn cũng không cần nút: **xuất video là xuất luôn bìa**. Chuyển việc xuất bìa thành bước mặc định của đường xuất video.

## Mở rộng cơ chế sẵn có (không dựng cơ chế thứ hai)
Dùng lại nguyên `renderCupCoverToFile` (`server/renderQueueService.ts`, TQ25–TQ29) và `computeCoverLayout`/`validateCoverLayout` (`src/theme/coverLayout.ts`). Tra BAN-DO #20.

## Làm gì
1. **Tự xuất bìa sau khi xuất video thành công** (mọi đường xuất: nút Xuất trong Studio, xuất hàng loạt, CLI/script dùng cùng hàng đợi render): gọi `renderCupCoverToFile` với kiểu `nhan`, khung bìa mặc định (`recommendedCoverFrame`, trước `pivotFrame`), ghi `chen-XX-bia.png` vào `output/<cup>/` và `videos/bia/` như hiện nay, cập nhật `metadata.json` các trường bìa đã có (`coverFile`, `coverFrame`, `coverStyle`, `coverFootY`, `coverContrastRatio`, `coverSafeZone`).
2. **Lỗi bìa KHÔNG làm hỏng xuất video**: bọc `try/catch`. Bìa không dựng được (thiếu `props.title`, cảnh không vừa cửa sổ hình, lỗi render ảnh) thì video vẫn `completed`, file video và metadata video giữ nguyên, ghi một dòng cảnh báo vào `metadata.json` (`coverError`) và log, hiện trên Studio dưới dạng dòng nhỏ. Không bao giờ để bước bìa đổi `status` của job hay xoá/đè file video.
3. **Video không đổi một pixel**: bìa dựng sau và độc lập (chỉ `renderStill`). Chén 19 và 32 f=600 `diffPx=0` so với trước TQ41; thời gian xuất video không tăng đáng kể (ghi thời gian bước bìa vào log).
4. **Công tắc tắt**: biến môi trường `TN_BIA=off` bỏ bước tự xuất bìa (mặc định bật). Không thêm giao diện cho công tắc.
5. **Studio UI**: bỏ nút "Xuất bìa" và ô "Kiểu bìa" khỏi cột Preview (vị trí đã nâng ở TQ39 trả lại chỗ cho Caption). Thay bằng **một dòng trạng thái nhỏ** dưới Preview, đọc từ metadata của Chén: "Bìa: chen-XX-bia.png (tự xuất cùng video)" khi có, hoặc cảnh báo ngắn khi `coverError`. Không thêm nút. Giữ API `POST /api/cups/:id/cover` và CLI `npm run bia -- <cupId> [--style=nhan|lon]` để xuất lại thủ công khi cần.
6. Xuất lại video của Chén đã có bìa thì **ghi đè** `chen-XX-bia.png` cũ cùng tên (không để bản trùng), và vẫn không bị bước dọn render xoá (tên `-bia.png`, không phải `-cover.png`).
7. Nhạc nền (TQ24/TQ34): bản `(nhac).mp4` không sinh thêm bìa riêng; một Chén chỉ có một bìa.

## Tìm nguyên nhân nút biến mất (chỉ báo cáo)
Chủ kênh thấy nút "Xuất bìa" mất sau TQ39 (`5736aa0`). Ảnh nghiệm thu TQ39 ở 1440×920 vẫn thấy nút, nên có thể mất ở trạng thái hoặc kích thước cửa sổ khác. Tìm điều kiện làm nó biến mất (trạng thái Chén, chiều cao cửa sổ, cột bị cắt/cuộn, điều kiện render có `title`…) và ghi vào REPORT-TF.md. Vì nút sắp bỏ nên không cần sửa riêng; nhưng nếu nguyên nhân là lỗi bố cục cột phải ảnh hưởng chỗ khác (Caption, Thử nền giấy), sửa nhỏ và nêu rõ.

## Bằng chứng (REPORT-TF.md)
- Xuất video 2 Chén thật (một Chén thường, một Chén có phần dưới chân như Chén 42): sinh đủ video và `chen-XX-bia.png` ở `output/<cup>/` và `videos/bia/`; in đường dẫn, kích thước, `coverFrame`, tương phản, cảnh báo.
- Chén cố tình không có tiêu đề: video `completed`, không có bìa, `metadata.json` có `coverError`, Studio hiện dòng cảnh báo.
- Xuất hàng loạt 3 Chén: đủ 3 bìa.
- Bit-exact: Chén 19 và 32 f=600 `diffPx=0`; bìa xuất tự động trùng bìa xuất thủ công bằng `npm run bia` cho cùng Chén (sha256).
- `TN_BIA=off`: không sinh bìa.
- Ảnh Studio sau khi bỏ nút: dòng trạng thái hiện đúng, Caption trở lại ngay dưới Preview.
- `typecheck`, `ui:build`, `qa:ci` xanh. Thay đổi hành vi: xuất video tự xuất bìa (mặc định bật, `TN_BIA=off` để tắt), bỏ nút Xuất bìa khỏi Studio; cập nhật BAN-DO #20 và dòng "Thay đổi hành vi".
