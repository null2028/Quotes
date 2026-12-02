# TQ44 — Nút "Xuất MP4" đặt DƯỚI khung Preview (không để trên đầu cột)

Sửa lại vị trí của TQ42. Chỉ sửa `studio-ui/src/components/LivePhonePreview.tsx`. KHÔNG đổi chữ nút, logic xuất, hàng đợi, Airtable, bìa tự xuất, tên file.

## Vì sao
Chủ kênh (2/12): nút Xuất MP4 ở trên đầu cột Preview trông kỳ, nên để dưới. Ý "trên khu vực preview" ở TQ42 đã bị hiểu thành đầu cột; mục đích thật là nút dễ thấy, không bị đẩy xuống đáy cột như trước TQ42 (`top=1343`, khuất).

## Làm gì
1. Chuyển cụm nút (`data-testid="render-single-cup-btn"` và phần đi kèm: cảnh báo Lưu trữ + Khôi phục, `cup.errorMessage`, `trackerNote`, dòng tên file mờ `completed-mp4-name`) từ đầu cột xuống **ngay dưới khung điện thoại Preview** (dưới trình phát, dưới thanh `9:16` / công tắc Safe-Zone nếu thanh đó nằm sát khung), và **trên** dòng trạng thái bìa và Caption TikTok.
2. Thứ tự cột Preview từ trên xuống: khung Preview → thanh `9:16`/Safe-Zone → **nút Xuất MP4** (+ cảnh báo/lỗi/tên file) → dòng trạng thái bìa → Caption TikTok → Thử nền giấy → phần còn lại. Nếu thanh `9:16`/Safe-Zone hiện đang nằm trên khung Preview thì giữ nguyên chỗ cũ của nó, chỉ đặt nút ngay sau khung.
3. Giữ nguyên kiểu nút (chữ, màu, icon, `disabled`, tooltip, tiến độ `Đang xuất… 42%`).
4. Ràng buộc hiển thị: nút phải **thấy trọn không cần cuộn** ở `1440×920` và `1280×800`, kể cả khi Thử nền giấy mở. Nếu ở `1280×800` nút bị cắt thì co khoảng cách quanh khung Preview (không thu nhỏ khung Preview, không đổi tỉ lệ 9:16) cho đủ chỗ.
5. Bỏ phần đổi `<aside>` sang `flex-col` nếu TQ42 thêm chỉ để đặt nút lên đầu, chỉ khi nó không còn cần; không đụng bố cục các khối khác.

## Bằng chứng (REPORT-TF.md)
- Ảnh trước/sau ở `1440×920` và `1280×800` (Thử nền giấy đóng và mở), kèm toạ độ `top/bottom` của nút và của Caption, ghi rõ `visibleIn920`/`visibleIn800`.
- Ảnh các trạng thái: bình thường, đang xuất, lỗi, cảnh nằm Lưu trữ, đã xuất (dòng tên file).
- `git diff --stat` chỉ trong `LivePhonePreview.tsx` (cộng báo cáo). `typecheck`, `ui:build`, `qa:ci` xanh. Thay đổi hành vi: chỉ vị trí nút trong giao diện.
