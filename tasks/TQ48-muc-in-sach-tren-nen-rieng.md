# TQ48 — Mực "in sách": chữ, sân khấu và vật đỏ ăn vào thớ giấy (thử trên nền riêng B)

Mở rộng ĐÚNG cơ chế mực thớ giấy `TN_MUC` (`PAPER_INK_VALUES` trong `src/theme/paperLibrary.ts`, mặt nạ `muc/<id>.png`, khối mask trong `src/compositions/QuoteVideoComposition.tsx` ~dòng 344–400; dòng #29 `BAN-DO-HE-THONG.md`). KHÔNG dựng cơ chế mực thứ hai. Thêm một giá trị mới, **mặc định TẮT**.

## Vì sao
Chủ kênh (4/12) muốn video trên nền giấy mới cho cảm giác vật lý như cầm một trang sách in thơ. TQ47 cho thấy chữ và hình đang "nổi" trên giấy: nét vector sắc tuyệt đối, mặt trời đỏ là mảng phẳng như nhãn dán. Điều phối đã dựng thử 3 bản, chủ kênh chọn **bản 2: giữ nguyên bố cục, chỉ đổi cách in mực**.

## Tham chiếu (mục tiêu nhìn, đã commit cùng task)
`docs/tham-chieu/in-muc/`:
- `mock-trang-in-3-buoc.png`: bản 1 hiện tại · **bản 2 (đích)** · bản 3 (không làm).
- `mock-trang-in-crop-100.png`: crop 100% chữ và mặt trời.
- `mock-ban-2-in-muc-1080x1920.png`: bản 2 đủ khung.
- `mock-ban-2-in-muc.py`: cách đã dựng bản 2 (Python/PIL trên khung render TQ47). Là tham số tham khảo, KHÔNG phải code để chép vào engine.

## Làm gì
1. **Giá trị mới `TN_MUC=in`** ("In sách") trong `PAPER_INK_VALUES`/`PAPER_INK_META`/`normalizePaperInk`, có nút trong ô "Thử nền giấy". Chỉ có tác dụng khi nền là `ts`/`ts:<id>`/`ts:rieng:<id>` (như các mức mực hiện có). Các mức `off`/`nhe`/`vua`/`mep` giữ nguyên bit-exact.
2. **Ba hiệu ứng của `in`** (tham số trong bản 2, bám theo chứ không cần khớp số tuyệt đối):
   - **Mực ăn theo thớ**: độ phủ mực giảm ở sợi giấy nổi sáng và tăng nhẹ ở rãnh: `phủ' = phủ × (1 − 0,16·hp − 0,05·biến_thiên_chậm − 0,06·lốm_đốm)`, kẹp `0,55..1,15`. `hp` = độ sáng nền trừ bản làm mờ Gauss σ≈2,5px (ở 1080×1920), chuẩn hoá theo độ lệch chuẩn. Tạo mặt nạ này **tĩnh** từ chính tấm nền (mở rộng `scripts/nen-chinh-tam.mjs`, sinh thêm `muc/<id>-in.png` hoặc tương đương khi nạp nền riêng/khi chạy lệnh cho thư viện); không tính lại mỗi khung, không nhảy giữa các khung.
   - **Mép mực loang nhẹ**: làm mềm mép σ≈0,45px rồi tăng phủ ≈×1,12 (ink gain). Không mờ chữ thấy được bằng mắt ở 100%.
   - **Mực đen ngả ấm**: mực chữ/nét `≈ #2A241F` thay `#1E1B18` CHỈ khi `in` (đỏ giữ nguyên họ chu sa).
3. **Phạm vi áp**: khối chữ quote (cả phần đỏ), header "CHÉN XX — TIÊU ĐỀ", "• TRÀ NGUỘI", **và sân khấu** (nhân vật, đường đất, núi, **vật đỏ**, vòng nét đứt). Sân khấu khi `in` chuyển sang hoà `multiply` lên giấy (hiện để "nguyên sắc") để thớ giấy lộ qua như mực in. Khi KHÔNG phải `in`, sân khấu giữ đúng như hiện nay.
4. **Không đổi**: bố cục, toạ độ, cỡ chữ, font, `TN_KHOI`, nhịp, thanh đỏ dọc, bìa (bìa tự xuất dùng cùng mức mực nếu đang chọn; nêu rõ trong báo cáo), tên file.
5. **Dọn kho nền riêng** (chủ kênh bỏ A-nhẹ): CHUYỂN (không xoá) `public/nen-giay/nen-rieng/a-nhe.png`, `b-manh-2.png` cùng `muc/` và `.meta/` tương ứng sang `public/nen-giay/nen-rieng/da-go/`. Studio không còn liệt kê hai tấm này; `ts:rieng:a-nhe`/`ts:rieng:b-manh-2` rơi về xoay vòng như id không tồn tại (TQ46). Chỉ giữ `b-manh`.
6. Cập nhật `docs/BAN-DO-HE-THONG.md` dòng #29 và dòng "Thay đổi hành vi".

## Không làm
Không dàn trang theo tờ giấy, không đổi font, không bỏ thanh đỏ (bản 3, để sau). Không đổi màu chữ khi không ở `in`. Không bật `in` mặc định cho bất kỳ nền nào. Không chuyển động khung.

## Bằng chứng (`qa-artifacts-ci/TQ48-in-muc/`, báo cáo ≤ 10 dòng)
- Chén 21 trên `ts:rieng:b-manh`, render thật, so 2 bản: `TN_MUC=off` vs `TN_MUC=in`. Ảnh ghép đủ khung (khung chữ hiện đủ, và khung vật đỏ rõ nhất) đặt cạnh `mock-ban-2-in-muc-1080x1920.png`; crop 100% ba vùng: dòng thơ, mặt trời đỏ, "• TRÀ NGUỘI".
- **Ổn định**: 8 khung liên tiếp ở đoạn tĩnh, độ lệch trung bình vùng chữ và vùng sân khấu ≈ 0 (mặt nạ không nhấp nháy).
- **Đọc được**: tương phản mực chữ trung vị và p1 ở 3 vùng, vật đỏ trung vị, trước/sau (cùng hàm đo TQ47). Không vùng nào kém hơn `off` quá 10%.
- **Dung lượng**: MB/bitrate MP4 `off` vs `in`. Và một bản đã nén lại kiểu TikTok (H.264 ~2,5 Mbps) cho `in`, chụp crop 100% để xem thớ còn thấy không.
- **Bit-exact**: một Chén trên `ts` xoay vòng với `TN_MUC=off` và với `TN_MUC=vua`: khớp từng pixel với `HEAD` trước task. Bìa của Chén đó không đổi.
- Ảnh Studio: nút "In sách" trong ô Thử nền giấy; danh sách nền riêng chỉ còn `b-manh`.
- `typecheck`, `ui:build`, `qa:ci` xanh; unit test `normalizePaperInk('in')`. `git diff --stat` trong `src/theme/paperLibrary.ts`, `src/compositions/QuoteVideoComposition.tsx` (và file sân khấu nếu cần để multiply), `scripts/nen-chinh-tam.mjs`, `server/**`, `studio-ui/src/**`, test, docs.
