# TQ52 — Header video trên nền `b1`: gạch dưới đúng dòng chữ (từ CHÉN tới hết tiêu đề), chấm đỏ chuyển lên đầu "CHÉN"

Mở rộng ĐÚNG header tập sẵn có (`PaperHeaderOverlay` trong `src/components/MinimalistBackground.tsx` và chỗ vẽ header tương ứng; dòng #20 `BAN-DO-HE-THONG.md` "Header tập tự tan mực"). Không dựng header thứ hai. **Chỉ áp khi nền là `ts:b1`**; mọi nền khác giữ nguyên bit-exact.

## Vì sao
Trên nền `b1` (giấy dó trên bàn gỗ), header "CHÉN XX — TIÊU ĐỀ" + chấm đỏ bên phải + gạch 1px kéo suốt x132–948 đọc như thanh tiêu đề của app: nét máy hoàn hảo trên giấy chụp thật, đi qua vệt bóng lá nên chỗ thấy chỗ mất. Chủ kênh (4/12) chọn: gạch chỉ dài đúng dòng chữ (từ "CHÉN" tới hết tiêu đề), chấm đỏ chuyển từ bên phải về đầu, trước chữ "CHÉN" (đồng bộ với "• TRÀ NGUỘI").

## Tham chiếu (commit cùng task)
`docs/tham-chieu/header-b1/header-cham-do-dau.png`: hàng 2 là đích về chấm đỏ (treo trước chữ, chữ giữ x=132); riêng gạch thì kéo tới hết tiêu đề (không phải 120px như ảnh); hàng 3 là phương án không chọn. `line-header-phuong-an.png`: các phương án gạch đã cân nhắc.

## Làm gì (khi nền là `ts:b1`)
1. **Gạch**: thay gạch dài x132–948 bằng **gạch chạy đúng bề rộng dòng chữ header**: bắt đầu ở mép trái chữ "CHÉN" (x=132), kết thúc ở mép phải ký tự cuối của tiêu đề (đo bề rộng chữ thật, không tính tracking thừa sau ký tự cuối, không tính chấm đỏ). Cùng độ cao gạch cũ (y≈319–320), dày ≈1,5px, màu mực `inkSecondary` như gạch cũ. Theo mức mực đang chọn (TQ48 `in` thì ăn thớ như phần header khác). Cập nhật 4/12 theo chủ kênh: thay cho "gạch ngắn 120px" trong ảnh tham chiếu.
2. **Chấm đỏ**: bỏ chấm bên phải (x≈939–947). Đặt chấm **treo trước chữ "CHÉN"**: cùng cỡ, cùng màu, căn giữa theo chiều cao chữ hoa của header, tâm cách mép trái chữ ≈16px (tâm x≈116). **Chữ giữ nguyên x=132** (thẳng mép trái sân khấu), không dịch chữ.
3. Chuyển động giữ nguyên: chấm và gạch hiện/tan theo đúng nhịp header hiện nay (cùng lớp, cùng thời điểm).
4. Không đổi font, cỡ, tracking, màu chữ header, vị trí dọc, nội dung chữ.
5. Cập nhật `docs/BAN-DO-HE-THONG.md` #20 + dòng "Thay đổi hành vi".

## Không làm
Không đổi header ở nền khác. Không đổi "• TRÀ NGUỘI", khối chữ, sân khấu, bìa.

## Bằng chứng (`qa-artifacts-ci/TQ52-header-b1/`, báo cáo ≤ 10 dòng)
- Chén 21 trên `ts:b1` + `TN_MUC=in`: khung header hiện đủ (khoảng `t=1.0s`) và một khung lúc header đang tan; crop 100% dải header đặt cạnh hàng 2 của `header-cham-do-dau.png`. Đo: vị trí tâm chấm đỏ, mép chữ, đầu/cuối gạch.
- Một Chén tiêu đề dài (ví dụ Chén 20) và một tiêu đề ngắn trên `b1`: gạch khớp bề rộng chữ (in toạ độ đầu/cuối gạch và mép chữ, sai lệch ≤ 2px), gạch không vượt x=948; chấm không chạm mép giấy (ghi khoảng cách tới mép giấy trái).
- **Bit-exact**: header của một Chén trên `ts` xoay vòng và trên `ts:g3` khớp từng pixel với `HEAD` trước task.
- `typecheck`, `ui:build`, `qa:ci` xanh.
