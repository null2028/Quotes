# TQ9 — Chữ quote về `cu` (400/600) làm MẶC ĐỊNH (chủ kênh thấy bản 500 nặng khi xem thực tế)

Agent A (Gemini) làm. Điều phối: Claude. 25/11.

## Quyết định của chủ kênh
Sau khi xem video thật, bản mặc định `500` (thân 500, pivot/bold 700, sàn thơ 38px, TQ8) "hơi nặng". Quay lại chữ cũ: **`cu`** = thân 400, pivot/bold 600, sàn thơ 38px. Đây là đảo lại đúng quyết định TQ8, không phải hệ thống mới. Ghi vào nhật ký.

Ghi chú kỹ thuật: sàn cỡ thơ của `cu` và `500` đều là 38px (cùng `LAYOUT_TOKENS.typography.minFontSize`), nên cái đổi chủ yếu là ĐỘ ĐẬM. Cỡ chữ từng Chén chỉ lệch vì chữ đậm chiếm bề ngang hơn (TQ8 báo Chén 15, 21 `40→39px`, Chén 26 `42→41px`, Chén 22 thêm dòng nối); về `cu` thì các Chén này phải trở lại như trước TQ8.

## Việc làm
1. Đổi mặc định khi KHÔNG đặt `TN_CHU` thành `cu` ở MỘT chỗ: `resolveQuoteTextStyleConfig()` trong `src/theme/palettes.ts` (và nơi đọc `resolveQuoteTextStyleEnv` trong `server/renderQueueService.ts` nếu có điều kiện riêng). Giữ `TN_CHU=500` (tường minh) và `TN_CHU=500s40` để thử như cũ. Giá trị lạ → dùng mặc định mới `cu`. Không đổi font, màu, layout, vùng quote, nền giấy.
2. Preview, Studio, Remotion preview và xuất phải cùng mặc định `cu` (chỉ rõ nơi mỗi đường đọc cấu hình trong báo cáo). Dòng log đầu mỗi lần render/preview in chế độ chữ đang dùng (nếu đã có thì giữ, cập nhật chữ "mặc định").
3. Cập nhật `AGENTS.md` (dòng chuẩn xuất/chữ), `docs/BAN-DO-HE-THONG.md` (dòng #19: mặc định `cu`, `TN_CHU=500` để dùng bản đậm, mục "Thay đổi hành vi"), `docs/NHAT-KY-QUYET-DINH.md` (1 dòng 25/11, lý do: xem thực tế thấy nặng).
4. Cập nhật unit test trong `scripts/qa-gates-ci.mjs`: không đặt `TN_CHU` → 400/600/sàn 38; `TN_CHU=cu` → như trên; `TN_CHU=500` → 500/700/38; `500s40` → 500/700/40; giá trị lạ → `cu`.

## Ràng buộc
- Chỉ áp cho các lần xuất SAU; video đã đăng không đổi. Không dựng lại video nào trừ khi cần đo (nếu cần ghi vào `videos/thu-chat-luong/`, không ghi đè bản có sẵn).
- Không sửa `data/cups/*.json`, không thêm tuỳ chọn Studio UI, không đụng `TN_DUOI`, `TN_NEN`.
- Không gom `data/`, `.agents/`, `docs/TON-DONG.md`, `docs/DE-XUAT.md`, `docs/thiet-ke/`, `_tmp_review/`, `_to_delete/` vào commit.
- `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` xanh.

## Tiêu chí ĐẠT (bằng chứng thật)
- [ ] Không đặt `TN_CHU` → 3 khung mẫu Chén 23 (180/640/cuối) trùng SHA-256, `0 px` với `TN_CHU=cu` tường minh; và trùng với khung dựng từ commit TRƯỚC TQ8 (`376a777`, tức mặc định cũ), `0 px`. (Lưu ý các thay đổi khác từ đó, ví dụ đuôi ngắn `TN_DUOI` đổi thời lượng nên chọn khung đối chiếu cùng chỉ số khung còn hợp lệ, hoặc đặt `TN_DUOI=cu` khi đối chiếu; ghi rõ cách đối chiếu.)
- [ ] `TN_CHU=500` tường minh → khung khớp bản `500` cũ (`0 px`) trên 1 khung mẫu.
- [ ] Bảng Chén × mặc định mới: cỡ chữ, số dòng nối, chạm trần y=1538; xác nhận Chén 22 hết dòng nối thêm, Chén 15, 21 `39→40px`, Chén 26 `41→42px` (hoặc ghi rõ nếu lệch).
- [ ] Preview và xuất dùng cùng mặc định.
- [ ] `typecheck`, `ui:build`, `qa:ci` xanh.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TQ9": diff chính, bảng, dòng "Thay đổi hành vi". Commit CHỈ file của task. Xong thì báo "done".
