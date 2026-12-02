# Đánh giá giao diện Trà Nguội Studio (`TQ38` — `unslop-anything` v3.4.0, chỉ chẩn đoán)

> **Phạm vi nghiêm ngặt**: chỉ rà soát **giao diện Studio** tại `studio-ui/src/**` (React + Vite + Tailwind CSS). **Không** đánh giá hay đụng tới video, ảnh bìa, nền giấy, chữ quote, sân khấu hoặc engine Remotion (`src/**`), vì đó là ngôn ngữ hình ảnh của kênh đã được chủ kênh duyệt. Toàn bộ là chẩn đoán; **chưa sửa bất kỳ dòng code nào**.

---

## 1. Kiểm tra an toàn gói `unslop-anything` (trước khi cài)

- **Nguồn**: `https://github.com/erkamyaman/unslop-anything` (v3.4.0, giấy phép **MIT**, tác giả Erkam Yaman).
- **`package.json`**: `dependencies` rỗng (**0 gói phụ thuộc**), không có hook `postinstall`/`preinstall`/`install`; `scripts` chỉ có `test` (`node --test test/*.test.js`), `bin`: `cli/install.js`, `files`: `["skills", "cli"]`.
- **`cli/install.js`**: chỉ dùng `fs`, `os`, `path` chuẩn Node; **không gọi mạng, không dùng `child_process`/`exec`/`spawn`**. Khi chạy với `--dir .agents/skills`, script tạo bản tạm rồi chép nguyên thư mục `skills/unslop-anything` vào `<dự-án>/.agents/skills/unslop-anything`.
- **`skills/unslop-anything/scripts/detect.js`**: chỉ dùng `fs` và `path`; đọc tĩnh mã nguồn cục bộ, **không gọi mạng**, không tự sửa file.

---

## 2. Kết quả Review theo chuẩn Dr. Unslopovich

```text
Dr. Unslopovich's diagnosis
Verdict: Thao tác chính 1 chạm chạy nhanh, nhưng thẻ Chén dùng div không vào được bằng bàn phím, 15 ô nhập thiếu nhãn, cột phải/giữa cuộn dài (đẩy nút Bìa & Nhạc nền xuống sâu) và nhiều chữ 9.5px lẫn emoji thừa.
Stack: Web app nội bộ — React 18 + Vite 5 + Tailwind CSS + Express API (desktop workflow chính: Sidebar Chén, Bàn đạo diễn, Cột Preview/Bìa/Thử nền giấy).
Reviewed: Studio UI chạy thật tại 1440×920 và 1280×800 (dist-studio + createStudioApiApp) + đọc mã tĩnh toàn bộ studio-ui/src/** + chạy detect.js --platform web.
Score: 17/24 Outpatient   Task path 3 · Truth 4 · Native fit ~2 · States 3 · Access ~2 · Specificity 3
Performance: Not profiled. Static leads: Sidebar (CupQueueSidebar.tsx:413-416) chạy resolveVisualDNA & resolveStageScript cho toàn bộ 41 thẻ Chén mỗi lần render và chưa ảo hoá; cột giữa <main> dài 3,196px chứa nhiều textarea/accordion đồng thời.
```

### Bảng điểm chi tiết từng trục

| Trục | Điểm | Lý do cụ thể (theo ngữ cảnh chạy thật & mã nguồn) |
| :--- | :---: | :--- |
| **Task path** | **3 / 4** | Có nút 1 chạm `"Dán Gói Chén"`, `"Cất/Bỏ cất"`, `"Dùng lại"` nhạc; mất 1 điểm vì ô **Nhạc nền** nằm tận đáy `<main>` (`scrollH = 3,196px`, gấp `3.7×` chiều cao `864px`) và mở **"Thử nền giấy"** đẩy cụm **Xuất bìa / Caption** khỏi màn hình `920px`. |
| **Truth** | **4 / 4** | Mọi con số (`40·30·20·10`, số âm tiết, giây Pivot, CRF, nhãn `ts:h6`, số đếm từng tab) đều lấy từ dữ liệu thật; không có số liệu trang trí bịa đặt; lỗi tải/độ dài nhạc báo rõ ràng. |
| **Native fit** | **~2 / 4** | Bố cục 3 cột hợp chuẩn web app tác nghiệp, nhưng `41` thẻ Chén dùng `<div onClick>` (`clickable-div`), `3` ô tương tác tắt vòng focus (`focus:outline-none`), và tab/tìm kiếm không phản chiếu URL. |
| **States and input** | **3 / 4** | Có loading, empty, error rõ ràng (kèm cảnh báo thiếu PAT, nhạc thiếu độ dài, giữ nguyên dữ liệu đang soạn); mất 1 điểm do `15` ô input thiếu `<label>`/`htmlFor` và thao tác xoá dùng `window.confirm` hệ thống. |
| **Access** | **~2 / 4** | Nhiều nút/nhãn phụ dùng chữ `9.5px–10px` (`228` node văn bản `<= 10.5px` đo trên DOM thật), `41` thẻ Chén không tab tới bằng bàn phím, nhãn `"Kiểu chữ"` bị ép xuống 2 dòng trong `w-9`, và `studio-ui/src/index.css` thiếu `prefers-reduced-motion`. |
| **Specificity** | **3 / 4** | Bảng màu giấy trà ấm (`tea-paper` / `tea-ink` / Chu Sa) rất đúng chất Trà Nguội; mất 1 điểm vì còn nhiều `emoji` minh hoạ (`56` hits), `Sparkles` (`15` hits) và chữ kỹ thuật tiếng Anh (`"Universal Stage Script Engine · Seamless Loop"`). |

---

## 3. Tóm tắt detector (`detect.js --platform web --json`)

Lệnh đã chạy: `node .agents/skills/unslop-anything/scripts/detect.js studio-ui/src --platform web --json` → Exit code `2`, tổng **`116` hits** (**`20` Noticeable**, **`96` Minor**, `0` Critical từ detector tĩnh).

| Quy tắc (`rule`) | Mức | Số lượng | Ví dụ `file:dòng` | Xác minh ngữ cảnh |
| :--- | :--- | ---: | :--- | :--- |
| `placeholder-label` | Noticeable | 15 | `CupQueueSidebar.tsx:1387`, `LivePhonePreview.tsx:1112,1242`, `StoryDirectorDesk.tsx:1336` | Đúng: nhiều `<input>`/`<textarea>` thiếu `<label>` hoặc `aria-label` |
| `focus-removed` | Noticeable | 3 | `LivePhonePreview.tsx:1826`, `StoryDirectorDesk.tsx:1344`, `GeminiSkillInstallModal.tsx:226` | Đúng: đặt `focus:outline-none` nhưng không có `focus-visible:ring` thay thế |
| `clickable-div` | Noticeable | 1 | `CupQueueSidebar.tsx:465` (lặp cho cả 41 thẻ) | Đúng: thẻ Chén là `<div onClick>` chứa nút con, bàn phím không chọn được thẻ |
| `nested-cards` | Noticeable | 1 | `StoryDirectorDesk.tsx:1424` (khối Nhạc/Foley lồng trong `<section>`) | Đúng một phần: tăng độ dày viền/nền lồng nhau ở Ngăn 2 & Ngăn âm thanh |
| `emoji-icon` | Minor | 56 | `App.tsx:249,337`, `CupQueueSidebar.tsx:406-409`, `StoryDirectorDesk.tsx:1431` | Thật trong UI (phần nhỏ trong `airtableCupTracker.ts` là tên giá trị Airtable phải giữ nguyên!) |
| `sparkle-icon` | Minor | 15 | `PaperTestPanel.tsx:320`, `StoryDirectorDesk.tsx:1628,2190,3164` | Đúng: dùng icon/emoji lấp lánh làm vật trang trí |
| `tracked-caps-label` | Minor | 12 | `App.tsx:1202`, `StoryDirectorDesk.tsx:1427` | Một số eyebrow in hoa giãn chữ trên các ngăn |
| `status-dot` | Minor | 8 | `App.tsx:1179,1201`, `CupQueueSidebar.tsx:969` | **1 ngoại lệ thương hiệu**: chấm đỏ cạnh `TRÀ NGUỘI WORKBENCH` giữ nguyên; 1 số chấm trạng thái nhỏ là trang trí |
| `buzzword-copy` | Minor | 2 | `StoryDirectorDesk.tsx:1428,3023` | Đúng: `"Universal Stage Script Engine · Zoom Pivot +4.8% · Seamless Loop"` |
| `decorative-pulse` | Minor | 1 | `AirtableSyncModal.tsx:1061` | Có điều kiện `isSyncingTracker ? 'animate-pulse' : ''` |
| `reduced-motion` | Minor | 1 | `AirtableSyncModal.tsx:1061` (cộng thiếu trong `index.css`) | Đúng: chưa có `@media (prefers-reduced-motion: reduce)` |
| `transition-all` | Minor | 1 | `CupQueueSidebar.tsx:522` | Đúng: thanh tiến độ render dùng `transition-all` thay vì `transition-[width]` |

---

## 4. Danh sách phát hiện theo mức độ

### Critical
- *Không phát hiện lỗi Critical ở luồng chạy chính*; mọi luồng tạo/nhập/xem/cất/xuất bìa/xuất video đều hoàn thành được trên màn hình desktop `1280×800` và `1440×920`.

### Noticeable (Ưu tiên cải thiện trải nghiệm hàng ngày)
- `studio-ui/src/components/CupQueueSidebar.tsx:465-595`: Thẻ Chén dùng `<div onClick={() => onSelectCup(cup.id)}>` lồng 4 nút con → không mở được Chén bằng phím `Tab` + `Enter`, và mỗi thẻ dồn cả tag `Cổ điển`, emoji buổi, Mood, `sceneId` bị cắt `...`, `Cất`, `↺`, `Copy`, `Trash2` trên một dòng chữ nhỏ `9.5px–10px` (đo thực tế toàn trang có `228` node `<= 10.5px`; danh sách `"Đã làm"` dài `4,204px` gấp `6.27×` khung). -> Tách nút chọn Chén thành `<button>` thật (anh em với nhóm nút hành động), nâng chữ phụ lên tối thiểu `11px` và ẩn `sceneId` kỹ thuật vào tooltip.
- `studio-ui/src/components/StoryDirectorDesk.tsx:3250-3492`: Khối **"Nhạc nền tuỳ chọn"** nằm ở cuối cột giữa (`scrollH = 3,196px`, phải cuộn `3.7×` chiều cao màn hình `1440×920`), lại nằm trong cấu trúc card lồng card (`StoryDirectorDesk.tsx:1424`). -> Thu gọn mặc định các ngăn ít đụng (Code `.tsx` / JSON gốc) hoặc thêm lối nhảy nhanh lên đầu Ngăn 1/Âm thanh.
- `studio-ui/src/components/PaperTestPanel.tsx:380-485` & `studio-ui/src/components/LivePhonePreview.tsx:1805-1865`: Cột phải cuộn dài `1,899px` (`2.2×`); khi mở **"Thử nền giấy"**, nhãn `"Kiểu chữ"` bị ép trong cột `w-9` (`36px`) xuống 2 dòng, 2 hàng `Sáng`/`Màu` bị vô hiệu hoá (`ts` đã nướng ánh sáng) vẫn chiếm chỗ và đẩy hẳn nút **"Xuất bìa"** + **"Kiểu bìa"** + **"Caption"** ra ngoài nếp gấp dưới `920px`. -> Mở rộng nhãn thành `w-14`, thu gọn 2 hàng bị khoá khi chọn `ts`, và ghim nút **"Xuất bìa"** cạnh `"Xem Cover 3:4"`.
- `studio-ui/src/components/LivePhonePreview.tsx:1826`, `StoryDirectorDesk.tsx:1344`, `GeminiSkillInstallModal.tsx:226`: `focus:outline-none` làm mất hẳn viền focus khi điều hướng bằng bàn phím (`<select id="cover-style-select">`, ô soạn quote chính, ô đọc `SKILL.md`). -> Thay bằng `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tea-accent/60`.
- `studio-ui/src/components/CupQueueSidebar.tsx:862,870,1387`, `LivePhonePreview.tsx:1112,1242`, `AirtableSyncModal.tsx:1030,1193`, `StoryDirectorDesk.tsx:2217-2518`, `GeminiBundleImportModal.tsx:223`: `15` ô `<input>`/`<textarea>` chỉ dùng `placeholder` làm nhãn (`placeholder-label`), mất ngữ cảnh ngay khi đang nhập. -> Gắn `<label>` hiển thị hoặc `aria-label` rõ nghĩa.
- `studio-ui/src/components/CupQueueSidebar.tsx:585`: Xoá Chén dùng `window.confirm(...)` mặc định trình duyệt thay vì dialog/nút xác nhận nội bộ.

### Minor (top phát hiện tiêu biểu)
- `studio-ui/src/components/StoryDirectorDesk.tsx:1428,3023`: Chữ phụ trộn tiếng Anh kỹ thuật (`"Ngăn 2 · Universal Stage Script Engine · Zoom Pivot +4.8% · Seamless Loop"`), nên rút thành nhãn nghiệp vụ tiếng Việt.
- `studio-ui/src/components/PaperTestPanel.tsx:320`, `StoryDirectorDesk.tsx:1628,2190,3164`, `CupQueueSidebar.tsx:399,793`: Rải `15` biểu tượng/emoji `Sparkles` (`✨`) và `56` emoji ở nhiều tiêu đề & badge; nên lược bớt emoji không mang thông tin trạng thái (chú ý giữ nguyên chuỗi choice thật của Airtable trong `airtableCupTracker.ts`).
- `studio-ui/src/index.css` & `CupQueueSidebar.tsx:522` & `AirtableSyncModal.tsx:1061`: Chưa có `@media (prefers-reduced-motion: reduce)`; một chỗ dùng `transition-all`.
- *Còn lại*: phần lớn các hit `emoji-icon` trong `studio-ui/src/airtableCupTracker.ts` là tên cột/choice thật trên Airtable (không phải trang trí UI).

### Ask first (Chỉ đổi nếu chủ kênh đồng ý)
- `studio-ui/index.html:10`: Giao diện Studio hiện tải font `Inter` + `Noto Serif` qua Google Fonts và để title dài `"Trà Nguội Studio — Hệ Thống Sản Xuất Phim Ngắn 15s"`. Nếu đổi sang system UI font hoặc bỏ URL ngoài, cần hỏi trước vì chạy nội bộ desktop/Chrome.

### Waived / Brand (Không tính là lỗi)
- Chấm đỏ Chu Sa cạnh `"TRÀ NGUỘI WORKBENCH"` ở thanh trên (`App.tsx:1179`) — khớp dấu hiệu nhận diện thương hiệu (`• TRÀ NGUỘI` trên ảnh bìa/kênh).
- `src/**` (ảnh bìa, nền giấy `ts`, chữ `Noto Serif`, sân khấu): giữ nguyên 100% ngoài phạm vi TQ38.

### Worth keeping (Điểm tốt nên giữ nguyên)
- Bảng màu giấy trà ấm (`tea-paper` / `tea-ink` / Chu Sa) rất có bản sắc riêng, không bị "màu tím/xám Tailwind mặc định".
- Dòng việc chính 1 chạm (`Dán Gói Chén`, `Dùng lại` nhạc, `Xuất bìa`, `Cất`/`Đã cất`) trực tiếp, ít popup cản đường.
- `docOverflowX = false` trên cả `1440×920` lẫn `1280×800`: không bị tràn ngang.

### Not checked
- Chưa đo profiler CPU/memory khi mở 150+ Chén (`Performance: Not profiled`).
- Chưa kiểm thử chạy thật trên viewport mobile `375px`, chế độ tối OS (`prefers-color-scheme: dark`), `zoom 200%` và trình đọc màn hình VoiceOver.

---

## 5. Top 5 mục "Nên sửa trước" (ưu tiên thao tác hằng ngày của chủ kênh)

| # | Khu vực | Đề xuất sửa | Vì sao nên sửa trước | Tốn công |
| :---: | :--- | :--- | :--- | :---: |
| **1** | **Sidebar Chén** (`CupQueueSidebar.tsx:465-595`) | Tách thẻ Chén từ `<div onClick>` sang `<button>` chuẩn; nâng chữ phụ lên `>= 11px`, ẩn `sceneId` dài vào tooltip | Là danh sách bấm nhiều nhất mỗi ngày; hiện bàn phím không Tab vào được thẻ, và thẻ quá chật chữ `9.5px` khi lên >40 Chén | **M (~2–3 giờ)** |
| **2** | **Thử nền giấy & Bìa** (`PaperTestPanel.tsx:380-485`, `LivePhonePreview.tsx:1805-1865`) | Nới nhãn `w-9 → w-14` để `"Kiểu chữ"` không rớt 2 dòng; ẩn/thu gọn 2 hàng `Sáng/Màu` bị khoá khi dùng `ts`; kéo nút **"Xuất bìa"** lên sát `"Xem Cover 3:4"` | Hiện cột phải dài `1,899px`; mở `Thử nền giấy` lập tức đẩy cụm `Xuất bìa` và `Caption` khuất khỏi màn hình `920px` | **S (~1 giờ)** |
| **3** | **Ô Nhạc nền** (`StoryDirectorDesk.tsx:1424,3250-3492`) | Đặt chip nhảy nhanh tới `"Nhạc nền"` ở đầu cột giữa (hoặc thu gọn mặc định các ngăn ít dùng hơn) & bỏ card lồng card thừa | Khối Nhạc nền nằm tận đáy vùng cuộn `3,196px` (`3.7×` chiều cao màn hình), mỗi lần kiểm nhạc phải cuộn hết Bàn đạo diễn | **M (~2 giờ)** |
| **4** | **Bàn phím & Nhãn ô nhập** (`LivePhonePreview.tsx:1826`, `StoryDirectorDesk.tsx:1344`, `15` input `placeholder-label`) | Thêm `focus-visible:ring-2` thay `focus:outline-none`; bổ sung `<label>` / `aria-label` cho ô tìm kiếm, ô Mood, ô gắn câu | Tránh mất dấu con trỏ khi Tab chọn kiểu bìa/soạn chữ và tránh mất ngữ cảnh ô nhập khi placeholder biến mất | **S (~1.5 giờ)** |
| **5** | **Chữ kỹ thuật & Icon thừa** (`StoryDirectorDesk.tsx:1428,3023`, `PaperTestPanel.tsx:320`) | Đổi các dòng phụ tiếng Anh (`Universal Stage Script Engine · Seamless Loop`) sang tiếng Việt gọn, bỏ `Sparkles`/emoji trang trí dư | Giúp Studio đọc gọn như bàn trà thủ công, giảm nhiễu mắt khỏi câu thơ và trạng thái đăng bài | **S (~1 giờ)** |
