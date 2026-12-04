# TQ49 — Đưa nền "giấy dó trên bàn gỗ" (B-mạnh) thành tấm thư viện `b1` trong mục "Ép tấm" (KHÔNG vào xoay vòng)

Mở rộng ĐÚNG thư viện nền `ts` (`src/theme/paperLibrary.ts`, `public/nen-giay/thu-vien/`, `PaperTestPanel.tsx`; dòng #29 `BAN-DO-HE-THONG.md`). Không dựng cơ chế mới.

## Vì sao
Chủ kênh (4/12) duyệt nền B-mạnh (TQ47, TQ48) và muốn nó là một trong các tấm có sẵn để **ép tấm** như g3/g4/g5/h1/h6, không phải nạp lại như nền riêng.

## Làm gì
1. **Tấm mới `b1`**, nhãn `"B1 giấy trên bàn gỗ"`. Ảnh nguồn: `public/nen-giay/nen-rieng/b-manh.png` (2160×3840, md5 `9866dd393f87ac06393a7044ac1a93ed`). Lưu `public/nen-giay/thu-vien/b1.png` theo chuẩn thư viện **1080×1920** (thu nhỏ Lanczos, giữ sRGB, không crop), ghi lệnh đã dùng.
2. **Mặt nạ mực**: sinh `muc/b1.png` và `muc/b1-in.png` bằng `scripts/nen-chinh-tam.mjs` (đường `--muc`/`--muc-one` sẵn có), cùng tham số như các tấm khác.
3. **Chỉ ép tấm, không xoay vòng**:
   - `PAPER_LIBRARY_IDS` (vòng xoay `g3,g5,h6,h1,g4`, công thức `(hashPaperSeed(jobId) >>> 9) % 5`) **giữ nguyên**: Chén không ép tấm không đổi bất kỳ pixel nào.
   - Thêm danh sách tấm "chỉ ép" (ví dụ `PAPER_LIBRARY_FORCE_ONLY_IDS = ['b1']`) để `ts:b1` hợp lệ trong `isPaperLibraryId`/`PAPER_TEXTURE_VALUES`/`resolveTsLibrarySheet`/`resolvePaperTextureFileTag`; `PAPER_LIBRARY_DISPLAY_ORDER` thêm `b1` ở cuối để hiện nút trong mục "Ép tấm".
   - **`b1` không bao giờ lật ngang** (`flipX = false`), vì lá và hoa cố định một góc (giống nền riêng). Các tấm khác giữ quy tắc lật cũ.
4. **Mực**: không tự đổi mức mực khi chọn `b1` (không hành vi ngầm). Chủ kênh chọn "In sách" bằng nút có sẵn; lựa chọn mực đã được nhớ trong ô Thử nền giấy.
5. **Metadata/tên**: `paperTexture: "ts:b1"`, `paperLibrarySheet: "b1"`, `paperFlipX: false`, `paperSuffix` như TQ43; tên MP4/bìa giữ `Chén XX - Title`.
6. Kho nền riêng: **không đụng** `nen-rieng/b-manh.png` (vẫn chạy `ts:rieng:b-manh` như cũ).
7. Cập nhật `public/nen-giay/thu-vien/README.md` (bảng tấm: thêm `b1`, nguồn, cách tạo, ghi rõ "chỉ ép, không xoay vòng, không lật") và `docs/BAN-DO-HE-THONG.md` #29 + dòng "Thay đổi hành vi".

## ĐỀ XUẤT (mặc định TẮT, ghi `docs/DE-XUAT.md`)
- Tự gợi ý/chọn mực "In sách" khi ép `b1`.
- Đưa `b1` vào vòng xoay (đổi công thức `% 5 → % 6`, sẽ đổi nền của mọi Chén xuất lại).

## Bằng chứng (`qa-artifacts-ci/TQ49-b1/`, báo cáo ≤ 10 dòng)
- Ảnh Studio (1440×920): mục "Ép tấm" có nút B1, badge khi chọn.
- Render thật Chén 21 với `ts:b1` + `TN_MUC=in`: khung chữ đủ và khung vật đỏ, đặt cạnh bản TQ48 (`ts:rieng:b-manh` + `in`); sai khác chỉ do thu nhỏ 2160→1080 (ghi số), không lật, metadata đúng.
- **Bit-exact**: Chén không ép tấm (`quote-010` trên `ts` xoay vòng) khớp từng pixel với `HEAD` trước task; `ts:g3` ép tấm khớp.
- Phân phối xoay vòng (test có sẵn `tq35SampleCounts`) không đổi; không Chén nào rơi vào `b1` khi không ép.
- `typecheck`, `ui:build`, `qa:ci` xanh; cập nhật test `qa-gates-ci.mjs` (danh sách hiển thị có `b1`, `PAPER_LIBRARY_IDS` vẫn `g3,g5,h6,h1,g4`, `ts:b1` → `flipX=false`).
