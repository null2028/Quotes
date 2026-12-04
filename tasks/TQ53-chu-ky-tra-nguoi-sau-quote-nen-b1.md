# TQ53 — "• TRÀ NGUỘI" sau quote trên nền `b1`: chấm đỏ trên trục thanh đỏ, chữ thẳng mép chữ thơ

Mở rộng ĐÚNG chỗ vẽ chữ ký kênh sau khối quote hiện có (trong `src/components/AdaptiveTypography.tsx` hoặc nơi đang vẽ "• TRÀ NGUỘI" dưới quote; dòng #19 `BAN-DO-HE-THONG.md`). Không thêm khối thứ hai. **Chỉ áp khi nền là `ts:b1`** (cùng cờ/cách nhận nền như TQ52); mọi nền khác giữ nguyên bit-exact.

## Vì sao
Đo trên Chén 21 nền `b1` (TQ49): thanh đỏ dọc của thơ ở x≈105, chữ thơ bắt đầu x≈127, còn chữ ký có chấm đỏ nhỏ (~6px) ở x≈127 và chữ "TRÀ NGUỘI" lùi vào x≈144: ba mép khác nhau. Header `b1` mới (TQ52) có chấm 9px treo ngoài, chữ thẳng mép. Chủ kênh (4/12) chọn phương án 2 để đồng bộ.

## Tham chiếu (commit cùng task)
`docs/tham-chieu/header-b1/chu-ky-kenh-phuong-an.png`: hàng "2 Như 1 + cùng kiểu chữ header" là đích (dựng tay; hàng "1" chữ mảnh là phương án không chọn).

## Làm gì (khi nền là `ts:b1`)
1. **Chấm đỏ**: đường kính bằng chấm header `b1` (9px), cùng màu; **tâm nằm đúng trục giữa thanh đỏ dọc** của khối thơ (x của thanh đỏ, đi theo vị trí khối do `TN_KHOI=co` tính, không hằng số), căn giữa chiều cao chữ hoa của chữ ký.
2. **Chữ "TRÀ NGUỘI"**: mép trái thẳng **mép trái chữ thơ** (left khối + `railOffsetPx`), không lùi thêm.
3. **Kiểu chữ**: giữ **độ đậm hiện tại** của chữ ký (không đổi sang 300); cỡ, tracking, màu, vị trí dọc, nhịp hiện giữ như hiện nay. Ghi rõ trong báo cáo font/độ đậm/cỡ thực tế.
4. Chữ ký vẫn bám khối thơ: câu dài (khối giãn tới x=80) hay ngắn đều tự đi theo.
5. Cập nhật `docs/BAN-DO-HE-THONG.md` #19 + dòng "Thay đổi hành vi".

## Không làm
Không đổi chữ ký trên nền khác, không đổi thanh đỏ, thơ, header, bìa.

## Bằng chứng (`qa-artifacts-ci/TQ53-chu-ky-b1/`, báo cáo ≤ 10 dòng)
- Chén 21 (`ts:b1` + `TN_MUC=in`) khung chữ hiện đủ: crop vùng 4 dòng cuối + chữ ký đặt cạnh hàng đích của ảnh tham chiếu. Đo: x tâm thanh đỏ, x tâm chấm, đường kính chấm, x mép trái chữ thơ, x mép trái "TRÀ" (lệch ≤ 1px theo đúng quy tắc trên).
- Thêm một câu ngắn và một câu dài làm khối giãn tối đa (x=80): chấm vẫn trên trục thanh đỏ, chữ thẳng mép thơ, chấm không chạm mép giấy (ghi khoảng cách).
- **Bit-exact**: vùng khối chữ + chữ ký của một Chén trên `ts` xoay vòng và `ts:g3` khớp từng pixel với `HEAD` trước task.
- `typecheck`, `ui:build`, `qa:ci` xanh.
