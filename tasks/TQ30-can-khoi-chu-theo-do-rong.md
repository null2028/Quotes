# TQ30 — Căn khối chữ quote theo độ rộng dòng (mặc định TẮT, thử bằng biến `TN_KHOI`)

## Vì sao
Đo trên video thật (Chén 17, 10, 32, 23, 07): khối chữ luôn dính lề trái, căn trái, rộng bằng dòng dài nhất; hình ở giữa x=540. Quote ngắn (Chén 17: chữ x=132→656) lệch tâm khối ≈ 146px so với hình, bên phải trống 424px. Khe dọc từ nền sân khấu tới dòng đầu cũng dao động ~40–190px tuỳ số dòng (do ô đệm co giãn).
Chủ kênh chọn hướng **A**: giữ căn trái + lề đỏ dọc, chỉ **dịch cả khối** cho cân với hình. Dòng dài giữ nguyên như hiện tại.

## Cơ chế (mở rộng `AdaptiveTypography`, KHÔNG dựng cơ chế thứ hai; tra BAN-DO #19)
Thêm biến `TN_KHOI=cu|ngang|ngang+khe`, **mặc định `cu` = bit-exact như hiện nay**. Đi đường cắm giống `TN_CHU_CO` (renderQueueService → props → composition → AdaptiveTypography; Studio preview và `npm run preview` đọc cùng chỗ).

- **`ngang`**: gọi `W` = độ rộng khối thật = (độ rộng dòng dài nhất sau khi xuống dòng/co chữ, đã tính ở bước khoá cỡ chữ TF4c) + lề đỏ `railOffsetPx` (22). Tâm mục tiêu `C=540`. Mép trái khối:
  `left = clamp( 540 − W/2 , 80 , 880 − W )`, không bao giờ nhỏ hơn mép trái hiện tại cho phép (`sg.marginLeft`) và mép phải khối không vượt `typographyRight` (880).
  Với `W ≥ 680` mép phải bị khoá ở 880 và mép trái trượt dần về 80 (liên tục, không nhảy). `W` tính 1 lần theo câu+font nên khối **không dịch trong lúc dòng hiện ra**.
- **`ngang+khe`**: như `ngang`, thêm khe dọc cố định: đỉnh dòng đầu = `stageTop + stageHeight + 110` (≈ y=942), thay cho ô đệm co giãn. Nếu đáy khối vượt `typographyMaxBottom` (1538) thì giảm khe (tối thiểu 40px) trước, rồi mới theo tầng co chữ hiện có. `110` là hằng số mặc định để thử, ghi tên rõ trong `palettes.ts`.
- Chỉ áp cho layout mặc định Gói Chén (`CLASSIC_TOP_STAGE`). Layout khác (`typographyLeft` lệch +36, `ASYMMETRIC_THIRD`…) giữ nguyên `cu`.
- Không đổi cỡ chữ, ngắt dòng, độ đậm, lề đỏ, vị trí `• TRÀ NGUỘI` so với khối, hay timing. Không đụng 7 Chén legacy `001..007`.

## Lưu ý repo
`src/theme/palettes.ts` và vài file khác đang có thay đổi chưa commit của SL2 (nới khối chữ 80–880). Task này **dựa trên giá trị 80/880 và `typographyRight`** trong file đó; KHÔNG commit hunk SL2 của người khác, chỉ commit phần của TQ30 (nếu hai việc dính cùng file `palettes.ts`, báo lại thay vì tự gộp).

## Bằng chứng (REPORT-TF.md)
- Bit-exact khi `TN_KHOI` không đặt: Chén 19 và 32 f=600 `diffPx=0`.
- Với `ngang` và `ngang+khe`: bảng 5 Chén (17, 10, 32, 23, 07) in `W`, `left`, mép phải chữ, đỉnh/đáy khối, khe tới sân khấu; trước và sau.
- Ảnh ghép 5 Chén × 3 cột (`cu` / `ngang` / `ngang+khe`) ở khung cuối quote hiện đủ, lưu `qa-artifacts-ci/TQ30-khoi/`. Đo: không chữ nào ra ngoài `x ≤ 880`, đáy ≤ 1538, không đè nhân vật/sân khấu.
- Một Chén 4–5 dòng dài (như 07) xác nhận không đổi so với `cu` (chỉ khác ≤ vài px do clamp).
- `typecheck`, `qa:ci` xanh. Thay đổi hành vi: thêm biến `TN_KHOI` (mặc định tắt); cập nhật BAN-DO #19 và dòng "Thay đổi hành vi".

## Ghi vào ĐỀ XUẤT (mặc định tắt, không làm)
Cân dòng mồ côi khi dòng gốc quá 778px (vd. Chén 07 "chấm công."); tâm ngang x≈482 (tâm vùng an toàn TikTok) thay 540.
