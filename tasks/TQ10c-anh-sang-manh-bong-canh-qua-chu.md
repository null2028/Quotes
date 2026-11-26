# TQ10c — Ánh sáng định hướng + bóng cành lá, QUY ĐỔI ĐÚNG KHUNG 9:16 (phòng thử, KHÔNG đổi mặc định)

## Vì sao có task này (bằng chứng)
TQ10 và TQ10b bị chủ kênh loại: "không có điểm nào gần ảnh tham chiếu". Ảnh tham chiếu thật: `docs/tham-chieu/nen-giay/IMG_7028.png` (TikTok "#06"). Đã đo lại. TQ10b chỉ làm được THỚ giấy, chưa có ÁNH SÁNG.
LƯU Ý: khung tham chiếu KHÁC khung video của chúng ta → KHÔNG copy số theo pixel. Dưới đây là số đã quy đổi.

## 1. Hai khung khác nhau thế nào (phải hiểu trước khi làm)
| | Tham chiếu | Video Trà Nguội |
|---|---|---|
| Khung | ~1.09:1 (ngang gần vuông), 1261×1158 trong ảnh chụp | 9:16 dọc, 1080×1920 |
| Giấy | Tờ giấy chiếm 94% rộng × 93% cao, nằm trên nền nâu tối | Giấy phủ kín cả khung (không có nền tối quanh) |
| Nội dung | Chỉ chữ: ~6 dòng, trải ~60% chiều cao | Hình sân khấu (Lữ khách + vật đỏ) y≈300–800 (đường đất ≈790); chữ y≈1010–1340, x≈120–830; "TRÀ NGUỘI" y≈1336; vùng giấy trống: y<300, 800–1010, và 1400–1920 (~27% khung) |
| Cỡ chữ so với bề ngang | dòng cách dòng ≈6.3% bề ngang | dòng cách dòng 74px ≈6.9% bề ngang → TƯƠNG ĐƯƠNG → quy đổi 1 : 1 theo bề ngang (1080) |
Hệ quả: mẫu bóng của tham chiếu (chỉ ~3 vệt lớn trên khung gần vuông) khi đặt vào khung cao gấp ~1.8× phải KHÔNG lặp thành mành (venetian blind). Chỉ 3–4 vệt, đậm nhạt khác nhau, mờ dần theo chiều dài.

## 2. Số đo ảnh tham chiếu (vùng giấy, đã loại chữ; ghi lại số của chính Gemini khi đo lại)
- Hướng vệt bóng: chạy từ TRÊN-PHẢI xuống DƯỚI-TRÁI, ≈55° so với phương ngang (vector ≈ (−0.57, +0.82), y hướng xuống). Hướng thay đổi sáng ≈35° (về dưới-phải).
- Màu: vùng sáng RGB ≈ (222,208,189); vùng bóng ≈ (178,164,148) → bóng = ≈0.80× sáng (sRGB, mỗi kênh; ≈0.58 tuyến tính). Gần trung tính ấm, bóng hơi sẫm/nâu.
- Trung vị độ sáng giấy ≈190–195 (L 0–255). Bản R1_I2 của TQ10b là 218 và p5→p95 chỉ 196→232 (tỉ lệ 1.19). Tham chiếu low-pass p98/p5 ≈ 1.29. Tức giấy của ta: SÁNG HƠN và PHẲNG HƠN. Chênh lệch số không quá lớn; khác biệt chủ yếu là CẤU TRÚC (vệt có hình, mép rõ) + nền tối hơn + hạt mạnh hơn.
- Bề rộng (quy theo bề ngang khung 1080): trung tâm hai vệt cách nhau ≈ 0.23 bề ngang ≈ 250px; bề rộng vệt (ở nửa độ sâu) ≈ 0.10–0.12 ≈ 110–130px; vùng chuyển sáng→bóng ≈ 0.06 ≈ 65–70px. Lá/cụm lá trong vệt ≈ 75–140px.
- Hạt giấy (độ lệch chuẩn độ sáng sau khi trừ ánh sáng nền): ≈ 10.6 (±20) — hạt RẤT rõ. Đo bản R1_I2 theo cùng cách và báo.
- Mực: điểm tối nhất ≈ L 2–40, trung vị chữ ≈ 39 (nâu đen). Tương phản chữ/giấy bóng ≈ 6.5:1.
- Vignette: mép trái ≈183, giữa ≈195, mép phải ≈175 → tối mép ≈ 6–10%.

## 2b. BỐ CỤC ÁNH SÁNG THEO VÙNG CỦA KHUNG 9:16 (đọc kèm ảnh `docs/tham-chieu/nen-giay/TQ10c-so-do-bo-cuc-anh-sang.png`)
Tọa độ lấy từ code: `LAYOUT_TOKENS.swissGrid` (`src/theme/palettes.ts`) và `MinimalistBackground.tsx`.
Nguyên tắc thiết kế: tờ giấy = cả khung; ánh sáng có MỘT nguồn ngoài khung ở TRÊN-PHẢI; vệt bóng đi chéo xuống DƯỚI-TRÁI; sân khấu (nơi người xem nhìn đầu tiên) nằm trong HÀNH LANG SÁNG; bóng đậm nhất vắt qua khối quote để chữ "nằm trong ánh sáng" như ảnh tham chiếu.

Hệ tọa độ bóng (1080×1920, y hướng xuống): `t = 0.82·x + 0.57·y`. Mỗi vệt là một dải quanh đường `t = hằng số`, chạy từ trên-phải xuống dưới-trái (≈55° so với ngang). Phía đối xứng (seed lật `paperFlipX` đã có): thay `x → 1080 − x`.

| Vùng | Toạ độ (px) | Việc của ánh sáng/bóng |
|---|---|---|
| Vùng TikTok che trên | y < 180 | Bỏ qua, không đặt chi tiết quan trọng |
| Header (`CHÉN XX — TÊN`, mờ đi sau ảnh bìa) | x132–948, y268–320 | Bóng ≤ 10% (chỉ vệt B0 nhạt lướt qua đầu trái). Phải đọc rõ ở khung ảnh bìa (`recommendedCoverFrame + 18f`) — đo cả khung này |
| Sân khấu (Lữ khách, vật đỏ, đường đất ≈ y790) | x132–948, y342–832 | HÀNH LANG SÁNG `t∈[480,1000]`: nền sáng đều (≈ (222,208,189)). Chỉ nền giấy phía sau được chiếu sáng; KHÔNG làm tối lớp sân khấu (nhân vật/vật đỏ) |
| Khe giữa sân khấu – quote | y832–862 | Chuyển tiếp |
| Khối quote (4–6 dòng thơ, `x116–848`; chữ thật nằm trong `y862–1538`) | x116–848, y862–1538 | Vệt **B1 đậm nhất** `t=1130` rộng ≈130px chạy chéo qua khối này (từ gần mép phải sân khấu xuống góc dưới-trái khối quote). Bóng nhân vào GIẤY và MỰC chữ (cùng mask); chữ nằm trong bóng tối hơn ≈20% nhưng vẫn ≥ 4.5:1 |
| Cột nút phải TikTok | x > 850, y≈900–1540 | Vệt B2 `t=1450` đi qua đây — bị UI che một phần, nên làm vừa phải (−12%), không dựa vào để tạo hình |
| Vùng TikTok che dưới | y > 1540 | Bỏ qua. (Chỗ cây mờ phía trước của tham chiếu là ý tưởng tương ứng; hoãn.) |

3 vệt bóng (rộng = bề rộng ở nửa độ sâu, đo vuông góc với vệt):
- **B0** `t=330`, rộng ≈100px, bóng ≈ −8% so vùng sáng, lướt góc trên-trái (qua đầu header trái và mép trái sân khấu). Nhạt.
- **B1** `t=1130`, rộng ≈130px, bóng ≈ −20% (sRGB, tức ≈0.80× sáng), đậm nhất, qua khối quote. Có cành + lá nhận ra được: cụm lá lớn (75–140px) ở ĐẦU TRÊN-PHẢI của vệt, thưa dần về cuối dưới-trái.
- **B2** `t=1450`, rộng ≈110px, ≈ −12%, qua cột nút phải/đáy khối quote.
Dọc chiều dài vệt: gần nguồn (trên-phải) mép sắc hơn, đậm đủ; xa nguồn (dưới-trái) mép mềm hơn (blur tăng dần ≈6px → ≈22px), nhạt dần còn ≈70% độ đậm. Vùng chuyển sáng→bóng ≈ 65–70px. KHÔNG tản thành đốm nhỏ rải rác.
Nền chung: sáng nhất ở hành lang sáng; vignette 6–10% ở mép/góc; trung vị độ sáng giấy ≈190–195; hạt giấy std ≈ 9–11.

Quan hệ với animation (lớp sân khấu): bóng chỉ là NỀN, đứng yên hoặc đung đưa ≤20px rất chậm. Không được làm lệch cảm nhận chuyển động của Lữ khách/vật đỏ, không đổi màu vật đỏ, không đổi toạ độ nào của sân khấu.

## 3. Việc cần làm (CHỈ trong phòng thử; mở rộng `scripts/tq10-paper-lab.tsx`/`tq10-variants.ts`/`tq10b-run-lab.mjs`; Chén 23, f=810/930)
Giữ nền relief + mực của `R1_I2` làm gốc, rồi:
1. **Hạ nền**: trung vị giấy về ≈190–195, vùng sáng ≈ (222,208,189). Tăng biên độ hạt giấy về cỡ std ≈ 9–11 (đo cùng phương pháp).
2. **Ánh sáng định hướng**: hướng như mục 2; vùng sáng/bóng theo tỉ lệ 0.80 (sRGB). Vignette mép 6–10%.
3. **Bóng cành lá có hình**: dựng đúng 3 vệt B0/B1/B2 theo mục 2b (tọa độ `t`, bề rộng, độ đậm, độ sắc theo chiều dài). Cành + lá nhận ra được ở B1 và phần đầu B0/B2; mép mềm vừa phải; KHÔNG đốm rải rác (lỗi của L3 TQ10).
4. **Đặt theo vùng nội dung của ta**: hành lang sáng cho sân khấu; B1 qua khối quote; header ≤10%; tuyệt đối không dùng vùng bị TikTok che để "ghi điểm" hình bóng.
5. **Bóng tác động lên GIẤY + MỰC CHỮ (nhân độ sáng), KHÔNG tác động lên lớp sân khấu** (Lữ khách, vật đỏ, đường đất): giữ nguyên màu vật đỏ → ΔE vật đỏ vs A ≈ như TQ10b (≤ ±3).
6. **Chuyển động nhẹ**: bóng đung đưa 1–2 chu kỳ nguyên `K` (như `LightingGoboLayer`), biên độ ≤ ~20px, khép vòng f0==f929 (0 px).
7. **Biến thể (≤ 6)**: A đối chứng · S1 (nền hạ + hạt mạnh + vignette, KHÔNG bóng lá) · S2 (S1 + bóng cành lá tĩnh) · S3 (S2 + đung đưa K) · S4 (S2, vệt đậm hơn: sáng/bóng 0.70) · S5 (S3 hướng đối xứng).

## 4. Ràng buộc
- Chữ thường tương phản ≥ 4.5:1 ở vùng bóng (mục tiêu ≈ 6:1 như tham chiếu); GIỮ chữ đỏ nhấn `#C8432B` (không hạ nâu sẫm như TQ10b); đo CR đỏ, ghi số, không chặn.
- Không đổi `src/`, `server/`, `data/`; pipeline xuất khung thật Chén 23 bit-exact như TQ10b.
- Đo thêm tại khung ảnh bìa (`recommendedCoverFrame + 18f`, lúc header còn đủ đậm) để chắc chữ header đọc được.
- Kiểm sọc bậc sau H.264 (3× vùng bóng mềm rộng) và báo `Flat%` như TQ10b.
- Ghi rõ biến thể nào chỉ chạy Chromium (không `resvg`).
- Chạy `npm run typecheck`, `qa:ci` trên Mac.

## 5. Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ10c")
1. Bảng đo tham chiếu (các số mục 2, số của Gemini) và bảng đo A/R1_I2/S1..S5 theo cùng phương pháp (trung vị, p5→p95, low-pass p98/p5, std hạt, tỉ lệ sáng/bóng).
2. Tấm so sánh `qa-artifacts-ci/TQ10c-tam-so-sanh.png` (đặt cạnh sơ đồ bố cục `TQ10c-so-do-bo-cuc-anh-sang.png` để đối chiếu vị trí vệt B0/B1/B2): ảnh tham chiếu (cắt vùng giấy) cạnh A, S1, S2; hàng 2: S3, S4, S5. Ghi số đo dưới mỗi ô.
3. Cắt 3× chữ nằm trong bóng và chữ nằm trong sáng (S2/S3).
4. Dòng "Thay đổi hành vi": Không.
5. ĐỀ XUẤT (mặc định TẮT): nếu có biến thể đáng đưa vào, công tắc MỞ RỘNG `TN_NEN`/`LightingGoboLayer` (gobo `bong_la`), không dựng cơ chế thứ hai.
Commit chỉ file của task này.

## 6. Ngoài phạm vi (chủ kênh chưa quyết, KHÔNG làm ở đây)
Nền tối quanh tờ giấy, mép xé, chữ kiểu máy đánh chữ, cây mờ phía trước (độ sâu trường ảnh). Cảnh báo: phần lớn cảm giác "thật" của tham chiếu có thể đến từ độ tương phản giữa tờ giấy sáng và nền tối quanh nó — khung ta phủ kín giấy nên không có thứ này. Nếu TQ10c vẫn chưa "thật", nền tối quanh tờ giấy là yếu tố đáng thử kế tiếp.
