# TQ10 — Nền giấy: thử CHẤT LIỆU và ÁNH SÁNG theo ảnh tham chiếu (chỉ làm trong phòng thử, KHÔNG đổi luồng xuất)

Agent A (Gemini) làm. Điều phối: Claude. 26/11.

## Vì sao
Chủ kênh thấy một bài đăng TikTok (tờ giấy kem rách mép, kẹp đồng, đặt trên nền nâu tối có vân, dải sáng chéo mềm với bóng lá mờ, tán lá mờ phía trước góc dưới) và muốn nghiên cứu, thử nghiệm đúng hai thứ: **chất liệu giấy** và **ánh sáng**. Hiện nền giấy mặc định là "giấy nhẹ" (TQ6: tấm `p5` nhân 0.6 chỉ cho `MINIMAL_LIGHT`). Mục tiêu task: xem đã có gì, thử vài biến thể bằng cơ chế sẵn có, rồi để chủ kênh chọn bằng mắt. KHÔNG tự đổi mặc định.

## Ảnh tham chiếu (mô tả bằng chữ; ảnh là bài của người khác, chỉ lấy không khí, không chép)
Nếu chủ kênh đặt ảnh ở `docs/tham-chieu/nen-giay/` (để NGOÀI git, đừng commit) thì mở xem; nếu không có, dùng mô tả:
1. **Chất liệu:** giấy kem trung tính (không ngả cam), giấy bông dày, sợi giấy và hạt nhám nhìn thấy rõ vì ánh sáng chéo làm hạt nổi lên (relief), vài vết loang nhẹ. Mép rách răng cưa, nền sau là bề mặt nâu tối có vân. Không có nếp gấp mạnh.
2. **Ánh sáng:** dải sáng chéo mềm từ trên trái xuống, trong dải có bóng lá mờ viền mềm (hình lá thật, không phải đốm tròn), vùng bóng hơi ngả nâu-lạnh, vùng sáng kem-trắng. Độ tương phản vừa phải, chữ vẫn đọc rõ. Có thêm vignette nhẹ ở góc.
3. Tông tổng thể: kem trung tính, KHÔNG hổ phách. Lý do: vật đỏ Chu Sa duy nhất phải còn đọc rõ trên nền.
(Các ảnh khác chủ kênh gửi cùng đợt ngả hổ phách mạnh và có bóng đè lên chữ; chỉ là tham khảo, không phải đích.)

## Đã có sẵn trong repo (tra BAN-DO-HE-THONG trước, luật 1: mở rộng, không dựng cơ chế thứ hai)
- Chất liệu: 6 tấm nướng sẵn `public/nen-giay/paper-remotion/p1..p6.png` từ `@remotion/effects/paper`, thông số trong `thong-so.md`, phòng thử `scripts/tq3b-paper-lab.tsx`. Lớp giấy trong `src/components/MinimalistBackground.tsx` (`isPaperMode`: tấm giấy nhân `multiply` × `0.58×paperStrength` + ánh sáng chéo tĩnh + vignette).
- Ánh sáng: 4 gobo trôi chậm đã có (`FOLIAGE_DAPPLE`, `WINDOW_SLATS`, `WARM_LANTERN`, `PORCH_MIST` trong `LightingGoboLayer`), khép vòng lặp theo chu kỳ nguyên; mặc định `NONE` (TF5); bật qua `anh_sang` của Gói Chén. `FOLIAGE_DAPPLE` hiện chỉ là vài gradient tròn, chưa có hình lá thật.

## Việc làm (chỉ ở `scripts/` và `qa-artifacts-ci/`, KHÔNG sửa `src/`, `server/`, `data/`)
1. **Báo trạng thái hiện tại (đo, không sửa):** ghi vào báo cáo: mặc định nền giấy hiện tại cho từng chủ đề (nhẹ/tối), gobo nào Chén nào đang dùng (nếu có), và hai điều đúng/sai sau: (a) `FOLIAGE_DAPPLE` có phải chỉ gradient tròn; (b) lớp ánh sáng chéo tĩnh của chế độ giấy có trôi theo thời gian không.
2. **Phòng thử mới** `scripts/tq10-paper-lab.tsx` (kế thừa cách làm `tq3b-paper-lab.tsx`), dựng khung 1080×1920 của Chén 23 (khung cuối, có chữ + vật đỏ) với các biến thể. Bản đối chứng **A** = nền giấy nhẹ mặc định hiện tại. Mỗi biến thể lưu thông số JSON cạnh ảnh.
3. **Chất liệu (3 biến thể, chỉ đổi tham số `paper()`/độ mạnh):**
   - **M1:** hạt nhám nhìn rõ hơn dưới ánh sáng chéo (tăng `roughness`/`contrast`, giảm nếp gấp), giữ kem trung tính.
   - **M2:** sợi thủ công rõ hơn (tăng `fiber`, `fiberSize` vừa), vết loang nhẹ.
   - **M3:** M1 + vignette và gradient chéo mạnh hơn bản hiện tại (chỉ ở lab).
4. **Ánh sáng (3 biến thể, dùng gobo sẵn có + 1 nguyên mẫu lab):**
   - **L1:** `WINDOW_SLATS` trên nền A.
   - **L2:** `FOLIAGE_DAPPLE` trên nền A.
   - **L3 (nguyên mẫu, chỉ trong lab):** bóng lá THẬT: vài hình lá (đường SVG) mờ viền mềm bằng `feGaussianBlur`, đổ chéo, trôi rất chậm và KHÉP VÒNG LẶP theo cùng cách tính chu kỳ nguyên `K` như `LightingGoboLayer` (khung đầu = khung cuối). Cường độ thấp, mạnh ở nửa dưới, mờ dần lên vùng sân khấu phía trên (vùng đó là chỗ tự do cho hình, không đặt chi tiết giấy). Giữ nguyên tông trung tính: chỉ đổi độ sáng, không thêm hổ phách.
5. **Một bản kết hợp** (chất liệu tốt nhất do bạn đề xuất + L3) làm **C1**, để chủ kênh thấy hiệu quả khi ghép.
6. **Đo (báo số, không đặt ngưỡng chặn):** với A và từng biến thể:
   - Độ tương phản chữ/giấy: tỷ lệ tương phản nhỏ nhất giữa màu chữ thân và điểm giấy tối nhất trong vùng chữ (kèm giá trị ở vùng sáng nhất).
   - Vật đỏ: khoảng cách màu (ΔE, nêu công thức dùng) giữa đỏ Chu Sa và giấy ở quanh vật đỏ, so với A.
   - Nén TikTok: mã hoá khung đó thành 2 giây H.264 theo hồ sơ `base` (CRF theo AGENTS.md), tách khung và so với bản gốc: ghi số mức sáng khác nhau dọc 1 đường gradient (đo sọc bậc), kèm ảnh cắt phóng 3× vùng gradient và vùng chữ.
7. **Tấm so sánh** `qa-artifacts-ci/TQ10-tam-so-sanh.png`: A, M1, M2, M3, L1, L2, L3, C1 cạnh nhau (có nhãn), mỗi ô là khung đầy đủ thu nhỏ; kèm `qa-artifacts-ci/TQ10-cat-phong/` chứa ảnh cắt phóng 3× vùng chữ + vùng sáng-tối của từng biến thể. Chủ kênh sẽ chọn bằng mắt (thường đăng thử riêng tư lên TikTok như các vòng trước).

## Ràng buộc
- KHÔNG sửa luồng xuất, mặc định, `src/`, `data/`. Cho phép thêm file mới trong `scripts/` và `qa-artifacts-ci/`; ảnh nặng thì giữ trong `qa-artifacts-ci/` (đã dùng cho các vòng trước).
- Không dùng ảnh GPT/AI sinh ra bên trong video; mọi thứ tạo bằng code Remotion/SVG (tránh nhãn AI, đã chốt từ 20/11).
- Không thêm công tắc môi trường mới ở vòng này. Công tắc `TN_NEN`-kiểu chỉ thêm ở task sau (TQ11) khi chủ kênh đã chọn bản.
- Không gom `data/`, `.agents/`, `docs/TON-DONG.md`, `docs/DE-XUAT.md`, `docs/thiet-ke/`, `_tmp_review/`, `_to_delete/` vào commit.
- `npm run typecheck` xanh. `qa:ci` chỉ cần chạy lại để xác nhận không đổi gì.

## Tiêu chí ĐẠT
- [ ] Báo cáo trạng thái hiện tại (mục 1) có trả lời (a) và (b).
- [ ] 8 ảnh biến thể + JSON thông số + tấm so sánh + ảnh cắt phóng đủ.
- [ ] Bảng số đo (tương phản chữ, ΔE vật đỏ, sọc bậc sau nén) cho cả A và 7 biến thể.
- [ ] L3 khép vòng lặp: SHA-256 khung đầu = khung cuối (hoặc khác 0 px đúng bằng của A), nêu cách kiểm.
- [ ] Bằng chứng luồng xuất không đổi: 3 khung mẫu Chén 23 (180/640/cuối) SHA-256 trùng với trước task, `git diff --stat` không có file trong `src/` hay `server/`.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TQ10": trạng thái hiện tại, bảng biến thể (tham số chính), bảng số đo, đường dẫn ảnh, và mục ĐỀ XUẤT (mặc định TẮT). Commit CHỈ file của task. Xong thì báo "done" kèm đường dẫn ảnh thật.
