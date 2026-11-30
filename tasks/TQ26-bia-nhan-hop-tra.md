# TQ26 — Kiểu bìa "nhãn hộp trà" (mặc định cho Xuất bìa), nền theo đúng nền video, tiêu đề VIẾT HOA

Chủ kênh chốt (30/11): thích hướng "nhãn hộp trà" vì đồng bộ; **tiêu đề viết hoa**; **nền bìa lấy theo nền của chính video, KHÔNG fix cứng một tấm nào**. Mở rộng TQ25 (chế độ bìa sẵn có), không dựng hệ thống thứ hai.

LƯU Ý: ảnh mẫu còn vẽ chấm đỏ cạnh "CHÉN XX" — đã đổi, chấm đỏ nay ở cạnh "TRÀ NGUỘI" (theo mô tả dưới đây, mô tả thắng ảnh).

Mẫu thiết kế (chỉ tham khảo, ghép tay, nền mẫu là g5 nhưng KHÔNG dùng g5 cố định): `qa-artifacts-ci/TQ26-mau/bia-nhan-thong-so.png` (số đo), `bia-nhan-luoi-va-phong-to.png` (lưới 125px), `bia-nhan-chon-nen.png`.

Đọc trước: AGENTS.md, BAN-DO-HE-THONG #20, `src/theme/coverLayout.ts`, `src/components/CoverOverlay.tsx`, `tasks/TQ25-thumb-chen-title-hinh.md`, REPORT TQ25.

## Làm gì
1. **Thêm `coverStyle`** (cup.props, tuỳ chọn): `'nhan'` (mới, MẶC ĐỊNH khi Xuất bìa) | `'lon'` (đúng bố cục TQ25, giữ nguyên bit-exact). Studio: ô chọn "Kiểu bìa" cạnh nút "Xuất bìa". `metadata.json` ghi `coverStyle`. Video không đổi (`coverMode` vẫn mặc định tắt).
2. **Nền**: dựng đúng nền mà video của Chén đó dùng tại khung bìa (cùng tấm giấy `ts:<id>`/p5/cu, cùng lật `paperFlipX`, cùng `paperOverride` nếu có, cùng chủ đề sáng/tối; gobo/bóng nếu video có thì giữ). Không thêm hằng số "tấm giấy chung".
3. **Bố cục `nhan`** (canvas 1080×1920, gom hằng số 1 chỗ trong `coverLayout.ts`):
   - **Khung nhãn**: x 80–1000, y 470–1450 (920×980; tâm y=960 là tâm vùng 3:4). Nét ngoài 3px, nét trong 1px cách 16px vào trong. Màu theo token chữ của chủ đề (sáng: mực nâu `#3C342E`; chủ đề tối lấy token chữ sáng của palette), không tự bịa màu.
   - **Hàng số Chén**: "CHÉN XX" Be Vietnam Pro 600, 52px, giãn chữ 0.18em, căn giữa tuyệt đối, tâm y=566. **KHÔNG có chấm đỏ ở hàng này.**
   - **Cửa sổ hình**: y 640–985, x 120–960, cắt ở mép cửa sổ. Hình cảnh render từ StageScript thật (dùng lại `coverStageOverride`/`estimateStageWorldBBoxAtFrame` của TQ25). **Đường chân nhân vật (Lữ khách) đặt cố định y=960** ở mọi Chén; tỉ lệ phóng `s = min(1.42, 800 / bềRộngNộiDungCảnh)`, căn tâm ngang nội dung vào x=540.
   - **Tiêu đề** = `props.title` **viết hoa** (`toLocaleUpperCase('vi')`), Noto Serif trọng 500 (hoặc font theo `TN_CHU_FONT`, không đổi font của video), giãn chữ 0.04em, màu chữ chủ đề. Bề rộng tối đa 800. Một dòng nếu ở 104px vừa 800: tâm y=1115. Không vừa → 2 dòng cân (cắt ở khoảng trắng gần giữa) cỡ 92px, tâm y=1085 và 1185. Còn tràn → co dần đến sàn 80px. Dưới sàn vẫn tràn → cảnh báo vàng. (Đo trước: ĐIỀU KỲ DIỆU 754px @104 → 1 dòng; KHỎE TƯNG CÔNG VIỆC 1302 @104 → 2 dòng.)
   - **Nét kẻ** y=1300, x 450–630, 2px. **"• TRÀ NGUỘI"** (`props.brandText`) Be Vietnam Pro 500, 28px, giãn chữ 0.36em, tâm y=1355, **kèm chấm đỏ đường kính 12px đặt bên trái chữ, cách 14px** (vật đỏ duy nhất trên bìa; khớp dấu "• TRÀ NGUỘI" trong video). Căn giữa theo cả cụm chấm + chữ.
   - Không có: câu thơ, header cũ, ấn triện.
4. **Máy chỉ chặn vỡ hình** (như TQ25): hình ra ngoài cửa sổ, tiêu đề tràn khung/đè hình, khung ra ngoài vùng an toàn 3:4 (`34..1046 × 240..1680`). **Cảnh báo vàng không chặn**: tương phản chữ/nền < 4.5:1 (đo trên vùng tiêu đề, in số), tiêu đề dưới sàn, `coverFrame ≥ pivotFrame`.
5. BAN-DO #20 + "Thay đổi hành vi": kiểu bìa mặc định đổi sang `nhan`; `lon` giữ để so sánh.

## KHÔNG làm
Không fix một tấm giấy cho mọi bìa; không đổi video; không thêm câu thơ; không đổi font/nhịp/kịch bản; không tạo cảnh mới.

## Bằng chứng (REPORT-TF.md)
- Bit-exact: video Chén 19 và 32 f=600 (`diffPx=0`); `coverStyle='lon'` xuất lại Chén 17 và 32 → sha256 khớp bìa TQ25 hiện có.
- Bìa `nhan` cho tối thiểu 8 Chén đủ loại nền: 15 (giấy cũ xám), 17, 19 (có bóng cửa sổ), 21, 32, một Chén chủ đề tối (`quote-011`) và một WARM_NOIR (`quote-008`), một Chén tiêu đề dài ép 2 dòng ("KHỎE TƯNG CÔNG VIỆC" thử). In bảng: nền thật dùng, cỡ tiêu đề, số dòng, tương phản, cảnh báo.
- Tờ ghép lưới 8 ô cỡ thật 125×167, từng bìa phóng 2–3×, lớp phủ vùng cắt 3:4 và 1:1, lưu `qa-artifacts-ci/TQ26-bia/`.
- Số đo: đường chân nhân vật y=960 ở mọi bìa (±2px), khung đúng x80–1000/y470–1450.
- Thử tiêu đề rất dài → cảnh báo vàng; thử nền tối → chữ đổi sang màu sáng, tương phản in số.
- `typecheck`, `ui:build`, `qa:ci` xanh. Ảnh Studio có ô "Kiểu bìa".
