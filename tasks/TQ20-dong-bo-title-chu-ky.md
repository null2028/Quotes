# TQ20 — Đồng bộ title (header "CHÉN XX — …") và chữ ký "• TRÀ NGUỘI" theo họ chữ + mực đang thử

Đọc trước: AGENTS.md, BAN-DO-HE-THONG (dòng 19, 29), phần TQ16/TQ17/TQ18 trong tasks/REPORT-TF.md.

## Vì sao
Chủ kênh đã thử họ chữ (`TN_CHU_FONT`) và mực (`TN_MUC`) nhưng:
- header `CHÉN XX — <TIÊU ĐỀ>` (`MinimalistBackground.tsx` ~dòng 606–622) và chữ ký `• TRÀ NGUỘI` (`AdaptiveTypography.tsx` ~dòng 1404) đang **gắn cứng** `Be Vietnam Pro` 500, không theo họ chữ đang chọn;
- header nằm ở lớp nền nên **không** nhận mực (`nhe/vua/mep`); chữ ký đi cùng khối chữ nên có nhận.
Muốn title + chữ ký đồng bộ với phần còn lại khi bật các thử nghiệm đó. Không dựng công tắc mới: đồng bộ là một phần của chính `TN_CHU_FONT` và `TN_MUC`.

## Làm gì
1. **Họ chữ**: khi `TN_CHU_FONT ≠ cu` (`bvp/may/dan/sach/bao`), header và chữ ký dùng đúng họ chữ đó (cùng bản tải lazy sẵn có). Giữ nguyên cỡ (21 / 20px), độ đậm (500, nếu họ không có mốc 500 thì dùng mốc gần nhất có thật và ghi vào báo cáo), `letterSpacing`, chữ hoa, màu, vị trí, độ mờ, đường gạch dưới header. Khi `cu` (mặc định) vẫn đúng như cũ: Be Vietnam Pro (không đổi gì).
2. **Mực**: khi `TN_MUC ≠ off` và nền là `ts`, header cũng chịu đúng hiệu ứng mực như chữ quote (`nhe` / `vua` / `mep`, cùng mặt nạ thớ giấy, cùng `paperFlipX`). Chữ ký đã nhận qua khối chữ, chỉ kiểm lại cho khớp. Không thêm `willChange`/GPU layer mới gây rung (xem TF4c-chu-rung); lưu ý header hiện có `willChange: 'opacity, transform'` — không đổi hành vi đó, nhưng đo rung header.
3. **Không tràn**: header không được tràn `headerWidth` hay đè cụm bên phải khi tiêu đề dài, kể cả họ chữ rộng (`may`). Đo trên tiêu đề dài nhất trong 30 Chén. Nếu một họ làm header tràn thì KHÔNG tự co chữ ngầm; ghi cảnh báo trong báo cáo và để tràn xử lý bằng cắt (`ellipsis`) CHỈ khi hiện tại đã có cơ chế đó, còn không thì chỉ báo.
4. Không đổi: nhịp hiện/tan header (`headerDissolve…`), sân khấu, khối chữ, nền, mặc định.
5. Cập nhật BAN-DO-HE-THONG (dòng 19/29) + "Thay đổi hành vi": **mặc định TẮT, bit-exact khi `cu` + `off`**.

## Bằng chứng cần có (REPORT-TF.md)
- Bit-exact: Chén 32 f=600 (mặc định) trước/sau, sha256 + diffPx = 0 — chọn khung có header còn thấy (trước `headerDissolveStartFrame`).
- Ảnh ghép engine thật: Chén 32 trên `ts:g5`, khung đầu (còn header) và khung cuối (có chữ ký), cho `cu` / `bvp` / `may` / `dan` ×  mực `off` / `vua` / `mep`; cắt phóng 3× vùng header và chữ ký. Header + chữ ký cùng họ chữ + cùng mực với chữ quote.
- Tiêu đề dài nhất trong 30 Chén × 5 họ chữ: bảng độ rộng header so với `headerWidth`, tràn bao nhiêu px (phải ghi rõ họ nào tràn).
- Đo rung L1 header 2 giây ở `mep` + `may`, σ ≤ 0.02px.
- `typecheck`, `ui:build`, `qa:ci` xanh; unit test nhỏ cho chọn họ chữ header/chữ ký theo `TN_CHU_FONT`.

## ĐỀ XUẤT (không làm)
Họ chữ/mực riêng cho header; bỏ giãn chữ khi họ là serif; số CHÉN XX dùng chữ số kiểu cũ; đổi chữ ký "• TRÀ NGUỘI" sang kiểu dấu triện.

## Không làm
Không đổi mặc định, không đổi nhịp header, không thêm trường vào cup JSON, không sửa tấm nền/hồ sơ xuất. Commit chỉ file của task này (đừng đụng `.agents/`, `data/`, `docs/DE-XUAT.md`, `docs/NHAT-KY-QUYET-DINH.md`, `public/nen-giay/ghi-chu-thiet-ke.md`, `tam-giay-*.png`).
