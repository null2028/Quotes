# TQ47 — Thử render Chén 21 trên 2 nền riêng (A-nhẹ, B-mạnh) để phân tích

Task THỬ NGHIỆM, KHÔNG sửa code, KHÔNG đổi hành vi. Mục đích: có ảnh và số đo thật để chủ kênh và điều phối phân tích, rồi mới quyết có chỉnh nền/luật gì không.

## Bối cảnh
Hai ảnh nền do GPT chỉnh (2160×3840), nạp qua TQ46 (`ts:rieng:<id>`):
- **B-mạnh**: đã có trong kho: `public/nen-giay/nen-rieng/b-manh.png` (id `b-manh`, textureValue `ts:rieng:b-manh`). Trong kho còn `b-manh-2.png` là BẢN TRÙNG (cùng md5) do nạp hai lần: KHÔNG dùng, KHÔNG xoá.
- **A-nhẹ**: CHƯA có trong kho (chủ kênh đã nạp B hai lần). Nguồn: `docs/tham-chieu/nen-giay/gui-gpt/vong-5/ra/A-nhe.png`. Nạp vào kho bằng chính đường của TQ46 (`POST /api/nen-rieng`, tên `A-nhe`, id dự kiến `a-nhe`), không chép tay vào thư mục. Nếu API từ chối, in nguyên văn lỗi và dừng ở phần A, vẫn làm phần B.

## Chén thử: Chén 21 (`quote-021`, "Câu dặn")
Chọn vì câu dài 4 dòng (kiểm khối chữ `TN_KHOI=co`) và cảnh `SCRIPT_CAU_DAN_CAU_MUC_MAT_TROI_DO` có vật đỏ lớn ở sân khấu (kiểm đỏ trên nền). Chén 21 đã xuất; **tuyệt đối KHÔNG ghi đè** `output/quote-021/`, `videos/`, `videos/bia/`, `metadata.json` của nó, không cập nhật Airtable, không đổi `data/cups/quote-021.json`. Mọi đầu ra thử ghi vào `qa-artifacts-ci/TQ47-nen-rieng/` (tạo mới). Dùng lại đúng cách TQ46 đã render thử `quote-010` mà không đụng bản thật (nếu cần, mô tả cách làm trong báo cáo).

## Làm gì (ba cấu hình, mọi thứ khác GIỐNG HỆT nhau: cùng seed `quote-021`, cùng `TN_KHOI` mặc định, mực `off`, font/cỡ chữ mặc định)
1. **Nền nền-tảng (đối chứng)**: nền mà Chén 21 đang dùng hiện nay (`ts` xoay vòng theo `jobId`). Ghi rõ tấm nào và `flipX`.
2. **A**: `paperOverride.texture = ts:rieng:a-nhe`.
3. **B**: `paperOverride.texture = ts:rieng:b-manh`.

Cho MỖI cấu hình:
- Render **MP4 đầy đủ** theo hồ sơ xuất chuẩn `base` (như xuất thật). Ghi kích thước file (MB), bitrate trung bình, thời gian render.
- Chụp khung bằng cùng đường render (Remotion) tại 4 mốc: **(a)** khi đã hiện đủ header, trước dòng chữ đầu (khoảng `t=1.0s`); **(b)** ngay khi vật đỏ hiện rõ nhất (khung quanh `pivot`); **(c)** khi hiện đủ chữ (khung cuối trước fade-out); **(d)** khung cuối. Lưu PNG 1080×1920.
- **Bìa tự xuất** (TQ41, kiểu `nhan`) cho cấu hình đó ra thư mục thử (KHÔNG vào `videos/bia/`), ghi `coverContrastRatio`/cảnh báo nếu có.

## Số đo (đo trên khung (c) và (b) đã render, bằng hàm tương phản sẵn có, không viết bản thứ hai)
Với mỗi cấu hình, bảng:
- Tương phản **thực** giữa mực chữ (nét chữ quote, đo trên pixel chữ) và nền ngay quanh chữ: p1 và trung vị, theo 3 vùng: header (`x132–948 y268–320`), sân khấu (`x132–948 y342–832`), khối chữ (`x80–880 y862–1538`).
- Tương phản của **chữ phụ** ("CHÉN 21" ở header và "• TRÀ NGUỘI") với nền quanh chúng.
- Tương phản của **vật đỏ chính** (mặt trời đỏ) với nền ngay quanh nó, và vùng nền tối nhất chạm tới vật đỏ.
- Vị trí khối chữ thực đo: mép trái/phải chữ và `W_khoi` (xác nhận `TN_KHOI=co` hoạt động y như trước trên nền mới; mép phải ≤ 880).
- **Mép giấy răng cưa**: có chỗ nào chữ hay vật chạm/đè mép giấy hoặc vùng gỗ tối không (khối chữ trái `x=80` so với mép giấy trái `x≈22–58`): liệt kê khoảng cách nhỏ nhất.

## Bằng chứng cần nộp (đưa vào `qa-artifacts-ci/TQ47-nen-rieng/`, báo cáo chỉ link và bảng số, ≤ 10 dòng chữ)
- 3 MP4 và các PNG khung (a)(b)(c)(d) + bìa cho mỗi cấu hình.
- **Ảnh ghép đối chiếu** 3 cột (đối chứng | A | B) cho từng mốc (b) và (c), kèm **crop 100%** ba vùng: header ("CHÉN 21" + tiêu đề), vật đỏ, và dòng chữ cuối cùng cộng "• TRÀ NGUỘI".
- Bảng số đo trên (3 cấu hình × các chỉ số) dạng markdown trong `qa-artifacts-ci/TQ47-nen-rieng/so-do.md`.
- Bảng kích thước và bitrate MP4 của ba cấu hình, so với MP4 Chén 21 đã xuất (`output/quote-021/Chén 21 - Câu dặn.mp4`).
- Nếu có chỗ thấy vỡ hình rõ (chữ đè mép giấy, vật đỏ chìm, header không đọc được, nhấp nháy/rung mép giấy qua các khung liên tiếp), chụp và ghi vị trí, KHÔNG tự sửa.

## Không làm
Không sửa code, nền, bảng màu, luật, hay file thuộc Chén thật. Không thêm tấm vào kho ngoài `a-nhe`. Không nạp lại B. Không commit ảnh/video. Điều muốn đổi ghi vào mục **ĐỀ XUẤT** (mặc định TẮT).

## Báo cáo
Thêm một mục `## TQ47` ngắn vào `tasks/REPORT-TF.md` (≤ 10 dòng): đã làm gì, đường dẫn bằng chứng, bảng số tóm tắt, vấn đề thấy được, ĐỀ XUẤT. Commit CHỈ `tasks/REPORT-TF.md`. Quá 30 phút thì dừng, báo đang ở đâu.
