# Hướng Dẫn Tính Năng Đẩy Trọn Gói Sang Telegram

> Tài liệu mô tả luồng đẩy video, ảnh bìa, caption và bình luận mồi của một Chén từ Trà Nguội Studio sang Telegram để lấy file gốc trên điện thoại và đăng TikTok nhanh (ghi theo code hiện hành trong commit `537c24d`).

## 1. Luồng hoạt động & các file liên quan

| Thành phần | File | Vai trò |
| :--- | :--- | :--- |
| Service gửi Telegram | `server/telegramService.ts` | Hàm `pushCupToTelegram()` nạp `.env`, kiểm tra đầu vào, gọi Telegram Bot API qua `curl`, lưu `telegramSentAt` |
| Route Express | `server/index.ts` | `POST /api/cups/:id/push-telegram` nhận `{ captionOverride?, seedCommentOverride? }`, trả kết quả + danh sách `cups` mới |
| Giao diện Studio UI | `studio-ui/src/components/LivePhonePreview.tsx`, `studio-ui/src/api.ts` | Nút **"Gửi Telegram (file gốc)"** (`data-testid="push-telegram-btn"`) đặt ngay dưới nút `Xuất MP4`; gọi `studioApi.pushCupToTelegram()` kèm `activeCaption` và `seedComment` đang mở |
| Script CLI | `scripts/push-telegram.mjs` | Chạy trực tiếp từ terminal cho từng Chén (`node scripts/push-telegram.mjs <số_chén>`) |
| Lưu dấu đã gửi | `server/cupStore.ts`, `studio-ui/src/types.ts` | Trường `telegramSentAt?: string` (ISO timestamp) lưu trong `data/cups/quote-XXX.json` |

### Đầu vào & quy tắc lấy dữ liệu
- **Video MP4 (bắt buộc)**: đọc từ `cup.videoUrl` (giải mã đường dẫn tương đối tới `output/<cupId>/...`). Nếu không thấy file, quét `output/<cupId>/*.mp4` và ưu tiên file có `(nhac)` trong tên; nếu không có thì lấy file `.mp4` đầu tiên.
- **Ảnh bìa PNG (tuỳ chọn)**: `server/telegramService.ts` ưu tiên `cup.coverMeta.coverFile` trong `output/<cupId>/`, fallback sang file `.png` đầu tiên trong thư mục đó; CLI `scripts/push-telegram.mjs` lấy file `.png` đầu tiên trong `output/<cupId>/`. Nếu chưa có ảnh bìa thì bỏ qua bước gửi ảnh bìa và vẫn gửi các phần còn lại.
- **Caption TikTok (bắt buộc)**: ưu tiên `captionOverride` (từ UI) → `cup.props.customCaption` → `cup.scriptGoc.customCaption` → `cup.captionText`.
- **Bình luận mồi (bắt buộc)**: ưu tiên `seedCommentOverride` (từ UI) → `cup.props.seedComment` → `cup.scriptGoc.seedComment`.
- **Khung giờ**: đọc `gioDang` / `publishSlot` và đổi hiển thị sang `Sáng`, `Trưa`, `Chiều`, `Tối` hoặc `Chưa đặt`.

### Thứ tự gửi 4 tin nhắn sang Telegram
1. **`sendDocument` — Video MP4 gốc (không nén)**: kèm chú thích `🍵 Chén <số> — <tiêu đề> | Khung: <khung>`. *(Riêng CLI có cờ `--video` để đổi sang `sendVideo` + `supports_streaming=true`.)*
2. **`sendDocument` — Ảnh bìa PNG gốc (không nén)** *(nếu tìm thấy file `.png`)*: kèm chú thích `🖼 Ảnh bìa Chén <số> — <tiêu đề>`.
3. **`sendMessage` (`parse_mode: "HTML"`, `disable_web_page_preview: true`) — Caption + Hashtag**: gửi riêng trong thẻ `<code>...</code>` để chạm 1 lần trên Telegram là copy sạch nguyên văn.
4. **`sendMessage` (`parse_mode: "HTML"`, `disable_web_page_preview: true`) — Bình luận mồi**: gửi riêng trong thẻ `<code>...</code>` để chạm 1 lần là copy sạch nguyên văn.

Gửi xong, hệ thống ghi `telegramSentAt` (ISO timestamp) vào `data/cups/quote-XXX.json`.

---

## 2. Cấu hình biến môi trường

Tạo hoặc cập nhật file `.env` ở thư mục gốc dự án (`/Volumes/Data/Quotes/.env` — đã được chặn trong `.gitignore`, **không bao giờ commit lên git**):

```env
TELEGRAM_BOT_TOKEN=<token_do_BotFather_cap>
TELEGRAM_CHAT_ID=<id_cuoc_tro_chuyen_hoac_nhom_nhan>
```

Cả `server/telegramService.ts` và `scripts/push-telegram.mjs` đều tự đọc file `.env` ở thư mục gốc nếu biến môi trường chưa được đặt sẵn trong shell.

### Cách tạo bot và lấy `TELEGRAM_CHAT_ID`
1. Mở Telegram, tìm **`@BotFather`** và gửi lệnh `/newbot`.
2. Đặt tên hiển thị và username kết thúc bằng `bot` → `@BotFather` trả về chuỗi token, dán vào `TELEGRAM_BOT_TOKEN` trong `.env`.
3. Mở chat với bot vừa tạo rồi bấm **Start** (`/start`) — hoặc thêm bot vào một nhóm/kênh riêng tư làm kho nhận video và nhắn thử 1 tin.
4. Chạy lệnh sau trên terminal (thay bằng token của bạn hoặc nạp từ `.env`) để đọc `chat.id` trong JSON trả về:
   ```bash
   curl -s "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getUpdates"
   ```
5. Lấy giá trị số ở trường `chat.id` (chat cá nhân là số dương; nhóm/kênh thường là số âm bắt đầu bằng `-` hoặc `-100...`) và ghi vào `TELEGRAM_CHAT_ID` trong `.env`.

---

## 3. Cách chạy thử

### Qua CLI (`scripts/push-telegram.mjs`)
- **Xem trước (không gửi thật)**:
  ```bash
  node scripts/push-telegram.mjs 48 --dry-run
  ```
- **Gửi thật 1 Chén** (nhận số Chén như `48` hoặc mã `quote-048`):
  ```bash
  node scripts/push-telegram.mjs 48
  ```
- **Các cờ tuỳ chọn trong CLI**:
  - `--force`: gửi lại kể cả khi Chén đã có `telegramSentAt`.
  - `--allow-incomplete`: bỏ qua bước chặn khi thiếu MP4, caption hoặc bình luận mồi.
  - `--video`: gửi MP4 qua `sendVideo` (có nén & xem trực tiếp) thay vì mặc định `sendDocument` (file gốc không nén). *(Lưu ý: comment đầu file có nhắc `--doc`, nhưng mặc định hiện tại vốn đã là `sendDocument`.)*

### Qua Studio UI (`http://localhost:3688`)
1. Khởi động Studio (`npm run app`), chọn Chén đã xuất MP4 xong (`status === 'completed'`).
2. Kiểm tra ô **Caption TikTok** và **Bình luận mồi** đã điền đủ.
3. Bấm nút **"Gửi Telegram (file gốc)"** ngay dưới nút `Xuất MP4`. Sau khi gửi thành công, nhãn nút chuyển thành **"Gửi lại Telegram (file gốc)"** và hiện dòng thông báo dung lượng MB + trạng thái ảnh bìa.

---

## 4. Giới hạn & lỗi thường gặp

- **Giới hạn dung lượng Bot API**: Telegram Bot API công cộng giới hạn mỗi file gửi qua `sendDocument` tối đa **50 MB** (video MP4 Trà Nguội thường ~5–16 MB và ảnh bìa PNG ~2–3 MB nên nằm gọn dưới ngưỡng này; file vượt 50 MB sẽ bị Telegram từ chối).
- **Chặn gửi thiếu đầu vào**:
  - `Chưa cấu hình TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID trong file .env.` → kiểm tra lại tên biến và đường dẫn `.env` ở gốc dự án.
  - `Chén XX chưa có file MP4 đã xuất. Hãy bấm Xuất MP4 trước.` → cần xuất MP4 trước khi gửi.
  - `Chén XX còn thiếu Caption TikTok / Bình luận mồi.` → điền đủ 2 ô trên Studio (hoặc dùng `--allow-incomplete` trên CLI).
- **Chặn gửi trùng trên CLI**: nếu `data/cups/quote-XXX.json` đã có `telegramSentAt`, CLI tự thoát mà không gửi lại trừ khi truyền `--force`. Trên Studio UI vẫn cho bấm **"Gửi lại Telegram (file gốc)"**.
- **Lỗi từ Telegram API (`Telegram <method> lỗi: ...`)**: thường do sai `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID`, chưa bấm `/start` với bot, hoặc bot chưa có quyền gửi tin/file trong nhóm nhận.
- **Phụ thuộc `curl`**: cả server và CLI gọi trực tiếp lệnh `curl` của hệ thống qua `execFileSync` với `maxBuffer: 10 MB`.
