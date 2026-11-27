# TQ18 — Nét mực "như người viết/in thật": đổi hình dạng mép, KHÔNG làm nhạt (`TN_MUC=mep`), mặc định TẮT

Đọc trước: AGENTS.md, BAN-DO-HE-THONG (dòng 29), phần TQ16 trong tasks/REPORT-TF.md, ảnh `docs/tham-chieu/nen-giay/IMG_7028.png` (phóng chữ "Giữa nhân gian lặng gió").

## Vì sao làm
TQ16 (`TN_MUC=nhe|vua`) chỉ làm chữ **nhạt đi** theo thớ giấy. Chủ kênh thấy "nhạt chứ không phải mực thấm giấy". Mực thật không nhạt: nó vẫn đen đặc, chỉ **hình dạng** đổi. Đây là thử nghiệm lần thứ ba về mực; nếu vẫn chưa ra cảm giác thì DỪNG, không thêm luật.

## Chữ trong ảnh tham chiếu có gì (đây là thứ phải tái tạo)
1. **Mép nét lởm chởm theo sợi giấy**: bờ nét không phải đường cong mịn; chỗ nhú, chỗ lõm vài phần pixel theo thớ.
2. **Độ đậm không đều trong một nét**: chỗ đọng mực đậm hơn, chỗ khác thưa hơn, nhưng vẫn là mực đặc.
3. **Lỗ li ti / chấm hở bên trong nét** nơi hạt giấy nổi, mực không phủ tới (rõ nhất ở nét ngang to).
4. **Màu mực ngả nâu đen** hoà vào tông giấy, không đen thuần.

## Làm gì (thêm giá trị `mep` vào `TN_MUC`, dùng lại mặt nạ thớ giấy từ TQ16, KHÔNG dựng cơ chế thứ hai)
- Cách thực hiện do Gemini chọn (gợi ý: lệch bờ nét ≤ ~0.8px bằng bản đồ thớ của chính tấm đang dùng, vd `feDisplacementMap`/`feImage` hoặc mặt nạ ngưỡng; lỗ li ti = ngưỡng cao từ `chi_tiet`, phủ ~2–4% diện tích nét; màu mực ngả nâu đen). Ràng buộc:
  - **Không làm nhạt**: độ đậm lõi nét (vùng trong thân chữ) chênh ≤ 3 mức xám so với `TN_MUC=off`. Đo và ghi số (TQ16 sai ở đây).
  - Hạt hạ tầng **tĩnh** theo tấm, lật gương cùng `paperFlipX`, KHÔNG nhấp nháy giữa các khung, không `willChange`/GPU layer gây rung 15Hz (xem TF4c-chu-rung).
  - Chữ vẫn đọc rõ ở cỡ 38–42px sau nén TikTok ~2.5 Mbps (dấu thanh, chấm không bị mất). Nếu lỗ li ti làm mất dấu thì giảm mật độ.
  - Chỉ áp cho lớp chữ quote; header "TRÀ NGUỘI" áp cùng cách hoặc bỏ, ghi rõ chọn gì.
  - Chỉ có tác dụng khi nền là `ts`; ô "Thử nền giấy" thêm lựa chọn "Mép mực" cạnh Tắt/Nhẹ/Vừa; hậu tố `-mmep`; cập nhật BAN-DO + "Thay đổi hành vi": **mặc định TẮT**.

## Bằng chứng cần có (REPORT-TF.md)
- Bit-exact mặc định: Chén 32 f=600, sha256 + diffPx = 0; và `TN_MUC=nhe|vua` y như TQ16 (không đổi).
- **Ảnh so sánh quyết định**: cùng cỡ phóng 3× vùng chữ, 4 ô cạnh nhau: (a) ảnh tham chiếu IMG_7028 (dòng "Giữa nhân gian lặng gió"), (b) `off`, (c) `vua` TQ16, (d) `mep`; trên tấm `g5` và `h1`. Ghi số độ đậm lõi nét của (b)(c)(d).
- Đo rung L1 3 giây ở `mep`, σ ≤ 0.02px.
- 1 MP4 Chén 32 `ts:g5` + `mep`, nén TikTok ~2.5 Mbps, lưu 1 khung giữa pivot để chủ kênh xem trên điện thoại.
- `typecheck`, `ui:build`, `qa:ci` xanh; unit test nhỏ cho `TN_MUC=mep` (giá trị lạ → `off`).

## ĐỀ XUẤT (không làm, mặc định TẮT)
Mực đọng ở đầu/cuối nét; nét hơi nghiêng ngẫu nhiên từng chữ (cảm giác viết tay); phông viết tay thật; mép mực lem theo chuyển động.

## Không làm
Không đổi mặc định, không đổi `TN_MUC=nhe|vua`, không đổi sân khấu/tấm nền/họ chữ/co chữ, không thêm trường vào cup JSON. Commit chỉ file của task này (đừng đụng `.agents/`, `data/`, `docs/DE-XUAT.md`, `public/nen-giay/ghi-chu-thiet-ke.md`, `tam-giay-*.png`).
