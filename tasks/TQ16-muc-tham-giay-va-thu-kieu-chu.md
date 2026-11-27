# TQ16 — Mực thấm thớ giấy + thử kiểu chữ (cả hai mặc định TẮT)

Đọc trước: AGENTS.md, docs/BAN-DO-HE-THONG.md (dòng 19 chữ, dòng 29 nền giấy), tasks/TQ15-thu-vien-nen-giay-xoay-vong.md và phần TQ15 trong tasks/REPORT-TF.md.

## Mục đích
Chủ kênh đã thấy nền thư viện `ts` trên TikTok thật: nền có sức sống, nhưng chữ vẫn "sạch như in máy", chưa như mực in lên giấy (ảnh tham chiếu `docs/tham-chieu/nen-giay/IMG_7028.png`). Hai việc, mỗi việc một công tắc, **mặc định TẮT, bit-exact khi không bật**. Dùng lại cơ chế ô "Thử nền giấy" + `paperOverride` (TQ12/TQ15), không dựng ô/đường thứ hai. Không đổi schema cup JSON.

## A. Mực thấm thớ giấy — `TN_MUC=off|nhe|vua` (chỉ có tác dụng khi nền là `ts`)
- Ý: mực đậm nhạt nhẹ theo CHÍNH thớ giấy của tấm đang dùng (chỗ sợi nổi mực hơi nhạt, chỗ lõm hơi đậm), mép chữ mềm hơn một chút. Máy chỉ làm hạt mực biến thiên nhẹ, không đổi màu, không đổi vị trí.
- Làm: mở rộng `scripts/nen-chinh-tam.mjs` thêm `--muc` xuất mặt nạ mực từ `chi_tiet` của từng tấm (cùng cách tách lp/chi_tiet đã có) vào `public/nen-giay/thu-vien/muc/<id>.png` (xám, 1080×1920). Cách áp dụng vào lớp chữ do Gemini chọn (vd `mask-image` hoặc nhân thêm một lớp), nhưng phải:
  - tĩnh theo tấm, lật gương cùng `paperFlipX`, KHÔNG nhấp nháy giữa các khung;
  - `nhe`: mực nhạt tối đa ~8% ở chỗ sợi nổi; `vua`: ~15%. Số chỉ để định cỡ, mắt quyết;
  - không đụng sân khấu, header chỉ áp nếu cùng cách với chữ;
  - không gỡ lại `willChange`/GPU layer gây rung 15Hz (xem TF4c-chu-rung trong REPORT-TF).

## B. Thử kiểu chữ — `TN_CHU_FONT=cu|may|dan|sach|bao`
Bản thử, chỉ đổi họ chữ, không đổi bố cục/nhịp/khối 116..848/sàn 38px/đo font thật. `cu` = Noto Serif hiện tại.

| giá trị | họ chữ (Google Fonts, có tiếng Việt) | cảm giác |
| :-- | :-- | :-- |
| may | IBM Plex Mono | máy chữ |
| dan | Roboto Slab | chữ in tấm, dày |
| sach | Literata | sách in |
| bao | Newsreader | ấn phẩm báo |

- Dùng `@remotion/google-fonts/<Tên>` như `NotoSerif` đã làm; tải đủ subset tiếng Việt; đo bề rộng bằng đúng hàm đo font thật hiện có (đo theo họ chữ đang dùng).
- Độ đậm: giữ cặp thân/nhấn `400/600` của `TN_CHU=cu`; nếu một họ không có đúng mốc thì dùng mốc gần nhất có thật, ghi vào báo cáo.
- Không dùng Special Elite, Courier Prime, Cutive Mono (thiếu tiếng Việt, mất dấu).
- Chữ mono rộng hơn: để cơ chế co đều đến sàn 38px rồi thụt dòng nối `1em` làm việc như cũ; ghi lại những Chén nào bị ngắt dòng.

## UI + xuất
- Ô "Thử nền giấy": thêm khối "Mực" (Tắt/Nhẹ/Vừa) và khối "Kiểu chữ" (Như hiện tại + 4 kiểu). Truyền qua `paperOverride` (thêm `muc?`, `font?`), preview Remotion `<Player>` đổi ngay, `Về như hiện tại` xoá cả hai.
- Khi chọn mực mà nền chưa là `ts`: hiện ghi chú "Mực chỉ áp cho nền thư viện", không báo lỗi.
- Log `[nen-thu]` và hậu tố file ghi thêm phần mới chỉ khi bật (vd `-ts-g5-off-xam-mnhe-fmay.mp4`); khi tắt hậu tố y như cũ.
- Cập nhật BAN-DO-HE-THONG dòng 19 + 29 và dòng "Thay đổi hành vi": **mặc định TẮT**.

## Bằng chứng cần có (REPORT-TF.md)
- Bit-exact: khung Chén 32 f=600 mặc định trước/sau, sha256 + diffPx = 0.
- Ảnh ghép render engine thật, cùng Chén 32 trên tấm `g5`: mực `off/nhe/vua` (3 ô), cắt phóng 3× vùng chữ để thấy khác biệt; cùng ảnh cho tấm `h1`.
- Ảnh ghép 5 kiểu chữ (`cu/may/dan/sach/bao`) trên Chén 32 + 1 Chén có dòng dài nhất trong data; đo trong REPORT: cỡ chữ cuối, số dòng bị ngắt, tràn khối 116..848 hay không (phải 0 px tràn).
- Đo rung: L1 suốt 3 giây của 1 Chén ở `nhe` và ở `may`, σ ≤ 0.02px (như TF4c).
- Chạy thật 1 video MP4 (Chén 32, `ts:g5`, `vua`, `may`) và nén kiểu TikTok ~2.5 Mbps, lưu 1 khung `f` giữa pivot để chủ kênh xem.
- `typecheck`, `ui:build`, `qa:ci` xanh; thêm unit test nhỏ cho parse `TN_MUC` / `TN_CHU_FONT` (giá trị lạ → tắt/cu).

## ĐỀ XUẤT (không làm, mặc định TẮT)
Chọn mực/chữ theo từng tấm tự động; font của header riêng; mực lem theo chuyển động; chữ đậm hơn khi nền sáng; ghi tấm/mực/chữ vào Chén để không phụ thuộc hash.

## Không làm
Không đổi mặc định, không đổi `TN_CHU`, không đổi sân khấu, không thêm trường vào cup JSON, không sửa thư viện 7 tấm. Commit chỉ file của task này (đừng đụng `.agents/`, `data/`, `docs/DE-XUAT.md`, `public/nen-giay/ghi-chu-thiet-ke.md`, `tam-giay-*.png`).
