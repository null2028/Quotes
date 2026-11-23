# Ghi chú giao việc cho 2 agent

## Ai làm gì
| | Agent A | Agent B |
|---|---|---|
| Thư mục | `Quotes` | `Quotes-B` (tạo sau) |
| Nhánh git | `feat/semantic-stage` | nhánh riêng của B |
| Mảng việc | ENGINE: skill, đạo cụ, động từ, nhân vật, validator, render | NGOÀI ENGINE: Airtable, caption, hàng đợi & lịch đăng, kết nối YouTube/TikTok |
| Được sửa | `src/stage/`, `src/kit/`, `.agents/skills/`, `scripts/` (skill/stage), `docs/` | `studio-ui/` (phần Airtable/hàng đợi), `server/` (phần đăng bài), `data/` |
| Không được sửa | phần Airtable, đăng bài | `src/stage/`, `src/kit/`, skill, `propCatalog` |

## Agent D — THIẾT KẾ (GPT, từ 20/11)
Chỉ làm tài sản hình ảnh + ghi chú thiết kế, KHÔNG viết/sửa code. Chỉ ghi vào `public/nen-giay/` (và `docs/thiet-ke/`). Câu lệnh: `Đọc tasks/<tên task>.md và làm.` (task dạng `TD*`). Điều phối duyệt ảnh rồi mới giao Agent A thực thi (TQ3). Không làm 2 task thiết kế cùng lúc.

## Câu lệnh giao việc
- Agent A, task có sẵn: `Đọc tasks/<tên task>.md và làm.`
  - Họ đạo cụ: `Đọc tasks/T8-HO.md và làm họ <tên họ>.`
- Agent B: mở đúng thư mục `Quotes-B` rồi mới giao việc.

## Hàng đợi của Agent A (từ 19/11 — chuyển hướng "làn tự do", model Neon)
| # | Task | Câu lệnh |
|---|---|---|
| 1 | TF1 — làn tự do chính thức, kiểm tra chỉ vỡ hình | `Đọc tasks/TF1.md và làm.` |
| 2 | TF2 — preview chạy macOS + Linux, cùng luồng video thật | `Đọc tasks/TF2.md và làm.` |
| 3 | TF3 — sửa đồi che vật đỏ, đất kéo hết ngang, dấu phiên bản + log | `Đọc tasks/TF3.md và làm.` |
| 4 | TF4 — skill đạo diễn viết làn tự do (mẫu Chén 19) | `Đọc tasks/TF4.md và làm.` |
| 5 | TF5 — làn tự do không bị engine tự thêm (DNA ngẫu nhiên, mở màn ép) | `Đọc tasks/TF5.md và làm.` |
| 6 | TF6 — nhịp hiện chữ (/ tách, + nối) + sửa thanh cỡ chữ | `Đọc tasks/TF6.md và làm.` |
| 7 | TS1 — đóng gói skill sáng tác `sang-tac-tra-nguoi`, cập nhật AGENTS/bản đồ/nhật ký | `Đọc tasks/TS1.md và làm.` |
| 8 | TF7 — đồng bộ skill đạo diễn với engine (độ dài câu, TF5, PA-B, mẹo timeline) | `Đọc tasks/TF7.md và làm.` |
| 9 | TF4b-chu — khối chữ 116..848, thơ không gãy giữa câu (xong) · TF5b-gobo — gobo mặc định tắt (xong) | — |
| 10 | TF4c-chu-rung — sửa chữ rung 15Hz ở Chén 21 (xong, 1abe0f1) | — |
| 11 | TC1 — engine không tự viết caption/bình luận; nhận từ skill sáng tác, kiểm, lưu (xong, 8b047d5) | — |
| 12 | TC2 — đóng gói zip skill sáng tác (CHỈ sau khi chủ kênh báo skill đã chốt) | `Đọc tasks/TC2-dong-goi-skill-sang-tac.md và làm.` |
| 13 | TK1 — tab Kho câu + Dựng chén + ghi liên kết (code xong; CHỜ chủ kênh thử ghi thật 1 câu) | — |
| 13b | TK1b — dọn UX/UI hộp Kho Nội Dung (một đường Dựng chén, phân vai tab, thẻ câu đủ thông tin) — LÀM TRƯỚC khi thử TK1 | `Đọc tasks/TK1b-giao-dien-kho-cau.md và làm.` |
| 13c | TQ1 — xuất thử 3 mức chất lượng (base/hq/hq-grain) để so trên TikTok, không đổi mặc định | `Đọc tasks/TQ1-thu-chat-luong-xuat.md và làm.` |
| 13d | TQ2 — hq làm mặc định xuất, xoá nhánh hạt ffmpeg chết, thử hạt engine x1.0/x1.6 | `Đọc tasks/TQ2-chat-luong-mac-dinh.md và làm.` |
| 13e | TD1 (GPT) vòng 2 bị trả: nhìn ra tường (19:10), làm vòng 3 → TQ3 (Agent A) nền giấy có chất liệu + ánh sáng (TQ2 đã xong) | `Đọc tasks/TD1-thiet-ke-nen-giay.md và làm.` (GPT) rồi `Đọc tasks/TQ3-nen-giay.md và làm.` (Gemini) |
| 13f | TQ3b (Agent A) thử `paper()` của Remotion nướng tấm giấy bằng code, so với tấm GPT; THỬ NGHIỆM, không đổi mặc định |
| 13g | TD2 (Agent D, GPT) thiết kế "trang vở viết thơ": kẻ ngang/lề đỏ chỉ ở vùng header + quote, không chạm sân khấu; chủ kênh chọn trước khi giao code |
| 13h | TK3 (Agent A) luồng Kho câu → Gemini → Dán Gói Chén còn 2 chạm: dựng chép câu, nạp 1 chạm, quy tắc chọn đích, hộp thoại gọn, tách Cài Skill |
| 14 | TK2 — Gắn câu chén cũ + kéo caption/mồi vào đường TC1 (sau khi TK1 được thử thật) | `Đọc tasks/TK2-gan-cau-keo-caption.md và làm.` |
| — | Sau đó: làm 2–3 Chén thật qua làn tự do, rồi mới quyết thêm gì | |
GHI NHẬN (23/11, CHƯA XỬ LÝ — chủ kênh bảo để đó): **Kho kịch bản** (`data/stage-scripts.json` 113 kịch bản + `data/vault-meta.json` 129 mục) phình lên mỗi lần tạo/thử Chén. Số liệu: 24 Chén chỉ dùng 22 kịch bản trong kho, 92/113 mồ côi; xuất video đọc kịch bản từ kho theo `sceneId` (`hydrateFreshStageScriptForRender`), Chén không tự mang `motion.stageScript` → KHÔNG xoá thẳng được. Hai hướng: **A** chuyển kịch bản mồ côi sang `data/archive/` (giữ mẫu tham chiếu C19/q001 và thứ `gen-stage-skill`/`check-goi`/`qa-matrix-v85`/`stage-audit` đọc; không đổi hành vi); **B** Chén tự mang kịch bản, thử/preview không ghi vào kho (đổi hành vi xuất, cần bit-exact, làm sau A). Chờ chủ kênh chọn A hay A+B rồi mới viết task.

TẠM DỪNG: T8-DNA-b, các họ đạo cụ (T8-HO), mọi luật mới.

## Sau mỗi task
Nhắn Claude "xong <tên task>" → Claude duyệt, commit (A) hoặc gộp nhánh (B), rồi báo task tiếp theo.

## Đừng
- Giao 2 task engine cùng lúc cho 2 agent.
- Mở `Quotes` cho Agent B, hoặc `Quotes-B` cho Agent A.
- Chạy `npm run gen:skill` ở Agent B.
