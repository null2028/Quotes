# TQ15 — Thư viện 7 tấm nền giấy (xoay vòng theo Chén), mặc định TẮT

Đọc trước: AGENTS.md, docs/BAN-DO-HE-THONG.md (dòng 29), tasks/TQ15b-chinh-ngua-tam-nen-va-loc-lai.md.

## Mục đích
Đưa 7 tấm nền giấy do GPT vẽ (đã lọc, chủ kênh đã chọn) vào engine bằng cơ chế `TN_NEN_TAM` sẵn có. Mỗi Chén mới tự lấy 1 tấm theo mã Chén (xoay vòng cố định, lật gương nhân đôi kiểu). **Mặc định vẫn là nền hiện tại** (bit-exact khi không bật). Không dựng cơ chế thứ hai, không đổi schema `data/cups/*.json`.

## 7 tấm đã chốt (nguồn → mức chỉnh)
Nguồn ở `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3|vong-4/`. Mức chỉnh lấy ĐÚNG tham số TQ15b (`scripts/nen-chinh-tam.mjs`), không tự đổi.

| id | tấm | mức | tham số |
| :-- | :-- | :-- | :-- |
| g3 | G3 rèm mỏng | gốc | không chỉnh |
| g4 | G4 một vệt | gốc | không chỉnh |
| g5 | G5 chiều muộn | gốc | không chỉnh |
| h5 | H5 mành thưa | gốc | không chỉnh |
| g1 | G1 khung cửa | mạnh | σm 28, αs 0.78 |
| h1 | H1 góc chạm | nhẹ | αh 0.60 |
| h6 | H6 kính mờ | nhẹ | αh 0.88 |

Không dùng: G2, G6, H2, H3, H4 (giữ file ở thư viện ứng viên, không xoá).

## Việc làm
1. Sinh 7 file cuối bằng `nen-chinh-tam.mjs` (tấm gốc thì copy nguyên) vào `public/nen-giay/thu-vien/<id>.png` (1080×1920). Ghi tham số vào `public/nen-giay/thu-vien/README.md` (nguồn, mức, tham số).
2. Mở rộng `paperTexture` (schema + `resolvePaperBgConfig` + `MinimalistBackground`) thêm giá trị `ts` (xoay vòng theo thư viện) và `ts:<id>` (ép 1 tấm). Chỉ khi `TN_NEN_TAM=ts...` hoặc `paperOverride` chọn; không đặt thì như cũ.
3. Chọn tấm: `index = (hashPaperSeed(jobId) >>> 9) % 7` theo thứ tự `g3,g5,h5,g1,h6,h1,g4`. Lật gương dùng đúng `paperFlipX` hiện có. Cùng mã Chén luôn ra cùng tấm.
4. Khi dùng `ts`: tấm đã chứa sẵn ánh sáng nên ép `paperLight = off` (bỏ qua `TN_NEN_SANG`) và không áp `TN_NEN_MAU`. Chữ/mực nhân lên tấm như cách `min` đang làm; không đụng sân khấu.
5. Ô "Thử nền giấy" (`PaperTestPanel`): thêm mục tấm "Thư viện (xoay vòng)" và 7 mục ép từng tấm (tên tiếng Việt như bảng trên). `paperOverride.texture` nhận `ts` / `ts:<id>`. Log `[nen-thu]` và hậu tố file in thêm id tấm thực tế (vd `-ts-g5-off-xam.mp4`, ghi tấm đã bốc ra, không ghi chữ `ts` chung).
6. Cập nhật `docs/BAN-DO-HE-THONG.md` dòng 29 (thêm `ts`, `ts:<id>`, cách chọn theo hash) và dòng "Thay đổi hành vi" trong báo cáo: **mặc định TẮT**.

## Bằng chứng cần có (REPORT-TF.md)
- Ảnh ghép 7 tấm trên khung Chén 32 render qua engine thật (không mockup), lưu `qa-artifacts-ci/TQ15-thu-vien/`.
- 1 ảnh: 12 Chén thật liên tiếp, mỗi Chén ra tấm nào + có lật hay không (bảng id → tấm). Chứng minh cả 7 tấm đều xuất hiện và cùng Chén render 2 lần ra cùng tấm.
- Chạy lại bộ lọc `scripts/nen-loc-tam.mjs` trên 7 file cuối, in nhãn.
- Chứng minh không bật thì bit-exact: so khung Chén 32 trước/sau (diff = 0).
- `qa-gates-ci` vẫn xanh; thêm 1 unit test nhỏ cho `resolvePaperBgConfig` với `ts` và `ts:g5`.

## ĐỀ XUẤT (không làm, mặc định TẮT)
- Mật độ mực theo thớ giấy của tấm; kiểu chữ máy đánh; ánh sáng chuyển động; mép giấy rách; ghi tấm vào Chén để không phụ thuộc hash.

## Không làm
Không đổi mặc định, không đổi nền cũ `p5`/`p1`/`min`, không đổi sân khấu, không thêm trường vào cup JSON. Commit chỉ file của task này (đừng đụng `.agents/`, `data/`, `docs/DE-XUAT.md`, `public/nen-giay/ghi-chu-thiet-ke.md`, `tam-giay-*.png`).
