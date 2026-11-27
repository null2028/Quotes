# TQ13 — Nắng thật · Thớ giấy nhận ra được · Chữ in vào giấy (LAB, Chén 32)

Ngày 27/11. Vai: Gemini (Agent A). LAB thử, **chưa đụng `src/`, chưa đổi mặc định** (Luật 2). Dùng phòng thử sẵn có: `scripts/tq10-variants.ts`, `scripts/tq10-paper-lab.tsx`, `scripts/tq10b-run-lab.mjs` (thêm `--suite=tq13`), mượn công thức TQ10b (mực in lên giấy) và TQ11 (`min-*.png`, `PaperDiagonalLightOverlay`). Tra `docs/BAN-DO-HE-THONG.md` dòng 29 trước.

## 0. Vì sao có task này

Chủ kênh thử `min + n3/n5 + am` trên Chén 32 (Studio) và nói **"không giống kỳ vọng"**. Kỳ vọng vẫn là ảnh tham chiếu `docs/tham-chieu/nen-giay/IMG_7028.png` (và sơ đồ 9:16 `TQ10c-so-do-bo-cuc-anh-sang.png`). Chủ kênh chốt 3 điều cùng lúc, **cả ba đều phải đạt**:

1. **Nắng phải thật.** Hiện tại dải sáng-tối chuyển ~105px kiểu cosin nên đọc ra "rèm vải/vignette lệch", không phải nắng qua cửa. Nắng thật: mép gọn hơn nhiều, chỉ mờ nhẹ ở viền (bán ảnh mờ), phần sáng không phẳng tuyệt đối.
2. **Thớ giấy phải nhận ra được.** Hiện hạt `std ≈ 1.5`, tham chiếu `≈ 5.6`. Nhưng TQ10c (hạt gồ ghề 10.9, relief) bị chê "sần sợ như da". Cần **thớ sợi bông mịn, mắt thấy được ở xem 100%, không gồ, không vỏ cam, không giun**.
3. **Chữ như được in lên giấy.** Mực phải "ăn" vào giấy: mật độ mực thay đổi nhẹ theo thớ, viền mực hơi thấm, và **thớ giấy lộ qua cả vùng bóng lẫn nét chữ**.

Mắt chủ kênh quyết, không phải số. Bảng số chỉ để ghi, **không là gate**. Không dùng mục tiêu số để ép hình (TQ10c đã sai vì làm vậy).

## 1. Cố định để so sánh

- Chén **32 "Ghé qua"** (chủ kênh đang xem), khung `f=222` (bìa 3.70s) và một khung chữ đầy đủ; thêm Chén **23** `f=810` làm đối chứng bố cục có chữ đỏ.
- Nền gốc `min-giua.png` (tông giữa, **không** dùng `am` quá hồng đào).
- Hướng sáng, vị trí các dải B0/B1/B2, hành lang sân khấu `t ∈ [480,1000]`: **giữ như TQ10c/TQ11** (`t = 0.82x + 0.57y`).
- Không bóng lá, không relief/sần, không chuyển động, không dùng ảnh GPT làm nền. (Ảnh GPT chỉ được dùng ở mục 2B làm **mẫu thớ**, xem dưới.)

## 2. Ba trục thử

### Trục E — Độ thật của mép nắng (nửa tối chuyển ở mép dải)

Thay chuyển tiếp cosin rộng bằng **mép gọn + bán ảnh mờ**: cạnh dải chuyển trong:
- `E1`: ~**18px** (gọn, giống nắng thẳng)
- `E2`: ~**40px**
- `E3`: ~**80px** (gần hiện tại, đối chứng)

Thêm hai chi tiết cho nắng "thật", làm ở mọi mức E: (a) phần sáng **không phẳng**: giảm nhẹ ~3–4% dần từ mép sáng vào trong (ánh sáng khuếch tán), (b) mép hơi **lệch nhịp** theo thớ (rung ≤2px theo nhiễu tần thấp) để không thẳng như vẽ bằng thước. Ghi rõ công thức đã dùng.

### Trục F — Thớ giấy nhìn thấy được

Thớ phải **lộ ở cả vùng sáng lẫn vùng bóng**, nên đặt thớ **sau** bước nhân bóng (bóng nhân lên thớ), không để bóng phủ phẳng lên thớ.
- `F0`: như `min` hiện tại (đối chứng, không thớ rõ).
- `F1`: thớ nhẹ, vừa đủ nhận ra ở 100%.
- `F2`: thớ rõ hơn F1, **ngưỡng cuối cùng vẫn không sần**.

Nguồn thớ (thử cả hai, ghi cái nào tốt hơn):
- **2A**: thớ sợi từ `p5.png` / `p1.png` có sẵn, lọc tần cao.
- **2B**: thớ từ mẫu thật `/Users/tbc/Documents/Codex/2026-11-26/c-docs-tham-chieu-nen-giay/outputs/nen-giay-vong-2/F-chat-lieu-anh-phang.png` (lấy **thành phần tần cao** của mẫu, trải/ghép **không lặp ô thấy được**, không kéo giãn, không lấy màu/ánh sáng của mẫu). Lưu ý: thử nghiệm trước với `F` ở biên độ 4 nhìn "nhăn" ở 100%: nếu lại nhăn thì giảm biên độ hoặc đổi sang 2A và **ghi rõ**.

Tránh: giun/ngoằn ngoèo (lỗi của hybrid p5 trước đây), vỏ cam, hạt to tròn, lặp ô.

### Trục I — Chữ in vào giấy (mở rộng cơ chế mực của TQ10b, không dựng cái thứ hai)

- `I0`: như hiện tại (đối chứng).
- `I1`: mực nhân (multiply) + **thớ giấy lộ qua nét chữ** (mật độ mực đổi nhẹ ±4–6% theo cùng thớ F, nên "lệch" đúng chỗ thớ) + viền mực thấm rất nhẹ (≤0.4px).
- `I2`: `I1` + nét chữ **hơi mất mực cục bộ** ở chỗ thớ cao (ink dropout rất nhẹ), vẫn đọc rõ ở xem điện thoại.
- Chữ đỏ ở cú lật: đỏ vẫn là `#C8432B`, chỉ thêm thớ; **không để sẫm hơn đáng kể** (so với `A`, ghi lại).

### Trục S — Sân khấu có nhận nắng không (một biến thể phụ)

Hiện lớp sân khấu không nhận ánh sáng nên khối đá/người trông "dán". Thử một biến thể `S1`: cho lớp sân khấu nhận **một phần** bóng nắng (khoảng 30–40% độ đậm của bóng trên giấy), chỉ để xem mắt có thấy "ăn vào giấy" hơn không. `S0` = như hiện tại. Ghi ΔE vật đỏ nhưng **số này chỉ để ghi** (đây là thử nghiệm bằng mắt; không phải gate).

## 3. Các biến thể cần ra (Chén 32, một tấm so sánh)

Tổng 10 ô, gom thành hàng để mắt so từng trục, **mỗi hàng chỉ đổi một trục**:

| Hàng | Ô | Cố định | Đổi |
| :--- | :--- | :--- | :--- |
| Hiện tại | `A` (mặc định p5), `T0` = `min+n3+giua` (TQ11) | — | đối chứng |
| Mép nắng | `E1`, `E2`, `E3` | `F1, I1, S0` | E |
| Thớ giấy | `F0`, `F1`, `F2` | `E2, I1, S0` | F |
| Chữ in | `I0`, `I1`, `I2` | `E2, F1, S0` | I |
| Phụ | `S1` | `E2, F1, I1` | S |

(Ô trùng nhau giữa các hàng, ví dụ `E2+F1+I1`, chỉ cần dựng một lần.)
Sau đó ra thêm **2 ô tổ hợp tốt nhất theo mắt của bạn** (Gemini tự chọn rồi nêu lý do, **kèm một ô "tổ hợp thứ hai" khác hướng** để chủ kênh có cái so), trên cả Chén 32 và Chén 23.

## 4. Ảnh bắt buộc (để chủ kênh xem bằng mắt)

1. **Tấm so sánh** `qa-artifacts-ci/TQ13-tam-so-sanh.png`: các ô trên, có nhãn, Chén 32.
2. **Soi 100% và 3×** vùng chữ (3 dòng quote + chữ đỏ) và một vùng nắng-bóng giáp mép, cho `A`, `T0`, và 2 ô tổ hợp tốt nhất. Lưu `qa-artifacts-ci/TQ13-cat-phong/`.
3. **Ảnh cạnh tham chiếu**: cắt vùng tương ứng của `IMG_7028.png` đặt cạnh hai tổ hợp tốt nhất, cùng cỡ hiển thị, để mắt so trực tiếp.
4. **H.264** (`base`, CRF 19) cho 2 tổ hợp tốt nhất: soi 3× vùng mép nắng + vùng giấy để xác nhận thớ **không biến thành nhiễu khối hay sọc bậc**, ghi mức luma/flat%.
5. **Một clip 6 giây** (cuối Chén 32 hoặc bất kỳ đoạn) cho tổ hợp tốt nhất, xuất MP4 để chủ kênh xem trên điện thoại (thớ giấy hay bị lộ ra khi nén, cần xem video, không chỉ ảnh).

## 5. Ràng buộc

1. LAB thôi: `git diff --stat` chỉ nằm ở `scripts/`, `qa-artifacts-ci/`, `tasks/REPORT-TF.md`, (nếu cần) ảnh mẫu thớ trong `public/nen-giay/` ghi rõ nguồn. **Không** sửa `src/`, `server/`, `studio-ui/`, không đổi mặc định, không thêm công tắc.
2. Mặc định hệ thống không đổi: ghi SHA-256 khung `f=810` Chén 23 trước/sau (`448cbb9a…8fcf`).
3. Chỉ commit file của task; không đụng các file đang sửa dở không thuộc task (skill sang-tac-tra-nguoi, docs/DE-XUAT.md, data/*, CloakedTraveler, geminiBundleBridge, airtableCupTracker, tasks/NS1).
4. `npm run typecheck`, `npm run qa:ci` vẫn PASS.
5. Không thêm luật chặn. Không bóng lá. Không sần.

## 6. Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ13")

- Bảng ô: nhãn, công thức tóm tắt (độ rộng mép nắng, nguồn thớ, biên độ, mức mực), số đo ghi nhận (sáng/bóng, `std` hạt, `CR` chữ, ΔE đỏ): **chỉ ghi, không phán đạt/không**.
- Nhận xét bằng mắt **trung thực**, nói thẳng ô nào còn giống "rèm vải", "gradient phẳng", "nhăn/giun/sần", "chữ dán".
- Link các ảnh mục 4 và clip.
- Dòng **"Thay đổi hành vi: Không (LAB)"**.
- ĐỀ XUẤT (mặc định TẮT): bake tổ hợp được chọn thành tuỳ chọn trong `TN_NEN_*` + ô "Thử nền giấy"; ánh sáng chuyển động theo Chén. **Không tự làm.**

## 7. Ngoài phạm vi

Đổi mặc định, ánh sáng chuyển động, nền tối bao quanh tờ giấy, sửa preview resvg.
