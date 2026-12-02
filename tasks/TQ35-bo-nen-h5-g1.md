# TQ35 — Loại nền giấy H5 "mành thưa" và G1 "khung cửa" khỏi engine

Chủ kênh (2/12): trong 7 tấm nền thư viện `ts` (G3 rèm mỏng, G4 một vệt, G5 chiều muộn, H5 mành thưa, G1 khung cửa, H1 góc chạm, H6 kính mờ), **bỏ H5 và G1**. Còn lại 5 tấm: `g3, g5, h6, h1, g4`.

Mở rộng cơ chế TQ15/TQ21 (`src/theme/paperLibrary.ts`; tra BAN-DO #29), không dựng cơ chế mới.

## Làm gì
1. **Gỡ khỏi danh sách chạy**: bỏ `h5`, `g1` khỏi `PAPER_LIBRARY_IDS`, `PAPER_LIBRARY_DISPLAY_ORDER`, `PAPER_LIBRARY_META`, `PAPER_TEXTURE_VALUES` (`ts:h5`, `ts:g1`). Thứ tự xoay vòng mới: `g3, g5, h6, h1, g4` (chỉ số `(seed >>> 9) % 5`; hàm `resolveTsLibrarySheet` đã dùng `PAPER_LIBRARY_IDS.length` nên tự đúng). Cập nhật `scripts/nen-chinh-tam.mjs` (mảng `ids`), ô "Thử nền giấy" (`PaperTestPanel.tsx`, đọc từ DISPLAY_ORDER), mọi test/ghi chú còn nhắc "7 tấm".
2. **Không xoá ảnh**: chuyển `public/nen-giay/thu-vien/{h5,g1}.png` và `public/nen-giay/thu-vien/muc/{h5,g1}.png` vào `public/nen-giay/thu-vien-loai/` (không còn được bundle/đọc bởi engine), ghi trong `public/nen-giay/thu-vien/README.md` vì sao loại và ngày. Nếu `git mv` được thì dùng; không `rm`.
3. **Giá trị cũ không được làm sập**: `TN_NEN_TAM=ts:h5|ts:g1`, `paperOverride.texture` đã lưu trong trình duyệt hoặc metadata cũ → chuẩn hoá về `ts` (xoay vòng) như cách đang xử lý id lạ, có 1 dòng log cảnh báo `[nen-giay] ts:<id> đã bị loại (TQ35), dùng xoay vòng`. Không ném lỗi.
4. Không đổi: nền `p5` của 7 Chén legacy `001..007`, `MINIMAL_DARK`/`WARM_NOIR`, `TN_NEN=cu`, `TN_MUC`, bìa (bìa đi theo nền của Chén như cũ).

## Hệ quả cần ghi rõ (không tự xử lý ngoài task)
Đổi từ chia 7 sang chia 5 làm **tấm xoay vòng của Chén khi xuất lại có thể đổi** (video đã xuất không đổi). Hãy in bảng cho mọi Chén `MINIMAL_LIGHT` hiện có: tấm cũ (chia 7) → tấm mới (chia 5), đánh dấu những Chén đổi tấm và những Chén đang dùng g1/h5 (ví dụ Chén 17 dùng `ts:g1` ở bìa). Chủ kênh sẽ quyết có cần cơ chế giữ tấm cho Chén đã duyệt hay không; **đừng tự dựng** cơ chế ghim.

## Bằng chứng (REPORT-TF.md)
- Test đơn vị: duyệt `jobId` mẫu (ít nhất 200 mã) chỉ ra 5 tấm, phân bố gần đều, kết quả tất định; `ts:h5`/`ts:g1` chuẩn hoá về `ts` và có log.
- Bit-exact: Chén 19 và 32 f=600 với `TN_NEN_TAM=ts:g3` (hoặc `ts:g4`) khớp trước/sau; Chén legacy `001..007` (`p5`) `diffPx=0`.
- Bảng cũ→mới (mục trên) + ảnh 5 tấm trong ô "Thử nền giấy" (chỉ còn 5 nút).
- `typecheck`, `ui:build`, `qa:ci` xanh. Thay đổi hành vi: thư viện `ts` còn 5 tấm; cập nhật BAN-DO #29 và README thư viện.
