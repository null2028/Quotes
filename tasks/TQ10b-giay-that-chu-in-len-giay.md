# TQ10b — Giấy THẬT: ánh sáng "quét" lên bề mặt + chữ như IN lên giấy (phòng thử, KHÔNG đổi mặc định)

## Bối cảnh
TQ10 thử sai trọng tâm: nền giấy là tấm ảnh multiply, ánh sáng là lớp gradient/bóng phủ LÊN trên, chữ là lớp số sắc nét nằm trên cùng. Ba lớp không "biết" nhau nên trông giả.
Ảnh tham chiếu TikTok "#06" (chủ kênh): giấy trông rất thật vì (1) ánh sáng làm lộ địa hình thớ giấy, (2) chữ trông như mực in thấm vào giấy. KHÔNG xét mép xé / hình dạng tờ giấy — chủ kênh đã nói chưa bàn.

## Việc cần làm (CHỈ trong phòng thử, mở rộng `scripts/tq10-paper-lab.tsx` + `scripts/tq10-variants.ts`; Chén 23, khung f=810/930 như TQ10)

### Hướng 1 — Ánh sáng quét địa hình (relief lighting)
Thay vì phủ gradient lên ảnh phẳng, coi thớ giấy là bản đồ độ cao và chiếu sáng nó:
- Dùng SVG `feDiffuseLighting` (+ thử thêm `feSpecularLighting` rất nhẹ) với `feDistantLight` (azimuth/elevation thấp ~25–40° để thớ nổi) lấy độ cao từ `feTurbulence` hoặc kênh xám của `p5`/`p1`/tấm M1/M2; ghép bằng multiply với màu giấy kem.
- Cường độ sáng thay đổi theo vị trí (dải sáng chéo lớn kem-trắng, phía đối diện hơi nâu-lạnh): thớ giấy phải sáng/tối khác nhau theo vùng sáng (chỗ sáng thấy sợi rõ, chỗ tối dịu).
- Bóng lá (nếu thử): đặt như vật cản chặn ánh sáng NGAY TRONG bước chiếu sáng (cùng mask), không phải lớp xám phủ lên. Lá ít, to, mép sắc gần – mờ xa, nằm trong dải sáng. Không đè vùng chữ quá mức.
- Biến thể gợi ý: R1 (relief + dải sáng chéo, không lá), R2 (R1 + bóng lá trong mask sáng), R3 (R1 với elevation thấp hơn, thớ mạnh hơn).

### Hướng 2 — Chữ như mực in lên giấy
- Màu mực không đen thuần (vd `#2A2622`→`#34302B`), `mix-blend-mode: multiply` để thớ giấy xuyên qua chữ.
- Mực không đều: mask nhiễu tần số cao làm 3–8% điểm mực hơi nhạt (thớ rỗ), KHÔNG tạo lỗ trống.
- Mép chữ: blur 0.2–0.4px + displacement cực nhỏ (≤0.5px) theo nhiễu để mép hơi "thấm". Chữ đỏ (vật đỏ ngoài; từ nhấn trong câu) cũng làm tương tự.
- Biến thể: I1 (multiply + màu mực), I2 (I1 + mask mực không đều), I3 (I2 + thấm mép).
- Ghép thử: R1+I2, R2+I2, R1+I3 → tổng ≤ 8 biến thể cả hai hướng (gồm A làm đối chứng).

## Ràng buộc (máy chỉ chặn VỠ HÌNH, còn lại là ghi chú)
- Tương phản chữ ≥ 7:1 (chữ thân và chữ đỏ), đo lại như TQ10.
- Vật đỏ ΔE76 so với A trong ±3.0 (đo như TQ10).
- Không đổi `src/`, `server/`, `data/`; pipeline xuất khung thật của Chén 23 (f=180/640/929) bit-exact như TQ10.
- Nếu có ánh sáng chuyển động: khép vòng lặp (f0 == f929, 0 px), chu kỳ nguyên như `LightingGoboLayer`.
- SVG filter phải render đúng trong đường xuất thật (Remotion/Chromium) — ghi rõ nếu đường preview `resvg` KHÔNG hỗ trợ filter nào, và bản nào chỉ chạy được trong Chromium.
- Kiểm sọc bậc sau H.264 (cắt 3× vùng gradient) như TQ10.
- Chạy `npm run typecheck`, `qa:ci` trên Mac, báo kết quả.

## Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ10b")
1. Tấm so sánh `qa-artifacts-ci/TQ10b-tam-so-sanh.png` (A + các biến thể, 2 hàng, nhãn rõ).
2. Cắt 3× vùng chữ + vùng thớ giấy cho 3 biến thể tốt nhất để nhìn mực/giấy.
3. Số đo: tương phản, ΔE đỏ, bậc gradient, thời gian render 1 khung/biến thể.
4. Biến thể nào không chạy trong `resvg`/preview, chỉ chạy Chromium.
5. Dòng "Thay đổi hành vi": **Không** (chỉ phòng thử).
6. ĐỀ XUẤT (mặc định TẮT, không tự làm): nếu có biến thể đáng đưa vào bản dựng thật, đề xuất công tắc bằng cách MỞ RỘNG `TN_NEN` / lớp giấy trong `MinimalistBackground.tsx`, không dựng cơ chế thứ hai.
Commit chỉ file của task này.
