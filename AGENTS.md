# Sổ Tay Ngữ Cảnh Dự Án — TRÀ NGUỘI (`@tranguoi.15s`)

> **Mọi agent đọc file này đầu tiên**, sau đó đọc ngay [docs/BAN-DO-HE-THONG.md](docs/BAN-DO-HE-THONG.md), [docs/NHAT-KY-QUYET-DINH.md](docs/NHAT-KY-QUYET-DINH.md) và [docs/QUY-TRINH-LAM-VIEC.md](docs/QUY-TRINH-LAM-VIEC.md) trước khi sửa bất kỳ dòng code nào.

> **MỤC ĐÍCH GỐC (không bao giờ quên):** sáng tạo tự do cho từng câu quote, trong khuôn khổ KHÔNG lỗi toạ độ, KHÔNG lỗi đồ vật, KHÔNG vỡ hình.
> **Nguyên tắc từ 19/11:** AI tự do về hình (ý tưởng, dáng, vị trí, chuyển động) · Máy chỉ chặn VỠ HÌNH (đè, xuyên, lơ lửng, ngoài khung, đè chữ, sai số vật đỏ) · Mắt (preview, rồi chủ kênh) quyết video có nghĩa không. Gu và nhịp là ghi chú, không phải luật chặn. Chỉ thêm luật khi thấy cùng một lỗi trên video thật 2 lần.

## 1. Dự án là gì & Kiến trúc hiện hành

- **Trà Nguội Studio** là hệ thống dựng video thơ/quote ngắn bằng **Remotion + React/Vite/Express** (`/Volumes/Data/Quotes`, chạy cục bộ tại `http://localhost:3688` qua `npm run app` hoặc `Trà Nguội.app`).
- **Luồng chính hiện hành (Gói Chén ngữ nghĩa)**:
  0. Sáng tác câu chữ trên Gemini Web bằng skill `sang-tac-tra-nguoi` v2 (`sang-tac-tra-nguoi.zip`): Gemini đọc `references/giong-mau.md` để lên dây → mỗi lần 5 bản chỉ có thơ → chủ kênh phản hồi ngắn bằng tai ("3 giữ", "câu 2 gượng"…) → chốt → thread biên tập ghi Airtable Câu đã chốt + caption/mồi → câu chốt giữ nguyên văn sang skill đạo diễn. Skill học qua file trong thư mục (`giong-mau.md`, `cau-le.md`, `nhat-ky.md`), bản v1 bốn tầng lưu ở `references/_v1/`.
  1. Đạo diễn: từ 01/12 do **`agy` (Antigravity CLI)** viết JSON sân khấu, **Claude Code điều phối** qua `scripts/agy-dao-dien.mjs` (xem mục 1b). Skill đạo diễn sinh từ code (`npm run gen:skill` → `.agents/skills/dao-dien-tra-nguoi/dao-dien-tra-nguoi.zip`, kho đạo cụ 3 tầng A/B/C & 9 bộ bối cảnh `boi_canh.bo`): mặc định **Làn tự do** (`che_do: "tu_do"`, `lan-tu-do.md` + `c19.json`), lối tắt **Gói Chén** (`phien_ban_goi: 1`, không toạ độ/không `shapes`). Dán tay skill lên Gemini Web vẫn dùng được khi `agy` không chạy.
  2. Dán vào Studio UI (`GeminiBundleImportModal`) hoặc chạy CLI (`npx tsx scripts/check-goi.mjs <file.json>`) → `parseGoiChen` → `compileSemanticStageScript` → `stageValidator` chặn cứng → `DeclarativeStagePlayer` → render MP4.
  3. Đẩy trọn gói Chén đã xuất (MP4 gốc + ảnh bìa PNG gốc + Caption + Bình luận mồi) sang Telegram qua nút **"Gửi Telegram (file gốc)"** trên Studio UI (`POST /api/cups/:id/push-telegram`) hoặc CLI (`node scripts/push-telegram.mjs <số_chén>`) — xem chi tiết cấu hình tại [docs/DAY-TELEGRAM.md](docs/DAY-TELEGRAM.md).
  4. **51 kịch bản cũ** (`LEGACY_SCENE_IDS` + `data/custom-props.json`) và 12 cảnh gốc được đóng băng riêng; mọi kịch bản mới bắt buộc theo chuẩn Gói Chén + Validator chặn cứng.
  4. **Đăng bài**: Chén đã Xuất MP4 → nút "Gửi Telegram (file gốc)" trong Studio hoặc `node scripts/push-telegram.mjs <số_chén>` gửi MP4 gốc + ảnh bìa + caption + bình luận mồi sang Telegram (cấu hình `.env` và cách chạy thử: [docs/TELEGRAM.md](docs/TELEGRAM.md)).

## 1b. Phân vai & quy trình làm một Chén (chốt 01/12)

| Ai | Làm gì |
|---|---|
| **Chủ kênh + Gemini Web** | Viết và chốt câu bằng skill `sang-tac-tra-nguoi` (bước 0). Câu chốt giữ nguyên văn, kể cả ký hiệu nhịp `" / "` và `"+"`. |
| **`agy`** (`~/.local/bin/agy`, đăng nhập Google, model mặc định `gemini-4-neon-medium`) | Đọc skill `dao-dien-tra-nguoi` trong repo và viết JSON sân khấu. Luôn chạy `--mode plan`, không sửa file nào trong repo. |
| **Claude Code** | Điều phối: gọi `agy`, chạy `check-goi`, gửi lỗi lại cho `agy` sửa, dựng ảnh preview, báo kết quả cho chủ kênh. Không tự sửa câu, không tự nhập Studio. |
| **Chủ kênh** | Xem preview, dán JSON vào Studio (Dán Gói Chén), xem lần cuối và xuất MP4. |

Các bước Claude Code chạy:

1. Nhận câu đã chốt (và phương án cú lật nếu chủ kênh đã chọn).
2. Chạy `node scripts/agy-dao-dien.mjs --cau "<câu nguyên văn>" [--phuong-an "<cú lật>"] [--goi] [--preview] [--ten <slug>] [--vong 2] [--model <id>]`. Không có `--goi` thì ra Làn tự do; không có `--phuong-an` thì `agy` tự chọn cú lật mạnh nhất.
3. Script tự chạy `npx tsx scripts/check-goi.mjs`. Lỗi thì gửi nguyên văn lỗi lại cho `agy` trong cùng cuộc trò chuyện (`--conversation`) để sửa, tối đa `--vong` vòng (mặc định 2, tức 3 lần gọi).
4. Qua `check-goi` và có `--preview` thì dựng ảnh bằng `scripts/run-preview.mjs`. Kết quả nằm ở `output/agy/<ten>.json`, `.png` và `.log` (đã gitignore). Thoát mã `0` là qua, `1` là hết vòng vẫn lỗi hoặc `agy` lỗi.
5. Gửi chủ kênh ảnh preview và đường dẫn JSON. Hết vòng mà vẫn lỗi thì báo lỗi cuối, không tự sửa tay JSON nếu chưa được bảo.

Không dùng `gemini-cli`: từ 18/06/2026 tài khoản cá nhân đã chuyển sang `agy`. Chi tiết cơ chế ở dòng 31 của [docs/BAN-DO-HE-THONG.md](docs/BAN-DO-HE-THONG.md).

> `CONTEXT.md` là sổ tay cũ thời V8.3.1 (15s cố định, trần 40 âm tiết, làm việc qua GitHub MCP). File đó **đã lỗi thời**, chỉ giữ để tra lại. Khi hai file khác nhau, làm theo `AGENTS.md`.

## 2. Bản sắc kênh, Dữ liệu Airtable & Chuẩn xuất video

- **Bản sắc kênh**: `@tranguoi.15s` — *"Chút thơ, chút đời, chút ngẫm"*. Lữ khách bóng mực thuỷ mặc tối giản (**không mắt, không lá trà**, cỡ đứng cố định `28%` vùng hình), nền giấy trà ấm (`MINIMAL_LIGHT`) hoặc đêm tĩnh (`MINIMAL_DARK` / `WARM_NOIR`), đúng **1 điểm nhấn Đỏ Chu Sa** gắn với từ khóa cú lật (`cu_lat`).
- **DNA ngôn từ ("Lắng — Kiệm lời — Đời thực — Có dư vị")**: độ dài theo 4 dải S 6–13 · M 14–28 · L 29–42 · XL 43–58 âm tiết; trần 48 cho tự sáng tác, 58 cho trích dẫn có tác giả; thả thính/hài mặc định dải M; thời lượng video do engine tự tính, tỷ trọng `40%` công sở/tự trào · `30%` chiêm nghiệm · `20%` duyên tình · `10%` văn học nguyên tác (giữ nguyên văn 100%). Tránh sáo rỗng, khẩu hiệu giáo điều, hashtag rác.
- **Kho tách tệp & Airtable 3 bảng**:
  - Mỗi Chén lưu gọn tại `data/cups/quote-XXX.json` (lưu kèm `goiChenGoc` khi nhập Gói Chén); sân khấu tại `data/stage-scripts.json`; bản sao Airtable cục bộ tại `data/airtable-cache.json`; kho phân tích video TikTok (Trà Nguội & tham khảo, kéo qua `yt-dlp` + fallback `oEmbed`) tại `data/tiktok-intel.json`.
  - Base `Trà Nguội` (`app9rk1rYkbXuIi3e`): `Poetry & Quote Library` (`tblNySzay61Opo3SL`, `Q*`), `Wordplay & Trend Lab` (`tblG0SqIZOVn5D2NJ`, `W*`), `Tủ Chén & Lịch Đăng` (`airtableCupTracker.ts`).
- **Chuẩn xuất video, nền & chữ**: **9:16 (`1080×1920`)**, **60 fps CFR**, `H.264 High Profile (L4.2)`, màu **`bt709`**, mặc định hồ sơ **`base` (`CRF 19/20` — 19 nền sáng, 20 nền tối + `max 5M` + `buf 10M` + preset `medium`, `gop = fps`, `-aq-mode 3 -aq-strength 1.08`)**; đặt `TN_EXPORT_PROFILE=hq` để thử chất lượng cao (`CRF 15`, `12M/24M`, `slow`). **Nền mặc định (TQ6 — 21/11)**: **`MINIMAL_LIGHT` dùng nền giấy tĩnh nhẹ** (`paper-remotion/p5.png`, `strength = 0.6`, không cần đặt biến); **`MINIMAL_DARK` và `WARM_NOIR` giữ nền cũ** (gradient + hạt `feTurbulence`, `TN_GRAIN_BOOST` mặc định `1`) vì chưa có bằng chứng thử TikTok thật; đặt **`TN_NEN=cu`** để ép quay lại nền cũ cho mọi chủ đề, hoặc **`TN_NEN=giay`** để ép bật giấy (kể cả chủ đề tối, kết hợp `TN_NEN_STRENGTH` / `TN_NEN_TAM`). **Chữ quote mặc định (TQ9 — 25/11)**: quay về **`cu`** — Noto Serif độ đậm **`400`** (thân `400`, pivot/bold `600`, sàn thơ `38px`, đồng bộ cả preview và xuất qua `resolveQuoteTextStyleConfig()`) vì chủ kênh thấy bản `500` hơi nặng khi xem video thật; đặt **`TN_CHU=500`** để dùng bản đậm (`500/700`, sàn `38px`) hoặc **`TN_CHU=500s40`** để thử sàn `40px`. *Thay đổi hành vi 21–25/11*: chỉ áp cho các lần xuất sau, video đã đăng không bị ảnh hưởng. Âm thanh **Foley gốc `AAC 128/96 kbps @ 48 kHz` chuẩn `-14.0 LUFS`** (tùy chế độ `audioMode`), lưới `swissGrid` (`X=[116..848]` chữ / `stageLeft=132px`, né safe zone đa kênh); xuất song song `/Volumes/Data/Quotes/output/<id>/` và `/Volumes/Data/Quotes/videos/`.
- **Hậu vị mặc định `2.5s` & công tắc `TN_DUOI` (TX2 — 23/11)**: không đặt `TN_DUOI` (hoặc rỗng) mặc định dùng hậu vị **`2.5s`** ở mọi đường dựng timeline (Studio, render, `check-goi`, `stage-preview`, `qa-gates-ci`; 7 Chén legacy `quote-001..007` vẫn `15.0s`/`900f`); đặt **`TN_DUOI=cu`** để quay lại đúng `tDwellSec` theo hồ sơ nhịp cũ (bit-exact trước TX1), hoặc đặt số giây kẹp `[1.5, 5.0]` để thử mức khác (không lưu vào hồ sơ Chén).

## 3. Bốn luật làm việc bắt buộc cho mọi agent

1. **Tra bản đồ trước khi thêm cơ chế mới**: kiểm tra `docs/BAN-DO-HE-THONG.md` xem đã có cơ chế cùng việc chưa; nếu có thì mở rộng hoặc sửa cái cũ, **không dựng cơ chế thứ hai chồng lên**.
2. **Không thêm HÀNH VI NGẦM ngoài yêu cầu task**: không tự sửa/tự ép/tự chọn ngẫu nhiên ngoài phạm vi được giao. Nếu thấy cần → ghi mục **`ĐỀ XUẤT`** trong báo cáo, mặc định **TẮT**.
3. **Đồng bộ bản đồ & báo cáo thay đổi hành vi**: mỗi task làm thay đổi hành vi hệ thống bắt buộc cập nhật đúng dòng trong `docs/BAN-DO-HE-THONG.md` + thêm 1 dòng vào báo cáo dưới mục **"Thay đổi hành vi"**.
4. **Báo xong phải kèm BẰNG CHỨNG thật**: luôn đính kèm output lệnh thật (`npm run typecheck`, `check-goi`...) và ảnh xuất từ **luồng render thật** (Remotion / `stage-preview.mjs`), tuyệt đối không mô tả suông.
