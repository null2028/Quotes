# TD3b · Ghi chú hình V2

Bản này dựng lại theo lựa chọn B1 (Em), A1 (Anh), cộng tay chìa hoa của A2. Chỉ gồm hình và ghi chú; không sửa rig hay dữ liệu ứng dụng.

## 1. Khác v1

- Thu thân áo về bề ngang gấu khoảng 13u ở Anh, 14u ở Em; bỏ dáng áo chuông rộng và các nếp xám. Đường gấu nằm ngang quanh mặt ghế, có độ xoè nhỏ để tựa ghế.
- Hạ chiều cao thân, làm đầu gần vai hơn; đầu Anh ở trạng thái chồm dịch xuống 2.5u và ra trước 1.1u. Cẳng chân kết thúc ở y≈10u thay vì 14u, ngắn hơn khoảng 29%; hai chân hơi tách.
- Bỏ toàn bộ tay ở trạng thái nghỉ và đọc sách. Chỉ dáng chìa hoa có một nét tay chữ S, không có viền kem quanh nét.
- Bỏ nếp áo, khối gối, viền kép và mọi chi tiết trang trí nhỏ. Đầu, áo, chân là các mảng đặc; không có mask, filter hay gradient.
- Giữ sách dựng nghiêng chữ V ở `em-doc`, nhưng trang giấy là hai mảng kem có viền mực mảnh và một nét gáy; trạng thái `em-ha-sach` chuyển cả sách xuống đùi.
- Hoa được rút về ba lớp cánh đỏ, cỡ nhỏ hơn đầu.

## 2. Ngân sách hình

Đếm theo phần tử hình học nhìn thấy (path/circle), không tính nhóm `<g>` và khung kiểm tra:

| Trạng thái | Thành phần | Số hình | Ngân sách |
|---|---|---:|---:|
| `anh-nghi` | áo 1 + đầu 1 + chân 2 | 4 | ≤6 |
| `anh-chom` | áo 1 + đầu 1 + chân 2 | 4 | ≤6 |
| `anh-chia-hoa` | nền dáng 4 + tay 1 + cánh hoa 3 | 8 | nền ≤6; tay/hoa thêm theo brief |
| `em-doc` | áo 1 + đầu 1 + tóc 1 + chân 2 + sách 3 | 8 | ≤8 |
| `em-ha-sach` | áo 1 + đầu 1 + tóc 1 + chân 2 + sách 3 | 8 | ≤8 |

Các nhóm trạng thái độc lập, có thể bật/tắt bằng `display`. SVG Anh mở mặc định ở `anh-nghi`; SVG Em mở mặc định ở `em-doc`.

## 3. Bài “tô đen hết” ở cỡ thật

Đã tô đen cả trang sách, đường gáy và hoa trong hàng silhouette của sheet; nền kem và ghế là vật kiểm tra, không thuộc nhân vật.

- `anh-nghi`: đọc được áo ngồi trên ghế và hai chân ngắn phía dưới. Dáng ngồi dựa nhiều vào quan hệ gấu áo–mặt ghế; bỏ ghế thì áo choàng trực diện tối giản không tự nó chỉ rõ mặt ghế.
- `anh-chom`: vẫn đọc là người ngồi; thay đổi đầu 2.5u/1.1u nhìn thấy khi đặt cạnh trạng thái nghỉ nhưng là chuyển động nhỏ, hợp nhịp animation kín đáo.
- `anh-chia-hoa`: dáng ngồi còn rõ; đường tay và búp hoa tách khỏi đầu, không che Em ở bố cục cuối.
- `em-doc`: đầu hạ về phía sách và khối sách chữ V còn phân biệt trong silhouette đen; vì tay ẩn, hành động đọc được bằng hướng đầu và vị trí sách.
- `em-ha-sach`: tư thế ngồi vẫn rõ; khi tô đen, việc nhìn sang trái chỉ được gợi bằng vị trí đầu lệch, không có nét mặt để xác nhận hướng nhìn. Đây là giới hạn có chủ ý của hình tối giản.

## 4. Chỉ dẫn cho Gemini chép vào rig (TB3)

### Nhóm và vị trí

- `anh-A1.svg`: chỉ hiện một trong `anh-nghi`, `anh-chom`, `anh-chia-hoa`. Các nhóm con: `ao-choang`, `dau`, `chan-trai`, `chan-phai`; riêng `anh-chia-hoa` có `arm-give` và `hoa`.
- `em-B1.svg`: chỉ hiện một trong `em-doc`, `em-ha-sach`. Nhóm con: `ao-choang`, `dau`, `duoi-ngua`, `chan-trai`, `chan-phai`, `sach`.
- Giữ gốc cục bộ `(0,0)` tại giữa hông/mặt ghế, trục y dương xuống. Các tọa độ SVG được chép nguyên vẹn rồi đặt trong translate/scale hiện có của rig.

| Tham số | Giá trị SVG |
|---|---|
| Anh nghỉ: tâm đầu / bán kính | `(0.1, -31.2)` / `4.35` |
| Anh chồm | `t = clamp(leanDeg, 0, 18) / 18`; `dx = 1.1t`, `dy = +2.5t` (y dương là hạ đầu) |
| Anh gấu áo / chân | gấu rộng khoảng `13u`; chân đến `y≈10` |
| Em đọc: tâm đầu | `(0.7, -29.0)` |
| Em hạ sách: tâm đầu | `(-1.8, -33.2)` |
| Sách đọc | nhóm `sach`: translate `(8.5, -15.2)`, rotate `-8°` |
| Sách hạ | nhóm `sach`: translate `(8.1, -4.2)`, rotate `+3°` |
| Nét tay chìa | `1.25u`, round cap/join, một đường liên tục |
| Viền trang / gáy sách | `0.65u` / `0.55u` |
| Cánh hoa | tô đặc `#CE472E`, không stroke; 3 hình |

Màu nhân vật `#1E1B18`, giấy `#F1EAE0`, hoa `#CE472E`; màu phụ `#6B6259` chỉ dùng cho ghế trong sheet. Không thêm nếp áo hoặc chi tiết nền vào nhân vật.

### Những gì rig hiện tại cần để vẽ đúng

Đã đối chiếu nhánh `frontSeated` trong `src/kit/CloakedTraveler.tsx`: rig có transform SVG và nhận `leanDeg`, nhưng hình hiện tại không phải bản V2. `lapW` hiện khởi điểm 11.4u; đầu dùng mốc y -39.6; đầu gối nhô, đường khe màu nền và hai tay được dựng tự động bằng hai đường Q. Vì vậy:

1. Thay đường áo, đầu, chân đang dùng trong nhánh `frontSeated` bằng đúng path/hình từ hai SVG này; giữ transform ngoài (vị trí, scale) của rig.
2. Ánh xạ chuyển động đầu theo bảng trên; không chạy thêm biến dạng giải phẫu hoặc tự sinh nếp áo.
3. Ở nghỉ/đọc, bỏ hai tay, khối gối và các nét khoét màu nền. Ở `anh-chia-hoa`, chỉ vẽ đúng một path `arm-give` cùng nhóm `hoa`; không gọi bộ sinh hai tay hiện tại.
4. Đặt sách đúng hai transform trong bảng; hai trang kem và gáy là ba hình riêng. Giữ lớp sách trước thân để lộ trang giấy.
5. Giữ độ dày nét theo vai trò trong bảng; không tăng stroke theo trạng thái outline/solid. Chế độ tô đen chỉ đổi fill/stroke nhân vật thành `#1E1B18`, không đổi đường bao.

Rig không cần thuật toán giải phẫu mới; phần cần thiết là thay geometry của nhánh trực diện và nối các nhóm trạng thái/props theo tọa độ cố định trong SVG.
