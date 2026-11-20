# REPORT TQ3b — Thử `@remotion/effects/paper` làm tấm nền giấy tĩnh

- **Ngày thực hiện**: 20/11/2026 · **Phạm vi**: CHỈ thử nghiệm sinh 6 ảnh PNG tĩnh + đo + so sánh; **không sửa** `MinimalistBackground.tsx`, không thêm env mới, không chạm đường render video mặc định (`git diff src/ server/` = `0` dòng).
- **Composition thử riêng**: `scripts/tq3b-paper-lab.tsx` (`PaperTest`, `1080×1920`, `<Solid color={solidColor} effects={[paper(paperParams)]} />`).

---

## 1. Kiểm tra chạy headless (`remotion still`)

**Kết luận: CHẠY ĐƯỢC hoàn toàn trong môi trường headless của dự án (`Remotion 4.0.542`, `chrome-headless-shell` macOS arm64).**

| Cờ `--gl` | Trạng thái | Thời gian (1 khung 1080×1920 PNG) | Cảnh báo / Lỗi WebGL-WebGPU |
| :--- | :---: | :---: | :--- |
| *(mặc định, không cờ)* | ✅ Chạy được | `9.01s` *(gồm cold bundle `5.92s`, render ~`3.1s`)* | Có 3 cảnh báo Chrome: `Automatic fallback to software WebGL has been deprecated`, `SharedImageManager::ProduceSkia`, `GPU stall due to ReadPixels` |
| `--gl=angle` | ✅ Chạy được | `4.63s` *(warm bundle `1.55s`, render ~`3.0s`)* | **0 lỗi, 0 cảnh báo** (dùng GPU Metal/ANGLE) |
| **`--gl=swangle`** *(khuyên dùng để nướng ảnh tĩnh)* | ✅ Chạy được | **`3.61s`** *(warm bundle `1.45s`, render ~`2.1s`; các tấm sau `3.38–3.88s`)* | **0 lỗi, 0 cảnh báo**, tất định phần mềm (chạy giống nhau cả macOS & Linux) |

> **Ghi chú kỹ thuật**: `paper()` làm tối nhẹ màu nền gốc (`texturedRgb = displacedRgb * (0.72 + 0.42 * res)` với `res ≈ 0.41` khi `normal = 0`), nên khi đặt `<Solid color="#F1EAE0">` ở `amount = 1`, ảnh ra bị tối còn `RGB(198, 189, 175)` (`std = 17.76`). Khi giảm `amount` về `0.24–0.32`, đặt `fiberSize` nhỏ-vừa (`0.10–0.16`, tránh vân con sâu to), và chỉnh màu `<Solid>` lên tông kem sáng `#F9F3EA`–`#FCF6EC`, ảnh nướng trực tiếp từ `paper()` đạt đúng tông kem trà `(240, 233, 223)` không cần hậu xử lý.

---

## 2. Bảng đo 6 tấm `p1.png – p6.png` & đối chiếu

Đo trên PNG `1080×1920` (độ sáng Rec.709, cùng công thức với `public/nen-giay/ghi-chu-thiet-ke.md`):
- **Std HF6**: độ lệch chuẩn sau khi trừ bản Gaussian blur bán kính `6 px` (đo chi tiết sợi/răng giấy).
- **Std LF24**: độ lệch chuẩn bản Gaussian blur bán kính `24 px` (đo formation / gợn rộng / nếp gấp).
- **Lệch tâm/góc**: `|mean(tâm 20%) − mean(4 góc 10%)| / mean(tâm 20%) × 100%`.

| Tấm | Kiểu | Dung lượng | RGB trung bình | Lệch max vs `(240,233,223)` | Std toàn khung | Std HF6 (6px) | Std LF24 (24px) | Lệch tâm/góc |
| :--- | :--- | ---: | :---: | ---: | ---: | ---: | ---: | ---: |
| *`bang-mau-dich-2.png` (vùng trên, mẫu đích)* | *Mẫu đích chữ serif* | — | `(237.62, 229.61, 217.96)` | — | `6.61` | `4.07` | `5.04` | `1.68%` |
| *`tam-giay-A.png` (đối chiếu GPT/V3)* | *Đang bị chê giống tường* | `541 KB` | `(240.52, 233.52, 223.52)` | `0.52` | `3.08` | `1.08` | `2.05` | `0.05%` |
| **`p1.png`** | Nhẹ — Sợi mịn (giấy dó) | `2,915 KB` | `(239.61, 233.11, 223.32)` | `0.39` | `3.17` | `3.00` | `0.71` | `0.21%` |
| **`p2.png`** | Nhẹ — Loang cụm (formation) | `2,349 KB` | `(239.71, 233.16, 223.32)` | `0.32` | `2.77` | `2.39` | `0.87` | `0.03%` |
| **`p3.png`** | Nhẹ — Nếp gấp mờ | `2,801 KB` | `(239.50, 232.86, 222.81)` | `0.50` | `3.94` | `3.05` | `2.23` | `0.46%` |
| **`p4.png`** | Mạnh hơn — Sợi thủ công | `3,464 KB` | `(241.19, 233.70, 223.83)` | `1.19` | `6.31` | `6.03` | `1.21` | `0.08%` |
| **`p5.png`** | Mạnh hơn — Loang & gợn giấy dày | `2,966 KB` | `(239.83, 233.31, 222.54)` | `0.46` | `5.32` | `4.65` | `1.82` | `0.79%` |
| **`p6.png`** | Mạnh hơn — Nếp gấp rõ + sợi mịn | `3,293 KB` | `(240.08, 233.54, 222.70)` | `0.54` | `6.46` | `5.59` | `2.76` | `1.30%` |

- Toàn bộ 6 tấm đều đạt chuẩn màu kem trà (mọi kênh lệch `≤ 1.19`, nhỏ hơn nhiều ngưỡng `≤ 3`) và lệch tâm/góc `≤ 1.30%`.
- Khác biệt cấu trúc rõ nhất so với `tam-giay-A.png`: `tam-giay-A` có `HF6 = 1.08` thấp hơn `LF24 = 2.05` nên nhìn ra mảng loang mờ như tường trát; còn `p1–p6` có răng sợi mịn (`HF6 = 2.39–6.03`) kết hợp gợn/nếp rộng (`LF24 = 0.71–2.76`) gần đặc trưng bề mặt giấy thật của `bang-mau-dich-2.png` (`HF6 = 4.07`).

---

## 3. Nhận xét bằng mắt (ý kiến Gemini — chủ kênh quyết định cuối)

Xem trực tiếp trên 2 ảnh bằng chứng:
- So khung 7 cột (toàn khung + cắt 100% `400×400` + tăng tương phản ×3): `qa-artifacts-ci/TQ3b-so-sanh.png`
- Đặt chữ serif tiếng Việt + dấu triện đỏ (giống bố cục `bang-mau-dich-2.png`): `qa-artifacts-ci/TQ3b-thu-chu.png`

Đánh giá từng tấm:
1. **`p3.png` (Nhẹ — Nếp gấp mờ)** — **Ra chất "tờ giấy" nhất ở cái nhìn đầu tiên**: đường nếp gấp chéo rất dịu chạy dọc khung giúp mắt nhận ra ngay đây là **tờ giấy đã qua tay** chứ không phải tường phẳng, mặt sợi mịn (`HF6 = 3.05`), rất sạch khi đặt chữ serif lên trên (`TQ3b-thu-chu.png`), dấu tiếng Việt và chữ đỏ chu sa nổi bật, không rối mắt.
2. **`p1.png` (Nhẹ — Sợi mịn giấy dó)** — **Gần nhất với độ mịn tĩnh lặng của `bang-mau-dich-2.png`**: không có nếp gấp, răng sợi mịn đều theo cụm nhờ `fade = 0.65`, cực kỳ an toàn cho thơ dài dải L/XL nhiều chữ.
3. **`p2.png` (Nhẹ — Loang cụm)** — Dịu và thoáng nhất (`std = 2.77`), rất sạch nhưng ở màn hình điện thoại nhỏ sau nén TikTok có thể hơi nhạt, ít nhận ra vân giấy hơn `p1`/`p3`.
4. **`p5.png` (Mạnh hơn — Loang & gợn giấy dày)** — **Đẹp nhất trong nhóm mạnh (`p4–p6`)**: nhìn như giấy mỹ thuật / giấy màu nước dày có cụm loang tự nhiên (`std = 5.32`, `HF6 = 4.65`, `LF24 = 1.82`), không bị lộ nếp gấp quá cứng; chữ serif đặt lên vẫn đọc rõ từng nét ở cắt 100% (`TQ3b-thu-chu.png`), đồng thời đủ thông tin vân để sống sót tốt qua bộ nén TikTok.
5. **`p4.png` (Mạnh — Sợi thủ công)** — Răng sợi mạnh nhất (`HF6 = 6.03`); ở zoom 100% rõ chất giấy nhám thủ công nhưng hơi dày vân hơn `p5` khi đứng sau nét chữ mảnh.
6. **`p6.png` (Mạnh — Nếp gấp rõ + sợi mịn)** — Nếp gấp và độ tương phản mạnh nhất (`std = 6.46`, `LF24 = 2.76`); ấn tượng nhưng dễ tranh sự chú ý với cảnh thuỷ mặc mảnh nếu không có chủ đích.

---

## 4. Khuyến nghị chọn 2 tấm đưa vào TQ3

Đề xuất đưa **2 tấm có sắc thái bổ trợ nhau** vào TQ3 để thử render video thật và so trên TikTok:
1. **`p3.png`** *(nhóm nhẹ — nếp gấp mờ + sợi mịn, `std = 3.94`)*: giữ độ tinh tế, sạch tuyệt đối sau chữ serif, nhưng có nếp gấp dịu giúp mắt nhận ra ngay là **giấy** chứ không phải tường. *(Nếu chủ kênh muốn bản nhẹ hoàn toàn không có nếp gấp thì thay `p3.png` bằng `p1.png`.)*
2. **`p5.png`** *(nhóm mạnh vừa — loang & gợn giấy dày, `std = 5.32`)*: thử ngưỡng vân rõ hơn (`HF6 = 4.65`, gần `bang-mau-dich-2.png`), giữ vân tốt hơn sau nén TikTok mà vẫn đọc chữ thoải mái.

> **Lưu ý khi sang TQ3**: dùng đúng các file PNG đã nướng tĩnh (`<img>` / lớp ảnh tĩnh trong `MinimalistBackground`), **không** gọi `paper()` WebGL lúc render video và **không** kéo khối chữ lên lớp GPU riêng (tránh tái diễn rung chữ TF4c).

---

## 5. Tài nguyên tạo ra trong TQ3b
- `scripts/tq3b-paper-lab.tsx` (composition thử độc lập, không gắn vào `src/`).
- `public/nen-giay/paper-remotion/p1.png` … `p6.png` + `public/nen-giay/paper-remotion/thong-so.md`.
- `qa-artifacts-ci/TQ3b-so-sanh.png` (so 6 tấm cạnh `tam-giay-A.png` + cắt 100% `400×400` + tăng tương phản ×3).
- `qa-artifacts-ci/TQ3b-thu-chu.png` (kiểm độ đọc chữ serif trên `p1`, `p3`, `p5` cạnh `bang-mau-dich-2.png`).
