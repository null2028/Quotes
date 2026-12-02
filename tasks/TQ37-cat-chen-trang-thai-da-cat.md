# TQ37 — Trạng thái "Đã cất" cho Chén (kể cả Chén nháp)

## Vì sao
Chủ kênh (2/12): Studio chỉ có 2 chỗ cho Chén: "Đang làm" (chưa xuất) và "Đã xuất" (completed/published). Chén không muốn thấy nữa (nháp, thử, bỏ dở) phải xoá file. Chén 32 từng tự hiện lại ở "Đang làm" và chủ kênh không hiểu vì sao; cần cách **cất** Chén mà không xoá dữ liệu.

Mở rộng cơ chế sẵn có (`CupQueueSidebar.tsx` phân tab theo `isCupArchivedBase`; `server/cupStore.ts` lưu `data/cups/quote-XXX.json`). Không đổi `status` (`draft|queued|...|completed`) và `publishTrack`.

## Làm gì
1. **Trường mới trên Chén**: `shelved?: boolean` và `shelvedAt?: string` (ISO), lưu trong `data/cups/quote-XXX.json`. Kiểm `compactCupForStorage` (đã từng làm rơi trường `bgm.track*` ở TQ33) để chắc trường mới **không bị rơi** khi lưu và tải lại.
2. **Sidebar**: nút nhỏ "Cất" trên từng Chén ở cả tab "Đang làm" và "Đã xuất" (mọi trạng thái, gồm nháp/thất bại). Thêm tab/chip **"Đã cất (N)"** (chỉ hiện khi N > 0 hoặc luôn hiện, tuỳ gọn giao diện) liệt kê Chén đã cất, mỗi Chén có nút "Bỏ cất". Chén đã cất **chỉ nằm ở "Đã cất"**, không đếm vào "Đang làm", "Chưa xuất", "Đã xuất", "Sẵn sàng/Đã đăng".
3. **Bỏ cất** trả Chén về đúng chỗ theo `status`/`publishTrack` như trước, không đổi nội dung.
4. Đang mở đúng Chén vừa cất: chuyển sang Chén kế tiếp ở tab hiện tại (hoặc trạng thái rỗng nếu hết).
5. **Chén đã cất bị loại khỏi mọi thao tác hàng loạt và tự động**: chọn hàng loạt, hàng đợi render, đồng bộ/chạy Airtable hàng loạt, "Chén tiếp theo". Không xoá, không đổi file video, không ghi gì lên Airtable khi cất.
6. Không dựng cơ chế thứ hai: đây là cờ hiển thị, không phải kho lưu trữ riêng (khác `data/stage-scripts-archive.json`, vốn dành cho cảnh).

## Tìm nguyên nhân Chén 32 (chỉ báo cáo, không sửa)
`data/cups/quote-032.json` trong `HEAD` (commit "Đồng bộ thay đổi 20/11–01/12") có `status: "draft"`, trong khi lúc trước Chén 32 đã `completed` và có `videoUrl`. Tìm xem đường code nào đưa `status` về `draft` (xuất lại, mở lại, nạp Gói Chén, đồng bộ Airtable/cloud, hay script kiểm thử `tq*-verify.mjs` render lại Chén 32). Báo kết quả vào REPORT-TF.md: đường nào, điều kiện nào, có thể xảy ra lại không. **Chưa sửa gì**; đề xuất sửa (nếu có) ghi vào `docs/DE-XUAT.md`.

## Bằng chứng (REPORT-TF.md)
- Chụp: (a) cất một Chén nháp: biến khỏi "Đang làm", đếm giảm, hiện ở "Đã cất"; (b) cất một Chén `completed`: biến khỏi "Đã xuất"; (c) tải lại trang và khởi động lại server: vẫn đã cất (kèm trích `shelved: true` trong file cup); (d) bỏ cất: về đúng tab cũ; (e) chọn hàng loạt/render hàng đợi không bao gồm Chén đã cất.
- Không có thay đổi nào trong `output/`, video, hay Airtable khi cất/bỏ cất.
- `typecheck`, `ui:build`, `qa:ci` xanh. Thay đổi hành vi: thêm trạng thái hiển thị "Đã cất" cho Chén; cập nhật BAN-DO (mục Studio/hàng đợi Chén).
