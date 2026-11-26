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

## 3. Việc cần làm (CHỈ trong phòng thử; mở rộng `scripts/tq10-paper-lab.tsx`/`tq10-variants.ts`/`tq10b-run-lab.mjs`; Chén 23, f=810/930)
Giữ nền relief + mực của `R1_I2` làm gốc, rồi:
1. **Hạ nền**: trung vị giấy về ≈190–195, vùng sáng ≈ (222,208,189). Tăng biên độ hạt giấy về cỡ std ≈ 9–11 (đo cùng phương pháp).
2. **Ánh sáng định hướng**: hướng như mục 2; vùng sáng/bóng theo tỉ lệ 0.80 (sRGB). Vignette mép 6–10%.
3. **Bóng cành lá có hình**: 3–4 vệt chéo như mục 2, đậm 100%/70%/40%, mờ dần theo chiều dài; cành + lá nhận ra được; mép: gần sắc hơn, xa mềm hơn. Lá 75–140px, vệt rộng 110–130px, KHÔNG tản thành đốm nhỏ rải rác (lỗi của L3 TQ10).
4. **Đặt bóng theo vùng nội dung của ta**: vệt đậm nhất đi qua vùng chữ (y≈1010–1340) và vùng giấy trống phía dưới (y≈1400–1920, nơi tương ứng cây mờ của tham chiếu); phần đi qua vùng sân khấu (y≈300–800) nhạt nhất.
5. **Bóng tác động lên GIẤY + MỰC CHỮ (nhân độ sáng), KHÔNG tác động lên lớp sân khấu** (Lữ khách, vật đỏ, đường đất): giữ nguyên màu vật đỏ → ΔE vật đỏ vs A phải ≈ như TQ10b (≤ ±3), không cần nới.
6. **Chuyển động nhẹ**: bóng đung đưa 1–2 chu kỳ nguyên `K` (như `LightingGoboLayer`), biên độ ≤ ~20px, khép vòng f0==f929 (0 px).
7. **Biến thể (≤ 6)**: A đối chứng · S1 (nền hạ + hạt mạnh + vignette, KHÔNG bóng lá) · S2 (S1 + bóng cành lá tĩnh) · S3 (S2 + đung đưa K) · S4 (S2, vệt đậm hơn: sáng/bóng 0.70) · S5 (S3 hướng đối xứng).

## 4. Ràng buộc
- Chữ thường tương phản ≥ 4.5:1 ở vùng bóng (mục tiêu ≈ 6:1 như tham chiếu); GIỮ chữ đỏ nhấn `#C8432B` (không hạ nâu sẫm như TQ10b); đo CR đỏ, ghi số, không chặn.
- Không đổi `src/`, `server/`, `data/`; pipeline xuất khung thật Chén 23 bit-exact như TQ10b.
- Kiểm sọc bậc sau H.264 (3× vùng bóng mềm rộng) và báo `Flat%` như TQ10b.
- Ghi rõ biến thể nào chỉ chạy Chromium (không `resvg`).
- Chạy `npm run typecheck`, `qa:ci` trên Mac.

## 5. Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ10c")
1. Bảng đo tham chiếu (các số mục 2, số của Gemini) và bảng đo A/R1_I2/S1..S5 theo cùng phương pháp (trung vị, p5→p95, low-pass p98/p5, std hạt, tỉ lệ sáng/bóng).
2. Tấm so sánh `qa-artifacts-ci/TQ10c-tam-so-sanh.png`: ảnh tham chiếu (cắt vùng giấy) cạnh A, S1, S2; hàng 2: S3, S4, S5. Ghi số đo dưới mỗi ô.
3. Cắt 3× chữ nằm trong bóng và chữ nằm trong sáng (S2/S3).
4. Dòng "Thay đổi hành vi": Không.
5. ĐỀ XUẤT (mặc định TẮT): nếu có biến thể đáng đưa vào, công tắc MỞ RỘNG `TN_NEN`/`LightingGoboLayer` (gobo `bong_la`), không dựng cơ chế thứ hai.
Commit chỉ file của task này.

## 6. Ngoài phạm vi (chủ kênh chưa quyết, KHÔNG làm ở đây)
Nền tối quanh tờ giấy, mép xé, chữ kiểu máy đánh chữ, cây mờ phía trước (độ sâu trường ảnh). Cảnh báo: phần lớn cảm giác "thật" của tham chiếu có thể đến từ độ tương phản giữa tờ giấy sáng và nền tối quanh nó — khung ta phủ kín giấy nên không có thứ này. Nếu TQ10c vẫn chưa "thật", nền tối quanh tờ giấy là yếu tố đáng thử kế tiếp.
