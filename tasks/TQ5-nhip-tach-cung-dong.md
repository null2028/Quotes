# TQ5 — Rà soát NHỊP HIỆN CHỮ (CHỈ PHÂN TÍCH, CHƯA SỬA ENGINE)

Agent A (Gemini) làm. Điều phối: Claude. 21/11. (Thay thế bản TQ5 sáng 21/11 vốn là vá riêng một kiểu câu; chủ kênh bác: không sửa theo từng trường hợp.)

## Vì sao
Chén 22 "Nhà em… / còn tuyển phò mã không?": khoảng từ "Nhà em…" đến mảnh sau là 1.95s, chủ kênh xem thật thấy người đọc bị chờ. Chủ kênh muốn nó chỉ là "ngập ngừng một chút rồi hiện" (thử 1.4s vẫn thấy dài). Nguyên tắc chủ kênh đặt ra: KHÔNG sửa từng trường hợp; nếu chạm vào cách tính chung thì phải nghĩ kỹ.

Nguyên nhân đã biết (`src/engine/timelineSync.ts`, `computeElasticBeatScheduleSec`): `dt = tAnchorSec + syllables*tauSylSec`, rồi CỘNG `tPausePunctSec` (nhịp kết bằng . ! ? … : ;), rồi CỘNG `tPrePivotSec` (nhịp sau chứa pivot), sàn `tFadeSec+0.15`, rồi co theo `spanScale` nếu vượt trần. Các khoảng nghỉ tính cộng dồn và phần đệm cố định lớn so với thời gian đọc của nhịp ngắn. Chưa biết chuyện này lan tới những Chén nào, đó là việc của vòng này.

## Việc làm (KHÔNG sửa `src/`, KHÔNG sửa `data/cups/*.json`, KHÔNG dựng lại video)
1. Viết script phân tích dùng một lần (đặt `scripts/tq5-nhip-audit.ts`, không import ngược vào engine, có thể xoá sau). Với MỖI Chén trong `data/cups/*.json` (kể cả 7 Chén cũ legacy, đánh dấu riêng), với MỖI ranh giới giữa hai nhịp liên tiếp, in: Chén, loại ranh giới (xuống dòng thật / mảnh tách " / " cùng dòng), nhịp trước kết bằng dấu ngắt mạnh hay không, nhịp sau chứa pivot hay không, số âm tiết nhịp trước, các thành phần của `dt` (anchor, âm tiết, punct, prePivot, sàn), `spanScale` đã áp, KHOẢNG CÁCH THỰC (hiện nhịp sau − hiện nhịp trước, giây) và "thời gian chết" = khoảng cách thực − thời gian gõ/hiện nhịp trước (`endTypingFrame` − `startFrame`).
2. Tóm tắt theo loại ranh giới: số lượng, trung vị/độ phân tán của thời gian chết. Chỉ ra loại ranh giới nào có thời gian chết > 0.6s và ở bao nhiêu Chén (đếm cả Chén đã đăng, vì đó là bằng chứng cho quy luật chung).
3. Thử 3 ứng viên quy tắc CHUNG (tính trong script, không đưa vào engine), và với mỗi ứng viên báo ảnh hưởng lên toàn bộ Chén (số Chén đổi, đổi bao nhiêu giây ở từng ranh giới, tổng thời lượng mới, pivotFrame mới, Chén nào chạm trần 24s hoặc bị co `spanScale`):
   - A: một ranh giới chỉ chịu MỘT khoảng nghỉ: `max(punct, prePivot)` thay vì tổng, áp mọi nơi.
   - B: chỉ tính `tAnchorSec` khi XUỐNG DÒNG thật; mảnh tách cùng dòng bỏ hoặc giảm mạnh phần neo.
   - C: A + B.
   Với mỗi ứng viên báo riêng Chén 22 (khoảng "Nhà em…" → mảnh sau). Các Chén đã đăng lên kênh (trong đó 7 Chén cũ legacy) KHÔNG cần bảo toàn hay báo ảnh hưởng: chủ kênh xác nhận chúng đã lên kênh, sẽ không dựng lại; vẫn đưa vào bảng số liệu ở bước 1–2 chỉ như dữ liệu để thấy quy luật chung. Bảng ảnh hưởng của ứng viên chỉ cần cho các Chén CHƯA đăng (còn ở trạng thái Nháp / Đã xuất / Chờ đăng trong Tủ Chén hoặc `data/cups`, không phải "Đã đăng"); nếu không xác định được Chén nào đã đăng thì liệt kê tất cả và để chủ kênh đánh dấu.
4. Nhận xét ngắn của Gemini: ứng viên nào đơn giản và đúng nguyên lý nhất ("người đọc dừng một lần tại một ranh giới"), rủi ro ở đâu. Chỉ là ý kiến; điều phối + chủ kênh quyết.

## Không làm
Không sửa engine, hồ sơ nhịp, data, không thêm biến môi trường, không render. Không gom `data/`, `.agents/`, `docs/TON-DONG.md`, `_to_delete/` vào commit.

## Báo cáo
`tasks/REPORT-TQ5-nhip.md`: bảng tóm tắt + bảng ảnh hưởng 3 ứng viên + (đính kèm CSV đầy đủ nếu dài, `tasks/TQ5-nhip-audit.csv`). Commit chỉ các file này và script. Xong thì báo "done".
