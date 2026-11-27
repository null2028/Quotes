# TQ17 — Thử họ chữ Be Vietnam Pro (`TN_CHU_FONT=bvp`), mặc định TẮT

Đọc trước: AGENTS.md, docs/BAN-DO-HE-THONG.md (dòng 19, 29), phần TQ16 trong tasks/REPORT-TF.md (`TN_CHU_FONT`).

## Mục đích
Chủ kênh muốn xem họ **Be Vietnam Pro** (sans tròn) thay Noto Serif. Mở rộng đúng `TN_CHU_FONT` của TQ16, không dựng cơ chế thứ hai. Mặc định TẮT, bit-exact khi không bật. Không đổi schema cup JSON, không đổi `TN_CHU`, không đổi 4 giá trị cũ (`may/dan/sach/bao`).

## Việc làm
1. Thêm giá trị `bvp` vào `TN_CHU_FONT` (schema, `normalizeQuoteFont`, `resolve…`, `paperOverride.font`, ô "Thử nền giấy" thêm nút "Be Vietnam Pro", hậu tố `-fbvp`, log `[nen-thu]`). Tên hiển thị: "Be Vietnam Pro (sans tròn)".
2. Thân `400`, nhấn/"từng ghé" `600` (như `cu`). Dùng lại bản `BeVietnamPro` đã tải ở `AdaptiveTypography.tsx` nếu đủ mốc 400/600 và subset tiếng Việt; nếu thiếu thì tải đủ. Be Vietnam Pro có chữ nghiêng: nếu phần tác giả đang dùng italic thì dùng bản italic thật, không để trình duyệt nghiêng giả.
3. Không đổi: khối 116..848, sàn 38px, cơ chế co chữ, nhịp, sân khấu, tấm nền, `TN_MUC`.
4. Cập nhật BAN-DO-HE-THONG dòng 19/29 và dòng "Thay đổi hành vi": **mặc định TẮT**.

## Phải TRẢ LỜI (kiểm tra thật, không đoán) — ghi rõ vào REPORT
Chủ kênh hỏi: engine **có tự co cỡ chữ để vừa khối** hay **giữ nguyên cỡ chủ kênh đặt**? Đọc `AdaptiveTypography.tsx` (`resolveFontLayout`: cỡ gốc `42 × fontSizeScale`, kẹp 0.88–1.15; thơ co đều từng 1px tới sàn 38 nếu dòng dài nhất vượt `typographyMaxWidth − 6`; Tầng A/B co khoảng thưa rồi co cỡ nếu khối cao quá trần) rồi chứng minh bằng số, với `bvp` (400/600) và với `cu`, trên **cả kho 30 Chén (quote-001..032)**:
- Bảng mỗi Chén: cỡ chữ **yêu cầu** (42 × thanh cỡ chữ của Chén đó), cỡ **thực tế sau co**, số dòng nhìn thấy, có ngắt dòng không (kèm dòng nối thụt `1em`), tràn khối 116..848 không (phải 0px).
- Đếm: bao nhiêu Chén bị co thấp hơn cỡ chủ kênh đặt ở `cu` vs `bvp`; bao nhiêu Chén tới sàn 38px mà vẫn ngắt dòng.
- Ghi rõ: cỡ chủ kênh đặt chỉ là **điểm xuất phát**, máy sẽ co thấp hơn khi cần; không có chỗ nào ép giữ nguyên.
Nếu `bvp` khiến nhiều Chén co thấp hơn rõ rệt so với `cu` (ví dụ ≥ 5 Chén co thêm ≥ 2px), nêu thẳng trong báo cáo, không tự sửa cơ chế co.

## Bằng chứng cần có (REPORT-TF.md)
- Bit-exact mặc định: khung Chén 32 f=600, sha256 + diffPx = 0.
- Ảnh ghép render engine thật, nền `ts:g5` (sau khi dựng), `cu` vs `bvp` trên Chén 32 + 1 Chén văn xuôi dài nhất (quote-004) + 1 Chén thơ dài.
- Bảng 30 Chén như trên, lưu `qa-artifacts-ci/TQ17-bvp/bang-co-chu.md` + json.
- Đo rung L1 3 giây ở `bvp`, σ ≤ 0.02px.
- 1 MP4 thật Chén 32 `ts:g5` + `bvp`, nén kiểu TikTok ~2.5 Mbps, lưu 1 khung giữa pivot để chủ kênh xem.
- `typecheck`, `ui:build`, `qa:ci` xanh; thêm unit test nhỏ cho `bvp` (giá trị lạ → `cu`).

## ĐỀ XUẤT (không làm, mặc định TẮT)
Bản 500/700 (`bvp5`); nhấn `Bold` cho dải nhỏ; font riêng cho header "TRÀ NGUỘI"; ghi họ chữ vào Chén.

## Không làm
Không đổi mặc định, không sửa thuật toán co chữ, không thêm trường vào cup JSON. Commit chỉ file của task này (đừng đụng `.agents/`, `data/`, `docs/DE-XUAT.md`, `public/nen-giay/ghi-chu-thiet-ke.md`, `tam-giay-*.png`).
