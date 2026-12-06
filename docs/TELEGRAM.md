# Đẩy Chén sang Telegram — Trà Nguội Studio

> Thêm ngày 05/12/2026 (code trong commit `537c24d` "Đồng bộ thay đổi 01/12–06/12"). Tài liệu này chỉ ghi những gì có trong code; chỗ nào là suy luận thì ghi rõ.

## 1. Tính năng làm gì

Sau khi một Chén đã **Xuất MP4** xong, chủ kênh bấm một nút (hoặc chạy một lệnh) để gửi trọn gói đăng bài sang một chat Telegram, rồi mở Telegram trên điện thoại để tải về và đăng TikTok. Mỗi lần gửi là 4 tin, theo thứ tự:

1. **Video MP4 gốc, không nén**, gửi bằng `sendDocument` (dạng file, Telegram không nén lại). Chú thích tin: `🍵 Chén <số> — <tiêu đề> | Khung: <Sáng/Trưa/Chiều/Tối>`.
2. **Ảnh bìa PNG gốc** (nếu có), cũng bằng `sendDocument`. Chú thích: `🖼 Ảnh bìa Chén <số> — <tiêu đề>`. Không có ảnh bìa thì bỏ qua, không báo lỗi.
3. **Caption** (kèm hashtag) trong một tin riêng, bọc `<code>` (`parse_mode: HTML`) để chạm một lần là copy nguyên văn.
4. **Bình luận mồi** trong một tin riêng, cũng bọc `<code>`.

Gửi xong, hệ thống ghi thời điểm vào trường `telegramSentAt` của Chén (`data/cups/<cupId>.json`).

## 2. Các file liên quan

| File | Vai trò |
|---|---|
| `server/telegramService.ts` | Hàm `pushCupToTelegram({ cupId, captionOverride?, seedCommentOverride? })`: đọc `.env`, tìm MP4 và ảnh bìa, gọi Telegram Bot API bằng `curl` (`execFileSync`), ghi `telegramSentAt` qua `updateCupInStore` |
| `server/index.ts` | Route `POST /api/cups/:id/push-telegram` (body tuỳ chọn `captionOverride`, `seedCommentOverride`); trả `{ ok, cup, cups, telegramSentAt, fileName, sizeBytes, coverFileName? }`, lỗi trả HTTP 400 `{ error }` |
| `server/cupStore.ts`, `studio-ui/src/types.ts` | Thêm trường `telegramSentAt?: string` vào `CupRecord` |
| `studio-ui/src/api.ts` | `studioApi.pushCupToTelegram(cupId, options)` gọi route trên |
| `studio-ui/src/components/LivePhonePreview.tsx` | Nút **"Gửi Telegram (file gốc)"** (`data-testid="push-telegram-btn"`), đổi thành **"Gửi lại Telegram (file gốc)"** khi đã gửi; hiện dòng báo xanh (đã gửi, dung lượng MB, có/không ảnh bìa) hoặc vàng (lỗi) |
| `scripts/push-telegram.mjs` | Lệnh CLI làm cùng việc, chạy ngoài Studio |

## 3. Luồng gọi

```text
Studio UI (LivePhonePreview, nút "Gửi Telegram (file gốc)" — chỉ bật khi cup.status === 'completed')
  └─ studioApi.pushCupToTelegram(cup.id, { captionOverride: activeCaption, seedCommentOverride: seedComment })
       └─ POST /api/cups/:id/push-telegram  [server/index.ts]
            └─ pushCupToTelegram()           [server/telegramService.ts]
                 ├─ đọc TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID từ .env ở gốc repo
                 ├─ tìm MP4 → tìm ảnh bìa → lấy caption/bình luận mồi
                 ├─ curl → api.telegram.org: sendDocument (MP4) → sendDocument (PNG) → sendMessage ×2
                 └─ ghi telegramSentAt vào data/cups/<cupId>.json

CLI: node scripts/push-telegram.mjs <số_chén> [cờ]  (tự làm lại toàn bộ các bước trên, không qua server)
```

**Đầu vào lấy ở đâu:**

- **Video**: `cup.videoUrl` (bỏ query, tính từ gốc repo) nếu file tồn tại; không thì file `.mp4` trong `output/<cupId>/`, ưu tiên file có chữ `(nhac)` trong tên, không có thì lấy file đầu tiên.
- **Ảnh bìa**: server dùng `output/<cupId>/<coverMeta.coverFile>` nếu có, không thì file `.png` đầu tiên trong `output/<cupId>/`. Script CLI chỉ lấy file `.png` đầu tiên (không đọc `coverMeta`).
- **Caption**: từ Studio là caption đang hiện trong ô (`captionOverride`); nếu không có thì `props.customCaption` → `scriptGoc.customCaption` → `captionText`.
- **Bình luận mồi**: từ Studio là ô bình luận mồi (`seedCommentOverride`); nếu không có thì `props.seedComment` → `scriptGoc.seedComment`.
- **Khung giờ**: `props.gioDang` → `scriptGoc.gioDang` → `props.publishSlot`, đổi `sang/morning` → Sáng, `trua` → Trưa, `chieu/anytime` → Chiều, `toi/night` → Tối.

**Chặn gửi khi thiếu:** server báo lỗi nếu chưa có MP4 ("Hãy bấm Xuất MP4 trước") hoặc thiếu Caption/Bình luận mồi. Ảnh bìa không bắt buộc.

## 4. Cấu hình

### 4.1. Tạo bot và lấy chat id

1. Trên Telegram, nhắn cho **@BotFather** → gửi `/newbot` → đặt tên và username (phải kết thúc bằng `bot`). BotFather trả về **bot token**.
2. Mở chat với bot vừa tạo và gửi cho nó một tin bất kỳ (bot không tự nhắn trước được cho người chưa nhắn nó). Muốn gửi vào nhóm thì thêm bot vào nhóm rồi nhắn một tin trong nhóm.
3. Lấy chat id: mở `https://api.telegram.org/bot<TOKEN>/getUpdates` trên trình duyệt, tìm `"chat":{"id": ...}`. Chat riêng là số dương; nhóm là số âm (thường bắt đầu bằng `-100`).

### 4.2. Ghi vào `.env`

Thêm 2 dòng vào file `.env` ở gốc repo (`/Volumes/Data/Quotes/.env`, file này đã nằm trong `.gitignore`, không commit):

```bash
TELEGRAM_BOT_TOKEN=<token BotFather đưa>
TELEGRAM_CHAT_ID=<chat id lấy ở bước 3>
```

- Cả server và script tự đọc `.env` mỗi lần gửi; biến đã có sẵn trong môi trường (không rỗng) thì được ưu tiên hơn `.env`.
- Không ghi token thật vào tài liệu, task, commit hay tin nhắn. Lộ token thì vào @BotFather gửi `/revoke` để cấp token mới.
- Máy cần có lệnh `curl` (macOS có sẵn).

## 5. Chạy thử

**Xem trước, không gửi gì** (không cần token):

```bash
node scripts/push-telegram.mjs 48 --dry-run
```

In đường dẫn video sẽ gửi và nội dung tin caption/bình luận mồi.

**Gửi thật bằng CLI:**

```bash
node scripts/push-telegram.mjs 48            # số chén hoặc quote-048
node scripts/push-telegram.mjs 48 --force    # gửi lại Chén đã có telegramSentAt
```

| Cờ | Tác dụng |
|---|---|
| `--dry-run` | Chỉ in ra, không gửi, không ghi `telegramSentAt` |
| `--force` | Gửi lại dù Chén đã có `telegramSentAt` (không có cờ này thì script dừng và báo đã gửi lúc nào) |
| `--video` | Gửi MP4 bằng `sendVideo` (Telegram nén, có `supports_streaming`) thay vì `sendDocument` file gốc |
| `--allow-incomplete` | Vẫn gửi khi thiếu video, caption hoặc bình luận mồi |

Lưu ý: dòng hướng dẫn đầu file script có ghi `--doc`, nhưng code không đọc cờ này; gửi file gốc đã là mặc định, cờ thật để đổi sang nén là `--video`.

**Gửi thật từ Studio:** mở Studio (`npm run app`, `http://localhost:3688`), chọn một Chén đã Xuất MP4, điền đủ Caption và Bình luận mồi, bấm **"Gửi Telegram (file gốc)"**. Nút Studio không có chế độ chặn gửi lặp: Chén đã gửi vẫn bấm "Gửi lại" được.

## 6. Giới hạn và điểm cần biết

- **Dung lượng file:** Telegram Bot API (máy chủ mặc định `api.telegram.org`) chỉ nhận file tải lên tối đa **50 MB** mỗi lần gửi (theo tài liệu Bot API của Telegram). Code không kiểm trước dung lượng, nên file lớn hơn sẽ bị Telegram trả lỗi. MP4 hiện có trong `output/` khoảng 10–18 MB, còn xa giới hạn.
- **Gửi tuần tự, không gỡ được:** 4 tin gửi lần lượt; nếu một bước lỗi giữa chừng thì các tin trước đã nằm trong chat, `telegramSentAt` chưa được ghi.
- **Chặn luồng server:** route dùng `execFileSync` nên server Studio đứng chờ đến khi `curl` tải xong file.
- **Ký tự trong tiêu đề:** chú thích video/ảnh bìa truyền qua `curl -F caption=...`; theo cách `curl` xử lý `-F`, tiêu đề bắt đầu bằng `@` hoặc `<` sẽ bị hiểu là đường dẫn file (suy luận từ cách `curl` hoạt động, chưa gặp thực tế).
- **Caption rỗng ở `props.customCaption`:** khi gọi route mà không kèm `captionOverride` (Studio luôn kèm), server dùng chuỗi `??`, nên `props.customCaption = ""` sẽ không rơi xuống `scriptGoc.customCaption`/`captionText` và bị báo thiếu caption. Script CLI dùng `||` nên không bị.
- Không đụng Airtable, không đăng TikTok; chỉ gửi vào chat Telegram đã cấu hình.
