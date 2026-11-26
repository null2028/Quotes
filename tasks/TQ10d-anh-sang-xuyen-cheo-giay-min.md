# TQ10d — Ánh sáng xuyên chéo tự nhiên (KHÔNG bóng lá) + giấy MỊN (phòng thử, KHÔNG đổi mặc định)

## Quyết định của chủ kênh sau TQ10c (26/11)
- BỎ bóng cành lá. Chỉ cần ánh sáng xuyên chéo tự nhiên.
- Giấy ở S1–S5 (TQ10c) "sần sợ": soi 3× thấy các nốt gồ đều, kiểu da/vữa. Cần giấy MỊN, mềm, sợi bông không đều.
Bài học: TQ10c khớp số đo (std hạt 10.9, trung vị 189) nhưng hình sai kiểu hạt. LẦN NÀY SỐ ĐO CHỈ ĐỂ GHI NHẬN, KHÔNG PHẢI MỤC TIÊU. Mắt quyết.

## Giữ nguyên từ TQ10c
- Toàn bộ mục "Hai khung khác nhau" và "BỐ CỤC ÁNH SÁNG THEO VÙNG" của `tasks/TQ10c-anh-sang-manh-bong-canh-qua-chu.md` + sơ đồ `docs/tham-chieu/nen-giay/TQ10c-so-do-bo-cuc-anh-sang.png`: nguồn sáng trên-phải, `t = 0.82·x + 0.57·y`, vệt chạy ≈55° xuống dưới-trái, hành lang sáng `t∈[480,1000]` cho sân khấu, vệt chính qua khối quote, không tối lớp sân khấu, header ≤10%.
- Nhưng các vệt B0/B1/B2 giờ là **dải sáng-tối mềm tự nhiên**, KHÔNG có hình lá/cành.

## Việc cần làm (CHỈ phòng thử; mở rộng `scripts/tq10-paper-lab.tsx`/`tq10-variants.ts`/`tq10b-run-lab.mjs`; Chén 23, f=810 và khung ảnh bìa)

### A. Giấy mịn (3 kiểu hạt để so, chọn bằng mắt)
- **G1**: sợi bông mịn không đều, không relief (kiểu M2 của TQ10: sợi + loang nhẹ), biên độ nhỏ.
- **G2**: relief rất nhẹ (`feDiffuseLighting`, `surfaceScale` ≈ 0.4–0.6, tần số cao hơn R1 của TQ10b để thớ mịn hơn, tránh nốt gồ to).
- **G3**: G2 + sợi bông G1 (sợi nằm trên relief nhẹ).
Quy tắc nhìn: soi 3× không được thấy "nốt vỏ cam" lặp đều; hạt phải nhìn ra sợi/loang, không nhìn ra đường vân dập. Biên độ hạt ƯU TIÊN NHẸ HƠN TQ10c (không cần std ≈ 10.9).
- Màu nền: vùng sáng ≈ (224,210,192), kem trắng ấm (không nâu vàng như (213,198,177) của TQ10c). Vignette 6–10%.

### B. Ánh sáng xuyên chéo tự nhiên (3 kiểu)
- **La**: 3 dải B0/B1/B2 như TQ10c (B1 đậm nhất ≈ −20% sáng sRGB, B0 ≈ −8%, B2 ≈ −12%) nhưng mép MỀM 80–140px, thành dải sáng-tối mượt như nắng qua cửa sổ/rèm thưa; không hình lá.
- **Lb**: như La nhưng mép mềm hơn nữa (≈140–200px), ít tương phản hơn (B1 ≈ −14%).
- **Lc**: MỘT dải sáng rộng chéo (như nắng qua một ô cửa) thay vì 3 dải; hành lang sáng cho sân khấu; phần còn lại dịu dần.
- Màu bóng: nâu-trung tính ấm (≈ (178,164,148) khi sáng là (224,210,192)). KHÔNG ngả hồng/tím/ô-liu (S2–S5 TQ10c bị lỗi này ở vùng bóng; kiểm tra lại bằng mắt và ghi số RGB).
- Bóng nhân vào giấy và mực chữ; KHÔNG tối lớp sân khấu (như TQ10c).

### C. Biến thể (≤ 7 gồm đối chứng)
A (đối chứng) · N1 = G1+La · N2 = G2+La · N3 = G3+La · N4 = G3+Lb · N5 = G3+Lc · N6 = N3 + ánh sáng trôi rất nhẹ (vệt dịch ≤ 20px, 1–2 chu kỳ nguyên `K`, khép vòng f0==f929 0 px).

## Ràng buộc (máy chỉ chặn VỠ HÌNH)
- Chữ thường ≥ 4.5:1 ở vùng bóng; chữ đỏ GIỮ `#C8432B`; ΔE vật đỏ vs A trong ±3.
- Header đọc được ở khung ảnh bìa (`recommendedCoverFrame + 18f`).
- Không đổi `src/`, `server/`, `data/`; khung thật Chén 23 bit-exact; typecheck + `qa:ci` trên Mac.
- Sọc bậc H.264: cắt 3× vùng dải sáng mềm, báo `Flat%` (dải mềm rộng dễ banding; nếu banding, thêm nhiễu mịn khử bậc — ghi rõ).
- Ghi rõ biến thể nào chỉ chạy Chromium.

## Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ10d")
1. Tấm so sánh `qa-artifacts-ci/TQ10d-tam-so-sanh.png`: ảnh tham chiếu (cắt vùng giấy) + A + N1..N6, nhãn rõ (hạt G?, sáng L?).
2. Ảnh soi 3× vùng chữ trong sáng và trong bóng của N3, N5 (để xem hạt có còn "sần" không), và vùng dải sáng mềm sau H.264.
3. Số đo (chỉ ghi nhận): trung vị sáng, tỉ lệ bóng/sáng, RGB vùng sáng/bóng, std hạt; CR chữ; ΔE vật đỏ.
4. Dòng "Thay đổi hành vi": Không.
5. ĐỀ XUẤT (mặc định TẮT): nếu chủ kênh duyệt, công tắc MỞ RỘNG `TN_NEN`/`LightingGoboLayer` sẵn có; không dựng cơ chế thứ hai.
Commit chỉ file của task này.

## Ngoài phạm vi
Nền tối quanh tờ giấy, mép xé, chữ máy đánh chữ, cây mờ phía trước. Vẫn chưa thử; chỉ đề cập lại nếu TQ10d chưa đủ "thật".
