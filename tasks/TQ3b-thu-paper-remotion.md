# TQ3b — Thử `paper()` của Remotion để làm tấm nền giấy (THỬ NGHIỆM, không đổi mặc định)

Agent A (Gemini) làm. Điều phối: Claude. Ngày 20/11.

## Vì sao
Tấm giấy GPT vòng 2 bị chủ kênh nhận xét "nhìn ra tường". Remotion 4.0.542 (đang dùng) có sẵn `paper()` trong `@remotion/effects` (`import {paper} from '@remotion/effects/paper'`): sinh giấy bằng code (hạt, sợi, nhàu, nếp gấp, đốm), chạy trên `<Solid>`, `<HtmlInCanvas>`, `<Video>`, `<CanvasImage>`, WebGL2 (WebGPU từ 4.0.540). Nếu dùng được thì nền do code tự sinh, hết lo nhãn AI.

Tùy chọn (mặc định): amount 1, colorFront '#9fadbc', colorBack '#ffffff', contrast 0.3, roughness 0.4, fiber 0.3, fiberSize 0.2, crumples 0.3, crumpleSize 0.35, folds 0.65, foldCount 5, drops 0.2, fade 0, seed 6, scale 0.6.

## Phạm vi — CHỈ THỬ, KHÔNG gắn vào engine
Theo AGENTS.md: không thêm cơ chế mới vào đường render mặc định. Việc này chỉ sinh ảnh thử và ĐO.

### 1. Kiểm tra chạy được
- Dựng một composition thử riêng (không nằm trong đường xuất video thật), 1080×1920, `<Solid color="#F1EAE0">` (màu MINIMAL_LIGHT) + `effects={[paper({...})]}`.
- Render 1 khung (`remotion still`) trong môi trường render của dự án (headless). Báo rõ: có chạy được không, cần cờ `--gl` nào (angle/swangle/…), mất bao lâu, có lỗi WebGL/WebGPU không.
- Nếu KHÔNG chạy được ở render headless: dừng, ghi lý do trong REPORT, KHÔNG cố vá bằng cách sửa engine.

### 2. Sinh 6 tấm thử (nướng ra PNG, không dùng hiệu ứng lúc render video)
Lưu vào `public/nen-giay/paper-remotion/`, tên `p1.png … p6.png`, kèm `thong-so.md` ghi đúng bộ tham số từng tấm. Hướng dẫn tham số (theo nghiên cứu giấy thật: sợi + loang theo cụm + gợn rộng, KHÔNG hạt cát đều):
- `roughness` THẤP (0.05–0.15) — nó là nhiễu pixel mịn, chính thứ làm ra "tường".
- `fiber` 0.35–0.6 với `fiberSize` nhỏ-vừa để thấy sợi.
- `fade` 0.4–0.8 để chi tiết không đều khắp khung; `folds` 0.2–0.5, `foldCount` 1–3 (nếp gấp mờ), `crumples` 0.1–0.25, `drops` 0.1–0.3.
- `colorFront`/`colorBack` đặt gần màu kem trà (không để mặc định xanh xám/trắng), `contrast` 0.15–0.35 để không bẩn.
- Mỗi tấm đổi `seed` khác nhau; p1–p3 ba kiểu (sợi / loang / nếp), p4–p6 biến thể mạnh hơn.
- Đưa về tông kem: trung bình RGB gần (240,233,223), không lệch >3 mỗi kênh. Nếu `paper()` làm lệch màu thì chỉnh lại màu nền Solid rồi đo lại.

### 3. Đo + so sánh
- Với mỗi tấm: trung bình RGB, std toàn khung, std tần số cao (Gaussian 6 px), độ lệch tâm/góc. Báo bảng.
- Ảnh so sánh `qa-artifacts-ci/TQ3b-so-sanh.png`: p1–p6 cạnh tấm GPT `public/nen-giay/tam-giay-A.png` (đang bị chê giống tường) + một vùng cắt 100% 400×400 của mỗi tấm.
- Đặt tấm tốt nhất dưới chữ giả (serif, như `bang-mau-dich-2.png`) để xem chữ có đọc rõ.

### 4. Không làm
- Không sửa `MinimalistBackground.tsx`, không thêm env mới, không đụng đường xuất video (việc đó là TQ3 sau khi chọn được tấm).
- Không đặt chữ lên lớp GPU (bài học TF4c). Tấm chỉ được dùng như ẢNH TĨNH nướng sẵn, không chạy `paper()` lúc render video.
- Không tải ảnh ngoài.

## Báo cáo (REPORT)
Ghi vào `tasks/REPORT-TQ3b.md`: có chạy headless không và cờ cần; bảng đo 6 tấm; tấm nào ra "giấy" theo mắt Gemini (chỉ ý kiến, chủ kênh mới quyết); khuyến nghị chọn 2 tấm đưa vào TQ3. Commit chỉ file của task này. Xong thì báo "done".
