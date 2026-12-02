# TQ42 — Nút "Xuất MP4" lên trên Preview, chữ gọn, bỏ "Tải MP4" và "Lưu lên Airtable" (nếu an toàn)

Làm SAU TQ41 (cùng cột Preview; TQ41 bỏ nút Xuất bìa và thêm dòng trạng thái bìa). Chỉ sửa `studio-ui/src/components/LivePhonePreview.tsx` (cụm nút ở khoảng dòng 1876–2010) và liên quan; KHÔNG đổi đường xuất video, hàng đợi, Airtable, bìa.

## Vì sao
Chủ kênh (2/12): gần như chỉ dùng nút xuất video. Muốn nút Xuất MP4 **ở trên khu vực Preview** (luôn thấy, không bị các khối khác đẩy xuống), **chữ gọn**, và cân nhắc bỏ hai tuỳ chọn bên dưới ("Tải MP4 (...)" và "Lưu lên Airtable").

## Làm gì
1. **Chuyển nút** `onRenderSingleCup(cup.id)` lên **đầu cột Preview, ngay trên khung điện thoại** (dưới tiêu đề/thanh Sạch·Đa Kênh nếu có thì tuỳ vị trí gọn nhất), cố định trong tầm nhìn ở 1440×920 và 1280×800, không bị Thử nền giấy/Caption đẩy khuất.
2. **Chữ gọn**: trạng thái thường `Xuất MP4`; đang đóng gói `Đang đóng gói…`; đang dựng `Đang xuất… {progress}%`. Bỏ `Chén {n} (9:16 · bt709)` khỏi nút, đưa vào `title` (tooltip: "Xuất MP4 Chén {n} · 9:16 · bt709"). Giữ icon phim, màu, trạng thái `disabled` như hiện nay (`isBusy || isActiveSceneArchived`).
3. **Giữ ngay dưới nút** (đã có, chỉ di chuyển cùng nút): cảnh báo "Cảnh … nằm trong Lưu trữ" + nút Khôi phục, `cup.errorMessage`, `trackerNote`. Thêm tối đa **một dòng chữ mờ nhỏ** khi `cup.status === 'completed'`: tên file MP4 đã xuất (dùng `videoDownloadName`, cắt giữa nếu dài), không phải nút.
4. **Bỏ "Tải MP4"**: file đã nằm sẵn ở `output/<cup>/` và `videos/`. Không bỏ biến/hàm còn dùng nơi khác (`downloadHref`, `videoDownloadName`).
5. **Bỏ "Lưu lên Airtable" và ô "Chưa xuất MP4"** CHỈ KHI mọi dữ liệu mà nút đó đẩy lên đã **tự đồng bộ** ở các đường khác. Nút này gọi `pushTrackPatch({publishStatus, slot, mood, seedComment}, true)`; các đường `pushTrackPatch` ở khoảng dòng 481/519/564/603 và việc App tự cập nhật "🎬 Đã xuất MP4" khi xuất xong (App.tsx ~294–343) có thể đã phủ. **Việc đầu tiên**: lập bảng từng trường (`publishStatus`, `slot`, `mood`, `seedComment`) → đường nào tự đẩy lên Airtable khi bị sửa. Nếu **trường nào chưa tự đẩy**, KHÔNG bỏ nút: giữ lại thành một liên kết chữ nhỏ ("Lưu lên Airtable") dưới dòng tên file và ghi trường thiếu vào `docs/DE-XUAT.md`. Chỉ khi bảng phủ đủ mới xoá hẳn.
6. Không đổi: logic xuất, tiến độ, polling, thông báo thành công của App, bìa tự xuất (TQ41), nút/ô khác trong cột phải (Caption, Thử nền giấy, Cover chống spoiler).

## Bằng chứng (REPORT-TF.md)
- Bảng 4 trường × đường tự đồng bộ (kèm số dòng) và kết luận bỏ hẳn hay giữ liên kết.
- Ảnh trước/sau ở 1440×920 và 1280×800 (Thử nền giấy mở và đóng): nút Xuất MP4 luôn thấy ở trên Preview.
- Ảnh các trạng thái: bình thường, đang xuất (`Đang xuất… 42%`), đang đóng gói, lỗi, cảnh nằm Lưu trữ (nút disabled + cảnh báo), đã xuất (dòng tên file).
- Xuất thử một Chén: kết quả xuất và cập nhật "Đã xuất MP4" lên Airtable y như trước (log/ảnh).
- `git diff --stat` chỉ trong `studio-ui/src/**`. `typecheck`, `ui:build`, `qa:ci` xanh. Thay đổi hành vi: chỉ giao diện (vị trí và chữ nút, bỏ hai nút phụ nếu an toàn).
