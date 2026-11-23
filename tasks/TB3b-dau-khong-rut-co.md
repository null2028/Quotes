# TB3b — Sửa "đầu rụt lại" của dáng ngồi trực diện + vật cầm không được lơ lửng

Agent A (Gemini) làm. Điều phối: Claude. 23/11. Tiếp nối TB3 (1c389d0). Sửa nhỏ, KHÔNG thiết kế lại.

## Lỗi chủ kênh thấy (xem `qa-artifacts-ci/TB3-danh-xung-sau.png`, phóng khung cuối)
1. **Đầu rụt vào vai**: nhân vật anh không còn cổ, đầu dính xuống mép áo như đội mũ trùm; em thì đầu sát thân. Nhìn "không bình thường".
2. **Hoa hồng lơ lửng giữa hai người**: không có tay nên bông hoa trôi giữa không trung, không đọc ra là anh đang cầm.
3. **Sách của em** vẫn là ô xám mờ dính trên thân, khó thấy là đang đọc.

## Nguyên nhân (trong `src/kit/CloakedTraveler.tsx`, nhánh `isFront`, quanh dòng 398–426)
`frontHeadY = -42.3 + effectiveSit*1.2 + frontHeadDrop`, với `frontHeadDrop = frontForward*2.5 + frontLookDown*1.4 - frontBack*0.9`. Đầu bị hạ tới ~3.9 đơn vị khi chồm + cúi, trong khi đỉnh áo ở `y = -34.6` và đầu có bán kính ~4.4: khoảng cổ gốc (~3 đơn vị) bị ăn hết, đầu chồng lên áo. Đây là lỗi do yêu cầu "hạ đầu để chồm/cúi" ở TB2 (điều phối viết ra) và TB3 giữ lại; chiến lược "hạ đầu" sai, bỏ.

## Việc cần làm
1. **Không hạ đầu vào áo nữa.** Khoảng cổ (đỉnh áo `-34.6` tới đáy đầu) ở mọi khung ngồi phải ≥ khoảng cổ của dáng front ĐỨNG gốc trừ tối đa 0.5 đơn vị. Cụ thể:
   - bỏ `frontHeadDrop` do chồm/cúi (đặt tổng hạ đầu do pose ≤ 0.5);
   - `effectiveSit*1.2` chỉ được dùng nếu hạ CẢ thân tương ứng (đầu và áo cùng dịch, giữ nguyên khoảng cổ); nếu không, bỏ hẳn;
   - đầu em khi cúi đọc: giữ đầu ở vị trí gốc, thể hiện "cúi" bằng vật cầm (sách) + nghiêng đầu rất nhẹ ≤ 3° nếu cần, không hạ.
   - "Chồm ra trước" của anh: không biểu diễn bằng hạ đầu. Chỉ dùng nghiêng rất nhẹ (`frontTiltDeg` có sẵn) hoặc bỏ nếu nhìn không tự nhiên. Ưu tiên nhìn BÌNH THƯỜNG hơn là đủ ý.
2. **Vật cầm không lơ lửng:** hoa của anh đặt sát thân/áo anh ở độ cao bàn tay (đè nhẹ lên mép áo, mặt ngoài), cuống hướng ra, để nhìn ra "đang cầm" mà không vẽ tay. Nếu vẫn thấy lơ lửng thì cho phép MỘT nét ngắn cong mềm (cánh tay) từ mép áo tới cuống hoa chỉ trong khung cú lật, màu mực, nét mảnh `chính`; KHÔNG thêm gì khác.
3. **Sách rõ hơn:** nền sáng `bg`, viền mực rõ, dựng nghiêng chữ V nhẹ trước ngực em, rộng hơn thân em một chút ở hai mép để tách khỏi thân đen, đủ thấy ở khung nhỏ. Không xám.
4. Cập nhật `qa-artifacts-ci/TB3-danh-xung.json` và xuất lại `qa-artifacts-ci/TB3b-danh-xung-sau.png`; thêm hai ảnh phóng 6× của anh và em ở khung cuối để chủ kênh kiểm cổ.
5. Unit test mới trong `scripts/qa-gates-ci.mjs`: với front + ngồi, ở `leanDeg` lớn và `gazeY` lớn, khoảng cổ ≥ khoảng cổ đứng − 0.5. Cập nhật `docs/BAN-DO-HE-THONG.md` (dòng rig nhân vật) và 1 dòng nhật ký 23/11 ("không hạ đầu vào áo; vật cầm bám sát thân").

## Ràng buộc
- Không thêm bộ phận/nét mới cho nhân vật (ngoại lệ duy nhất: 1 nét cánh tay ở khung cú lật nếu hoa vẫn lơ lửng, ghi rõ trong báo cáo có dùng hay không).
- Bit-exact như TB3: khung front ĐỨNG, ngồi nghiêng (`TB1b-trong-nha-mua.json`, 14 khung), Chén 22 và 23. Không sửa `data/cups/*.json`.
- Không gom `data/`, `.agents/skills/sang-tac-tra-nguoi/`, `docs/TON-DONG.md`, `docs/DE-XUAT.md`, `_tmp_review/`, `_to_delete/` vào commit. `gen:skill` giữ mục trỏ TB1.
- `typecheck`, `ui:build`, `qa:ci` xanh.

## Tiêu chí ĐẠT
- [ ] Ảnh phóng: anh và em đều thấy rõ khoảng cổ giữa đầu và áo, trông BÌNH THƯỜNG như hình gốc ngồi.
- [ ] Hoa không lơ lửng (dính sát thân/tay), sách đọc được ngay ở khung nhỏ.
- [ ] 0 cảnh báo vàng, 1 vật đỏ ≥ `MIN_RED_AREA_PX2`; bit-exact; unit test mới xanh.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TB3b": giá trị khoảng cổ trước/sau (đơn vị), ảnh, bảng bit-exact, "Thay đổi hành vi". Commit CHỈ file của task. Xong báo "done" kèm đường dẫn file thật.
