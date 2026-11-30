# TQ21 — Nền thư viện `ts` thành MẶC ĐỊNH cho `MINIMAL_LIGHT` (`TN_NEN_TAM=p5` để về nền cũ)

Đọc trước: AGENTS.md, BAN-DO-HE-THONG (dòng 29), phần TQ6 + TQ15 trong tasks/REPORT-TF.md.

## Quyết định chủ kênh (30/11)
Đã xem nền `ts` (7 tấm GPT vẽ, xoay vòng theo mã Chén) trên TikTok thật, thấy có sức sống hơn nền `p5` cũ → dùng làm mặc định. Giữ nguyên mọi tuỳ chọn khác (mực, font, giữ cỡ chữ vẫn TẮT mặc định).

## Làm gì (đổi MẶC ĐỊNH, không dựng cơ chế mới)
1. `resolvePaperBgConfig` (server) và đường preview Studio: khi `TN_NEN` rỗng và theme là `MINIMAL_LIGHT` (hoặc không có theme), `paperTexture` mặc định = `ts` (xoay vòng), `paperLight = off`, `paperTone = xam` (tấm `ts` đã chứa ánh sáng nên bỏ qua `TN_NEN_SANG`/`TN_NEN_MAU` như TQ15 đã làm). Không đặt gì = `ts`.
2. Quay về nền cũ: `TN_NEN_TAM=p5` (hoặc `p1` / `min`) giữ y như trước; `TN_NEN=cu` vẫn ép nền cũ hẳn; `TN_NEN=giay` vẫn ép giấy mọi theme; `MINIMAL_DARK` và `WARM_NOIR` **giữ nguyên nền cũ** (không dùng `ts`, vì 7 tấm là giấy sáng).
3. Ô "Thử nền giấy": mục "Như hiện tại" nay nghĩa là `ts` xoay vòng; thêm/giữ một nút rõ "Nền cũ (p5)" để chủ kênh quay lại từng Chén. Huy hiệu hiển thị tấm thực tế bốc ra (id tấm).
4. Ghi tấm thực tế vào `output/<id>/metadata.json` (`paperTexture` = `ts:<id>`, `paperFlipX`) để truy vết; KHÔNG thêm trường vào cup JSON, không đổi cách bốc tấm (`(hashPaperSeed >>> 9) % 7`, lật `paperFlipX`).
5. Chén cũ đã đăng: 7 Chén `quote-001..007` giữ nền cũ (như tiền lệ `isLegacyTimingCup`); các Chén khác khi xuất lại sẽ đổi nền theo `ts` — nêu rõ trong báo cáo và BAN-DO để chủ kênh biết, KHÔNG tự thêm luật.
6. Cập nhật BAN-DO dòng 29 + "Thay đổi hành vi" (**ĐỔI mặc định**, cách quay lại). Thêm vào dòng 29 một **ghi chú treo**: "dung lượng file nền `ts` ≈ +40% so với `p5` (Chén 32: ≈ 5.4 → 7.5 MB, chạm trần `max 5M`); `tasks/TQ19-do-dung-luong-nen-ts.md` chưa chạy, chủ kênh tạm bỏ qua".

## Bằng chứng cần có (REPORT-TF.md)
- **Đổi đúng chỗ, giữ đúng chỗ**: 
  - `MINIMAL_LIGHT` không đặt biến nào → ra `ts` (in dòng log tấm bốc ra và hậu tố/metadata `ts:<id>`);
  - `TN_NEN_TAM=p5` → khung Chén 32 f=600 **bit-exact** với một bản chụp `p5` chụp ngay trước khi sửa (cùng `quote-032.json` hiện tại; ghi sha256 + diffPx = 0);
  - `MINIMAL_DARK` và `WARM_NOIR`: khung giữ nguyên bit-exact trước/sau (1 Chén mỗi theme, vd `quote-008` WARM_NOIR, `quote-009`);
  - `TN_NEN=cu`: bit-exact với trước;
  - `quote-001..007`: giữ nền cũ, bit-exact.
- Ảnh ghép 12 Chén liên tiếp (quote-021..032) ở mặc định (không đặt biến nào): mỗi Chén ra tấm nào + lật hay không; đủ 7 tấm xuất hiện.
- Studio: ảnh chụp ô "Thử nền giấy" thấy "Như hiện tại" = `ts` và nút quay về `p5`.
- `typecheck`, `ui:build`, `qa:ci` xanh (cập nhật unit test TQ6 đang khẳng định mặc định `p5`; thêm test cho mặc định `ts` + `TN_NEN_TAM=p5`).

## ĐỀ XUẤT (không làm, mặc định TẮT)
Trộn bit (avalanche) trước `% 7` nếu thấy các Chén liền nhau hay trùng tấm; khoá tấm theo từng Chén; hồ sơ xuất riêng cho `ts` (liên quan TQ19).

## Không làm
Không đổi hồ sơ xuất `base`/`hq`, mực, font, giữ cỡ chữ, tấm nền, cup JSON. Commit chỉ file của task này (đừng đụng `.agents/`, `data/`, `docs/DE-XUAT.md`, `docs/NHAT-KY-QUYET-DINH.md`, `public/nen-giay/ghi-chu-thiet-ke.md`, `tam-giay-*.png`).
