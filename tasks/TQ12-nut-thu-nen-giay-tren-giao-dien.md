# TQ12 — Ô "Thử nền giấy" trên giao diện Studio (xem trước + xuất)

Ngày 27/11. Vai: Gemini (Agent A). Chủ kênh muốn thử các tổ hợp nền TQ11 ngay trên giao diện, không đặt biến môi trường rồi khởi động lại app.

## 0. Ranh giới (đọc kỹ)

- Đây là **công cụ thử**, không phải tính năng mới của nền. Mặc định = "Như hiện tại" = hành vi y hệt trước task (bit-exact). Luật 2.
- Dựa trên cơ chế sẵn có của TQ11: `resolvePaperBgConfig()` (server/renderQueueService.ts), props `paperTexture` / `paperLight` / `paperTone` (videoSchema), `PaperDiagonalLightOverlay`. **Không dựng cơ chế thứ hai**, không đổi công thức nền, không đổi mặc định `MINIMAL_LIGHT`.
- **Không ghi vào `data/cups/*.json`** (không thêm trường vào schema Chén, không ảnh hưởng Gói Chén/StageScript/validator/Airtable). Lựa chọn là trạng thái giao diện/phiên, không phải dữ liệu của Chén.
- Không đụng `src/stage/`, `src/engine/`, `MotionStageRouter`, `AdaptiveTypography`, layout.
- Tra `docs/BAN-DO-HE-THONG.md` dòng 29 trước khi sửa.

## 1. Việc cần làm

### 1.1 Ô chọn trên giao diện

Đặt gần khung xem trước điện thoại (`LivePhonePreview`) hoặc topbar, một khối nhỏ gập được, tên **"Thử nền giấy"**, 3 ô chọn:

| Ô | Lựa chọn | Tương ứng |
| :--- | :--- | :--- |
| Giấy | `Như hiện tại` (mặc định) · `Mịn` | `paperTexture` p5 → `min` |
| Sáng | `Tắt` (mặc định) · `3 dải` · `1 ô nắng` | `paperLight` off · n3 · n5 |
| Màu | `Xám kem` (mặc định) · `Giữa` · `Ấm` | `paperTone` xam · giua · am |

- Thêm nút **"Về như hiện tại"** đặt cả 3 ô về mặc định.
- Khi có ô khác mặc định, hiện **huy hiệu rõ ràng** cạnh khối, ví dụ `Đang thử nền: mịn · 3 dải · giữa`, để chủ kênh không xuất nhầm một lô Chén thật với tuỳ chọn thử mà không biết.
- Lưu lựa chọn trong `localStorage` của trình duyệt (khoá riêng, bọc try/catch). Mở lại app vẫn nhớ; "Về như hiện tại" xoá.
- Áp dụng cho Chén `MINIMAL_LIGHT` hoặc khi nền giấy đang bật (đúng điều kiện `resolvePaperBgConfig`). Chén `MINIMAL_DARK`/`WARM_NOIR` mà chưa ép `TN_NEN=giay`: giữ nguyên nền cũ, và ô chọn hiện ghi chú "Chén này đang dùng nền cũ, tuỳ chọn không áp dụng".

### 1.2 Xem trước

`LivePhonePreview` đang dùng `Player` của Remotion (Chromium) nên chạy được `mix-blend-mode`. Truyền `paperMode: 'giay'`, `paperTexture`, `paperLight`, `paperTone` vào `inputProps` của Player khi ô chọn khác mặc định. Đổi ô là thấy ngay, không cần xuất.

- Kiểm thực tế: ánh sáng chéo và giấy mịn phải hiện đúng trong Player, **giống khung đã render cùng tổ hợp**. Nếu Player không hiện được (ví dụ ảnh nền `min-*.png` không tải), báo rõ trong báo cáo và đề xuất, không giấu.
- `npm run preview` (resvg) **không** nằm trong phạm vi.

### 1.3 Xuất

- Mở rộng `POST /api/render/enqueue` nhận thêm trường tuỳ chọn `paperOverride: { texture?, light?, tone? }` (thiếu = hành vi cũ). Giao diện gửi kèm khi ô chọn khác mặc định.
- Server giữ override gắn với lần xếp hàng đó (bản đồ trong bộ nhớ theo `cupId` là đủ; mất khi khởi động lại server thì ghi rõ trong báo cáo). Khi render, **override ghi đè giá trị `resolvePaperBgConfig()`** (biến môi trường vẫn là mặc định nền).
- Không sửa dữ liệu Chén. Không đổi thứ tự lớp hay công thức; chỉ thay giá trị `paperTexture/paperLight/paperTone` đi vào props như TQ11.
- **Tên file xuất**: khi có override, thêm hậu tố vào tên MP4 ở thư mục `videos/` và `output/<id>/`, ví dụ `-min-n3-giua`, để bản thử không đè và không lẫn với bản chính. Khi không override: tên file y như cũ.
- In **một dòng log** đầu mỗi lần render có override: `[nen-thu] min · n3 · giua (cup <id>)`.

### 1.4 Kiểm thử

- Không chọn gì: hình `f=810` Chén 23 **bit-exact** như trước task (ghi SHA-256 trước/sau; trước TQ12 là `448cbb9a…8fcf` khi mặc định).
- Chọn `Mịn + 3 dải + Giữa`: khung xem trước `f=810` Chén 23 khớp khung render tổ hợp `min+n3+giua` (số đo TQ11: sáng `(232,215,193)`, bóng `(190,173,153)`); lấy khung từ Player (chụp màn hình hoặc `renderStill`) và so, nêu sai khác nếu có.
- Xuất thật 1 Chén (Chén 23) với `Mịn + 3 dải + Giữa`: file có hậu tố, mở được, nền đúng. Xuất 1 Chén không chọn gì: tên file không đổi.
- `npm run typecheck`, `npm run qa:ci` PASS như hiện tại.

## 2. Ràng buộc

1. `git diff --stat` chỉ nằm ở: `studio-ui/src/components/LivePhonePreview.tsx` (hoặc component mới nhỏ trong `studio-ui/src/components/`), `studio-ui/src/App.tsx` nếu cần truyền trạng thái, `server/index.ts` (nhận `paperOverride`), `server/renderQueueService.ts` (áp override + hậu tố tên file + log), `docs/BAN-DO-HE-THONG.md`, `tasks/REPORT-TF.md`, ảnh QA. Không file nào khác.
2. Chỉ commit file của task này; không đụng các file đang sửa dở không thuộc task (skill sang-tac-tra-nguoi, docs/DE-XUAT.md ngoài mục bạn thêm, data/*, src/kit/CloakedTraveler.tsx, geminiBundleBridge.ts, studio-ui/src/airtableCupTracker.ts, tasks/NS1).
3. Không thêm luật chặn, không thêm hành vi ngầm: ngoài hậu tố tên file và dòng log nêu trên, không có gì khác.

## 3. Tài liệu (Luật 3)

- `docs/BAN-DO-HE-THONG.md`: thêm vào dòng 29 (hoặc dòng mới nếu hợp hơn) mô tả ô "Thử nền giấy", `paperOverride`, hậu tố tên file, giới hạn "mất khi khởi động lại server".
- Báo cáo ghi dòng **"Thay đổi hành vi: Không với mặc định (chỉ thêm công cụ thử, mặc định = như hiện tại)"** kèm bằng chứng bit-exact.

## 4. Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ12")

- Ảnh chụp giao diện: khối "Thử nền giấy" ở trạng thái mặc định, và ở trạng thái `Mịn + 3 dải + Giữa` có huy hiệu.
- SHA-256 bit-exact khi không chọn gì; so khung xem trước với khung render.
- Tên file xuất có/không có override, dòng log mẫu.
- Mục ĐỀ XUẤT (mặc định TẮT, không tự làm): lưu override theo lô, nút xuất cả bộ Chén với tuỳ chọn, đổi mặc định sau khi chủ kênh chốt tổ hợp, ánh sáng chuyển động theo Chén.

## 5. Ngoài phạm vi

Đổi mặc định, ánh sáng chuyển động, sợi giấy từ GPT, sửa `npm run preview`, lưu lựa chọn vào dữ liệu Chén.
