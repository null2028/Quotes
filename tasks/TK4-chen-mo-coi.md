# TK4 — Xoá Chén trong tool rồi, câu ở Kho phải dựng lại được

## Lỗi (chủ kênh gặp 21/11)
Bấm "Dựng chén" từ Kho câu, bỏ Chén đó, bấm xoá Chén trong tool. Trong Kho, câu biến khỏi lọc "Chưa dựng" và chỉ còn nhãn "Đã gắn chén" — không có nút nào để dựng lại.

## Nguyên nhân (đã đọc code)
- `onDeleteCup` (App.tsx) chỉ gọi `studioApi.deleteCup` → xoá file Chén cục bộ. Bản ghi Tủ Chén trên Airtable và liên kết "Chén" của Câu đã chốt vẫn còn.
- `AirtableSyncModal.tsx`: `hasCup = Boolean(findCupForCau(item)) || item.linkedCupRecordIds.length > 0`. Chén cục bộ mất nhưng `linkedCupRecordIds` còn → `hasCup = true`, `matchedCup = undefined` → nhánh chỉ hiện nhãn "Đã gắn chén" (không nút). `filterAndSortUnbuiltCauDaChot` cũng loại câu này.

## Việc cần làm
Nguyên tắc: **"đã dựng" = có Chén cục bộ tồn tại**, không phải "Airtable có liên kết". Liên kết Airtable mồ côi (không còn Chén cục bộ) là trạng thái *Chén đã xoá*, phải dựng lại được.

1. **Trạng thái mồ côi trong Kho**: khi `linkedCupRecordIds.length > 0` mà `findCupForCau` không thấy Chén cục bộ → hiện nhãn nhỏ "Chén đã xoá" + nút **`Dựng lại`** (cùng hành vi `Dựng chén`). Câu này tính vào bộ lọc "Chưa dựng" và đếm `unbuilt`, không tính `built`. Áp cùng quy tắc ở mọi chỗ khác dùng `linkedCupRecordIds.length` để suy "đã dựng" (kể cả `LivePhonePreview.tsx` ~dòng 975 và `filterAndSortUnbuiltCauDaChot` — nhận danh sách Chén cục bộ làm tham số hoặc lọc ở nơi gọi; chọn cách gọn, không nhân đôi logic).
2. **Dựng lại không tạo trùng trên Airtable**: nếu câu đã có bản ghi Tủ Chén liên kết, Chén mới dùng lại đúng bản ghi đó (gán `publishTrack.airtableRecordId`), không tạo bản ghi Tủ Chén thứ hai, không ghi liên kết trùng (cùng nguyên tắc idempotent của TK2). Nếu bản ghi liên kết không còn tồn tại trên Airtable thì tạo mới như thường. Số Chén: dùng lại số cũ của bản ghi nếu có, không cấp số mới.
3. **Hộp xác nhận xoá Chén**: nếu Chén có `cauDaChot` hoặc `airtableRecordId`, thêm 1 dòng nhỏ "Câu vẫn nằm ở Kho — dựng lại được." Không tự xoá gì trên Airtable, không thêm tuỳ chọn xoá bản ghi Airtable.
4. Dựng lại xong vẫn đi đường TK2 (điền caption/mồi/giờ đăng) và TK3 (chép câu vào clipboard).

## Không làm
Không xoá/sửa bản ghi Airtable khi xoá Chén. Không đổi công thức Trạng thái câu. Không đụng engine/render.

## Nghiệm thu (ghi vào `tasks/REPORT-TF.md`, mục TK4)
- Dựng câu A → xoá Chén → Kho hiện câu A trong "Chưa dựng" với nhãn "Chén đã xoá" + nút Dựng lại; bấm → ra Chén mới, caption/mồi/giờ đăng điền lại, Tủ Chén Airtable không phát sinh bản ghi thứ hai (đếm bản ghi trước/sau).
- Câu đang có Chén cục bộ vẫn hiện nút nhảy tới Chén như cũ.
- Câu chưa từng dựng không đổi.
- `typecheck`, `ui:build`, `qa:ci` xanh; cập nhật dòng `#28` trong `docs/BAN-DO-HE-THONG.md`; commit chỉ file của task.
