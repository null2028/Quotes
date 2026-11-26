# TQ11 — Đóng gói nền giấy mịn + ánh sáng xuyên chéo (từ TQ10d) thành tuỳ chọn thật

Ngày 26/11. Vai: Gemini (Agent A). Điều phối đã duyệt hướng; chủ kênh chốt "làm nền TĨNH trước, chuyển động tính sau".

## 0. Bối cảnh & ranh giới (đọc kỹ)

- TQ10d đã chứng minh bằng số (REPORT-TF.md mục "TQ10d") rằng giấy mịn `G3` + ánh sáng `La` (N3) hoặc `Lc` (N5) đạt: sáng `(224,211,193)`, bóng ≈ `(183,169,153)`, `CR` chữ ≥ 7.7:1, ΔE vật đỏ ≤ 1.7, H.264 hết sọc bậc.
- Nhưng TQ10d chỉ là LAB (script riêng). TQ11 đưa công thức đó vào **cơ chế sẵn có**, không dựng cơ chế thứ hai (Luật 1):
  mở rộng `TN_NEN` / `TN_NEN_TAM` và `resolvePaperBgConfig` + `MinimalistBackground.tsx`. Tra `docs/BAN-DO-HE-THONG.md` dòng 29 và 3 trước khi sửa.
- **Mặc định giữ NGUYÊN hành vi hiện tại (p5, 0.6)**. Mọi thứ mới là tuỳ chọn, mặc định TẮT (Luật 2). Chủ kênh sẽ tự bật bằng mắt trên Chén thật rồi mới quyết có đổi mặc định hay không (việc đó là task khác).
- **Không** bóng lá, **không** relief/sần, **không** chuyển động ánh sáng, **không** dùng ảnh GPT làm nền, **không** đụng `MotionStageRouter`, lớp sân khấu, layout, `LightingGoboLayer`.
- Không thêm luật chặn mới. Số đo chỉ để báo cáo, không thành gate.

## 1. Việc cần làm

### 1.1 Công tắc mới (đều mặc định rỗng = hành vi cũ)

| Biến | Giá trị | Ý nghĩa |
| :--- | :--- | :--- |
| `TN_NEN_TAM` | `p5` \| `p1` (cũ) + **`min`** (mới) | `min` = giấy mịn `G3` của TQ10d (sợi bông mảnh + loang nhẹ + nhiễu mịn khử sọc, KHÔNG relief) |
| `TN_NEN_SANG` | `off` (mặc định) \| `n3` \| `n5` | `n3` = `La` 3 dải mềm B0/B1/B2; `n5` = `Lc` một ô nắng cửa sổ. Chỉ có tác dụng khi nền giấy đang bật |
| `TN_NEN_MAU` | `xam` (mặc định = màu N: sáng 224,211,193) \| `am` \| `giua` | Điểm màu giấy. `am` lấy theo bản D của GPT, `giua` là trung điểm `xam`–`am` |

Ghép hợp lệ: `TN_NEN_TAM=min TN_NEN_SANG=n3 TN_NEN_MAU=giua` v.v. `TN_NEN_SANG` đặt mà `TN_NEN_TAM` không phải `min` vẫn chạy (áp lên giấy đang chọn), nhưng báo cáo chỉ cần kiểm bộ `min`.

### 1.2 Cách làm (gợi ý, được tự chọn miễn đúng ranh giới)

- Công thức `G3`, `La`, `Lc`, hằng số (độ lệch bóng nhân `R×0.795 G×0.781 B×0.771`, hướng `t = 0.82x + 0.57y`, dải B0 t=330 / B1 t=1130 / B2 t=1450, hành lang sân khấu t∈[480,1000], chuyển tiếp ~105px) lấy từ `scripts/tq10-variants.ts` + `tq10-paper-lab.tsx`. **Chuyển nguyên, không chế lại.**
- Bóng ánh sáng **nhân lên giấy + mực chữ, KHÔNG nhân lên lớp sân khấu** (giữ màu vật đỏ, ΔE ≤ 3). Giữ đúng như TQ10d.
- Màu `am`: đo màu vùng sáng trung vị của `D-am-hon.png` trong thư mục
  `/Users/tbc/Documents/Codex/2026-11-26/c-docs-tham-chieu-nen-giay/outputs/nen-giay-anh-sang/`
  (lấy vùng giấy sạch, bỏ vignette), ghi số đo vào báo cáo. `giua` = trung bình từng kênh của `xam` và `am`; dịch cả màu bóng theo cùng tỉ lệ nhân để tỉ lệ bóng/sáng ≈ 0.80 không đổi.
- Ưu tiên nướng sẵn thành ảnh tĩnh (PNG/gradient CSS) thay vì SVG filter chạy mỗi khung nếu làm được mà không đổi kết quả hình; nếu giữ SVG filter như lab thì ghi rõ thời gian render một Chén so với mặc định.
- `npm run preview` (`@resvg/resvg-js`) không chạy được `mix-blend-mode`/filter: nếu preview không hiển thị được các biến mới thì **ghi rõ trong báo cáo**, không tự sửa preview ngoài task này (ghi vào ĐỀ XUẤT).
- Vòng lặp: ánh sáng TĨNH nên không có gì để khép vòng; kiểm `f=0` vs `f=cuối` giống nhau ở lớp nền.

### 1.3 Chén thử và ảnh cho chủ kênh xem bằng mắt

Chén 23 (`f=810`, bìa `f=425`), CRF 19 `base`. Ra **một tấm so sánh** (đặt `qa-artifacts-ci/TQ11-tam-so-sanh.png`), ô có nhãn rõ:

1. `A` — mặc định hiện tại (p5, 0.6)
2. `min` + `n3` + `xam`
3. `min` + `n3` + `giua`
4. `min` + `n3` + `am`
5. `min` + `n5` + `xam`
6. `min` + `n5` + `giua`
7. `min` + `n5` + `am`
8. `min` + `off` + `giua` (chỉ giấy mịn, không dải sáng — để chủ kênh thấy riêng đóng góp của ánh sáng)

Thêm **hai Chén khác** (chọn Chén có chữ đỏ ở vị trí khác Chén 23, và một Chén có vật đỏ nằm thấp) ở đúng hai tổ hợp: `A` và `min+n3+giua`, để thấy ánh sáng không hỏng ở bố cục khác. Soi `3×` vùng chữ trong bóng của 2 tổ hợp đó.

## 2. Ràng buộc

1. Chạy không đặt biến nào → hình xuất **bit-exact** như trước task (ghi SHA-256 khung `f=810` Chén 23 trước/sau).
2. `npm run typecheck` và `npm run qa:ci` phải PASS như hiện tại (không thêm cảnh báo cứng mới).
3. `git diff --stat` chỉ nằm ở: `src/components/MinimalistBackground.tsx`, `server/renderQueueService.ts` (`resolvePaperBgConfig`), `src/schemas/videoSchema.ts` nếu cần kiểu, ảnh/asset nền mới trong `public/nen-giay/`, `docs/BAN-DO-HE-THONG.md`, `tasks/REPORT-TF.md`, `qa-artifacts-ci/`, script thử. Không đụng `src/stage/`, `src/engine/`, `MotionStageRouter`, `QuoteVideoComposition` trừ khi bắt buộc để truyền cấu hình (nếu phải, nêu rõ lý do).
4. Chỉ commit file của task này; không đụng các file đang sửa dở không thuộc task (skill sang-tac-tra-nguoi, docs/DE-XUAT.md ngoài mục bạn thêm, data/*, src/kit/CloakedTraveler.tsx, geminiBundleBridge.ts, tasks/NS1).

## 3. Cập nhật tài liệu (Luật 3)

- `docs/BAN-DO-HE-THONG.md` dòng 29: thêm `TN_NEN_TAM=min`, `TN_NEN_SANG`, `TN_NEN_MAU` (mặc định rỗng/cũ), ghi file liên quan.
- Báo cáo có dòng **"Thay đổi hành vi: Không (mặc định giữ nguyên; chỉ thêm tuỳ chọn TẮT)"**, kèm bằng chứng bit-exact.

## 4. Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ11")

- Bảng 8 tổ hợp: sáng/bóng RGB, `CR` chữ trong bóng, ΔE vật đỏ vs `A`, header `f=425` rớt sáng, H.264 (mức luma / flat%), thời gian render.
- SHA-256 bit-exact khi không đặt biến.
- Số đo màu `am` lấy từ `D-am-hon.png`.
- Link `TQ11-tam-so-sanh.png` + 2 Chén phụ.
- Danh sách lệnh để chủ kênh tự thử, ví dụ: `TN_NEN_TAM=min TN_NEN_SANG=n3 TN_NEN_MAU=giua npm run render -- <chén>`
- Mục ĐỀ XUẤT (mặc định TẮT): preview resvg, đổi mặc định, ánh sáng chuyển động theo Chén. **Không tự làm.**

## 5. Ngoài phạm vi

Ánh sáng chuyển động, sợi giấy từ tấm GPT (hybrid), bóng lá, nền tối bao quanh tờ giấy, đổi mặc định cho mọi Chén.
