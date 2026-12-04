- **TF1 (Làn tự do chính thức)** — Thêm cờ `"che_do": "tu_do"` vào `StageScriptSchema` (`stageScriptSchema.ts`), `isFreeModeStageScript` (`legacySceneIds.ts`, không dùng `legacy`), và giữ `customPropsResolved` trong `stageScriptRegistry.ts`; chuyển `SCRIPT_C19_NET_DAT_NAY_MAM` trong `data/stage-scripts.json` sang `che_do: "tu_do"` (bỏ `legacy: true`).
- Thêm `validateFreeModeStageScript()` trong `src/stage/stageValidator.ts` quét mỗi `0.25s` chỉ kiểm vỡ hình (không TEMPO/cử chỉ/kho): **chặn cứng** không đúng 1 vật đỏ (đếm cả `teaCupRed`, `atmosphere` accent/`leaves`, khói/emitter đỏ, đoạn đường đỏ) & hình tràn lên tiêu đề/khối chữ; **cảnh báo vàng kèm `timeSec`** cho đè/xuyên, lơ lửng > 3px không mặt đỡ, ngồi không mặt ngồi, cỡ Lữ khách lệch > 25% so với `LU_KHACH_HEIGHT_RATIO`, và vật đỏ cuối < `MIN_RED_AREA_PX2`.
- Ô nhập & CLI (`geminiBundleBridge.ts`, `GeminiBundleImportModal.tsx`, `server/cupStore.ts`, `server/sceneManagerService.ts`, `scripts/check-goi.mjs`): nhận StageScript `tu_do` bọc trong Chén, hiện cảnh báo vàng, chỉ khoá nút Nhập khi có lỗi chặn, lưu nguyên văn `scriptGoc` (tương tự `goiChenGoc`); `check-goi.mjs` tự nhận dạng cả Gói Chén lẫn `tu_do` (`<file> [sceneId]`).
- Thay đổi hành vi: Mở làn chính thức `che_do: "tu_do"` cho kịch bản sáng tạo tự do (`shapes`/`altShapes`/toạ độ/timeline) thay vì mượn `legacy: true`, Gói Chén giữ nguyên (đã cập nhật mục 1 & 2 trong `docs/BAN-DO-HE-THONG.md`).
- Kiểm tra: `npm run typecheck` + `studio-ui` `tsc --noEmit` 0 lỗi; `check-goi` `q001`/`w051`/`chen18-v2` đều ✅ OK; `check-goi data/stage-scripts.json SCRIPT_C19_NET_DAT_NAY_MAM` ✅ QUA (`0 lỗi chặn cứng, 1 cảnh báo vàng` `FLOATING_OBJECT@8.50s` `-3.1px`, `stage-preview quote-019.json` dựng 6 khung sạch); bản cố ý sai bị ❌ CHẶN (exit 1: `STAGE_OVERFLOW@1.00s`, `RED_OBJECT_RULE@5.50s` 2 nguồn đỏ `vat_do_1 + hero.chen_tra`, cảnh báo `FLOATING_OBJECT@0.75s` `19.9px`).

---
- **TF2 (Director Preview macOS + Linux arm64)** — Thay toàn bộ `PY_RASTERIZER`/CoreSVG trong `scripts/stage-preview.mjs` bằng `@resvg/resvg-js` (cài `2.6.2`, hỗ trợ sẵn `darwin-arm64` & `linux-arm64`), thêm launcher `scripts/run-preview.mjs` + script `npm run preview -- <file.json> [sceneId] [--out=...]` tự tải binary native (`@esbuild/linux-arm64`, `@resvg/resvg-js-linux-arm64-gnu`) vào `/tmp/tra-nguoi-native-*` khi chạy trên Linux gắn chung `node_modules` macOS (hoặc dùng 1 dòng `npm install --no-save --force @esbuild/linux-arm64 @resvg/resvg-js-linux-arm64-gnu` nếu offline).
- Đồng bộ 1:1 với Studio (`computeTimelineSync` `AUTO_SEED`, `resolveVisualDNA`, `resolveLayoutGeometry`, `stageTuning`, `DeclarativeStagePlayer`, khối chữ & header): ghép 1 ảnh gồm đầu ảnh (`commit + thời lượng + seed`) + **6 khung tổng quan + 8 khung dày quanh cú lật (`pivot −0.5s → +3.0s`) + mỗi thời điểm `t` TF1 cảnh báo**.
- Thay đổi hành vi: `scripts/stage-preview.mjs` không còn phụ thuộc macOS CoreSVG và chuyển từ dải 6 khung sang tờ Director Preview đầy đủ (`6 + 8 + cảnh báo TF1`) thống nhất 1 lệnh `npm run preview` cho cả Gói Chén & `tu_do` (đã cập nhật mục 1 & dòng #7 trong `docs/BAN-DO-HE-THONG.md`).
- Kiểm tra: `npm run typecheck` 0 lỗi; `npm run preview -- data/cups/quote-019.json` (15 khung: 6+8+1 cảnh báo `FLOATING_OBJECT@8.75s`, `14.5s · 870f · seed 3647137611`), `npm run preview -- data/stage-scripts.json SCRIPT_C19_NET_DAT_NAY_MAM` (15 khung, `14.0s`) và `npm run preview -- docs/goi-mau/q001.json` (14 khung, `16.0s · 960f · seed 908774101`) đều chạy sạch; ảnh so sánh 1:1 khung `f=513` (`t=8.55s`) preview vs MP4 Remotion thật của `quote-019` (`tu_do`) tại `qa-artifacts-ci/TF2-preview-vs-mp4.png` khớp đường đất, nhân vật, mầm đỏ, mây, camera và khối chữ.

---
- **TF3 (Sửa 3 lỗi đã có bằng chứng)** — (1) `E-b` (`src/stage/semanticStage.ts`): đồi `tn_doi_trai`/`tn_doi_phai` và cây `tn_cay` của `boi_canh.bo: "thien_nhien"` tự dời/thu nhỏ/bỏ bớt né cụm nhân vật & vật đỏ (`redX ± 30`, không còn cố định `x=144/392`); (2) `E-c` (`src/stage/DeclarativeStagePlayer.tsx`): bỏ khối kéo dài đường đất theo zoom của T7e (`renderTerrain = effectiveTerrain`), tôn trọng đúng `startX`/`endX` ở mọi mức zoom.
- (3) Dấu phiên bản & log (`server/index.ts`, `server/studioDesktop.ts`, `studio-ui/src/components/GeminiBundleImportModal.tsx`, `scripts/stage-preview.mjs`): `/api/health` + `data/studio-runtime.json` trả `commit · startedAtLabel` hiển thị ngay trên tiêu đề ô nhập và đầu ảnh preview; tắt log HMR lặp của Vite (`createQuietViteLogger`) và xoay vòng `data/studio-desktop.log` giữ ~10MB (`8MB` + `2MB` `.log.1`, đã giảm log thật từ `878MB` xuống `0B` + `2.0MB`).
- Thay đổi hành vi: `thien_nhien` không còn che vật đỏ, đường đất không còn tự kéo vượt `startX`/`endX` khi đẩy máy, ô nhập & preview gắn dấu `commit · giờ khởi động server`, và log desktop xoay vòng ~10MB không spam HMR (đã cập nhật dòng #7 & #12 trong `docs/BAN-DO-HE-THONG.md`).
- Kiểm tra: `npm run typecheck` + `studio-ui` `tsc --noEmit` 0 lỗi; `/api/health` trả `cfee487 · 14:45:29 19/11`; `check-goi` gói `thien_nhien` + `sprout` đỏ ở `giua` & `giua_phai` đều ✅ OK (0% che); ảnh kiểm chứng từ luồng preview TF2 tại `qa-artifacts-ci/TF3.png` xác nhận cả 2 vị trí `sprout` đều thoáng và `SCRIPT_C19` (`startX=130, endX=410`) ở `zoom 1.1×` giữ đúng độ dài đường đất.

---
- **TF4 (Skill đạo diễn Gemini Web viết Làn tự do)** — Cập nhật `scripts/gen-stage-skill.mjs` sinh tự động từ code (`stageScriptSchema.ts`, `stageGeometry.ts`, `stageConstants.ts`, `terrainSystem.ts`, `quote-019.json`, `stage-scripts.json`) thêm 2 file vào zip: `references/lan-tu-do.md` (50 dòng: đủ trường StageScript, khung `viewBox`, quy ước `y` theo `layer`, `shapes`, `timeline`, danh sách CHẶN/CẢNH BÁO 1 dòng/mục) và `references/c19.json` (Chén 19 nguyên văn).
- Cập nhật `SKILL.md` (49 dòng ≤ 80): Bước 3 có 2 lối — **mặc định Làn tự do (`"che_do": "tu_do"`)**, **Gói Chén là lối tắt** khi chủ kênh nói `"gói chén"` (ràng buộc kho tầng A/B/C và "chỉ mô tả những gì Gói Chén thể hiện được" chỉ áp cho lối tắt); cập nhật `GoiChenValidationError.isFreeMode` (`geminiBundleBridge.ts`) & nút `"Copy lỗi cho Gemini"` (`GeminiBundleImportModal.tsx`) dùng đúng câu mở đầu `"Kịch bản làn tự do của bạn..."` cho `tu_do`, và `SKILL.md` hướng dẫn sửa đúng cho cả 2 lối.
- Thay đổi hành vi: Skill Gemini Web chuyển mặc định sang Làn tự do (`tu_do`), Gói Chén thành lối tắt, và nút Copy lỗi phân biệt rõ Làn tự do vs Gói Chén (đã cập nhật mục 1 & dòng #23 trong `docs/BAN-DO-HE-THONG.md`; ngoài phạm vi: `visualDnaResolver.ts` hiện vẫn có thể xoay layout `WINDOW_FRAME` trên `tu_do`).
- Kiểm tra: `npm run gen:skill` sạch (`dao-dien-tra-nguoi.zip` 20.2 KB gồm đủ 6 file, có `references/lan-tu-do.md` + `references/c19.json`); `check-goi` `references/c19.json` ✅ QUA; `npm run typecheck` + `studio-ui` `tsc --noEmit` 0 lỗi; đóng vai Gemini Web chỉ đọc zip viết kịch bản `tu_do` mới (`SCRIPT_TF4_O_CUA_SANG_DEN` — *"Chiều mưa đi mãi một mình / … / Bỗng thấy ô cửa sáng đèn chờ cơm"*) → `check-goi` ✅ QUA (`0 lỗi chặn cứng, 0 cảnh báo vàng`) và `npm run preview` → `qa-artifacts-ci/TF4.png` (14 khung sạch).

---
- **TF5 (Làn tự do: engine không tự thêm gì kịch bản không ghi)** — `src/engine/visualDnaResolver.ts`: thêm nhánh `isFreeModeStageScript(script)` cố định mặc định tĩnh `shotMode: 'SOLID_SCENE'`, `layout: 'CLASSIC_TOP_STAGE'`, `lightingGobo: 'NONE'` (trừ khi `spec` ghi rõ), seed chỉ còn đổi chống trùng (`horizonOffsetPx`, `motes`, `vignetteCenter`); `src/stage/trackCompiler.ts`: tắt `pivotMechanic` / `autoPush` / `autoLiftY` / thở `panX` trên `tu_do` (camera chỉ theo `camera` & `timeline[]` kịch bản) và bỏ ép V8.6.1 `1.5s` / `Math.min` cho vật/nhân vật `tu_do` có cue `drawProgress` hoặc `enterAt` kèm `fadeDuration` (giữ nguyên Gói Chén & 51 legacy).
- Thay đổi hành vi: Kịch bản `tu_do` không còn bị seed bốc `MACRO_PROP` (làm mờ Lữ khách 14%), `WINDOW_FRAME`, gobo hay `PULLBACK_REVEAL`, và giữ đúng nhịp `drawProgress`/`enterAt+fadeDuration` kịch bản ghi (đã cập nhật mục 2 dòng #1–#5, #8 & mục 3 dòng #1, #10, #11 trong `docs/BAN-DO-HE-THONG.md`).
- Visual DNA trước → sau (khi không gán `visualDNA` thủ công): `quote-019`: `gobo WARM_LANTERN → NONE`, `pivotMechanic PULLBACK_REVEAL → tắt trên camera`; `quote-020` (xoá `visualDNA`/`forceSolidStyle`/`solid_style`): `shotMode MACRO_PROP → SOLID_SCENE` (`hero.opacity` từ mờ 0.14 → **1.00**), `gobo WARM_LANTERN → NONE`, `pivotMechanic PULLBACK_REVEAL → tắt trên camera`.
- Kiểm tra: `npm run typecheck` 0 lỗi; test `tu_do` có `enterAt+fadeDuration=0.4s` & cue `drawProgress=0.4s` đều đạt `1.0` đúng nhịp không bị ép `1.5s`; `check-goi docs/goi-mau/q001.json` ✅ OK (`16.0s`); preview C19 + C20 (bản đã xoá `forceSolidStyle`/`solid_style`, Lữ khách đậm 100%) tại `qa-artifacts-ci/TF5.png`.

---
- **TF6 (Nhịp hiện chữ chủ kênh đặt + sửa thanh cỡ chữ)** — Thêm 2 ký hiệu nhịp `" / "` (tách nhịp cùng dòng) & `"+"` đầu dòng (nối nhịp dòng trên) trong `timelineSync.ts` (`chunks[]`, `totalBeats`, `countQuoteBeats`, `stripBeatMarkers`), `AdaptiveTypography.tsx`, `stage-preview.mjs`, `captionBuilder.ts`, `validator.ts`, `goiChenParser.ts`; ô biên tập (`StoryDirectorDesk.tsx`) hiện thêm `"N nhịp"` cạnh `"N dòng"` và lưu nguyên ký hiệu trong `segments`; `gen:skill` bổ sung mô tả 2 ký hiệu vào Bước 1 `SKILL.md` (50 dòng) & `lan-tu-do.md`.
- **Nguyên nhân thanh cỡ chữ nhảy**: nút đặt lại `42px` trước đây hiện/ẩn có điều kiện ngay bên phải thanh kéo nên vừa nhích khỏi `1.00x` đã đẩy cả thanh trượt lệch sang trái dưới con trỏ, cộng thêm bước `0.02x` làm tròn px không đều và phản hồi lưu `updateCup` cũ chưa chặn ghi đè khi đang kéo → đã sửa sang bước `1px` (`38–48px`), nút `"↺ 42px"` cố định chỗ (`w-[54px]`), giữ state kéo cục bộ và chặn phản hồi lưu cũ bằng `saveSeqRef` (`App.tsx`).
- Thay đổi hành vi: Engine chia đều thời gian hiện chữ theo tổng số nhịp (không có ký hiệu giữ nguyên 100% từng frame), ẩn hoàn toàn `"+"`/`" / "` trên video/ảnh bìa/caption/tên file, và đổi thanh cỡ chữ Studio sang bước 1px mượt tay (đã cập nhật dòng #19 & #23 trong `docs/BAN-DO-HE-THONG.md`).
- Kiểm tra: `npm run gen:skill` + `npm run typecheck` + `studio-ui tsc --noEmit` 0 lỗi; Chén 19 (không ký hiệu) khớp 100% từng frame trước/sau (`dur=870f, pivot=394f, line_1..5` không đổi); Chén 20 (4 nhịp, `16.0s`): Nhịp 1 `0.35s` (dòng 1+2), Nhịp 2 `2.30s` (dòng 3), Nhịp 3 `4.25s` (`"Dám dừng lại,"`), Nhịp 4 `6.20s` (`"cũng là bản lĩnh."`, `pivot=6.57s`), khung `f=345 (5.75s)` giữa nhịp 3 & 4 chỉ thấy `"Dám dừng lại,"` tại `qa-artifacts-ci/TF6.png`.

---
- **PA-B (Thuật toán nhịp hiện chữ trọng số âm tiết + Thời lượng đàn hồi 8.5–24.0s, căn tự động)** — Nâng cấp `src/engine/timelineSync.ts` bỏ chia đều cứng `≤ 5.85s` sang 3 hồ sơ tốc độ tự động (`CONTEMPLATIVE_POEM` `0.32s/âm`, `LITERARY_PROSE` `0.30s/âm`, `WRY_BATHOS` `0.24s/âm`) tính $\Delta t_b = t_{\text{anchor}} + N_{\text{syl},b}\cdot\tau_{\text{syl}} + t_{\text{pause},b}$ trên từng nhịp (`+` & `" / "`) kèm khoảng nghỉ dấu câu/khổ và nín thở trước `pivotWord`, tự co giãn tổng thời lượng theo 4 dải `BAND_S/M/L/XL` (`8.5–24.0s`, né `15.0s`/`900f`); giữ nguyên 100% từng frame cho 7 Chén cũ `quote-001..007` (`isLegacyTimingCup`).
- Cập nhật `AdaptiveTypography.tsx` & `stage-preview.mjs` sang đường cong thấm mực `Ease-Out Cubic` (`0.65–0.95s` tuỳ hồ sơ), lượng tử hóa chu kỳ nguyên `K = round(T/T_natural)` cho Gobo/bụi giấy/chấm thở trong `MinimalistBackground.tsx`, cập nhật huy hiệu dải đàn hồi trong `StoryDirectorDesk.tsx` (không thêm nút tốc độ), `gen:skill` (`lan-tu-do.md`), `qa-gates-ci.mjs`, và viết tài liệu chuẩn `docs/THUAT-TOAN-NHIP-CHU-VA-THOI-LUONG.md`.
- Thay đổi hành vi: Chữ không còn bị nén cứng vào `5.85s` mà giãn tự nhiên theo số âm tiết từng nhịp (cùng `Ease-Out Cubic`), tổng thời lượng `AUTO_SEED` mở rộng từ `13.5–16.5s` sang 4 dải đàn hồi `8.5–24.0s` và chu kỳ ánh sáng tự chuẩn hóa theo bội số nguyên (đã cập nhật dòng #7 & #19 trong `docs/BAN-DO-HE-THONG.md`).
- Kiểm tra: `npm run gen:skill` + `npm run typecheck` + `studio-ui tsc --noEmit` 0 lỗi; 7 Chén cũ `quote-001..007` khớp 100% từng frame vs `HEAD`; 4 dải mẫu đạt chuẩn CPS (`BAND_S` 10 âm `9.0s / 8.5 CPS`, `BAND_M` Chén 08 `16.0s / 10.7 CPS`, `BAND_L` Chén 19 `17.5s / 8.6 CPS` & Chén 20 4 nhịp `17.5s / 10.3 CPS` / 5 nhịp `18.0s / 9.7 CPS`, `BAND_XL` 50 âm `24.0s / 12.5 CPS`, `B.1 = true`); `check-goi` `q001` & `SCRIPT_C19` đều ✅ QUA; preview Chén 20 `18.0s` (`0 cảnh báo`) tại `qa-artifacts-ci/PA-B-c20-preview.png`.

---
- **TS1 (Cài skill sáng tác `sang-tac-tra-nguoi` vào luồng Gemini Web)** — Mở rộng `scripts/gen-stage-skill.mjs` đóng gói thêm `.agents/skills/sang-tac-tra-nguoi/sang-tac-tra-nguoi.zip` đúng 5 file nguồn (`SKILL.md`, `references/giong-tra-nguoi.md`, `references/loi-mon.md`, `references/motif.md`, `scripts/kiem_cau.py`, không sửa nội dung, không đưa `__pycache__`) và in kích thước zip sáng tác ở dòng log cuối.
- Cập nhật `AGENTS.md` (thêm bước 0 sáng tác bằng `sang-tac-tra-nguoi` trước bước đạo diễn; đổi DNA ngôn từ sang 4 dải `S 6–13 · M 14–28 · L 29–42 · XL 43–58`, trần `48/58`), thêm cơ chế `#26` trong `docs/BAN-DO-HE-THONG.md`, và thêm dòng quyết định `2026-11-19` vào `docs/NHAT-KY-QUYET-DINH.md`.
- Thay đổi hành vi: `npm run gen:skill` xuất đồng thời cả `dao-dien-tra-nguoi.zip` và `sang-tac-tra-nguoi.zip` cho Gemini Web. **ĐỀ XUẤT** (ngoài phạm vi, chưa làm): (1) nới khoá `cau` 2–4 phần tử trong `goiChenParser.ts` cho thơ 5–6 câu dải L/XL; (2) bổ sung luật nhịp/biến chuyển phụ giữa bài cho dải L/XL vào `SKILL.md` đạo diễn.
- Kiểm tra: `npm run gen:skill` sạch (`dao-dien-tra-nguoi.zip` 20.7 KB gồm 6 file; `sang-tac-tra-nguoi.zip` 17.7 KB gồm đúng 5 file, 0 `__pycache__` qua `python3 -m zipfile -l`); `python3 .agents/skills/sang-tac-tra-nguoi/scripts/kiem_cau.py --cau "Tháng năm tất tả..." --lat "lại khỏe tưng"` → exit `0`, in `28 âm tiết · dải M · ~4 dòng hiển thị`.

---
- **TF7 (Đồng bộ skill đạo diễn với engine sau TF5/TF6/PA-B/TS1)** — Chỉ sửa `scripts/gen-stage-skill.mjs` rồi chạy `npm run gen:skill`: bỏ `"14–28 âm tiết"` đơn lẻ & `"2–4 dòng"` ở Bước 1 `SKILL.md` và `segments` của `lan-tu-do.md`, thay bằng 4 dải `S 6–13 · M 14–28 · L 29–42 · XL 43–58 âm tiết` (trần `48/58`, giới hạn thật là khung chữ, thời lượng tự tính `8.5–24s`); Bước 1 giữ nguyên văn câu chốt từ `sang-tac-tra-nguoi` (chỉ chia dòng + nhịp + cụm lật, không chấm/sửa lại).
- Bổ sung vào `lan-tu-do.md` (mục `camera`/`timeline`): 3 dòng sự thật engine TF5 (máy không tự đẩy/kéo/rung camera; không cần `visualDNA`/`forceSolidStyle`/`solid_style`; `drawProgress` & `enterAt+fadeDuration` chạy đúng nhịp kịch bản, không ghi thì mở màn mặc định) và 2 mẹo timeline (neo `"line_N"`/`"pivot"` ±s thay cho `"start+Xs"` dài; gộp 2 lệnh `toX`/`toY` chồng thời gian cùng target thành 1 lệnh liền).
- Thay đổi hành vi: Không thêm luật hay thay đổi hành vi engine — chỉ đồng bộ nội dung sinh trong `SKILL.md` & `references/lan-tu-do.md` (`.zip`) nói đúng 100% những gì engine hiện đang làm sau TF5/TF6/PA-B/TS1.
- Kiểm tra: `npm run gen:skill` sạch (`SKILL.md` **50 dòng ≤ 80**, `lan-tu-do.md` **55 dòng**, `dao-dien-tra-nguoi.zip` `21.3 KB`, `sang-tac-tra-nguoi.zip` `17.7 KB`); `grep` `"14–28 âm tiết|2–4 dòng"` trong 2 file trả `0` kết quả; `unzip -p … | diff` xác nhận zip khớp 100% file trên đĩa.

---
- **TS1 (Cập nhật đóng gói đủ 7 file cho `sang-tac-tra-nguoi.zip`)** — Cập nhật `SANG_TAC_FILES` trong `scripts/gen-stage-skill.mjs` đóng thêm `references/dang-bai.md` & `references/nhat-ky.md` (đủ 7 file nguồn, không sửa nội dung gốc, không đưa `__pycache__`), và đồng bộ dòng `#26` trong `docs/BAN-DO-HE-THONG.md` (`AGENTS.md` và `docs/NHAT-KY-QUYET-DINH.md` đã khớp đầy đủ từ lượt TS1 trước).
- Thay đổi hành vi: `npm run gen:skill` đóng đủ cả 7 file của skill sáng tác vào `.agents/skills/sang-tac-tra-nguoi/sang-tac-tra-nguoi.zip` (`25.3 KB`). **ĐỀ XUẤT** (ngoài phạm vi, chưa làm): (1) nới khoá `cau` 2–4 phần tử trong `goiChenParser.ts` cho thơ 5–6 câu dải L/XL; (2) bổ sung luật nhịp/biến chuyển phụ giữa bài cho dải L/XL trong `SKILL.md` đạo diễn.
- Kiểm tra: `npm run gen:skill` sạch (`dao-dien-tra-nguoi.zip` `21.3 KB` gồm 6 file; `sang-tac-tra-nguoi.zip` `25.3 KB` gồm đúng 7 file: `SKILL.md`, `references/giong-tra-nguoi.md`, `loi-mon.md`, `motif.md`, `dang-bai.md`, `nhat-ky.md`, `scripts/kiem_cau.py`, 0 `__pycache__`); `kiem_cau.py --cau "Tháng năm tất tả..." --lat "lại khỏe tưng"` → exit `0`, in `28 âm tiết · dải M · ~4 dòng hiển thị`.

---
- **TS1 (Đóng gói động toàn bộ `references/*.md` cho `sang-tac-tra-nguoi.zip`)** — Sửa `scripts/gen-stage-skill.mjs` tự quét `references/*.md` trong `.agents/skills/sang-tac-tra-nguoi/` cùng `SKILL.md` & `scripts/kiem_cau.py` (không hardcode, không sửa nội dung gốc, không đưa `__pycache__`), đồng bộ dòng `#26` trong `docs/BAN-DO-HE-THONG.md`.
- Thay đổi hành vi: `npm run gen:skill` tự động đóng đủ toàn bộ `references/*.md` hiện có (7 file `.md`, tổng 9 file, `28.6 KB`) vào `sang-tac-tra-nguoi.zip` mà không bỏ sót file mới (`do-dai.md`, `nguyen-ly.md`). **ĐỀ XUẤT** (ngoài phạm vi, chưa làm): `goiChenParser.ts` khoá `cau` 2–4 phần tử; `SKILL.md` đạo diễn chưa có luật nhịp cho dải L/XL.
- Kiểm tra: `npm run gen:skill` sạch (`dao-dien-tra-nguoi.zip` `21.3 KB` / 6 file; `sang-tac-tra-nguoi.zip` `28.6 KB` / 9 file gồm `SKILL.md`, 7 `references/*.md`, `scripts/kiem_cau.py`, 0 `__pycache__`); `kiem_cau.py` → exit `0`, in `28 âm tiết · dải M · ~4 dòng hiển thị`.

---
- **TF4 (Câu thơ không bị gãy dòng giữa câu)** — Nới nhẹ khối chữ trong `src/theme/palettes.ts` (`marginLeft` `132→116`, `quoteBlockWidth` `700→732`, mép phải `832→848`, mặt chữ `typographyMaxWidth` `678→710`; giữ nguyên vùng hình `stageLeft=132, stageWidth=816` kể cả `ASYMMETRIC_THIRD` trong `visualDnaResolver.ts`), đồng bộ thước Safe Đa Kênh `X=[116..848]` trong `LivePhonePreview.tsx`.
- Thay ước lượng ký tự (`clean.length / maxCharsPerLine`) trong `AdaptiveTypography.tsx` bằng đo bề rộng font `Noto Serif` thật (DOM span layout thật + fallback Canvas 2D `measureText`/hệ số tiếng Việt, tự đo lại sau `waitUntilDone()`); với `POEM` co ĐỀU cả khối tối đa về sàn `38px` (`≈0.88×`) để không gãy giữa câu, chỉ khi ở `38px` vẫn tràn mới xuống dòng và thụt dòng nối `1em` (`paddingLeft: '1em'; textIndent: '-1em'`); `PROSE` giữ cách ngắt cũ và hưởng bề rộng `710px`.
- Thay đổi hành vi: Khối chữ rộng `732px` (`X=[116..848]`), thơ tự co đều cỡ chữ theo đo font thật để giữ nguyên 1 dòng/câu thơ và chỉ thụt dòng nối `1em` khi tràn ở `38px` (đã cập nhật dòng `#19` trong `docs/BAN-DO-HE-THONG.md`; ngoài phạm vi: `scripts/qa-gates-ci.mjs` dòng 290/656 còn kiểm mốc cũ `132..832`).
- Kiểm tra: `npm run typecheck` + `studio-ui tsc --noEmit` 0 lỗi; render Remotion thật khung cuối cho (1) câu `"Văn dạy chấm phẩy đặt đâu cho tròn."` (nguyên 1 dòng, không gãy), (2) `q001` (đủ 4 dòng gọn trong `116..848`), (3) câu dài cố ý `>900px@42px` (co `38px`, dòng nối thụt `1em`) kèm lưới phủ `x=97/983` và `x=116/848` tại `qa-artifacts-ci/TF4.png` — 0 pixel lấn safe zone.

---
- **TF5 (Ánh sáng gobo: kiểm chứng nén TikTok & tắt mặc định)** — Xuất 5 đoạn MP4 4 giây (`f=519..758`) từ cùng cảnh `Q001` khung cuối cho 5 kiểu (`Phẳng tịnh`, `Bóng lá`, `Nan cửa`, `Đèn lồng`, `Sương hiên`), nén từng đoạn bằng `ffmpeg` kiểu TikTok (`H.264 ~2.5 Mbps`: `844–1028 KB`) rồi ghép thành 1 video 5 ô (`1620×640`, 4.0s) tại `qa-artifacts-ci/TF5-gobo.mp4`.
- Thay đổi hành vi: Khóa `lightingGobo = 'NONE'` mặc định cho mọi Chén mới (Gói Chén & `che_do: "tu_do"`) ở cả `resolveVisualDNA` lẫn `suggestDistinctVisualDNA` trong `src/engine/visualDnaResolver.ts` (không để seed tự chọn; Chén cũ đã đăng giữ nguyên); cập nhật Trục 2 trong `docs/BAN-DO-HE-THONG.md` và thêm 1 dòng `2026-11-20` vào `docs/NHAT-KY-QUYET-DINH.md`.
- Kiểm tra: `npm run typecheck` 0 lỗi; test thực tế xác nhận `goiChenDefault = tuDoDefault = suggestGoiChen = suggestTuDo = 'NONE'`, Chén cũ `quote-012` giữ nguyên `'WARM_LANTERN'`; kiểm bằng mắt frame giữa `qa-artifacts-ci/TF5-gobo.mp4` thấy đủ 5 ô rõ ràng, nền `Phẳng tịnh` sạch nhất sau nén ~2.5 Mbps.

---
- **TF4c-chu-rung (Sửa lỗi khối chữ rung 15Hz trên Chén 21)** — Chẩn đoán bằng log 8 khung `f=240..247` xác nhận `quoteFontSize=39`, `lineHeight=1.52`, `rowGapPx=16`, `maxW=694.09` hoàn toàn bất biến trên mọi tab; **nguyên nhân gốc thật** là `transform: translateY(0.00px)` + `willChange: 'opacity, transform, filter'` giữ nguyên GPU compositor layer vĩnh viễn sau pha mở chữ `10→0px`, làm 4 tab render song song (`concurrency=4`) bị kẹt 4 subpixel rasterization offset khác nhau (±0.5px, chu kỳ 4 khung = 15Hz, lộ rõ ở cỡ `39px` lẻ `59.28px`, trong khi dòng 4 `hasSplitChunks` không có `translateY` nên đứng yên `0.000px`).
- Sửa gốc trong `src/components/AdaptiveTypography.tsx`: gỡ `willChange` và chỉ gắn `transform`/`filter` khi thực sự đang chuyển động (`Math.abs(ty) >= 0.01` / `blur > 0.05`) cho cả 4 khối (dòng đơn, dòng tách nhịp, tác giả, ấn triện); đồng thời khóa tính cỡ chữ/hình học 1 lần bằng `useMemo` + `delayRender`/`continueRender` đợi font `Noto Serif` nạp xong.
- Thay đổi hành vi: Chữ sau khi hiện xong hạ khỏi GPU layer về luồng paint tĩnh đồng nhất trên mọi tab và chỉ tính cỡ chữ 1 lần theo `(câu chữ, font, hình học khối)`; giữ nguyên hoàn toàn cỡ chữ, vị trí, nhịp hiện, khối `116..848`, sàn `38px` (đã cập nhật dòng `#19` trong `docs/BAN-DO-HE-THONG.md`).
- Kiểm tra: `npm run typecheck` + `studio-ui tsc --noEmit` 0 lỗi; xuất lại full Chén 21 (`concurrency=4`, 1080f): `L1` suốt `t=3.0..15.0s` đạt `σ=0.0029px`, `span=0.0112px` (≤ 0.02 / ≤ 0.1px); 60 khung liền mạch `t=12.0..13.0s` giảm rung từ `σ=0.364px / span=0.998px` xuống `L1 0.0018px · L2 0.0029px · L3 0.0006px · L4 0.0021px` (ảnh phóng to 3× 4 khung liền nhau TRƯỚC vs SAU tại `qa-artifacts-ci/TF4c-chu-rung.png`); đối chứng Chén 19 (5 dòng gốc) khớp `Δy ≤ 0.10px`, `Δh = 0px`.

---
- **TC1 (Engine bỏ tự viết caption/bình luận; chỉ nhận từ skill sáng tác, kiểm cảnh báo vàng, lưu)** — Xoá hoàn toàn `CAPTION_ARCHETYPE_RULES`, khung dự phòng `"Đôi dòng ngẫm về…"`, `generateSeoCaptionForCup`, `generateSeedCommentForCup` khỏi `src/automation/captionBuilder.ts`, `src/automation/geminiBundleBridge.ts`, `studio-ui/src/components/LivePhonePreview.tsx`, `studio-ui/src/airtableCupTracker.ts` và `scripts/qa-gates-ci.mjs`; `resolveCupCaption` chỉ trả `(props.customCaption ?? '').trim()`.
- Nhận & ánh xạ khung giờ 1 nơi duy nhất (`src/automation/captionBuilder.ts`): `extractSkillPublishingFields` nhận `caption` (mảng 2 dòng hoặc chuỗi), `hashtag[]`, `binh_luan`/`seedComment`, `kieu_moi` (`chon_phe|tag|viet_tiep|ke_mot_cau`), `gio_dang` (`sang|trua|chieu|toi`), ghép thành `customCaption` và lưu `seedComment`/`kieuMoi`/`gioDang` vào `VideoInputSchema` + `cup.props` + `publishTrack`. Hàm duy nhất `mapGioDangToPublishSlot` / `parsePublishSlot` ánh xạ `sang → Morning`, `trua/chieu → Anytime`, `toi → Night` (dùng chung ở `geminiBundleBridge.ts`, `airtableCupTracker.ts`, `LivePhonePreview.tsx`, `qa-gates-ci.mjs`). **Lưu ý mất độ mịn ánh xạ**: cả `trua` và `chieu` đều gộp về `Anytime` (`"🌤️ Trưa–Chiều"`), nên cup luôn lưu kèm `gioDang` gốc để phân biệt Trưa vs Chiều khi kiểm từ chỉ giờ.
- Kiểm cảnh báo vàng không chặn (`auditPublishingCopy`): đủ 6 mục `(a)` 3–5 hashtag, có `#tranguoi`, không thẻ cấm, không dấu tiếng Việt; `(b)` không lặp nguyên văn quote; `(c)` dòng 1 caption ≤ 25 chữ & bình luận ≤ 25 chữ; `(d)` Jaccard theo từ ≥ `0.45` (`RECENT_SIMILARITY_JACCARD_THRESHOLD`) so với 10 Chén gần nhất trong `data/cups` (kèm nhận diện khuôn mở cũ); `(e)` từ chỉ giờ lệch `gio_dang`/`publishSlot`; `(f)` đếm dấu `?` trong caption + bình luận > 1 (chỉ nhắc `reminders`, không tính cảnh báo). Studio UI (`LivePhonePreview.tsx`) thay 2 nút "Tạo tự động"/"Gợi ý" bằng ô dán + nút **"Kiểm"** + giữ nút **Copy**; khi trống hiện dòng vàng `"Chưa có caption/bình luận — dán từ skill sáng tác"`.
- Thay đổi hành vi: Chén mới thiếu caption/bình luận sẽ để chuỗi rỗng `""` kèm cảnh báo vàng (không tự sinh khuôn, kể cả khi đổi khung giờ Sáng/Chiều/Tối hay đồng bộ Airtable); cập nhật dòng `#27` + mục 3 `#15` trong `docs/BAN-DO-HE-THONG.md` và thêm 1 dòng `2026-11-20` vào `docs/NHAT-KY-QUYET-DINH.md`.
- **ĐỀ XUẤT** (mặc định TẮT, chưa tạo trường mới): Bảng Airtable `Tủ Chén & Lịch Đăng` hiện có 10 cột (`Mã Chén`, `Trạng thái`, `Khung giờ hợp`, `Mood`, `Caption & Hashtag`, `Lời dẫn trong video`, `Tên file MP4`, `Ngày đăng`, `Bình luận mồi`, `TN-Score (7 ngày)`) và **chưa có cột `Ghi chú` riêng** — để không làm bẩn ô `Bình luận mồi` (vốn copy trực tiếp sang TikTok) và không tự tạo trường mới trong base, `kieuMoi` được lưu cục bộ trên cup (`props.kieuMoi`/`publishTrack.kieuMoi`) và chỉ ghép ` · Mồi: <nhãn>` vào cuối `TN-Score (7 ngày)` khi đã có điểm sau 7 ngày (khớp mục 4 `dang-bai.md`); đề xuất thêm cột `Kiểu mồi` (singleSelect) vào base Airtable nếu chủ kênh muốn lọc trực tiếp trước 7 ngày.
- Kiểm tra:
  - `npm run typecheck`: 0 lỗi; `npm run ui:build`: sạch (`dist-studio` build 2.24s); `npm run qa:ci` (Gate 1 + Gate 2 `32/32` unit checks gồm TC1 bước 1–4 + summarize): **PASS (0 lỗi cứng)**.
  - Kiểm 3 đầu vào trên 10 Chén gần nhất (`Chén 11..21`, ngưỡng Jaccard `0.45`):
    - **(A)** `"Đôi dòng ngẫm về \"câu dặn\"…"` + bình luận `"sáng giờ"` ở khung `chieu` → bật đủ `[d:SIMILAR_RECENT_CAPTION]` (Jaccard 100% ≥ 45% với Chén 21; trên Studio đối chiếu với Chén 18 đạt 76%) và `[e:TIME_SLOT_MISMATCH]` (`nhắc "sáng giờ" (buổi sáng) nhưng khung đăng là Chiều`).
    - **(B)** Ví dụ chuẩn mục 5 `dang-bai.md` (Môn Toán…, `gio_dang: "chieu"`, `kieu_moi: "viet_tiep"`) → `warnings: []` (`isClean: true`, dòng 1 `21/25` chữ, bình luận `19/25` chữ, Jaccard max `9.1%`), kèm `reminders` mục `(f)` (`2 dấu hỏi (?) — chỉ nhắc`).
    - **(C)** Chén trống caption/bình luận → `resolveCupCaption === ""`, `seedComment === ""`, bật 2 cảnh báo vàng `EMPTY_CAPTION` & `EMPTY_SEED_COMMENT`, không điền khuôn.
  - Ảnh chụp Studio thật 3 trạng thái (Trống / Sạch mục 5 / Cảnh báo vàng d+e) trên Chén 21: `qa-artifacts-ci/TC1-studio-states.png`.

---
- **TK1 (Tab "Kho câu" từ Airtable "Câu đã chốt" + nút "Dựng chén" + ghi liên kết 2 chiều)** — Mở rộng trực tiếp module Airtable hiện có (`studio-ui/src/airtableCupTracker.ts`, qua proxy `/airtable-api` và PAT `localStorage`, không dựng cơ chế đồng bộ thứ hai): thêm hằng số bảng `CAU_DA_CHOT_TABLE_ID = 'tblnaZW59xuEqI1Ph'`, `TU_CHEN_TABLE_ID = 'tblUvm81GfyOYZ4jH'`, đủ bộ Field IDs (`CAU_DA_CHOT_FIELDS`, `TU_CHEN_FIELDS`), cùng `parseCauDaChotRecord`, `filterAndSortUnbuiltCauDaChot`, `buildCupPayloadFromCauDaChot`, `fetchUnbuiltCauDaChotFromAirtable` (`returnFieldsByFieldId=true`), và `linkCauDaChotToTuChen` (đọc kiểm trước khi PATCH `fldBmDizG8WuZlDOP`, đối chiếu ngược `fldfxQCQlorNuBFHm`, idempotent không nhân đôi, tuyệt đối không ghi `fldXS5oCeg43WPEmY`).
- Giao diện & metadata (`CupQueueSidebar.tsx`, `App.tsx`, `server/cupStore.ts`, `server/index.ts`, `types.ts`, `api.ts`): thêm tab **"Kho câu"** cạnh `Đang làm` / `Đã làm`, hiển thị chỉ đọc trọn bài giữ `\n`, Cụm lật, Vật đỏ gợi ý, Loạt, Mảng, Thứ tự đăng; nút **"Dựng chén"** tái sử dụng đường `POST /api/cups` hiện có, điền sẵn `segments[]` + `pivotWord` và lưu `cauDaChot: { recordId, tenBai }` chỉ ở metadata gốc của `data/cups/<id>.json` (**`git diff src/` = 0 dòng** — không đụng schema Gói Chén/StageScript, parser, validator). Idempotent cả 2 tầng: kiểm chén cục bộ trùng `cauDaChot.recordId` trước khi tạo mới và kiểm Airtable trước khi PATCH; lỗi mạng/PAT báo rõ trên UI và không làm hỏng chén đã tạo.
- **Thay đổi hành vi**: Cột trái Studio có thêm tab **"Kho câu"** (chỉ liệt kê câu có cột `Chén` rỗng trong `tblnaZW59xuEqI1Ph`, sắp theo `Loạt` → `Thứ tự đăng`) và nút **"Dựng chén"** tự tạo chén + upsert `Tủ Chén` + ghi liên kết 2 chiều sang Airtable rồi bỏ câu đó khỏi danh sách sau khi làm mới (đã thêm dòng `#28` trong `docs/BAN-DO-HE-THONG.md`).
- **Làm rõ 3 file `data/*` dirty**: `data/custom-props.json` (`10:21`), `data/stage-scripts.json` (`10:21`) và `data/vault-meta.json` (`11:10`) **KHÔNG phải do TK1 tạo hay sửa** — đây là thay đổi có sẵn từ phiên sáng khi dựng **Chén 21 ("Câu dặn")** (`SCRIPT_CAU_DAN_*`, `SCRIPT_GOICHEN_C_U_D_N`, `SCRIPT_DUNG_LAI_BAN_LINH_AM_TRA`). `data/airtable-cache.json` (`16:12`) là bản đồng bộ từ trình duyệt chủ kênh; `data/cups/` hiện chưa tạo thêm chén nào ngoài `quote-001..021`.
- **ĐỀ XUẤT** (mặc định TẮT, chưa làm): chuyển **Airtable PAT** từ `localStorage` trình duyệt lên server cục bộ (đọc từ biến môi trường / file cấu hình ngoài git) để CLI, kiểm thử tự động và mọi trình duyệt dùng chung 1 nguồn xác thực mà không cần dán lại PAT.
- Kiểm tra & bằng chứng thật:
  - `npm run typecheck`: 0 lỗi; `npm run ui:build`: sạch (`dist-studio` build `2.45s`); `npm run qa:ci`: Gate 1 **PASS**, Gate 2 **PASS (`33/33` unit checks gồm unit test TK1)**; `git diff src/`: 0 dòng.
  - Kiểm chạy thật trên 10 bản ghi thật trong bảng `Câu đã chốt` (`tblnaZW59xuEqI1Ph`, đồng bộ `2026-11-20T09:12:28Z` tại `data/airtable-cache.json`): `filterAndSortUnbuiltCauDaChot` lọc đúng `10/10` câu có `Chén: []`, sắp đúng thứ tự `1. Loạt 20/11 · Câu dặn (recymWJPTFBVyiRbc)` → `2. Loạt Thính môn học #1 · Phò mã (recpq7SXjLR51EXya)` → … → `10. #9 · Chủ ngữ (recJYoouCmqJIyGO9)`; `buildCupPayloadFromCauDaChot(recpq7SXjLR51EXya)` tách đúng 4 dòng thơ, `pivotWord: "còn tuyển phò mã không"`, `cauDaChot: { recordId: "recpq7SXjLR51EXya", tenBai: "Phò mã" }` nằm ngoài `props`.
  - Ảnh chụp Studio thật trạng thái thiếu PAT trên tab **"Kho câu"**: `qa-artifacts-ci/TK1-kho-cau-no-pat.png`.
  - **CHỜ CHỦ KÊNH XÁC NHẬN CHẠY GHI THẬT LÊN AIRTABLE (chưa hoàn tất bước ghi live vì sandbox browser chưa có PAT)**: cần chạy bấm **"Dựng chén"** (VD `"Phò mã"` `recpq7SXjLR51EXya`) 2 lần trên trình duyệt đã có PAT tại `http://localhost:3688` để ghi nhận `id` chén tạo mới (`quote-022`), mã bản ghi `Tủ Chén` (`rec...`), kiểm xác nhận link xuất hiện ở cả `tblnaZW59xuEqI1Ph` (`fldBmDizG8WuZlDOP`) và `tblUvm81GfyOYZ4jH` (`fldfxQCQlorNuBFHm`), và bấm lần 2 không nhân đôi.

---
- **TK1b (Dọn UX/UI hộp Airtable "Kho Câu & Tủ Chén", gộp lối "Tạo chén ▾", huy hiệu "Câu gốc ↗" & gộp ô Mood)** — Sửa thuần giao diện + nối duy nhất 1 đường `"Dựng chén"` tại `AirtableSyncModal.tsx`, `CupQueueSidebar.tsx`, `StoryDirectorDesk.tsx`, `LivePhonePreview.tsx`, `App.tsx`, `airtableCupTracker.ts`, `types.ts` (không đụng `src/`, Gói Chén, parser, validator; không tạo cơ chế đồng bộ thứ hai).
- **Thay đổi hành vi**:
  - Hộp Airtable (`Airtable · Kho & Tủ Chén`) phân vai 2 tab chính nhất quán (`Kho câu` · `Tủ Chén & Lịch Đăng`) + hàng thu gọn `Nguồn khác ▾` (`Poetry`, `Wordplay`, `Production Library`); ẩn hoàn toàn `Table 1` và mọi object lỗi `{ state: "error" }` (bảng lỗi hiện `"Bảng này chưa có dữ liệu hợp lệ"` thay JSON thô).
  - Bảng `Câu đã chốt` bỏ hẳn `"Đẩy vào Chén"`, chỉ còn **1 đường duy nhất "Dựng chén"** của TK1 (`onBuildCupFromCau` → `buildCupPayloadFromCauDaChot` + `linkCauDaChotToTuChen`); tự đọc tươi khi có PAT (dự phòng cache có ghi giờ đồng bộ khi thiếu PAT); thêm thanh lọc `Tất cả · Chưa có chén · Đã có chén` sắp `Loạt → Thứ tự đăng`, ẩn Vần/Dải/Ý/Thể/Ngày chốt vào `"Chi tiết ▾"`, thẻ đã gắn chén chuyển thành huy hiệu nhảy thẳng tới chén (`Chén N · <trạng thái> ↗`).
  - Thẻ `Tủ Chén & Lịch Đăng` tách rõ 3 khối có nút **Copy** riêng (`Caption` · `Hashtag` · `Bình luận mồi`), chip nhỏ chỉ cho Trạng thái/Khung giờ/Mood; số trên nút `Đồng bộ Tủ Chén (21)` khớp tab; thông báo đồng bộ tự tắt sau 5s hoặc khi đổi tab.
  - Đầu cột trái gộp 4 lối rời (`Nạp Gói Gemini` đầu trang, `Dán Gói Gemini (Xem Ngay)`, `Tạo Nháp Từ Câu Chữ Thô`) thành **1 nút `"Tạo chén ▾"`** với 3 nguồn: `Từ Kho câu` (mặc định) · `Dán Gói Chén từ Gemini` · `Từ chữ thô`; cột phải gộp 2 ô `Mood` trùng thành **1 ô duy nhất** (`<input list="tra-nguoi-mood-presets">`); chén đã gắn `cauDaChot` hiện huy hiệu **`Câu gốc: <Tên bài> ↗`** ở Ngăn 1 và khung Tủ Chén cột phải (chén chưa gắn không hiện gì). Đã cập nhật dòng `#28` trong `docs/BAN-DO-HE-THONG.md`.
- Kiểm tra & bằng chứng thật:
  - `npm run typecheck`: 0 lỗi · `npm run ui:build`: sạch (`2.33s`) · `npm run qa:ci`: Gate 1 **PASS**, Gate 2 **PASS (`33/33` unit checks)** · `git diff src/`: 0 dòng.
  - `grep -rn "Đẩy vào Chén" studio-ui/src/`: chỉ còn 1 dòng duy nhất (`AirtableSyncModal.tsx:1801`) nằm trong nhánh `Nguồn khác` kèm nhãn `chưa nối câu gốc`; **0** xuất hiện trên bảng `Câu đã chốt`.
  - Thử đủ 3 đường từ nút `"Tạo chén ▾"` trên Studio thật (`http://localhost:3688`): (1) `Từ Kho câu` → mở tab `Kho câu (10)` hiển thị thẻ; (2) `Dán Gói Chén từ Gemini` → mở modal nạp Gói Gemini & đóng sạch; (3) `Từ chữ thô` → mở form dán thơ thô & đóng sạch.
  - Thử dựng 1 câu từ dữ liệu cache (do sandbox browser không có PAT, ghi rõ): bấm `Dựng chén` trên `"Phò mã"` (`recpq7SXjLR51EXya`) → tạo `data/cups/quote-022.json` có metadata `"cauDaChot": { "recordId": "recpq7SXjLR51EXya", "tenBai": "Phò mã" }` nằm ngoài `props`, thẻ `"Phò mã"` trong Kho câu chuyển ngay từ `Chưa có chén` + `Dựng chén` sang huy hiệu xanh `Chén 22 · 📝 Bản nháp ↗` (bộ lọc cập nhật `Chưa có chén (9) · Đã có chén (1)`), bấm nhảy thẳng sang Chén 22 thấy đủ 2 huy hiệu `Câu gốc: Phò mã ↗` (Ngăn 1 + cột phải), bấm huy hiệu mở lại đúng thẻ `"Phò mã"` trong Kho câu (đã xoá file test `data/cups/quote-022.json` sau khi nghiệm thu).
  - Ảnh chụp thật: `qa-artifacts-ci/TK1b-kho-cau.png`, `qa-artifacts-ci/TK1b-tu-chen.png`, `qa-artifacts-ci/TK1b-nguon-khac.png`, `qa-artifacts-ci/TK1b-tao-chen-menu.png`, `qa-artifacts-ci/TK1b-kho-cau-sau-dung.png`, `qa-artifacts-ci/TK1b-cau-goc-badge.png`.

---
- **TQ1 (Xuất THỬ 3 mức chất lượng Chén 21 "Câu dặn" để so trên TikTok — không đổi mặc định)** — Thêm duy nhất biến môi trường `TN_EXPORT_PROFILE` (`base` | `hq` | `hq-grain`) trong `server/renderQueueService.ts` (`resolveExportProfileConfig` + `renderCupWithProfileToFile`), giữ nguyên 100% cấu hình mặc định khi không đặt biến (`CRF 19/20`, `max 5M`, `buf 10M`, preset `medium`, `-aq-mode 3 -aq-strength 1.08`, `bt709`, `High L4.2`, `gop = fps`). Xuất thử cùng Chén 21 (`quote-021`, 1080f / 18.0s, cùng props/seed) ra `videos/thu-chat-luong/` (không ghi đè video xuất chính, không đổi trạng thái Chén, không chạm Airtable). Cập nhật `AGENTS.md` mục chuẩn xuất (ghi đúng thực tế `CRF 19/20 + max 5M + buf 10M` và ghi chú đang thử TQ1) và thêm dòng `#29` vào `docs/BAN-DO-HE-THONG.md`.
- **Thay đổi hành vi**: chỉ thêm biến `TN_EXPORT_PROFILE`, mặc định không đổi.
- **Cảnh báo kỹ thuật quan trọng (`hq-grain` / `filter=noise`)**: Máy hiện không có `ffmpeg` hệ thống, còn `ffmpeg` đi kèm `@remotion/compositor-darwin-arm64` **KHÔNG biên dịch filter `noise`** (`ffmpeg -h filter=noise` trả `Unknown filter 'noise'`). Do đó `checkFfmpegSupportsNoiseFilter()` trả `false` → `noiseFilterApplied: false` ở cả 3 file, code đã in cảnh báo tường minh và ghi `noiseFilterWarning` trong metadata; vì vậy `chen21-hq-grain.mp4` hiện có kết quả nén **giống hệt `chen21-hq.mp4`** (`9.094 MB`, `4,099 kbps`, `PSNR = ∞`, `SSIM = 1.000000`).
- **Bảng số liệu thật (Chén 21 — `quote-021`, 18.0s · 1080×1920 @ 60fps · `audioMode: PIVOT_ACCENT`)**:
  - `chen21-base.mp4` (`base`: CRF 19, max 5M, buf 10M, `medium`): **2.456 MB** (`2,574,981 B`) · video **1,005.2 kbps** (tổng `1,144.1 kbps`) · `High (100) L4.2` · `noiseFilterApplied: false` · `-27.06 LUFS` (`TP -8.10 dBTP`).
  - `chen21-hq.mp4` (`hq`: CRF 15, max 12M, buf 24M, `slow`): **9.094 MB** (`9,535,992 B`) · video **4,099.0 kbps** (tổng `4,237.0 kbps`, gấp `4.08×` base) · `High (100) L4.2` · `noiseFilterApplied: false` · `-27.06 LUFS` (`TP -8.10 dBTP`).
  - `chen21-hq-grain.mp4` (`hq-grain`: CRF 15, max 12M, buf 24M, `slow` + yêu cầu `noise=c0s=3:c0f=t+u`): **9.094 MB** (`9,535,992 B`) · video **4,099.0 kbps** (tổng `4,237.0 kbps`) · `High (100) L4.2` · **`noiseFilterApplied: false`** (thiếu filter `noise`) · `-27.06 LUFS` (`TP -8.10 dBTP`).
- **SSIM / PSNR tham khảo so với `base`** (trung bình 9 mốc `2,4,6,8,10,11,13,15,17s`): `hq` và `hq-grain` đạt **`PSNR = 47.99 dB`**, **`SSIM = 0.991297`** (`t=2s: 48.55 dB / 0.9911`, `t=6s: 47.88 dB / 0.9901`, `t=11s: 47.87 dB / 0.9915`; lệch pixel cục bộ tối đa `59` ở viền chữ/nét mảnh).
- **Ảnh so khung 100% 1:1** (`t = 2s, 6s, 12s`): vùng chữ `qa-artifacts-ci/TQ1-so-khung-chu.png`, vùng nhân vật `qa-artifacts-ci/TQ1-so-khung-nhan-vat.png`.
- **ĐỀ XUẤT** (mặc định TẮT, chưa làm): nếu chủ kênh muốn kiểm chứng thật hiệu ứng hạt `hq-grain` trên TikTok, cần cài `ffmpeg` đầy đủ có `filter=noise` (VD `brew install ffmpeg` và ưu tiên binary đó khi hỗ trợ `noise`) hoặc thêm lớp hạt nhẹ trực tiếp trong Remotion.
- Kiểm tra: `npm run typecheck` sạch; `npm run qa:ci` xanh (Gate 1 PASS, Gate 2 PASS `33/33`); kiểm `git diff data/` không đổi trạng thái Chén 21.

---
- **TQ2 (Đưa mức xuất `hq` thành mặc định + dọn bộ lọc hạt ffmpeg chết + thử hạt trong engine `TN_GRAIN_BOOST`)** — Cập nhật `server/renderQueueService.ts`, `src/schemas/videoSchema.ts`, `src/compositions/QuoteVideoComposition.tsx`, `src/components/MinimalistBackground.tsx`, `AGENTS.md` và `docs/BAN-DO-HE-THONG.md` (`#29`). Không sửa `src/theme/palettes.ts`, không cài/đổi binary ffmpeg, không thêm filter ffmpeg mới, không đổi loudness, không sửa trạng thái Chén trong `data/cups/`.
- **Thay đổi hành vi**:
  - **Mặc định xuất đổi sang hồ sơ `hq`**: khi không đặt `TN_EXPORT_PROFILE`, toàn bộ luồng render mặc định dùng `CRF 15`, `max 12M`, `buf 24M`, preset `slow` (giữ nguyên `bt709`, `H.264 High L4.2`, `gop = fps`, `-aq-mode 3 -aq-strength 1.08`). Vẫn giữ `TN_EXPORT_PROFILE=base` để quay về cấu hình cũ (`CRF 19/20`, `5M/10M`, `medium`).
  - **Xoá sạch nhánh ffmpeg `noise` chết & hồ sơ `hq-grain`**: gỡ `checkFfmpegSupportsNoiseFilter`, `cachedSupportsNoiseFilter`, `appendVideoFilterSafe`, `noiseExpr`, `noiseFilterRequested/Applied/Warning` và `hq-grain` khỏi `server/renderQueueService.ts` (`grep -in noise server/renderQueueService.ts` = `0` dòng). Đồng bộ `AGENTS.md` và `docs/BAN-DO-HE-THONG.md` (`#29`): hạt nền do engine vẽ (`MinimalistBackground.tsx`, SVG `feTurbulence`), không dùng ffmpeg `noise`.
  - **Thêm biến thử hạt `TN_GRAIN_BOOST` (mặc định `1`, không đổi giá trị trong `palettes.ts`)**: `resolveGrainBoost()` truyền tạm `grainBoost` vào `inputProps` khi render (không lưu vào `data/cups/*.json`), nhân `palette.grainOpacity * grainBoost` ngay trên lớp `feTurbulence` sẵn có của `MinimalistBackground.tsx`.
- **So sánh thời gian render (`slow` vs `medium`) & dung lượng (Chén 21 — `quote-021`, 18.0s / 1080f · 1080×1920 @ 60fps · `MINIMAL_LIGHT`)**:
  - `base` (`TN_EXPORT_PROFILE=base`, `medium`, warm bundle): **39.52s** (TQ1: `39.8s`) · **2.456 MB** · video **1,005.2 kbps** (tổng `1,144.1 kbps`) · `-27.06 LUFS`.
  - `hq` mặc định — `chen21-hq-grain1.0.mp4` (không đặt biến môi trường, `slow`, `grainBoost=1`, `opacity=0.055`): **48.92s** (gồm cold bundle; warm bundle ≈ `46.6s`, chậm hơn `medium` khoảng **`+6.8s` / `+17%`**, hoặc `+9.4s` khi gồm bundle lần đầu) · **9.094 MB** (`9,535,992 B`, gấp `3.70×` base) · video **4,099.0 kbps** (tổng `4,237.0 kbps`, `High L4.2`, `bt709`) · `-27.06 LUFS` (`TP -8.10 dBTP`).
  - `hq` + `TN_GRAIN_BOOST=1.6` — `chen21-hq-grain1.6.mp4` (không đặt `TN_EXPORT_PROFILE`, `slow`, warm bundle, `opacity=0.088`): **57.57s** (chậm hơn `base` `medium` `+18.05s` / `+45.7%`, và chậm hơn `hq` `grain 1.0` warm khoảng `+11s` do mật độ chi tiết hạt cao hơn) · **10.963 MB** (`11,495,849 B`, `+1.869 MB` / `+20.6%` so với `grain 1.0`) · video **4,970.0 kbps** (tổng `5,107.8 kbps`, `+871.0 kbps` / `+21.2%`) · `-27.06 LUFS` (`TP -8.10 dBTP`).
  - Dung lượng trung bình ước tính trên mức mặc định `hq` mới (~`4.1 Mbps` video + `128 kbps` audio): khoảng **7.6–10.5 MB** cho video dài 15–20s (so với `2.0–2.8 MB` ở `base`).
- **Kiểm tra nền phẳng, vùng chữ & đo lại rung chữ TF4c (`grain 1.0` vs `grain 1.6`)**:
  - **Vùng nền phẳng `[X=140..900, Y=1480..1720]`**: ở xem 100% (`qa-artifacts-ci/TQ2-nen-phang.png`), cả hai đều sạch giấy trà ấm, `grain 1.6` **không gây cảm giác bẩn hay tối nền** (`luma_mean` `218.9 → 218.3`, lệch `-0.25%`); ở lớp tăng tương phản ×6, `grain 1.6` phân rã tốt hơn các mảng phẳng chuyển sắc (`grain_hp_std` tăng `0.856 → 0.997` tại `t=12s`, tỷ lệ pixel phẳng liền kề giảm `45.0% → 35.2%`; SSIM tổng thể `grain1.0` vs `grain1.6` = `0.99794`).
  - **Vùng chữ `[X=112..860, Y=950..1340]`** (`qa-artifacts-ci/TQ2-vung-chu.png`): sắc nét từng dấu tiếng Việt và thanh đỏ chu sa ở cả 3 mốc `t = 2s, 6s, 12s`, không quầng nén, không đục nền quanh chữ.
  - **Đo rung chữ dọc TF4c trên 60 khung liên tiếp (`t = 12.0..13.0s`, khung `720..779`)**: lớp hạt nằm dưới riêng trong `MinimalistBackground`, **không kéo chữ lên lớp GPU riêng** — kết quả trên `chen21-hq-grain1.6.mp4`: `L1 σ=0.0002px / span=0.0007px`, `L2 σ=0.0001px / span=0.0007px`, `L3 σ=0.0002px / span=0.0008px`, `L4 σ=0.0001px / span=0.0003px`, `L5 (brand) σ=0.0006px / span=0.0017px` (chặt hơn `> 30×` ngưỡng TF4c `σ ≤ 0.02px, span ≤ 0.1px`; tương đương `grain 1.0`: `σ ≤ 0.0003px, span ≤ 0.0011px`).
- **File video thử & ảnh so khung 100%**:
  - `videos/thu-chat-luong/chen21-hq-grain1.0.mp4` (`9.094 MB`, `4,099.0 kbps`), `videos/thu-chat-luong/chen21-hq-grain1.6.mp4` (`10.963 MB`, `4,970.0 kbps`).
  - `qa-artifacts-ci/TQ2-nen-phang.png`, `qa-artifacts-ci/TQ2-vung-chu.png`.
- Kiểm tra: `grep -in noise server/renderQueueService.ts` = `0` dòng; `npm run typecheck` sạch; `npm run ui:build` sạch; `npm run qa:ci` xanh (Gate 1 PASS, Gate 2 PASS `33/33`); `shasum data/cups/quote-021.json` không đổi (`e7939505368fb44231f5e1660a619f4e7f361735`), `git diff src/theme/palettes.ts` = `0` dòng.

---
- **TQ3 (Nền giấy có chất liệu tĩnh + ánh sáng chéo + bóng đổ mềm, dùng tấm `paper-remotion/p5.png` & `p1.png` theo cập nhật 21/11 — mặc định KHÔNG đổi)** — Mở rộng trực tiếp cơ chế nền hiện có trong `MinimalistBackground.tsx` (không dựng nền thứ hai) + bóng tiếp đất mềm trong `DeclarativeStagePlayer.tsx` + công tắc env `TN_NEN=giay`, `TN_NEN_STRENGTH` (`0.6`/`1.0`/`1.5`, mặc định `1.0`), `TN_NEN_TAM` (`p5` chính / `p1` nhẹ, mặc định `p5`) trong `server/renderQueueService.ts`. Cập nhật `docs/BAN-DO-HE-THONG.md` (dòng sơ đồ `MinimalistBackground` & dòng `#29`).
- **Thay đổi hành vi**:
  - **Mặc định KHÔNG đổi**: không đặt `TN_NEN=giay` → xuất ra nền gradient + hạt động `feTurbulence` y hệt cũ (đã kiểm `chen21-nen-cu.mp4` khớp từng byte `2,574,981 B` với `chen21-base.mp4`).
  - **Khi đặt `TN_NEN=giay`**: vẽ theo đúng thứ tự nền palette (`#FAF5ED` nâng nhẹ trên nền sáng để bù `multiply`) → tấm giấy tĩnh `p5.png` (hoặc `p1.png`) qua `<Img>` + `staticFile()` (lật/dịch tĩnh theo seed, **không `willChange`**, tắt hoàn toàn hạt động `feTurbulence` cũ để không chồng hai lớp hạt) → ánh sáng chéo tĩnh (hướng theo seed) + vignette góc `~9–10%` → bóng tiếp đất mềm (`<radialGradient>` SVG thuần, nằm trong `<clipPath>` sân khấu phía trên vùng chữ) dưới Lữ khách và các vật đỏ đặt đất (bỏ qua vật bầu trời như mặt trời `layer: 'sky'` trên Chén 21).
- **Bảng số liệu thật 5 bản Chén 21 (`quote-021`, 18.0s / 1080f · `1080×1920 @ 60fps` · mặc định `base` CRF 19 sau TQ4)**:
  - `chen21-nen-cu.mp4` *(đối chứng, không đặt `TN_NEN`)*: **2.456 MB** · video **1,005.2 kbps** (tổng `1,144.1`) · render **46.40s** (gồm cold bundle) · tương phản chữ mực **12.81:1** / chữ đỏ **3.99:1** · tối góc **-2.8%** · `-27.06 LUFS`.
  - `chen21-giay-nhe.mp4` *(`p5`, `strength=0.6`)*: **6.773 MB** · video **3,017.1 kbps** (tổng `3,155.4`) · render **25.11s** *(nhanh hơn ~37%)* · tương phản chữ mực **14.32:1** / chữ đỏ **4.46:1** · tối góc **-9.7%** · `-27.06 LUFS`.
  - `chen21-giay-vua.mp4` *(`p5`, `strength=1.0`)*: **7.796 MB** · video **3,493.9 kbps** (tổng `3,632.1`) · render **27.48s** · tương phản chữ mực **13.75:1** / chữ đỏ **4.28:1** · tối góc **-9.7%** · `-27.06 LUFS`.
  - `chen21-giay-dam.mp4` *(`p5`, `strength=1.5`)*: **9.090 MB** · video **4,097.0 kbps** (tổng `4,235.0`) · render **26.78s** · tương phản chữ mực **13.20:1** / chữ đỏ **4.11:1** · tối góc **-9.9%** · `-27.06 LUFS`.
  - `chen21-giay-p1-vua.mp4` *(`p1`, `strength=1.0`)*: **7.479 MB** · video **3,346.4 kbps** (tổng `3,484.6`) · render **27.43s** · tương phản chữ mực **13.66:1** / chữ đỏ **4.25:1** · tối góc **-9.3%** · `-27.06 LUFS`.
- **Kiểm tra chất lượng, camera đẩy & rung chữ TF4c**:
  - **Tương phản chữ & vật đỏ**: cả 4 bản nền giấy đều đạt tương phản chữ mực (`13.20–14.32:1`) và chữ đỏ (`4.11–4.46:1`) **cao hơn** nền cũ (`12.81:1` / `3.99:1`).
  - **Camera đẩy ở cú lật (tới ~2×)**: `MinimalistBackground` nằm ngoài `cameraTransform` nên tấm nền giấy `1080×1920` **đứng yên hoàn toàn**, không bị phóng to hay mềm/vỡ nét khi camera đẩy vào sân khấu.
  - **Đo rung chữ dọc TF4c (60 khung liên tiếp `t = 12.0..13.0s`, L1–L5)**: `giay-vua` đạt `σ ≤ 0.0003 px, span ≤ 0.0017 px`; `giay-dam` đạt `σ ≤ 0.0004 px, span ≤ 0.0025 px` (tương đương `nen-cu`: `σ ≤ 0.0005 px, span ≤ 0.0033 px`, chặt hơn `> 50×` ngưỡng TF4c `σ ≤ 0.02 px, span ≤ 0.1 px`). Lớp nền giấy KHÔNG ép chữ lên lớp GPU riêng.
  - **Ảnh so khung & video thử**: `qa-artifacts-ci/TQ3-toan-khung.png`, `qa-artifacts-ci/TQ3-so-khung-100.png`; 5 file trong `videos/thu-chat-luong/` (`chen21-nen-cu.mp4`, `chen21-giay-nhe.mp4`, `chen21-giay-vua.mp4`, `chen21-giay-dam.mp4`, `chen21-giay-p1-vua.mp4`).
- **ĐỀ XUẤT** (mặc định TẮT, chưa làm):
  1. Sau khi chủ kênh đăng 5 bản thử "Chỉ mình tôi" trên TikTok và chốt phương án: chuyển mặc định sang `TN_NEN=giay` (`p5.png` mức `1.0` hoặc tự chọn `p1.png` cho bài dài dải L/XL nhiều chữ) và thêm tuỳ chọn chọn nền trên Studio UI.
  2. Hiện nền giấy đứng yên ngoài `cameraTransform` (không mềm nét khi đẩy máy 2×); nếu sau này muốn nền giấy phóng cùng máy quay khi đẩy cú lật, cần nướng thêm bản `2160×3840` (2×) trước khi đưa vào `cameraTransform`.
- Kiểm tra: `npm run typecheck` sạch; `npm run ui:build` sạch; `npm run qa:ci` xanh (Gate 1 PASS, Gate 2 PASS `33/33`); `shasum data/cups/quote-021.json` giữ nguyên `e7939505368fb44231f5e1660a619f4e7f361735`, `git diff src/theme/palettes.ts` = `0` dòng.

---
- **TQ5 (Nhịp hiện chữ: mỗi ranh giới chỉ một khoảng nghỉ, neo đầu nhịp chỉ khi xuống dòng thật — 21/11)** — Sửa duy nhất tại `src/engine/timelineSync.ts` (`BeatMetrics.continuesSameLine` trong `buildLineAndBeatPlan` + công thức bước nhịp trong `computeElasticBeatScheduleSec`), không đổi `AUTO_PACING_PROFILES`, không thêm biến môi trường/tuỳ chọn, không sửa `data/cups/*.json`, không tự dựng lại video. Cập nhật dòng `#19` trong `docs/BAN-DO-HE-THONG.md`.
- **Thay đổi hành vi (21/11)**:
  - **Nguyên lý**: *Người đọc dừng MỘT lần tại MỘT ranh giới; neo đầu nhịp (`tAnchorSec`) chỉ cộng khi mắt phải chuyển sang dòng hiển thị mới.*
  - Trong `computeElasticBeatScheduleSec`: cho mỗi ranh giới `cur → next`: (1) `boundaryPause = Math.max(cur.hasStrongPauseAfter ? tPausePunctSec : 0, next.containsPivot ? tPrePivotSec : 0)` thay vì cộng dồn hai khoảng nghỉ; (2) `anchor = next.continuesSameLine ? 0 : profile.tAnchorSec` (mảnh tách bằng `" / "` nằm cùng dòng hiển thị với `cur` không cộng `tAnchorSec`); (3) giữ nguyên sàn `tFadeSec + 0.15`, `spanScale` và trần `24s`. Nhánh `isLegacyTimingCup` không đổi.
- **Riêng Chén 22 (`quote-022`, "Phò mã" — `"Nhà em... / còn tuyển phò mã không?"`)**:
  - Trước: `"Nhà em..."` hiện `8.87s` (`532f`) → `"còn tuyển phò mã không?"` hiện `10.82s` (`649f`), khoảng cách **`1.95s`** (`117f`); tổng **`18.0s`** (`1080f`), `pivotFrame = 670` (`11.17s`).
  - Sau: `"Nhà em..."` hiện `8.87s` (`532f`) → `"còn tuyển phò mã không?"` hiện `10.02s` (`601f`), khoảng cách **`1.15s`** (`69f`, khớp công thức `0 + 2×0.32 + 0.50 = 1.14s` làm tròn 60fps); tổng **`17.0s`** (`1020f`), `pivotFrame = 622` (`10.37s`).
- **Bảng trước/sau toàn bộ 20 Chén trong `data/cups/*.json`**:
  - **5 Chén có đổi** (`quote-010`, `quote-014`, `quote-020`, `quote-021`, `quote-022`):
    - `quote-010` (Người nhà, `AUTO_SEED`): tổng `12.0s → 11.5s`, `pivotFrame 395 → 376`, `3/3` ranh giới đổi (có co `spanScale < 1` nhẹ cả trước & sau do làm tròn `11.5s`; ranh giới trước pivot giảm `2.22s → 1.95s`).
    - `quote-014` (Thứ 2, `AUTO_SEED`): tổng `14.0s → 13.5s`, `pivotFrame 518 → 496`, `4/4` ranh giới đổi (có co `spanScale < 1` nhẹ cả trước & sau; ranh giới trước pivot giảm `2.00s → 1.72s`).
    - `quote-020` (Dừng lại cũng là bản lĩnh, `AUTO_SEED`): tổng `18.0s → 17.5s`, `pivotFrame 689 → 659`, `1/4` ranh giới đổi (`" / "` cuối: `1.97s → 1.47s`, `spanScale = 1`).
    - `quote-021` (Câu dặn, `AUTO_SEED`): tổng `18.0s → 17.0s`, `pivotFrame 650 → 602`, `1/4` ranh giới đổi (`"Vấp rồi... / câu dặn..."`: `1.93s → 1.13s`, `spanScale = 1`).
    - `quote-022` (Phò mã, `AUTO_SEED`): tổng `18.0s → 17.0s`, `pivotFrame 670 → 622`, `1/4` ranh giới đổi (`"Nhà em... / còn tuyển..."`: `1.95s → 1.15s`, `spanScale = 1`).
  - **15 Chén KHÔNG đổi gì**: `quote-001` (`15.0s`, `409f`), `quote-002` (`15.0s`, `298f`), `quote-003` (`15.0s`, `409f`), `quote-004` (`15.0s`, `334f`), `quote-005` (`15.0s`, `416f`), `quote-006` (`15.0s`, `406f`), `quote-007` (`15.0s`, `418f`) *(7 Chén `legacyTiming`)*; và `quote-008` (`16.0s`, `475f`), `quote-009` (`17.0s`, `607f`), `quote-011` (`13.5s`, `468f`), `quote-012` (`12.5s`, `407f`), `quote-015` (`13.0s`, `452f`), `quote-017` (`14.0s`, `438f`), `quote-018` (`11.5s`, `384f`), `quote-019` (`17.5s`, `667f`).
  - **Chạm trần 24s**: `0/20` Chén chạm trần 24s cả trước lẫn sau. **Co `spanScale`**: chỉ `quote-010` và `quote-014` có co nhẹ `< 1` cả trước & sau (các Chén `quote-020..022` đều `spanScale = 1`).
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS `33/33` unit checks, không có test nhịp nào bị vỡ hay cần sửa).

---
- **TK3 (Rút luồng "Kho câu → Gemini → Dán Gói Chén" còn 2 chạm trong Studio — 21/11)** — Sửa `studio-ui/src/App.tsx`, `studio-ui/src/components/CupQueueSidebar.tsx`, `studio-ui/src/components/GeminiBundleImportModal.tsx`, `studio-ui/src/components/StoryDirectorDesk.tsx`, `studio-ui/src/components/LivePhonePreview.tsx`, `studio-ui/src/types.ts`; thêm mới `studio-ui/src/utils/bundleTargetMatcher.ts` và `studio-ui/src/components/GeminiSkillInstallModal.tsx`; bổ sung 1 dòng bảo toàn `prevCup?.cauDaChot` khi `overwrite_cup` trong `server/sceneManagerService.ts`. Cập nhật dòng `#28` trong `docs/BAN-DO-HE-THONG.md`. Không đụng engine/render/timeline/Gói Chén/env.
- **Thay đổi hành vi (21/11)**:
  - **Dựng chén tự chép câu**: `handleBuildCupFromCauDaChot` tự ghi nguyên văn trường `Câu` (`item.cau`, giữ xuống dòng, không tiền tố) vào clipboard và hiện thông báo `"Đã chép câu — dán sang Gemini"`; thêm nút nhỏ `"Chép câu"` cạnh huy hiệu `Câu gốc ↗` (Ngăn 1 & cột phải) cho Chén đã có `cauDaChot`.
  - **Nút nạp 1 chạm**: nâng **`Dán Gói Chén`** thành nút hàng đầu ngay cạnh `Tạo chén ▾` trong `CupQueueSidebar`; bấm là đọc `navigator.clipboard.readText()`, chạy đúng bộ kiểm `sanitizeAndNormalizeCupBundle` rồi nạp thẳng vào preview không cần mở hộp thoại.
  - **Quy tắc chọn đích tường minh (đổi từ mặc định `create_new` trước đây)**: `resolveBundleImportTarget()` so văn bản câu chuẩn hoá (bỏ `+`, `" / "`, `*`, dấu câu, hoa/thường): (1) cùng câu với Chén đang mở → **CẬP NHẬT** vào Chén đang mở (giữ `cauDaChot`, số Chén, liên kết Airtable); (2) Chén đang mở có `cauDaChot` và chưa có kịch bản đạo diễn (mới dựng) → **CẬP NHẬT**; (3) khác câu → **TẠO mới** (không bao giờ ghi đè Chén đã có kịch bản khác câu). Thông báo sau nạp luôn ghi rõ `đã cập nhật` / `tạo mới`, kèm nút **`Đảo lại: tạo mới`** / **`Đảo lại: cập nhật Chén N`**, và nút **`Hoàn tác`** (dùng `studioApi.updateCup` sẵn có) khi ghi đè Chén đã có kịch bản.
  - **Hộp thoại dán gọn + tách hộp Cài Skill**: `GeminiBundleImportModal` chỉ còn 1 ô dán tự lấy tiêu điểm, 1 dòng trạng thái kiểm hợp lệ, 1 nút chính (`Nạp vào Chén N` / `Tạo Chén mới`) + 1 nút phụ nhỏ để đảo, công tắc headroom mặc định BẬT ẩn trong `Nâng cao ▾`, dấu commit thu nhỏ ở chân hộp; bỏ tab Cài Skill, bỏ link `.zip`, bỏ chữ `(0.1s)` / `(1-Click)`. Phần cài Skill chuyển sang `GeminiSkillInstallModal` mở từ mục `Cài Skill Gemini` ở cuối menu `Tạo chén ▾`.
- **Số chạm luồng (a) trong Studio (trước → sau)**:
  - **Trước**: `6 chạm` — (1) Dựng chén → (2) Copy câu thủ công → [sang Gemini] → (3) Tạo chén ▾ → (4) Dán Gói Chén từ Gemini → (5) Đổi sang "Cập nhật vào Chén đang mở" → (6) Bấm Dán/Nạp.
  - **Sau**: **`2 chạm`** — (1) Bấm `Dựng chén` (tự chép nguyên văn câu) → [sang Gemini] → (2) Bấm `Dán Gói Chén` ở đầu cột trái (tự đọc clipboard, tự nhận cùng câu/Chén mới dựng → cập nhật thẳng lên preview).
- **4 kịch bản kiểm chứng**:
  - **(a) Dựng từ Kho câu → dán JSON cùng câu**: `resolveBundleImportTarget` chọn `overwrite_cup` vào đúng Chén vừa dựng (`canUndo = false`), `server/sceneManagerService.ts` bảo toàn `cauDaChot`, banner báo `"Đã nạp vào Chén N — ... (đã cập nhật)"` + nút `"Đảo lại: tạo mới"`.
  - **(b) Dán JSON khác câu trên Chén đã có kịch bản**: `resolveBundleImportTarget` chọn `create_new` (`reason: 'different_quote'`), không ghi đè Chén đang mở, banner báo `"(tạo mới)"` + nút `"Đảo lại: cập nhật Chén M"`.
  - **(c) Clipboard trống / không cấp quyền / không phải JSON / lỗi validator**: `handleQuickPasteGemini` mở hộp thoại gọn `GeminiBundleImportModal` tự lấy tiêu điểm, giữ sẵn nội dung vừa đọc và hiện rõ lỗi đỏ (kèm nút `"Copy lỗi cho Gemini"` nếu là `GoiChenValidationError`).
  - **(d) Dán lại JSON cùng câu (thử kịch bản 2, 3) trên Chén đã có kịch bản**: chọn `overwrite_cup` (`reason: 'same_quote'`, `canUndo = true`), lưu snapshot `prevProps` trong phiên và hiện nút **`Hoàn tác`** trên banner; bấm Hoàn tác gọi `studioApi.updateCup` trả lại bản trước.
- **Giới hạn ghi nhận**:
  - **Hoàn tác (`Hoàn tác`)**: chỉ giữ 1 bản sao lưu ngay trước đó trong bộ nhớ phiên hiện tại (F5 trang sẽ mất), và chỉ khôi phục `props` + `publishTrack` qua `studioApi.updateCup` sẵn có (không dựng thêm cơ chế lưu lịch sử trên đĩa).
  - **Quyền Clipboard**: `navigator.clipboard.readText()` đòi hỏi thao tác bấm trực tiếp của người dùng trong ngữ cảnh `localhost`/HTTPS; nếu trình duyệt từ chối quyền, Studio tự mở hộp thoại gọn kèm thông báo nhấn `Cmd+V`.
- **Vá nhánh `fresh_kho_cau_cup` (21/11)**: `resolveBundleImportTarget()` trong `studio-ui/src/utils/bundleTargetMatcher.ts` thêm ngưỡng trùng từ `computeWordOverlapRatio >= 0.6` (`60%` từ của câu Chén xuất hiện trong câu JSON sau chuẩn hoá) — Chén mới dựng từ Kho câu chỉ `overwrite_cup` khi câu gần giống/sửa nhẹ chữ; nếu `< 60%` (khác hẳn) sẽ trả `create_new` (`reason: 'different_quote'`), banner ghi rõ `"tạo mới vì khác câu Chén đang mở"` và giữ nút đảo.
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run ui:build` xanh; `TK3_MATCHER_ASSERTS_PASS (9/9)` (đủ các ca: cùng câu, gần giống ≥60%, hơi sửa chữ ≥60%, khác hẳn <60% trên Chén mới dựng, và Chén đã có kịch bản cùng/khác câu); `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS `33/33`).

---
- **TK2 (Dựng chén tự mang Caption / Hashtag / Bình luận mồi / Giờ đăng từ Kho câu + "Lấy từ Airtable" + "Gắn câu" cho chén cũ — 21/11)** — Sửa `studio-ui/src/types.ts`, `studio-ui/src/airtableCupTracker.ts`, `studio-ui/src/api.ts`, `studio-ui/src/App.tsx`, `studio-ui/src/components/LivePhonePreview.tsx`, `server/sceneManagerService.ts`, `server/index.ts`, `scripts/qa-gates-ci.mjs`. Cập nhật dòng `#28` trong `docs/BAN-DO-HE-THONG.md`. Không đụng engine/auditPublishingCopy/Gói Chén/cột Kiểu mồi/công thức Trạng thái.
- **Thay đổi hành vi (21/11)**:
  - **Đọc thêm 4 trường từ bảng `Câu đã chốt`** (`CAU_DA_CHOT_FIELDS` + `parseCauDaChotRecord`): `caption` (`fldB29bRhmY25WmRP`), `hashtag` (`fldDB04iBPnth4gKt`), `binhLuanMoi` (`fldLJLwFnwXQadMOx`), `gioDang` (`fldRyukoHf3BL4YOm`).
  - **Dựng chén tự điền**: `buildCupPayloadFromCauDaChot` gọi `extractPublishingPropsFromCauDaChot` (dùng chung `extractSkillPublishingFields` + `mapGioDangToPublishSlot` của TC1, không dựng kiểm tra thứ hai) để điền sẵn `customCaption` (kèm hashtag), `seedComment`, `gioDang` và `publishSlot` (`Tối → Night`, `Trưa/Chiều → Anytime`, `Sáng → Morning`), đồng bộ ngay vào `publishTrack` + `Tủ Chén` và báo rõ `"Đã lấy caption, bình luận mồi, giờ đăng từ Kho câu."`.
  - **Nạp Gói Chén không làm mất dữ liệu từ Kho câu**: `mergePublishingFieldsWithPriority()` trong `server/sceneManagerService.ts` cho Gói Chén thắng khi có giá trị không rỗng, và **giữ nguyên** `customCaption` / `seedComment` / `gioDang` / `publishSlot` đang có trên Chén khi Gói Chén rỗng/không có, kèm thông báo `"Giữ nguyên ... từ Kho câu"` trên banner.
  - **Nút `"Lấy từ Airtable"` & `"Gắn câu từ Kho"` + 3 nút Copy ở bước đăng (`LivePhonePreview`)**: Chén có `cauDaChot` có nút `Lấy từ Airtable` (đọc tươi bằng `fetchSingleCauDaChotFromAirtable`, chỉ điền ô trống, hỏi xác nhận `"Ghi đè?"` nếu ô đã có nội dung khác); Chén cũ chưa có `cauDaChot` (như Chén 22 `Phò mã`) có nút `Gắn câu từ Kho` (chọn bất kỳ câu nào kể cả câu đã có chén, lưu `cauDaChot` qua `PUT /api/cups/:id`, nối Airtable idempotent không ghi trùng rồi tự kéo 4 trường); bổ sung nút **`Copy #tag`** cạnh `Copy` Caption và `Copy` Bình luận mồi (chỉ đọc từ `Câu đã chốt`, không ghi ngược).
- **Kết quả đối chiếu từng ca**:
  - **Câu dặn (`recymWJPTFBVyiRbc`, dữ liệu thật trong `data/airtable-cache.json`)**: `parseCauDaChotRecord` + `buildCupPayloadFromCauDaChot` điền đầy đủ `customCaption` (kèm 4 hashtag có `#tranguoi`), `seedComment` (`"Quán nhớ nhất câu cô dặn..."`), `gioDang: "trua"`, `publishSlot: "Anytime"`, qua `auditPublishingCopy` sạch `4` thẻ.
  - **Nốt ruồi (`recS5CwKM1FthkQ2k`) & Phò mã (`recpq7SXjLR51EXya`, Giờ đăng `"Tối"`)**: `extractPublishingPropsFromCauDaChot` trả `gioDang: "toi"` → `publishSlot: "Night"` (slot Tối, không còn rơi về mặc định Trưa–Chiều).
  - **Nạp Gói Chén lên Chén đã điền**: `mergePublishingFieldsWithPriority` giữ nguyên đủ `['caption', 'bình luận mồi', 'giờ đăng']` khi Gói Chén rỗng; khi Gói Chén có giá trị mới thì Gói Chén thắng (`preservedLabels: []`).
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run ui:build` xanh; `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS `35/35` unit checks gồm 2 unit test mới của TK2).

---
- **TK4 (Xoá Chén cục bộ xong, câu ở Kho phải dựng lại được — không tạo trùng bản ghi Airtable — 21/11)** — Sửa `studio-ui/src/airtableCupTracker.ts`, `studio-ui/src/components/AirtableSyncModal.tsx`, `studio-ui/src/components/CupQueueSidebar.tsx`, `studio-ui/src/components/LivePhonePreview.tsx`, `studio-ui/src/App.tsx`, `studio-ui/src/api.ts`, `server/index.ts`, `scripts/qa-gates-ci.mjs`. Cập nhật dòng `#28` trong `docs/BAN-DO-HE-THONG.md`. Không xoá/sửa bản ghi Airtable khi xoá Chén, không đổi công thức Trạng thái câu, không đụng engine/render.
- **Thay đổi hành vi (21/11)**:
  - **Một nguồn chân lý `"đã dựng" = có Chén cục bộ tồn tại`**: thêm `findLocalCupForCau()` và `getCauBuildState()` trong `studio-ui/src/airtableCupTracker.ts`, áp thống nhất tại `AirtableSyncModal` (bộ lọc `Chưa dựng` / `Đã dựng`, đếm `unbuilt` / `built`, và thẻ câu), `CupQueueSidebar` (tab Kho câu), `LivePhonePreview` (bộ chọn `Gắn câu từ Kho`) và `filterAndSortUnbuiltCauDaChot(items, localCups)`.
  - **Trạng thái mồ côi `Chén đã xoá` + nút `Dựng lại`**: câu còn `linkedCupRecordIds` trên Airtable nhưng không còn Chén cục bộ được tính vào `Chưa dựng`, hiện nhãn nhỏ **`Chén đã xoá`** + nút **`Dựng lại`** (cùng đường `handleBuildCupFromCauDaChot`, giữ nguyên TK2 tự điền caption/mồi/giờ đăng và TK3 tự chép câu). Câu đang có Chén cục bộ vẫn hiện nút nhảy tới Chén như cũ; câu chưa từng dựng không đổi.
  - **Dựng lại không tạo bản ghi trùng trên Airtable & tái dùng số Chén cũ**: `resolveExistingTuChenForRebuild()` kiểm tra bản ghi Tủ Chén liên kết sẵn (nếu còn trên Airtable/cache) để truyền `preferredCupNumber` vào `POST /api/cups` (`computeNextCupIdentity` tái dùng đúng số Chén cũ nếu chưa bị chiếm) và truyền `airtableRecordId` vào `upsertSingleCupOnAirtableTracker` (PATCH đúng bản ghi cũ, không tạo bản ghi thứ hai, `linkCauDaChotToTuChen` idempotent không ghi trùng; nếu bản ghi cũ không còn trên Airtable thì tạo mới như thường).
  - **Hộp xác nhận xoá Chén**: khi xoá Chén có `cauDaChot` hoặc `airtableRecordId`, hiện thêm dòng `"Câu vẫn nằm ở Kho — dựng lại được."`; sau khi xoá tự làm mới `khoCauItems` để câu hiện lại ngay ở tab Kho câu.
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run ui:build` xanh; `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`36/36`** unit checks gồm unit test mới của TK4).

---
- **TQ6 (Chuyển nền giấy nhẹ thành MẶC ĐỊNH cho `MINIMAL_LIGHT` — 21/11)** — Sửa `server/renderQueueService.ts`, `scripts/qa-gates-ci.mjs`, `AGENTS.md`, `docs/BAN-DO-HE-THONG.md` (dòng sơ đồ nền & dòng `#29`). Không sửa `MinimalistBackground.tsx`, không sửa `data/cups/*.json`, không thêm biến môi trường mới.
- **Thay đổi hành vi (21/11)**:
  - `resolvePaperBgConfig(themeId, rawNen, rawStrength, rawTexture)` trong `server/renderQueueService.ts` đổi mặc định khi **không đặt `TN_NEN`**: với **`MINIMAL_LIGHT`** tự bật nền giấy nhẹ (`paperMode: 'giay'`, `paperTexture: 'p5'`, `paperStrength: 0.6`) theo lựa chọn của chủ kênh sau thử TikTok thật; với **`MINIMAL_DARK` và `WARM_NOIR`** giữ nguyên nền cũ (vì chưa có bằng chứng).
  - Thêm **`TN_NEN=cu`** để ép quay lại nền cũ cho mọi chủ đề; **`TN_NEN=giay`** vẫn ép bật nền giấy cho mọi chủ đề (kể cả chủ đề tối, dùng để thử); `TN_NEN_STRENGTH` và `TN_NEN_TAM` vẫn ghi đè như cũ. Video đã đăng không bị ảnh hưởng, chỉ áp cho các lần xuất sau.
- **Bảng đo thực nghiệm trên Chén 21 (`quote-021`, `MINIMAL_LIGHT`, không đặt `TN_NEN`, xuất vào `videos/thu-chat-luong/chen21-tq6-mac-dinh.mp4`)**:
  - **Kích thước & Bitrate**:
    | Bản xuất (Chén 21 · hồ sơ `base`) | Thời lượng | Kích thước | Tổng bitrate | Video bitrate | Ghi chú |
    | :--- | ---: | ---: | ---: | ---: | :--- |
    | Nền cũ (`chen21-nen-cu.mp4`, TQ3) | `18.0s` | `2.46 MB` (`2,574,981 B`) | `1,144.1 kbps` | `1,005.2 kbps` | Đối chiếu nền cũ |
    | Giấy nhẹ (`chen21-giay-nhe.mp4`, TQ3) | `18.0s` | `6.77 MB` (`7,101,659 B`) | `3,155.4 kbps` | `3,017.1 kbps` | Đối chiếu TQ3 trước TQ5 |
    | **Mặc định mới TQ6 (`chen21-tq6-mac-dinh.mp4`)** | `17.0s` | **`6.34 MB`** (`6,643,540 B`) | **`3,125.8 kbps`** | **`2,987.1 kbps`** | `TN_NEN` không đặt → tự chọn `p5` · `0.6` *(ngắn hơn 1s do TQ5)* |
  - **Độ rung chữ dọc (TF4c, đo 30 khung liên tiếp `12.5s..13.0s` khi chữ đã đứng yên)**: `maxStepΔY = 0.0003 px`, `peakToPeakΔY = 0.0005 px` → **ĐẠT NGƯỠNG** (`< 0.15 px`).
  - **Tương phản chữ (WCAG 2.1, đo từ ảnh khung `13s` trên vùng chữ)**:
    - `MINIMAL_LIGHT`: nền cũ `13.41:1` → giấy nhẹ `p5 0.6` **`14.99:1`** (đạt AAA).
    - `MINIMAL_DARK`: nền cũ `12.02:1` → giấy nhẹ `p5 0.6` **`15.29:1`** (đạt AAA).
    - `WARM_NOIR`: nền cũ `14.19:1` → giấy nhẹ `p5 0.6` **`13.65:1`** (đạt AAA).
- **Ảnh duyệt 3 chủ đề (6 ô, không dựng MP4)**: `qa-artifacts-ci/TQ6-3-chu-de.png` (Chén 21, khung giây `13` / frame `780`, 3 cột `MINIMAL_LIGHT` / `MINIMAL_DARK` / `WARM_NOIR` × 2 hàng `Nền cũ` / `Giấy nhẹ p5 · 0.6`).
- **Giới hạn & lưu ý cho chủ kênh khi duyệt ảnh**:
  - `MINIMAL_DARK` và `WARM_NOIR` vẫn giữ mặc định nền cũ cho đến khi chủ kênh xem `qa-artifacts-ci/TQ6-3-chu-de.png` và quyết định.
  - Quan sát trực tiếp trên ảnh `TQ6-3-chu-de.png`: ở cột `MINIMAL_DARK`, khi ép `TN_NEN=giay`, lớp giấy sáng của `MinimalistBackground.tsx` (hiện chỉ phân nhánh `isDark < 0.25`) làm nền `MINIMAL_DARK` sáng gần bằng `MINIMAL_LIGHT` (`bgLum = 0.868` thay vì `0.672`), mất sắc khói trà chiều `#E4DDD3`; nếu sau này muốn bật giấy cho `MINIMAL_DARK` sẽ cần 1 task nhỏ riêng giữ sắc nền `#E4DDD3`. Ở `WARM_NOIR`, vân giấy nhẹ hiện rõ dịu và giữ tương phản `13.65:1`.
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`37/37`** unit checks gồm unit test mới của TQ6 cho `resolvePaperBgConfig`).

---
- **TB1 (Bảng bối cảnh gợi mở cho skill đạo diễn — làn tự do — 21/11)** — Tạo mới `.agents/skills/dao-dien-tra-nguoi/references/boi-canh-goi-mo.md`, thêm mục trỏ 5 dòng vào Bước 2 `.agents/skills/dao-dien-tra-nguoi/SKILL.md` (`50 → 55` dòng), cập nhật `docs/BAN-DO-HE-THONG.md` (dòng `#23`) và `docs/NHAT-KY-QUYET-DINH.md` (dòng 21/11). **Không chạm code** (`src/`, `server/`, `studio-ui/`, `scripts/gen-stage-skill.mjs`, `references/lan-tu-do.md`, `data/`, `.zip` giữ nguyên 100%).
- **Thay đổi hành vi (21/11)**: **Không đổi hành vi engine** — chỉ bổ sung tài liệu gợi mở gu cho skill đạo diễn (`references/boi-canh-goi-mo.md`), không thêm validator, không thêm luật chặn, không thêm hành vi ngầm.
- **Luật 1 (`docs/BAN-DO-HE-THONG.md`)**: đã kiểm tra toàn bộ 29 cơ chế — dòng `#12` (`9 Bộ bối cảnh`) chỉ dùng cho lối tắt Gói Chén (`semanticStage.ts`), dòng `#23` (`lan-tu-do.md`) chưa có bảng gợi mở bối cảnh cho làn tự do; xác nhận chưa có cơ chế nào cùng việc.
- **Lưu ý quan trọng về `scripts/gen-stage-skill.mjs` (đã phát hiện theo bước kiểm tra trước khi sửa `SKILL.md`)**: `gen-stage-skill.mjs` dòng 563 đang ghi đè `SKILL.md` từ hằng `SKILL_MD_CONTENT` và dòng 572–578 chỉ nén cứng 6 file vào `dao-dien-tra-nguoi.zip` (chưa gồm `boi-canh-goi-mo.md`). Vì TB1 cấm sửa `gen-stage-skill.mjs` và `.zip`, phần đồng bộ `gen:skill` cần tách sang 1 task nhỏ riêng trước khi chạy lại `npm run gen:skill`.
- **Bảng đối chiếu `scriptGoc` Chén 19–24 (bằng chứng lặp bối cảnh)**:
  | Chén | Tiêu đề | Địa hình (`terrain.type`) | Khí quyển | Vật nền | Vật đỏ | Thời điểm / Theme |
  | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
  | Chén 19 (`quote-019`) | Điều kỳ diệu | `flat` | *(trống)* | `tang_da_ven_duong` (`mid`) | `hoa_dai_khe_da` (`fore`) | Ngày (`MINIMAL_LIGHT`) |
  | Chén 20 (`quote-020`) | Dừng lại cũng là bản lĩnh | `slope` | *(trống)* | `mat_troi_chieu_nho` (`sky`) | `khoi_da_len_doc` (`mid`) | Chiều (`MINIMAL_LIGHT`) |
  | Chén 21 (`quote-021`) | Câu dặn | `cliff_gap` | *(trống)* | `nui_xa_toi_gian` (`far`), `nhip_cau_muc_noi_khe` | `mat_troi_chu_sa` (`sky`) | Ngày/Chiều (`MINIMAL_LIGHT`) |
  | Chén 22 (`quote-022`) | Phò mã | `stairs` (3 bậc) | *(trống)* | `hien_cong_nhin_nghieng` (`far`) | `den_long_cong_nha_em` (`fore`) | Ngày (`MINIMAL_LIGHT`) |
  | Chén 23 (`quote-023`) | Góc nghiêng | `flat` | `wind` | `mat_troi_tia_manh` (`sky`), `cot_bien_bao` (`far`) | `mat_bien_bao_phai_re_trai` (`fore`) | Ngày (`MINIMAL_LIGHT`) |
  | Chén 24 (`quote-024`) | Nốt ruồi | `custom_path` | `wind` | `mat_troi_tia_manh` (`sky`) | `tim_do_nhip_manh_v2` (`fore`) | Chiều (`MINIMAL_LIGHT`) |
- **Danh sách 12 bối cảnh gợi mở trong `.agents/skills/dao-dien-tra-nguoi/references/boi-canh-goi-mo.md`**:
  1. Bến đò / Bờ nước (`water_shore`) · 2. Trong nhà gần cửa sổ ngày mưa (`flat` + `rain` + `porch_window`) · 3. Đồi cao nhìn xa đêm có trăng (`hill` + `WARM_NOIR` + `crescent`) · 4. Hiên nhà ngày mưa (`flat` + `rain` + `steam`) · 5. Ngã ba đường (`fork`) · 6. Cầu thang / Bậc đá lên cao (`stairs`) · 7. Quán nhỏ ven phố (`flat`) · 8. Ga tàu chiều muộn (`flat` + `hollow_sun`) · 9. Cánh đồng / Triền đê thoáng (`custom_path` + `birds`/`wind`) · 10. Phố đêm dưới cột đèn (`flat` + `WARM_NOIR`) · 11. Vách khe đá / Nhịp cầu nối (`cliff_gap`) · 12. Sân nhà quê / Mâm cơm ấm (`flat` + `steam`).
- **3 thử nghiệm bối cảnh MỚI (3 địa hình khác nhau, câu thật từ Kho câu, không nhập vào `data/cups/*.json`)**:
  1. **Bến đò / Bờ nước (`water_shore`, câu `Lực hút`)**: `qa-artifacts-ci/TB1-bo-nuoc.json` → `qa-artifacts-ci/TB1-bo-nuoc.png` — `check-goi`: **QUA** (`0` lỗi chặn cứng, `1` cảnh báo vàng nhẹ do thuyền nhấp nhô `bob` biên độ `1.2px`); ảnh preview sạch, không vỡ hình.
  2. **Trong nhà gần cửa sổ ngày mưa (`flat` + `rain`, câu `Lỗi tại em`)**: `qa-artifacts-ci/TB1-trong-nha-mua.json` → `qa-artifacts-ci/TB1-trong-nha-mua.png` — `check-goi`: **QUA** (`0` lỗi chặn cứng, `1` cảnh báo vàng `laptop_do` đặt trên mặt bàn `y=-28` so với mặt đất); ảnh preview sạch, laptop nằm gọn trên bàn, mưa ngoài cửa sổ rõ.
  3. **Đồi cao đêm có trăng (`hill` + `WARM_NOIR` + `crescent`, câu `Cực phẩm`)**: `qa-artifacts-ci/TB1-doi-dem-trang.json` → `qa-artifacts-ci/TB1-doi-dem-trang.png` — `check-goi`: **QUA** (`0` lỗi chặn cứng, **`0` cảnh báo vàng**); ảnh preview sạch, trăng lưỡi liềm & kim la bàn đảo đỏ về phía em rõ nét.
- Kiểm tra: **không chạm code**; `git diff .agents/skills/dao-dien-tra-nguoi/references/lan-tu-do.md` trống; `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`37/37`** unit checks).

---
- **TB1b (Đồng bộ `gen:skill` với bảng bối cảnh + sửa 2 cảnh thử yếu — 21/11)** — Sửa `scripts/gen-stage-skill.mjs`, `.agents/skills/dao-dien-tra-nguoi/references/boi-canh-goi-mo.md`, chạy `npm run gen:skill` sinh lại `.agents/skills/dao-dien-tra-nguoi/dao-dien-tra-nguoi.zip` (7 file), cập nhật `docs/BAN-DO-HE-THONG.md` (dòng `#23`) và `docs/NHAT-KY-QUYET-DINH.md` (dòng 21/11). Không sửa `src/`, `server/`, `studio-ui/`, `data/`, hay skill `sang-tac-tra-nguoi`.
- **Thay đổi hành vi (21/11)**: **Không đổi hành vi engine** — chỉ đồng bộ công cụ đóng gói skill (`scripts/gen-stage-skill.mjs`) và cập nhật gợi ý gu trong `references/boi-canh-goi-mo.md`.
- **Diff `scripts/gen-stage-skill.mjs` & bằng chứng `gen:skill`**:
  - Thêm `REF_BOI_CANH_GOI_MO_PATH`, chèn đúng 5 dòng mục *"Gợi mở bối cảnh"* vào `SKILL_MD_CONTENT` (Bước 2), và thêm `references/boi-canh-goi-mo.md` vào danh sách nén `dao-dien-tra-nguoi.zip`. Không đổi cách sinh `lan-tu-do.md` và `thu-vien.md`.
  - Sau khi chạy `npm run gen:skill`: `git diff .agents/skills/dao-dien-tra-nguoi/SKILL.md` = **0 dòng** (giữ nguyên mục trỏ TB1, tổng `55` dòng); `git diff` trên `lan-tu-do.md` & `thu-vien.md` = **0 dòng**.
  - `unzip -l .agents/skills/dao-dien-tra-nguoi/dao-dien-tra-nguoi.zip`: `7 files` gồm `SKILL.md` (`8,189 B`), `references/lan-tu-do.md` (`9,811 B`), **`references/boi-canh-goi-mo.md` (`9,000 B`)**, `references/c19.json` (`4,230 B`), `references/thu-vien.md` (`25,704 B`), `references/goi-chen.md` (`10,762 B`), `references/q001.json` (`1,888 B`).
- **2 cảnh thử mới & số đo diện tích vật đỏ ở khung cuối (`computePropRedStageArea × PX2_PER_STAGE_UNIT2 × zoom²`)**:
  1. **Bến đò / Bờ nước (`Lực hút`, `water_shore`)**: `qa-artifacts-ci/TB1b-bo-nuoc.json` → `qa-artifacts-ci/TB1b-bo-nuoc.png`
     - Sửa: thêm mảng nước `mang_nuoc_bo` (`fill: "secondary"` `0.24` + 3 nét gợn `ink`, đáy `y: 0`), cọc gỗ bờ sông `coc_ben`, và con thuyền gỗ cụ thể `thuyen_go_do` (thân + mui/cánh buồm, đáy `y: 0`) hoá đỏ chu sa ở cú lật và trôi về phía em.
     - Kết quả: `check-goi` **QUA (`0` lỗi chặn cứng, `0` cảnh báo vàng)**; diện tích vật đỏ khung cuối (`f=990`, `zoom=1.12`): **`17,679 px²`** (vượt ngưỡng `2,000 px²`). Ảnh đọc rõ mảng nước gợn sóng + con thuyền đỏ.
  2. **Trong nhà gần cửa sổ ngày mưa (`Lỗi tại em`, `flat` + `rain`)**: `qa-artifacts-ci/TB1b-trong-nha-mua.json` → `qa-artifacts-ci/TB1b-trong-nha-mua.png`
     - Sửa: thay `porch_window` mảnh bằng `khung_cua_so_mua` có sẵn các nét mưa chéo trong ô kính kết hợp `atmosphere: rain`, thay `desk_laptop` nét đơn bằng `laptop_man_hinh_do` (`anchorType: "center"` đặt gọn trên bàn) có màn hình tô đỏ `fill: "accent"` (`0.92`) kèm dấu treo `×`.
     - Kết quả: `check-goi` **QUA (`0` lỗi chặn cứng, `0` cảnh báo vàng)**; diện tích vật đỏ khung cuối (`f=960`, `zoom=1.18`): **`9,464 px²`** (vượt ngưỡng `2,000 px²`). Ảnh thấy rõ khung cửa sổ có mưa và màn hình laptop đỏ từ P3→P8 đến khung cuối.
  *(Đối chiếu thêm cảnh 3 của TB1 `TB1-doi-dem-trang.json`: `la_ban_do` đạt `13,821 px²`, `0` lỗi, `0` cảnh báo vàng.)*
- **Cập nhật `references/boi-canh-goi-mo.md`**: cập nhật mô tả mục 1 & 2 khớp ảnh `TB1b` đã kiểm chứng, bổ sung 3 ghi chú gu thực tế vào *"Nhắc nhanh"* (nước cần mảng tô + nét gợn; mưa qua cửa sổ nên vẽ gọn trong khung kính; vật đỏ nên có mảng `fill: "accent"` rõ thay vì nét đơn).
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`37/37`** unit checks).

---
- **TQ7 (Cơ chế thử độ dày chữ quote qua `TN_CHU` + 3 bản video Chén 23 để chủ kênh chọn trên TikTok — 23/11)** — Sửa `src/theme/palettes.ts`, `src/schemas/videoSchema.ts`, `src/components/AdaptiveTypography.tsx`, `server/renderQueueService.ts`, `scripts/qa-gates-ci.mjs`, `docs/BAN-DO-HE-THONG.md` (dòng `#19`). Không đổi mặc định, không đổi font/màu/layout, không sửa `data/cups/*.json`, không thêm UI.
- **Thay đổi hành vi (23/11)**: **Không đổi mặc định** — khi không đặt `TN_CHU` (hoặc `TN_CHU=cu`) giữ y hệt hành vi cũ (`bodyWeight: 400`, `boldWeight: 600`, sàn thơ `38px`). Thêm biến môi trường thử nghiệm `TN_CHU`:
  - `cu` (mặc định): thân `400`, pivot/bold `600`, sàn thơ `38px`.
  - `500`: thân `500`, pivot/bold `700`, sàn thơ `38px`.
  - `500s40`: thân `500`, pivot/bold `700`, sàn thơ `40px`.
  - Nạp thêm weight `700` cho Noto Serif (normal), gom toàn bộ cấu hình weight/sàn về `resolveQuoteTextStyleConfig()` trong `src/theme/palettes.ts`, và truyền đúng `bodyWeight`/`boldWeight` vào `measureStyledLineWidthPx`, `countWrappedVisualLines`, `estimateFallbackTextWidthPx` (`weightMul`: `400→1.0`, `500→1.025`, `600→1.05`, `700→1.08`).
- **Kiểm chứng bit-exact khi KHÔNG đặt `TN_CHU` (so 3 khung Chén 23 trước/sau sửa)**:
  - `frame_180`: `SHA-256` trùng khít (`68c9186ec22a598e`), **`0 px` sai khác**.
  - `frame_640`: `SHA-256` trùng khít (`5485a9924033cb4a`), **`0 px` sai khác**.
  - `frame_960`: vùng khối chữ (`y >= 862`) **`0 px` sai khác** (`max_channel_diff = 0`).
- **Bảng kiểm toàn bộ 24 Chén trong `data/cups/*.json` × 3 chế độ (đo bằng Chromium thật nạp đủ Noto Serif `400/500/600/700`, `0/24` Chén chạm trần đáy `y = 1538`)**:
  - **Không đổi cả 3 chế độ (`13` Chén)**: `quote-001..003` (`42px/h0`), `quote-004` (`PROSE 44px/h0`), `quote-005..006` (`44px/h0`), `quote-010` (`42px/h0`), `quote-012` (`41px/h0`), `quote-014` (`40px/h0`), `quote-017` (`43px/h0`), `quote-018..020` (`42px/h0`).
  - **11 Chén có đổi cỡ chữ hoặc dòng nối (`h` = số dòng vượt `poemFitWidthPx = 704px` bật cờ hanging indent)**:
    | Chén | Tiêu đề | `cu` (`400/600`, sàn 38) | `500` (`500/700`, sàn 38) | `500s40` (`500/700`, sàn 40) | Ghi chú / Cảnh báo |
    | :--- | :--- | :--- | :--- | :--- | :--- |
    | `quote-007` | Chấm công | `38px` · `h2` | `38px` · `h2` | `40px` · `h2` | Tăng cỡ `38→40px` |
    | `quote-008` | Chiếc ô | `38px` · `h2` | `38px` · `h2` | `40px` · `h2` | Tăng cỡ `38→40px` |
    | `quote-009` | Ký ức | `38px` · `h1` | `38px` · `h1` | `40px` · `h1` | Tăng cỡ `38→40px` |
    | `quote-011` | Gấp đôi | `39px` · `h0` | `39px` · `h0` | `40px` · `h0` | Tăng cỡ `39→40px`, vẫn `h0` |
    | `quote-015` | Khỏe tưng | `40px` · `h0` | `39px` · `h0` | `40px` · `h1` | **⚠️ CẢNH BÁO `500s40`**: thêm dòng nối (`h0→h1`) |
    | `quote-021` | Câu dặn | `40px` · `h0` | `39px` · `h0` | `40px` · `h1` | **⚠️ CẢNH BÁO `500s40`**: thêm dòng nối (`h0→h1`) |
    | `quote-022` | Phò mã | `38px` · `h1` | `38px` · `h2` | `40px` · `h2` | **⚠️ CẢNH BÁO**: tăng dòng nối (`h1→h2`) ở cả `500` & `500s40` |
    | `quote-023` | Góc nghiêng | `38px` · `h1` *(render thực 0 rớt chữ)* | `38px` · `h1` *(render thực 0 rớt chữ)* | `40px` · `h1` *(rớt từ `"quay!"` sang dòng nối)* | **⚠️ Ảnh `TQ7-so-chu.png`**: `500s40` rớt `"quay!"` xuống dòng nối, còn `cu` & `500` giữ gọn 4 dòng |
    | `quote-024` | Nốt ruồi | `39px` · `h0` | `39px` · `h0` | `40px` · `h1` | **⚠️ CẢNH BÁO `500s40`**: thêm dòng nối (`h0→h1`) |
    | `quote-025` | Trung hoà | `38px` · `h0` | `38px` · `h0` | `40px` · `h1` | **⚠️ CẢNH BÁO `500s40`**: thêm dòng nối (`h0→h1`) |
    | `quote-026` | Chủ ngữ | `42px` · `h0` | `41px` · `h0` | `41px` · `h0` | Co nhẹ `42→41px` do nét đậm hơn, giữ `h0` |
- **3 video thử Chén 23 (`quote-023`, hồ sơ `base`, nền mặc định giấy nhẹ `p5 0.6`) + đo rung dọc TF4c (30 khung `12.5s..13.0s`)**:
  - `videos/thu-chat-luong/chen23-chu-cu.mp4`: `6.71 MB` (`3,171.1 kbps`), rung dọc `maxStep = 0.0006 px`, `p2p = 0.0009 px` → **ĐẠT** (`< 0.15 px`).
  - `videos/thu-chat-luong/chen23-chu-500.mp4`: `6.66 MB` (`3,148.2 kbps`), rung dọc `maxStep = 0.0016 px`, `p2p = 0.0022 px` → **ĐẠT** (`< 0.15 px`).
  - `videos/thu-chat-luong/chen23-chu-500s40.mp4`: `6.59 MB` (`3,113.7 kbps`), rung dọc `maxStep = 0.0001 px`, `p2p = 0.0002 px` → **ĐẠT** (`< 0.15 px`).
  - Ảnh so chữ 3 cột phóng `1.22×`: `qa-artifacts-ci/TQ7-so-chu.png`.
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run ui:build` xanh; `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`38/38`** unit checks gồm unit test mới của TQ7).

---
- **TQ8 (Chữ quote độ đậm `500` thành MẶC ĐỊNH — 23/11)** — Sửa `src/theme/palettes.ts` (đổi mặc định duy nhất trong `resolveQuoteTextStyleConfig()`), `server/renderQueueService.ts` (truyền `quoteTextStyle` khi `mode !== '500'`, giữ `TN_CHU=cu` và `TN_CHU=500s40`), `scripts/stage-preview.mjs` (đọc cùng `resolveQuoteTextStyleConfig()`), `scripts/qa-gates-ci.mjs`, `AGENTS.md`, `docs/BAN-DO-HE-THONG.md` (dòng `#19`), `docs/NHAT-KY-QUYET-DINH.md` (dòng 23/11). Không đổi font/màu/layout/vùng quote, không sửa `data/cups/*.json`, không thêm UI.
- **Thay đổi hành vi (23/11)**:
  - Mặc định chữ quote khi **không đặt `TN_CHU`** đổi từ `cu` (`400/600`, sàn thơ `38px`) sang **`500`** (**thân `500`, pivot/bold `700`, sàn thơ `38px`**) theo quyết định chủ kênh sau khi xem 3 bản Chén 23 trên TikTok thật (`500s40` bị loại).
  - Đặt **`TN_CHU=cu`** để quay lại chữ cũ (`400/600`, sàn `38px`); **`TN_CHU=500s40`** vẫn giữ để thử. Chỉ áp cho các lần xuất sau, video đã đăng không bị ảnh hưởng.
- **Đồng bộ Preview ↔ Xuất (1 nguồn chân lý `resolveQuoteTextStyleConfig()` tại `src/theme/palettes.ts`)**:
  - **Studio UI preview** (`LivePhonePreview.tsx` `<Player>` → `QuoteVideoComposition.tsx` → `AdaptiveTypography.tsx` gọi `resolveQuoteTextStyleConfig(props.quoteTextStyle)`): `quoteTextStyle === undefined` → tự dùng `500/700/38px`.
  - **Remotion Studio** (`src/Root.tsx` → `QuoteVideoComposition.tsx` → `AdaptiveTypography.tsx`): cùng mặc định `500/700/38px`.
  - **Director Preview SVG** (`scripts/stage-preview.mjs`): đã nối đọc `resolveQuoteTextStyleConfig(process.env.TN_CHU)` → cùng mặc định `500/700`.
  - **Xuất MP4** (`server/renderQueueService.ts` `resolveQuoteTextStyleEnv()` → `AdaptiveTypography.tsx`): cùng mặc định `500/700/38px`.
- **Kiểm chứng khớp từng bit (SHA-256 & `0 px`)**:
  - Chén 23 **không đặt `TN_CHU`** vs **`TN_CHU=500`** trên 3 khung (`180`, `640`, `960`): `frame_180` (`74c9caca1530c864`), `frame_640` (`ad24150c23a2e720`), `frame_960` (`25daf0de971623c6`) — cả 3 khung **`sha_match = True`, `0 px` sai khác**.
  - Chén 23 **`TN_CHU=cu`** vs **mặc định cũ trước TQ7** trên `frame_640`: `5485a9924033cb4a` — **`sha_match = True`, `0 px` sai khác**.
- **Bảng đối chiếu toàn bộ 24 Chén (`data/cups/*.json`) — Mặc định mới `500` so với `cu` (Chromium thật + Noto Serif `400/500/600/700`)**:
  - **`0/24` Chén** chạm trần đáy `y = 1538`.
  - **`20/24` Chén** giữ nguyên hoàn toàn cỡ chữ & số dòng nối (`quote-001..014`, `017..020`, `023`, `024`, `025`).
  - **Đúng 4 Chén đổi như TQ7 dự kiến** (không có Chén nào khác lệch):
    | Chén | Tiêu đề | Trước (`cu`: `400/600`) | Mặc định mới (`500`: `500/700`) | Chạm đáy `y=1538`? |
    | :--- | :--- | :--- | :--- | :--- |
    | `quote-015` | Khỏe tưng | `40px` · `h0` | `39px` · `h0` | Không |
    | `quote-021` | Câu dặn | `40px` · `h0` | `39px` · `h0` | Không |
    | `quote-022` | Phò mã | `38px` · `h1` | `38px` · `h2` *(cờ `>704px`; render thực vẫn gọn 4 dòng)* | Không |
    | `quote-026` | Chủ ngữ | `42px` · `h0` | `41px` · `h0` | Không |
- **Ảnh kiểm tay Chén 22 trước/sau**: `qa-artifacts-ci/TQ8-chen22-truoc-sau.png` (khung cuối `f=930`, kèm vạch trần đáy `y = 1538`) — kiểm bằng mắt sạch hoàn toàn: cả 4 dòng nằm gọn, không rớt từ, không đè chữ, cách trần `y = 1538` rất thoáng.
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run ui:build` xanh; `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`38/38`** unit checks gồm unit test TQ8).

---
- **TB2 (Tư thế ngồi trực diện cho 2 nhân vật trên rig `CloakedTraveler` + cảnh mẫu "Danh xưng" v2 — 23/11)** — Sửa `src/kit/CloakedTraveler.tsx`, `src/stage/DeclarativeStagePlayer.tsx`, `scripts/gen-stage-skill.mjs` (+ chạy `npm run gen:skill` sinh lại `references/lan-tu-do.md` và `dao-dien-tra-nguoi.zip`), `scripts/qa-gates-ci.mjs`, `docs/BAN-DO-HE-THONG.md` (dòng `#15`), `docs/NHAT-KY-QUYET-DINH.md` (dòng 23/11). Không sửa `data/cups/*.json` (kể cả `quote-027`), không thêm pose enum mới (dùng `leanDeg` + `lookAtTarget` sẵn có), không đổi nhánh ngồi nghiêng `left`/`right`, không đổi nền/chữ.
- **Luật 1 (`docs/BAN-DO-HE-THONG.md`)**: xác nhận rig nhân vật duy nhất là `CloakedTraveler` (`src/kit/CloakedTraveler.tsx`, dòng `#15`); TB2 mở rộng trực tiếp nhánh `isFront && effectiveSit >= 0.5`, KHÔNG dựng rig thứ hai.
- **Thay đổi hành vi (23/11)**: **Chỉ áp khi `facing: "front"` + ngồi (`effectiveSit >= 0.5`, tức `pose: "sit_lean"` hoặc `sitProgress >= 0.5`)**:
  - **Đầu gối & cẳng chân ngồi**: áo choàng thân ngồi mở rộng ngang đùi, hai mấu đầu gối nhô ra trước thân có khe tách `bgColor`, hai cẳng chân thẳng xuống chạm đất kèm bàn chân nhỏ (`data-front-knees="true"`, `data-front-legs="true"`).
  - **`leanDeg` & cúi nhìn**: `leanDeg` dương = chồm ra trước (đầu hạ tối đa `2.5` đơn vị, thân trên nén nhẹ); `leanDeg` âm = ngả sau nhẹ; `lookAtTarget` có `gazeY > 4` hạ đầu thêm `≤ 1.4` đơn vị (em cúi đọc sách) mà không cần thêm enum pose mới.
  - **Tay (`limbMult`)**: `DeclarativeStagePlayer.tsx` truyền `frontHandTarget` khi có vật `anchorType: "hand"` gần nhân vật ngồi trực diện → vẽ 2 cẳng tay từ vai tới hai mép sách (khi vật trước ngực) hoặc vươn 1 tay chìa hoa (khi vật lệch sang bên, giúp anh giữ `facing: "front"` mượt không giật hình ở P1→P4); không có vật cầm → 2 tay đặt hờ trên đầu gối (`data-front-arms="hand"|"rest"`).
- **Cuốn sách mở trực diện & cảnh `TB2-danh-xung-v2.json` → `qa-artifacts-ci/TB2-danh-xung-sau.png`** (đối chiếu `qa-artifacts-ci/TB2-danh-xung-truoc.png`):
  - Cuốn sách (`cuon_sach_em`, `34×19u`, ~`1.6×` bản cũ) tô trang giấy `fill: "bg"` + viền mực rõ, nằm ngay trước ngực em có 2 tay em chạm hai mép sách.
  - Hoa hồng (`bong_hoa_do`) thu gọn vừa tầm tay (nhỏ hơn đầu em), đặt ở khoảng trống giữa hai người (`x: 282, y: -34`), diện tích khung cuối (`f=930`, `zoom=1.12`): **`2,299 px²`** (đạt ≥ `2,000 px²`). Anh giữ `facing: "front"` chìa tay phải nên khung P1→P4 mượt, không nhảy hình.
  - **4 cảnh báo `OVERLAP_COLLISION` cũ → đã xử lý sạch (`0` lỗi cứng, `0` cảnh báo vàng)**:
    - `t=2.50s` (`em` đè `cuon_sach_em`): gắn `semanticLayer: "truoc"` cho `cuon_sach_em` (lớp trước) và `semanticLayer: "nen"` cho `ghe_bang_cong_vien` (lớp nền), tách khỏi lớp `giua` của nhân vật.
    - `t=9.50s`, `9.68s × 2` (`bong_hoa_do` quá lớn phủ lên đầu em & đè sách): thu gọn hoa hồng vừa tay, sửa `role: "bg"` sai schema thành `role: "ink"`, đặt vào khoảng giữa `x=282` tách khỏi `cuon_sach_em` (`x=318`) và đầu em.
- **Bảng kiểm chứng bit-exact (KHÔNG ảnh hưởng Chén cũ)**:
  - `facing: "front"` + ĐỨNG (`pose: "stand"`, `sitProgress: 0`): `front_stand_exact_match = true` (`1,329 B` trùng từng byte).
  - Ngồi nghiêng (`qa-artifacts-ci/TB1b-trong-nha-mua.json`, 14 khung `y >= 120`): **`0 px` sai khác**.
  - Chén 23 (`quote-023`, 3 khung `180/640/960`): `SHA-256` trùng khít (`74c9caca1530c864`, `ad24150c23a2e720`, `25daf0de971623c6`, **`0 px` sai khác**).
- **Đồng bộ `gen:skill`**: `npm run gen:skill` giữ nguyên mục trỏ 5 dòng TB1 trong `SKILL.md` (`55` dòng), chỉ cập nhật đúng dòng `facing: front` trong `references/lan-tu-do.md`.
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run ui:build` xanh; `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`39/39`** unit checks gồm unit test mới của TB2).

---
- **TB3 (Trả dáng ngồi trực diện về HÌNH GỐC bóng mực tối giản, chỉ chỉnh tư thế — 23/11)** — Sửa `src/kit/CloakedTraveler.tsx`, `src/stage/DeclarativeStagePlayer.tsx`, `scripts/gen-stage-skill.mjs` (+ chạy `npm run gen:skill` cập nhật `references/lan-tu-do.md` và `dao-dien-tra-nguoi.zip`), `scripts/qa-gates-ci.mjs`, `docs/BAN-DO-HE-THONG.md` (dòng `#15`), `docs/NHAT-KY-QUYET-DINH.md` (dòng 23/11). Không sửa `data/cups/*.json` (kể cả `quote-027`), không thêm bộ phận/pose enum/tham số mới.
- **Thay đổi hành vi (23/11)**: **Chỉ áp khi `facing: "front"` + ngồi (`effectiveSit >= 0.5`)** — gỡ toàn bộ phần vẽ giải phẫu của TB2 (mấu đầu gối `leftKneeMoundD`/`rightKneeMoundD`, khe sáng `bgColor`, nếp áo mới, cẳng tay `armPaths`, bàn chân gạch ngang, áo choàng nở ngang `lapW`, và prop `frontHandTarget` ở `DeclarativeStagePlayer.tsx`); khôi phục **100% hình gốc** (áo chuông `M -5.4 -34.6`, đầu tròn, 2 nét chân `M ±3.6 hipY L ±3.9 -4.8 L ±4.1 0`, đuôi ngựa) và chỉ giữ phần chỉnh tư thế nhẹ bằng tham số sẵn có (`leanDeg` dương hạ đầu tối đa `2.5u` + nén nhẹ thân để chồm tới; `lookAtTarget` hướng xuống hạ đầu thêm `≤ 1.4u` để cúi đọc; vật cầm đặt thẳng vào vị trí như chén trà).
- **Đối chiếu 3 ảnh preview "Danh xưng"**:
  - Trước TB2 (hình gốc, sách mờ + hoa che đầu + 4 cảnh báo): `qa-artifacts-ci/TB2-danh-xung-truoc.png`
  - Sau TB2 (có mấu gối & tay bị thô): `qa-artifacts-ci/TB2-danh-xung-sau.png`
  - **Sau TB3 (hình gốc sạch + chỉnh tư thế + sách sáng rõ + hoa 3 cánh thanh)**: `qa-artifacts-ci/TB3-danh-xung.json` → `qa-artifacts-ci/TB3-danh-xung-sau.png` — `check-goi` & `preview` **QUA (`0` lỗi chặn cứng, `0` cảnh báo vàng)**; `bong_hoa_do` khung cuối (`f=930`, `zoom=1.12`): **`3,126 px²`** (đạt ≥ `2,000 px²`).
- **Bảng kiểm chứng bit-exact (KHÔNG đổi Chén nào đang có)**:
  - `facing: "front"` + ĐỨNG (`pose: "stand"`, `sitProgress: 0`): trùng từng byte với bản trước TB2 (`1,329 B`, `front_stand_exact_match = true`).
  - Ngồi nghiêng (`qa-artifacts-ci/TB1b-trong-nha-mua.json`, 14 khung `y >= 120`): **`0 px` sai khác**.
  - Chén 23 (`quote-023`, 3 khung `180/640/960`) & Chén 22 (`quote-022`, `f=930`): `SHA-256` trùng khít, **`0 px` sai khác**.
- **Đồng bộ `gen:skill`**: `npm run gen:skill` giữ nguyên mục trỏ 5 dòng TB1 trong `SKILL.md` (`55` dòng), cập nhật đúng 1 dòng `facing: front` trong `references/lan-tu-do.md`.
- Kiểm tra: `npm run typecheck` sạch (`0` lỗi); `npm run ui:build` xanh; `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`39/39`** unit checks gồm unit test TB3).

---
- **TB3b (Sửa "đầu rụt cổ" của dáng ngồi trực diện + vật cầm bám sát thân + sách sáng rõ — 23/11)** — Sửa `src/kit/CloakedTraveler.tsx`, `scripts/gen-stage-skill.mjs` (+ chạy `npm run gen:skill`), `scripts/qa-gates-ci.mjs`, `docs/BAN-DO-HE-THONG.md` (dòng `#15`), `docs/NHAT-KY-QUYET-DINH.md` (dòng 23/11). Không sửa `data/cups/*.json`, không thêm nét tay hay bộ phận mới nào.
- **Thay đổi hành vi (23/11)**:
  - Trong `src/kit/CloakedTraveler.tsx` (nhánh `isFront`): bỏ `frontHeadDrop` và bỏ `+ effectiveSit * 1.2` khỏi `frontHeadY` (vì toàn bộ `<g>` thân+đầu đã hạ cùng nhau theo `sitDrop`). Nhờ đó đầu không bao giờ bị rụt vào áo ở mọi giá trị `leanDeg`/`gazeY`.
  - **Giá trị khoảng cổ trước → sau** (tính từ đỉnh áo chuông `y = -35.2` tới đáy đầu `frontHeadCenterY + headR`, với `headR = 4.65`):
    - **Trước TB3b** (ở `effectiveSit = 1`, `leanDeg = 14`, `gazeY = 24`): đầu tụt xuống `cy = -37.7`, khoảng cổ = **`-2.15` đơn vị** (đầu ăn sâu vào áo).
    - **Sau TB3b** (ở mọi `leanDeg`/`gazeY`): đầu giữ `cy = -42.8`, khoảng cổ = **`+2.95` đơn vị** (khớp 100% khoảng cổ dáng front ĐỨNG gốc `+2.95` đơn vị).
- **Cảnh thử `qa-artifacts-ci/TB3-danh-xung.json` → `qa-artifacts-ci/TB3b-danh-xung-sau.png`** & 2 ảnh phóng 6× kiểm cổ (`qa-artifacts-ci/TB3b-zoom-anh.png`, `qa-artifacts-ci/TB3b-zoom-em.png`):
  - **Hoa hồng không lơ lửng** (KHÔNG cần thêm nét tay): đặt cuống hoa bắt đầu sát mép ngoài áo anh (`x=265 → 270`, cuống vươn từ mép áo ra búp hoa 3 cánh), nhìn tự nhiên như đang cầm.
  - **Sách mở sáng rõ** (không sửa `propCatalog.tsx`): dùng cơ chế `isNegativeCarve` có sẵn (`fill: "bg", fillOpacity: 0`) để vẽ nền giấy kem sáng dưới khung chữ V mực nét mảnh, mở rộng hai mép (`38u`) thoát khỏi thân đen — đọc rõ ngay ở khung nhỏ.
  - `check-goi` & `preview`: **QUA (`0` lỗi chặn cứng, `0` cảnh báo vàng)**; `bong_hoa_do` đạt ≥ `MIN_RED_AREA_PX2`.
- **Bảng kiểm chứng bit-exact**:
  - `facing: "front"` + ĐỨNG (`pose: "stand"`, `sitProgress: 0`): `front_stand_exact_match = true` (`1,329 B` trùng từng byte).
  - Ngồi nghiêng (`qa-artifacts-ci/TB1b-trong-nha-mua.json`, 14 khung `y >= 120`): **`0 px` sai khác**.
- Kiểm tra: `npm run gen:skill` giữ nguyên mục trỏ TB1 (`SKILL.md` `55` dòng); `npm run typecheck` sạch (`0` lỗi); `npm run ui:build` xanh; `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`39/39`** unit checks gồm unit test khoảng cổ TB3b).

---

## TX1 — Nút thử "đuôi ngắn" (`TN_DUOI`), mặc định TẮT (23/11)

### 1. Thay đổi hành vi
- **Mặc định (không đặt `TN_DUOI` hoặc `TN_DUOI=cu`)**: **KHÔNG thay đổi bất kỳ hành vi nào** — bit-exact 100% trên cả 27 Chén (`durationInFrames`, `pivotFrame`, `fadeDurationFrames`) và `0 px` sai khác trên 6 khung Remotion kiểm chứng (Chén 22 & Chén 23).
- **Khi bật thử (`TN_DUOI=<giây>`, kẹp trong `[1.5, 5.0]`)**:
  - Truyền qua prop tùy chọn `dwellOverrideSec` trong `src/schemas/videoSchema.ts`, gắn tại `server/renderQueueService.ts` (cả `processRenderQueue` và `renderCupWithProfileToFile`, **không** lưu vào `data/cups/*.json`, **không** đổi tên file), `scripts/stage-preview.mjs` và `scripts/check-goi.mjs`.
  - Trong `src/engine/timelineSync.ts`: thay `profile.tDwellSec` ở `rawTotalSec` và `minDwellSec`; hạ sàn `3.0s` ở `maxPivotFrame` và `pivotFrame` dự phòng xuống `Math.min(3.0, effectiveDwellSec + TYPO_LOOP_FADE_SECONDS)`.
  - In 1 dòng log đầu mỗi lần render/preview/check: `TN_DUOI=<giây> (đuôi thử nghiệm)`. Giá trị không hợp lệ (`abc`, `0`, `-2`) → in cảnh báo và coi như `cu`.
  - Giữ nguyên hoàn toàn `outroDissolve` (`1.35s`), `loopWindow` (`1.5s`), `seamlessLoopBlend`, `data/*`, kịch bản sân khấu, skill đạo diễn và `CloakedTraveler.tsx`.

### 2. Câu lệnh bật thử cho chủ kênh
- Khởi động Studio + render với đuôi thử `2.5s`:
  ```bash
  TN_DUOI=2.5 npm run app
  ```
- Chạy Director Preview với đuôi thử `2.5s`:
  ```bash
  TN_DUOI=2.5 npm run preview -- <file.json> --out=<anh.png>
  ```
- Kiểm tra kịch bản bằng `check-goi` với đuôi thử `2.5s`:
  ```bash
  TN_DUOI=2.5 npx tsx scripts/check-goi.mjs <file.json>
  ```
- Quay về mặc định (tắt hẳn): bỏ `TN_DUOI` hoặc đặt `TN_DUOI=cu`.

### 3. Bằng chứng đo đạc thật

#### 3a. Bit-exact khi KHÔNG đặt `TN_DUOI` & Bảng so sánh `TN_DUOI=2.5` trên toàn bộ 27 Chén hiện có
- **Bit-exact `TN_DUOI` unset**: `0/27` sai lệch (`durationInFrames`, `pivotFrame`, `fadeDurationFrames` trùng 100% trước/sau TX1).
- **Nhóm không rút**: 7 Chén legacy/FIXED (`quote-001..007`, giữ `15.0s` / `900f`, rút `0.0s`).
- **Nhóm rút được**: 6 Chén `WRY_BATHOS` rút `-1.0s`; 14 Chén `CONTEMPLATIVE_POEM` rút `-1.5s` đến `-2.5s`.

| Chén | Hồ sơ / Mode | Cũ (`dur` / `pivot` / `fade`) | Unset khớp? | `TN_DUOI=2.5` (`dur` / `pivot`) | Rút (s) | Ghi chú |
| :--- | :--- | :--- | :---: | :--- | ---: | :--- |
| `quote-001` | `LEGACY/FIXED` | 15.0s (900f) / 409f / 63f | ✅ | 15.0s (900f) / 409f | -0.0s | Không rút (legacy 01-07 / FIXED) |
| `quote-002` | `LEGACY/FIXED` | 15.0s (900f) / 298f / 63f | ✅ | 15.0s (900f) / 298f | -0.0s | Không rút (legacy 01-07 / FIXED) |
| `quote-003` | `LEGACY/FIXED` | 15.0s (900f) / 409f / 63f | ✅ | 15.0s (900f) / 409f | -0.0s | Không rút (legacy 01-07 / FIXED) |
| `quote-004` | `LEGACY/FIXED` | 15.0s (900f) / 334f / 63f | ✅ | 15.0s (900f) / 334f | -0.0s | Không rút (legacy 01-07 / FIXED) |
| `quote-005` | `LEGACY/FIXED` | 15.0s (900f) / 416f / 63f | ✅ | 15.0s (900f) / 416f | -0.0s | Không rút (legacy 01-07 / FIXED) |
| `quote-006` | `LEGACY/FIXED` | 15.0s (900f) / 406f / 63f | ✅ | 15.0s (900f) / 406f | -0.0s | Không rút (legacy 01-07 / FIXED) |
| `quote-007` | `LEGACY/FIXED` | 15.0s (900f) / 418f / 63f | ✅ | 15.0s (900f) / 418f | -0.0s | Không rút (legacy 01-07 / FIXED) |
| `quote-008` | `CONTEMPLATIVE_POEM` | 16.0s (960f) / 475f / 57f | ✅ | 14.0s (840f) / 475f | -2.0s | Rút hậu vị |
| `quote-009` | `CONTEMPLATIVE_POEM` | 17.0s (1020f) / 607f / 57f | ✅ | 14.5s (870f) / 564f | -2.5s | Rút hậu vị |
| `quote-010` | `WRY_BATHOS` | 11.5s (690f) / 376f / 39f | ✅ | 10.5s (630f) / 380f | -1.0s | Rút hậu vị |
| `quote-011` | `WRY_BATHOS` | 13.5s (810f) / 468f / 39f | ✅ | 12.5s (750f) / 474f | -1.0s | Rút hậu vị |
| `quote-012` | `WRY_BATHOS` | 12.5s (750f) / 407f / 39f | ✅ | 11.5s (690f) / 409f | -1.0s | Rút hậu vị |
| `quote-014` | `WRY_BATHOS` | 13.5s (810f) / 496f / 39f | ✅ | 12.5s (750f) / 502f | -1.0s | Rút hậu vị |
| `quote-015` | `WRY_BATHOS` | 13.0s (780f) / 452f / 39f | ✅ | 12.0s (720f) / 458f | -1.0s | Rút hậu vị |
| `quote-017` | `CONTEMPLATIVE_POEM` | 14.0s (840f) / 438f / 57f | ✅ | 12.0s (720f) / 436f | -2.0s | Rút hậu vị |
| `quote-018` | `WRY_BATHOS` | 11.5s (690f) / 384f / 39f | ✅ | 10.5s (630f) / 388f | -1.0s | Rút hậu vị |
| `quote-019` | `CONTEMPLATIVE_POEM` | 17.5s (1050f) / 667f / 57f | ✅ | 15.5s (930f) / 656f | -2.0s | Rút hậu vị |
| `quote-020` | `CONTEMPLATIVE_POEM` | 17.5s (1050f) / 659f / 57f | ✅ | 15.5s (930f) / 658f | -2.0s | Rút hậu vị |
| `quote-021` | `CONTEMPLATIVE_POEM` | 17.0s (1020f) / 602f / 57f | ✅ | 15.5s (930f) / 602f | -1.5s | Rút hậu vị |
| `quote-022` | `CONTEMPLATIVE_POEM` | 17.0s (1020f) / 622f / 57f | ✅ | 15.5s (930f) / 622f | -1.5s | Rút hậu vị |
| `quote-023` | `CONTEMPLATIVE_POEM` | 17.0s (1020f) / 623f / 57f | ✅ | 15.5s (930f) / 623f | -1.5s | Rút hậu vị |
| `quote-024` | `CONTEMPLATIVE_POEM` | 17.5s (1050f) / 641f / 57f | ✅ | 15.5s (930f) / 639f | -2.0s | Rút hậu vị |
| `quote-025` | `CONTEMPLATIVE_POEM` | 17.0s (1020f) / 602f / 57f | ✅ | 14.5s (870f) / 579f | -2.5s | Rút hậu vị |
| `quote-026` | `CONTEMPLATIVE_POEM` | 17.0s (1020f) / 614f / 57f | ✅ | 14.5s (870f) / 572f | -2.5s | Rút hậu vị |
| `quote-027` | `CONTEMPLATIVE_POEM` | 16.5s (990f) / 567f / 57f | ✅ | 14.5s (870f) / 563f | -2.0s | Rút hậu vị |
| `quote-028` | `CONTEMPLATIVE_POEM` | 17.0s (1020f) / 611f / 57f | ✅ | 14.5s (870f) / 569f | -2.5s | Rút hậu vị |
| `quote-029` | `CONTEMPLATIVE_POEM` | 17.0s (1020f) / 614f / 57f | ✅ | 15.5s (930f) / 614f | -1.5s | Rút hậu vị |

#### 3b. SHA-256 3 khung mẫu (`180`, `640`, `cuối = 1019`) khi `TN_DUOI` tắt (so trực tiếp HEAD `ac3b98b` vs TX1 `unset` & `cu`)
- **Chén 22 (`quote-022`)**:
  - `f=180`: `55730e34a6522c6b` === `55730e34a6522c6b` (**0 px diff**)
  - `f=640`: `9c1111df6d9e6d13` === `9c1111df6d9e6d13` (**0 px diff**)
  - `f=1019` (cuối): `ba2b2eaa2da779d1` === `ba2b2eaa2da779d1` (**0 px diff**)
- **Chén 23 (`quote-023`)**:
  - `f=180`: `f45e36f4e6128945` === `f45e36f4e6128945` (**0 px diff**)
  - `f=640`: `965012230c744836` === `965012230c744836` (**0 px diff**)
  - `f=1019` (cuối): `315660dcab22f4a5` === `315660dcab22f4a5` (**0 px diff**)

#### 3c. `check-goi` với `TN_DUOI=2.5` trên 3 hồ sơ nhịp (thơ / văn xuôi / hài)
- **Thơ (`data/cups/quote-023.json`, `CONTEMPLATIVE_POEM`)**: `17.0s (1020f)` → `15.5s (930f)` — **0 lỗi chặn cứng**, 0 cảnh báo vàng mới (giữ nguyên 1 cảnh báo `OVERLAP_COLLISION` có sẵn ở `t=8.88s`, không phát sinh TEMPO/`PIVOT_DELAY`).
- **Văn xuôi (`quote-004` + `AUTO_SEED`, `CONTEMPLATIVE_PROSE`)**: `18.0s (1080f)` → `16.0s (960f)` — **0 lỗi chặn cứng**, 0 cảnh báo vàng mới (giữ nguyên 1 `OVERLAP_COLLISION` có sẵn ở `t=10.43s`, không phát sinh TEMPO/`PIVOT_DELAY`).
- **Hài (`quote-010`, `WRY_BATHOS`)**: `11.5s (690f)` → `10.5s (630f)` — **0 lỗi chặn cứng**, 0 cảnh báo vàng mới (giữ nguyên 1 `OVERLAP_COLLISION` có sẵn, không phát sinh TEMPO/`PIVOT_DELAY`).

#### 3d. Preview & kiểm tra mờ ra cuối / vòng lặp với `TN_DUOI=2.5`
- Director Preview: `qa-artifacts-ci/TX1-preview-duoi-25.png` (in log `TN_DUOI=2.5 (đuôi thử nghiệm)`, thời lượng `14.5s · 870f`, `pivot: t=9.38s`, `0 lỗi chặn cứng · 0 cảnh báo vàng`).
- Remotion `MinimalQuoteVideo` trên Chén 23 với `dwellOverrideSec=2.5` (`930f = 15.5s`): kiểm tra trực quan 3 khung `f=0` (đầu), `f=885/930` (giữa `outroDissolve`), `f=929/930` (cuối) — cảnh mờ ra cuối êm vào nền giấy trong khi giữ chữ rõ, và khung cuối khớp khung đầu (giấy ấm + header `CHÉN 23 — GÓC NGHIÊNG` + chấm đỏ) đảm bảo vòng lặp mượt như cũ.

#### 3e. Kiểm thử tự động
- `npm run typecheck`: sạch `0` lỗi.
- `npm run ui:build`: xanh (`dist-studio` built in `2.71s`).
- `npm run qa:ci`: **PASS** (Gate 1 PASS, Gate 2 PASS **`40/40`** unit checks, gồm unit check mới cho `resolveDwellOverrideSec`: mặc định/`cu` → `undefined`, kẹp `[1.5, 5.0]`, giá trị lỗi → `undefined` + cảnh báo).

### 4. ĐỀ XUẤT (mặc định TẮT)
- Giữ `TN_DUOI` **mặc định TẮT** cho đến khi chủ kênh đăng thử thực tế trên TikTok (ví dụ `TN_DUOI=2.5`) và có số liệu đối chiếu tỷ lệ xem hết (completion rate) giữa bản chuẩn và bản đuôi ngắn; không tự đổi mặc định khi chưa có kết quả thực nghiệm.

---

## TX2 — Đuôi ngắn `2.5s` thành MẶC ĐỊNH (`TN_DUOI=cu` để về như cũ) (23/11)

### 1. Thay đổi hành vi
- **Mặc định mới (không đặt `TN_DUOI` hoặc rỗng)**: hậu vị sau chữ cuối đổi từ `profile.tDwellSec` (thơ `4.5s` / văn xuôi `4.6s` / hài `3.6s`) sang **`2.5s`** (`DEFAULT_DWELL_OVERRIDE_SEC = 2.5`) nhất quán trên **mọi đường dựng timeline** (`computeTimelineSync`, Studio UI, `server/renderQueueService.ts` cả `processRenderQueue` và `renderCupWithProfileToFile`, `scripts/check-goi.mjs`, `scripts/stage-preview.mjs`, `scripts/qa-gates-ci.mjs`, `goiChenParser.ts`, `stageValidator.ts`, `geminiBundleBridge.ts`, `Root.tsx`, `QuoteVideoComposition.tsx`).
- **Quay về như cũ (`TN_DUOI=cu`)**: `resolveDwellOverrideSec('cu')` trả `undefined`; các runner truyền `dwellOverrideSec: 'cu'` vào `computeTimelineSync` / Remotion để dùng đúng `profile.tDwellSec` + sàn đuôi pivot `3.0s` (**bit-exact 100% như trước TX1**).
- **Giá trị khác / lỗi**: số dương kẹp `[1.5, 5.0]` như TX1; giá trị lỗi (`abc`, `-2`, `0`) → cảnh báo và dùng mặc định `2.5s`.
- **Dòng log trạng thái đuôi** (qua `formatDwellLogLine()`):
  - Mặc định (không đặt/rỗng): `Đuôi: 2.5s (mặc định) — TN_DUOI=cu để về như cũ`
  - `TN_DUOI=cu`: `Đuôi: theo hồ sơ nhịp (TN_DUOI=cu)`
  - Số khác: `TN_DUOI=<giây> (đuôi thử nghiệm)`
- **Lưu ý phạm vi UI Studio (không tự thêm API mới)**: trên trình duyệt (`StoryDirectorDesk.tsx`, `LivePhonePreview.tsx`, Remotion `<Player>`), `computeTimelineSync(cup.props)` chạy trực tiếp trong browser nên tự nhận mặc định mới **`2.5s`** (khớp 100% với render mặc định); riêng khi bật `TN_DUOI=cu` ở biến môi trường Node, chỉ backend/CLI (`renderQueueService`, `check-goi`, `stage-preview`) đọc được `process.env.TN_DUOI`, còn browser UI không có biến môi trường đó (ghi nhận, không tự thêm endpoint).
- **Không đổi**: `data/*`, kịch bản sân khấu, skill đạo diễn, `CloakedTraveler.tsx`, `outroDissolve` (`1.35s`), `loopWindow` (`1.5s`), `seamlessLoopBlend`, và 7 Chén legacy `quote-001..007` (vẫn `15.0s`/`900f`, rút `0.0s`).

### 2. Bằng chứng đo đạc thật

#### 2a. `TN_DUOI=cu` bit-exact 100% với HEAD `54ac304` (trước TX1)
- **Bảng 27 Chén**: `CU_MISMATCHES=0` (`27/27` trùng 100% `durationInFrames`, `pivotFrame`, `fadeDurationFrames` qua cả `process.env.TN_DUOI="cu"` lẫn prop `dwellOverrideSec: "cu"`).
- **SHA-256 3 khung mẫu (`180`, `640`, `cuối = 1019`)** trên Chén 22 & Chén 23 (`0 px` sai khác):
  - `quote-022`: `f=180` (`55730e34a6522c6b`), `f=640` (`9c1111df6d9e6d13`), `f=1019` (`ba2b2eaa2da779d1`) — **3/3 match**.
  - `quote-023`: `f=180` (`f45e36f4e6128945`), `f=640` (`965012230c744836`), `f=1019` (`315660dcab22f4a5`) — **3/3 match**.

#### 2b. Không đặt biến (mặc định `2.5s`) trên cả 27 Chén
- `DEFAULT_VS_25_MISMATCHES=0`: toàn bộ 27 dòng (`durationInFrames`, `pivotFrame`, `fadeDurationFrames`, mức rút giây) khớp **100% từng dòng** với bảng TX1 `TN_DUOI=2.5` (mục TX1 3a phía trên); 7 Chén legacy `quote-001..007` giữ nguyên `15.0s (900f)`.

#### 2c. `check-goi` mặc định (không đặt biến) trên 3 hồ sơ nhịp
- In log: `Đuôi: 2.5s (mặc định) — TN_DUOI=cu để về như cũ` (và khi `TN_DUOI=cu` in `Đuôi: theo hồ sơ nhịp (TN_DUOI=cu)`).
- **Thơ (`data/cups/quote-023.json`, `CONTEMPLATIVE_POEM`)**: `15.5s · 930f` — **0 lỗi chặn cứng**, 0 cảnh báo vàng mới (1 `OVERLAP_COLLISION` có sẵn ở `t=8.88s`).
- **Văn xuôi (`quote-004` + `AUTO_SEED`, `CONTEMPLATIVE_PROSE`)**: `16.0s · 960f` — **0 lỗi chặn cứng**, 0 cảnh báo vàng mới (1 `OVERLAP_COLLISION` có sẵn ở `t=10.43s`).
- **Hài (`quote-010`, `WRY_BATHOS`)**: `10.5s · 630f` — **0 lỗi chặn cứng**, 0 cảnh báo vàng mới (1 `OVERLAP_COLLISION` có sẵn ở `t=8.32s`).

#### 2d. Render thử MP4 bằng pipeline thật (`renderCupWithProfileToFile`, không biến môi trường)
- Chén thơ `quote-023` xuất ra file MP4 thật (`6.2 MB`, in log `Đuôi: 2.5s (mặc định) — TN_DUOI=cu để về như cũ`).
- Đo bằng `ffprobe`: `r_frame_rate = 60/1`, `nb_frames = 930`, `stream.duration = 15.500000s` (`format.duration = 15.509s`) — **khớp 100% bảng `15.5s (930f)`**.
- Trích xuất khung đầu (`f=0`) và khung cuối (`f=929`) bằng `ffmpeg` và đối chiếu trực quan: hai khung khớp nhau (nền giấy ấm `p5` + header `CHÉN 23 — GÓC NGHIÊNG` + chấm đỏ), vòng lặp liền mạch.

#### 2e. BONUS ĐO (KHÔNG SỬA): Nguyên nhân `pivotFrame` dịch sớm `0.38–0.72s` ở `quote-009`, `025`, `026`, `028`
- **Số liệu đo thật**:
  - `quote-009`: `17.0s → 14.5s` (`-2.5s`), `segStart` `[21, 166, 368, 543]` → `[21, 154, 339, 500]`, `pivotFrame` `607f → 564f` (`-43f = -0.72s`).
  - `quote-025`: `17.0s → 14.5s` (`-2.5s`), `segStart` `[21, 166, 329, 494]` → `[21, 160, 317, 474]`, `pivotFrame` `602f → 579f` (`-23f = -0.38s`).
  - `quote-026`: `17.0s → 14.5s` (`-2.5s`), `segStart` `[21, 185, 368, 562]` → `[21, 172, 341, 520]`, `pivotFrame` `614f → 572f` (`-42f = -0.70s`).
  - `quote-028`: `17.0s → 14.5s` (`-2.5s`), `segStart` `[21, 185, 368, 562]` → `[21, 172, 341, 520]`, `pivotFrame` `611f → 569f` (`-42f = -0.70s`).
  - Đối chứng `quote-023`: `17.0s → 15.5s` (`-1.5s`), `segStart` giữ nguyên `[21, 185, 350, 514]`, `pivotFrame` `623f → 623f` (`0f`).
- **Nguyên nhân thật trong code (`src/engine/timelineSync.ts`) — tổ hợp 2 bước: né mốc `15.0s` + co nhịp `spanScale < 1`**:
  1. Khi `tDwell` giảm từ `4.5s → 2.5s` (`-2.0s`), `rawTotalSec` của các bài thơ ~17s rơi đúng vùng **`~15.0s`** (`14.75–15.25s`).
  2. Luật né mốc cứng `15.0s` (`900f`) trong `computeElasticBeatScheduleSec` (`hashCupSeed % 2 === 0 ? 14.5 : 15.5`) đẩy 4 Chén `009/025/026/028` **xuống `14.5s`** (rút thêm `-0.5s`, thành `-2.5s`), trong khi đẩy `quote-023` lên `15.5s`.
  3. Vì `targetDurationSec = 14.5s` ngắn hơn `rawTotalSec` (`~15.0s`), trong `computeTimelineSync` giá trị `maxAllowedSpanSec = targetDurationSec - 0.35 - lastBeatReadSec - 0 - minDwellSec(2.5) - 0.80` bị nhỏ hơn `rawSpanSec` → **`spanScale = maxAllowedSpanSec / rawSpanSec < 1`** (~`0.92–0.96×`), co đều toàn bộ khoảng cách giữa các dòng trước dòng cuối, kéo theo `pivotFrame` dịch sớm `0.38–0.72s` (không chạm `maxPivotFrame = 690f`).

#### 2f. Kiểm thử tự động
- `npm run typecheck`: sạch `0` lỗi.
- `npm run ui:build`: xanh (`dist-studio` built in `2.41s`).
- `npm run qa:ci`: **PASS** (Gate 1 PASS, Gate 2 PASS **`40/40`** unit checks, gồm unit check TX2 cập nhật cho `resolveDwellOverrideSec`).

### 3. ĐỀ XUẤT (mặc định TẮT)
- Nếu sau khi đăng thử thực tế chủ kênh thấy các bài rơi vào nhánh né `15.0s → 14.5s` (`quote-009/025/026/028`) đọc hơi gấp nhẹ ở 3 dòng đầu do `spanScale < 1`: có thể cân nhắc (chỉ khi chủ kênh đồng ý) ưu tiên đẩy mốc `15.0s` lên `15.5s` khi `rawTotalSec >= 14.85s` thay vì chia chẵn/lẻ theo seed, để không kích hoạt co nhịp `spanScale < 1`. Hiện **KHÔNG sửa**, giữ nguyên cơ chế hiện hành.

---

## TikTok Intel — Bằng chứng chạy thật (`557b6dd` + sửa nhỏ `YT_DLP_BIN` & `@handle` trong `tiktokIntelService.ts`) (23/11)

### 1. Kết quả CI trên máy cục bộ
- `npm run typecheck`: ✅ sạch `0` lỗi TypeScript (`tsc --noEmit`).
- `npm run ui:build`: ✅ build Vite thành công (`dist-studio/assets/index-A_EMWcje.js`, `2.76s`).
- `npm run qa:ci`: ✅ **PASS** — Gate 1: **PASS** (`0` file `.mp3`, `0` lỗi `tsc`) · **Gate 2: PASS (`41/41` unit checks, `0` lỗi cứng)** — gồm unit check mới cho `tiktokIntel.ts` (`deriveTikTokRates`, `TN-Score=100đ`, `buildTikTokIntelMarkdownReport`).

### 2. Kiểm thử `yt-dlp` (`2026.10.26` cài qua `brew install yt-dlp`) với `POST /api/tiktok/fetch`

> Ghi chú sửa nhỏ cần thiết trong `server/tiktokIntelService.ts`: (1) ưu tiên lấy `@handle` từ URL / `parsed.uploader` thay vì `parsed.uploader_id` dạng số (`@7706000972502270984` → `@tranguoi.15s`); (2) khi đặt tường minh `YT_DLP_BIN` sai thì không tự nhảy sang `/opt/homebrew/bin/yt-dlp` để giả lập thiếu `yt-dlp` chính xác.

#### 2a. Video `@tranguoi.15s` (`https://www.tiktok.com/@tranguoi.15s/video/7711221045201505544`)
- `fetchMethod`: **`"yt-dlp"`** (`ytDlpAvailable: true`)
- **Trường CÓ**: `views` (`295`), `likes` (`17`), `comments` (`3`), `shares` (`1`), `durationSec` (`14`), `publishedAt` / `upload_date` (`"2026-11-23"`), `authorHandle` (`"@tranguoi.15s"`), `authorName`, `caption`, `thumbnailUrl`.
- **Trường THIẾU (đúng bản chất công khai)**: `saves`, `completionRate`, `avgWatchSec` (chỉ có trong TikTok Studio); `hashtags: []` (do caption video này không có `#`).

```json
{
  "preview": {
    "url": "https://www.tiktok.com/@tranguoi.15s/video/7711221045201505544",
    "videoId": "7711221045201505544",
    "source": "tra_nguoi",
    "authorHandle": "@tranguoi.15s",
    "authorName": "tranguoi.15s",
    "caption": "Hồi đi học chỉ biết axit với bazơ, lớn lên mới gặp thêm một chất. 🍵",
    "hashtags": [],
    "durationSec": 14,
    "publishedAt": "2026-11-23",
    "thumbnailUrl": "https://p16-common-sign.tiktokcdn.com/tos-alisg-p-0037/ooIEDir... (rút gọn)",
    "latest": {
      "capturedAt": "2026-11-23T07:52:55.113Z",
      "views": 295,
      "likes": 17,
      "comments": 3,
      "shares": 1
    },
    "fetchMethod": "yt-dlp"
  },
  "ytDlpAvailable": true
}
```

#### 2b. Video kênh khác (`@tiktok`, `https://www.tiktok.com/@tiktok/video/7710348513128828191`)
- `fetchMethod`: **`"yt-dlp"`** (`ytDlpAvailable: true`)
- **Trường CÓ**: `views` (`322900`), `likes` (`4765`), `comments` (`2387`), `shares` (`470`), `durationSec` (`95`), `publishedAt` / `upload_date` (`"2026-11-20"`), `authorHandle` (`"@tiktok"`), `authorName`, `caption`, `thumbnailUrl`.
- **Trường THIẾU**: `saves`, `completionRate`, `avgWatchSec`.

```json
{
  "preview": {
    "url": "https://www.tiktok.com/@tiktok/video/7710348513128828191",
    "videoId": "7710348513128828191",
    "source": "reference",
    "authorHandle": "@tiktok",
    "authorName": "tiktok",
    "caption": "one TikTok DM sent @Chef Moe to the grocery store with $5 and gave his cooking a whole new purpose. 🍽️❤️",
    "hashtags": [],
    "durationSec": 95,
    "publishedAt": "2026-11-20",
    "thumbnailUrl": "https://p16-common-sign.tiktokcdn.com/tos-useast8-p-0068-tx2/o8pSAAr... (rút gọn)",
    "latest": {
      "capturedAt": "2026-11-23T07:52:56.361Z",
      "views": 322900,
      "likes": 4765,
      "comments": 2387,
      "shares": 470
    },
    "fetchMethod": "yt-dlp"
  },
  "ytDlpAvailable": true
}
```

### 3. Giả lập thiếu `yt-dlp` (`YT_DLP_BIN=/nonexistent/yt-dlp`, `PATH=/usr/bin:/bin`) → Fallback `oEmbed`
- `fetchMethod`: **`"oembed"`**, `ytDlpAvailable: false`, trả đúng cảnh báo + metadata cơ bản (`videoId`, `source: "tra_nguoi"`, `authorHandle: "@tranguoi.15s"`). *(Lưu ý: endpoint oEmbed hiện tại của TikTok chỉ trả `embed_product_id` + `html` iframe, không còn trả `title`/`thumbnail_url`.)*

```json
{
  "preview": {
    "url": "https://www.tiktok.com/@tranguoi.15s/video/7711221045201505544",
    "videoId": "7711221045201505544",
    "source": "tra_nguoi",
    "authorHandle": "@tranguoi.15s",
    "caption": "",
    "hashtags": [],
    "latest": {
      "capturedAt": "2026-11-23T07:52:56.614Z"
    },
    "fetchMethod": "oembed",
    "warning": "Chưa tìm thấy yt-dlp trên máy (chạy `brew install yt-dlp` để kéo tự động views/likes/shares/thời lượng). Đã tự chuyển sang TikTok oEmbed."
  },
  "ytDlpAvailable": false
}
```

### 4. Lưu bản ghi từ giao diện Studio UI & Ảnh chụp modal
- Ảnh chụp modal thật sau khi kéo link `@tranguoi.15s/video/7711221045201505544`, ghép `Chén 25 — Trung hoà`, điền `Saves=12 / Compl%=64.5 / AvgWatch=13.8`, bấm **Lưu vào kho** và bấm **Copy báo cáo AI**: `qa-artifacts-ci/tiktok-intel-modal.png`.
- Nội dung `data/tiktok-intel.json` sau khi lưu (rút gọn `thumbnailUrl`):

```json
{
  "version": 1,
  "updatedAt": "2026-11-23T07:54:39.163Z",
  "records": [
    {
      "id": "tiktok-7711221045201505544",
      "url": "https://www.tiktok.com/@tranguoi.15s/video/7711221045201505544",
      "videoId": "7711221045201505544",
      "source": "tra_nguoi",
      "linkedCupId": "quote-025",
      "authorHandle": "@tranguoi.15s",
      "authorName": "tranguoi.15s",
      "caption": "Hồi đi học chỉ biết axit với bazơ, lớn lên mới gặp thêm một chất. 🍵",
      "hashtags": [],
      "durationSec": 14,
      "publishedAt": "2026-11-23",
      "thumbnailUrl": "https://p16-common-sign.tiktokcdn.com/tos-alisg-p-0037/ooIEDir... (rút gọn)",
      "pillar": "duyen_tinh",
      "hookType": "chơi chữ hóa học",
      "notes": "Chén 25 đo thử nghiệm thực tế",
      "latest": {
        "capturedAt": "2026-11-23T07:54:39.014Z",
        "views": 295,
        "likes": 17,
        "comments": 3,
        "shares": 1,
        "saves": 12,
        "completionRate": 64.5,
        "avgWatchSec": 13.8
      },
      "history": [],
      "fetchMethod": "yt-dlp",
      "createdAt": "2026-11-23T07:54:39.163Z",
      "updatedAt": "2026-11-23T07:54:39.163Z"
    },
    {
      "id": "tiktok-7708260590535462151",
      "url": "https://www.tiktok.com/@tranguoi.15s/video/7708260590535462151",
      "videoId": "7708260590535462151",
      "source": "tra_nguoi",
      "linkedCupId": "quote-012",
      "authorHandle": "@7706000972502270984",
      "authorName": "tranguoi.15s",
      "caption": "Loại cuối nhà thuốc không có bán.  #tranguoi #thathinh #tinhyeu #haiuoc",
      "hashtags": ["#tranguoi", "#thathinh", "#tinhyeu", "#haiuoc"],
      "durationSec": 14,
      "publishedAt": "2026-11-15",
      "thumbnailUrl": "https://p16-common-sign.tiktokcdn.com/tos-alisg-p-0037/oc4aBEf... (rút gọn)",
      "latest": {
        "capturedAt": "2026-11-23T07:54:04.600Z",
        "views": 1963,
        "likes": 105,
        "comments": 8,
        "shares": 37
      },
      "history": [],
      "fetchMethod": "yt-dlp",
      "createdAt": "2026-11-23T07:53:46.728Z",
      "updatedAt": "2026-11-23T07:54:06.301Z"
    }
  ]
}
```

### 5. Kết quả nút "Copy báo cáo phân tích (Markdown)"

```markdown
# Báo Cáo Dữ Liệu Video TikTok — Trà Nguội Studio

- **Ngày xuất**: 2026-11-23 · **Tổng video**: 2 (Trà Nguội: 2 · Kênh tham khảo: 0)

## 1. Video Trà Nguội (@tranguoi.15s) (2 video)

| Video / Chén | Mảng | Thời lượng | Views | Like% | Share% | Save% | Cmt% | Compl% | Watch× | TN-Score | Hook / Ghi chú |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| **Chén 25** (Trung hoà · 27 âm) | Duyên tình · Thả thính | 14.0s | 295 | 5.76% | 0.34% | 4.07% | 1.02% | 64.5% | 0.99× | **89.8đ** | [Hook: chơi chữ hóa học] Chén 25 đo thử nghiệm thực tế |
| **Chén 12** (Vitamin Em · 24 âm) | — | 14.0s | 1,963 | 5.35% | 1.88% | — | 0.41% | — | — | **38.2đ** | — |

> **Trung bình nhóm**: Views `1,129` · Share `1.11%` · Save `4.07%` · Compl `64.5%` · Watch `0.99×` · TN-Score `64.0đ`

## 2. Video Kênh Tham Khảo / Đối Thủ (0 video)

_Chưa có dữ liệu._

## 3. Câu hỏi gợi ý để AI phân tích định hướng
1. Dựa trên số liệu thật ở bảng trên, **mảng nội dung** và **độ dài video (giây)** nào đang có `Completion%`, `Share%`, `Save%` cao nhất?
2. So với các video tham khảo có tỷ lệ chia sẻ/lưu cao, video Trà Nguội đang mạnh ở điểm nào và hụt ở điểm nào (hook 2 giây đầu, nhịp đọc, cú lật, hay phần lắng cuối)?
3. Đề xuất 3 thử nghiệm cụ thể (có thể đo được sau 7 ngày) cho 5 Chén tiếp theo.
```

### 6. ĐỀ XUẤT (mặc định TẮT, không làm)
- **(a) Trường `"giây rơi dốc nhất"`** (`steepestDropSec`): thêm 1 ô nhập số giây trên đồ thị giữ chân (TikTok Studio retention curve) nơi người xem rời nhiều nhất để đối chiếu trực tiếp với mốc dòng chữ / cú lật.
- **(b) Trong báo cáo Markdown cho video Trà Nguội**: in thêm 3 cột/ghi chú đối chiếu trực tiếp từ engine: thời lượng engine theo đuôi mặc định `2.5s`, thời lượng theo `TN_DUOI=cu`, và giây câu lật (`pivotFrame / 60`).
- **(c) Cột `"tuổi video lúc đo"`**: tự tính khoảng thời gian từ `publishedAt` đến `latest.capturedAt` (ví dụ `0d`, `8d`) để so sánh công bằng giữa video mới đăng vài giờ và video đã chạy đủ 7 ngày.
- *(Ghi chú nhỏ về giao diện chụp được từ ảnh thật `tiktok-intel-modal.png`)*: lớp `bg-tea-surface` / `text-tea-surface` chưa có trong Tailwind palette nên nền modal đang hơi trong suốt và chữ trên nút `"Lấy thông tin"` tối màu — nếu chủ kênh muốn sẽ đổi sang `bg-white` / `text-white` trong 1 patch nhỏ riêng.

### 7. Sửa màu modal (`tea-surface` → `tea-paper`) & Liệt kê trường nhập thử trong `data/tiktok-intel.json` (23/11)
- **Thay đổi duy nhất**: trong `studio-ui/src/components/TikTokIntelModal.tsx`, đổi toàn bộ `bg-tea-surface` (17 chỗ) → `bg-tea-paper` (`#FBF8F3`, token có sẵn trong `studio-ui/tailwind.config.cjs`) và `text-tea-surface` (2 chỗ: nút `"Lấy thông tin"` & nút lọc đang chọn `"Tất cả"`) → `text-tea-paper`. Không cần sửa `tailwind.config.cjs`, không đụng `data/tiktok-intel.json`.
- **Ảnh đối chiếu trước / sau**:
  - Trước: `qa-artifacts-ci/tiktok-intel-modal.png` (nền trong suốt, nút `"Lấy thông tin"` chữ đen trên nền đen).
  - Sau: `qa-artifacts-ci/tiktok-intel-modal-after.png` (nền giấy trà đục `#FBF8F3`, nút `"Lấy thông tin"` và `"Tất cả (2)"` chữ sáng `#FBF8F3` trên nền mực `#1E1B18` rõ nét).
- **Kiểm tra**: `npm run typecheck` ✅ sạch `0` lỗi · `npm run ui:build` ✅ xanh (`2.96s`).
- **Liệt kê các trường nhập thử trong `data/tiktok-intel.json` (chưa đụng file, để chủ kênh tự quyết định giữ hay xóa)**:
  - Trên bản ghi **Chén 25 (`tiktok-7711221045201505544`)**:
    - Các trường **thật kéo từ `yt-dlp`**: `url`, `videoId`, `authorHandle`, `authorName`, `caption`, `durationSec` (`14`), `publishedAt` (`2026-11-23`), `thumbnailUrl`, `latest.views` (`295`), `latest.likes` (`17`), `latest.comments` (`3`), `latest.shares` (`1`).
    - Các trường **do agent nhập thử để kiểm thử giao diện (KHÔNG phải số liệu TikTok Studio thật)**: `latest.saves` (`12`), `latest.completionRate` (`64.5`), `latest.avgWatchSec` (`13.8`), `pillar` (`"duyen_tinh"`), `hookType` (`"chơi chữ hóa học"`), `notes` (`"Chén 25 đo thử nghiệm thực tế"`), và ghép `linkedCupId: "quote-025"`.
  - Trên bản ghi **Chén 12 (`tiktok-7708260590535462151`)**: giữ nguyên dữ liệu chủ kênh đã kéo/lưu trước đó, agent không nhập thêm trường thử nào.

---

## TQ9 — Chữ quote về `cu` (`400/600`, sàn thơ `38px`) làm MẶC ĐỊNH (25/11)

### 1. Thay đổi hành vi
- **Mặc định mới khi KHÔNG đặt `TN_CHU` (hoặc đặt `TN_CHU=cu` / giá trị lạ)**: đảo lại mặc định TQ8 từ `500` (`500/700`) về **`cu`** (**thân `400`, pivot/bold `600`, sàn thơ `38px`**) theo quyết định chủ kênh sau khi xem video thật thấy bản `500` hơi nặng.
- **Công tắc thử giữ nguyên**: đặt **`TN_CHU=500`** để dùng bản đậm (`500/700`, sàn `38px`), hoặc **`TN_CHU=500s40`** để thử sàn `40px`. Giá trị lạ → về mặc định `cu`.
- **Chỉ áp cho các lần xuất sau**; video đã đăng, `data/cups/*.json`, font/màu/layout/vùng quote, `TN_DUOI`, `TN_NEN` và Studio UI giữ nguyên 100%.

### 2. Diff chính & Đồng bộ 1 nguồn chân lý (`resolveQuoteTextStyleConfig()`)
- `src/theme/palettes.ts`: đổi nhánh mặc định của `resolveQuoteTextStyleConfig()` sang `cu` (`400/600`, sàn `38px`), giữ `500` và `500s40`, thêm `formatQuoteTextStyleLogLine()` in 1 dòng log chế độ chữ đầu mỗi lần render/preview (`Chữ: cu 400/600 sàn 38px (mặc định) — TN_CHU=500 để dùng bản đậm`).
- `server/renderQueueService.ts`: đổi điều kiện truyền `quoteTextStyle` từ `!== '500'` sang `!== 'cu'` ở cả `processRenderQueue` và `renderCupWithProfileToFile`, in `formatQuoteTextStyleLogLine(process.env.TN_CHU)`.
- `scripts/stage-preview.mjs`: đọc cùng `resolveQuoteTextStyleConfig(process.env.TN_CHU)` và in `formatQuoteTextStyleLogLine(process.env.TN_CHU)`.
- **4 đường dựng dùng chung 1 mặc định `cu`**:
  1. Studio UI preview (`LivePhonePreview.tsx` `<Player>` → `QuoteVideoComposition.tsx` → `AdaptiveTypography.tsx` → `resolveQuoteTextStyleConfig(props.quoteTextStyle)`).
  2. Remotion Studio (`src/Root.tsx` → `QuoteVideoComposition.tsx` → `AdaptiveTypography.tsx`).
  3. Director Preview SVG (`scripts/stage-preview.mjs` → `resolveQuoteTextStyleConfig(process.env.TN_CHU)`).
  4. Xuất MP4 (`server/renderQueueService.ts` → `resolveQuoteTextStyleEnv()` → `AdaptiveTypography.tsx`).

### 3. Bằng chứng đo đạc thật

#### 3a. SHA-256 3 khung mẫu Chén 23 (`0 px` sai khác)
- **Không đặt `TN_CHU` vs `TN_CHU=cu` tường minh (cùng `TN_DUOI=2.5s` mặc định, `930f`)**:
  - `f=180`: `59d06028e65cd29a` === `59d06028e65cd29a` (**0 px diff**)
  - `f=640`: `19a7c9e292595e4c` === `19a7c9e292595e4c` (**0 px diff**)
  - `f=929` (cuối): `92754310fbbfc00a` === `92754310fbbfc00a` (**0 px diff**)
- **Không đặt `TN_CHU` vs `TN_CHU=cu` vs commit trước TQ8 `376a777` (đặt `TN_DUOI=cu` `1020f` + đồng bộ `data/stage-scripts.json` để khớp thời lượng/cảnh)**:
  - `f=180`: `unset=93307418046b5503` === `cu=93307418046b5503` === `376a777=93307418046b5503` (**0 px diff**)
  - `f=640`: `unset=139d4c7cf85eadf2` === `cu=139d4c7cf85eadf2` (**0 px diff**; với `376a777` `3d614ec086ef0858` chỉ lệch phần nhân vật do TB2/TB3/TB3b sửa `CloakedTraveler.tsx` sau `376a777`, còn `AdaptiveTypography.tsx` đổi `0` dòng kể từ `376a777`)
  - `f=1019` (cuối): `unset=315660dcab22f4a5` === `cu=315660dcab22f4a5` === `376a777=315660dcab22f4a5` (**0 px diff**)
- **`TN_CHU=500` tường minh vs bản `500` cũ (pre-TX1) trên `f=640` (`TN_DUOI=cu`)**:
  - `new500=965012230c744836` === `old500=965012230c744836` (**0 px diff**).

#### 3b. Bảng toàn bộ 27 Chén (`data/cups/*.json`) × mặc định mới `cu` (`400/600`, sàn `38px`) — đo bằng Chromium thật + Noto Serif
- **`0/27` Chén** chạm trần đáy `y = 1538`.
- **`23/27` Chén** giữ nguyên cỡ chữ và số dòng nối; **4 Chén cải thiện trở lại khi về `cu`**:
  - `quote-015` (Khỏe tưng): **`39→40px`**, `h0` ✅
  - `quote-021` (Câu dặn): **`39→40px`**, `h0` ✅
  - `quote-022` (Phò mã): **`38px`, `h2→h1`** (hết dòng nối thêm do `500`) ✅
  - `quote-025` (Trung hoà): **`38→39px`**, `h0` ✅
  - *(Lưu ý `quote-026` Chủ ngữ: hiện đạt `42px · h0` ở cả `500` và `cu` do câu chữ cập nhật sau TQ8.)*

| Chén | Tiêu đề | Format | `500` (TQ8) | `cu` (TQ9 mặc định) | Đổi gì | Chạm `y=1538`? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `quote-001` | Câu đơn | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-002` | Ngược lối | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-003` | Câu đơn | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-004` | Lốp | PROSE | 44px · h0 | 44px · h0 | Giữ nguyên | Không |
| `quote-005` | Trốn | POEM | 44px · h0 | 44px · h0 | Giữ nguyên | Không |
| `quote-006` | Say | POEM | 44px · h0 | 44px · h0 | Giữ nguyên | Không |
| `quote-007` | Chấm công | POEM | 38px · h2 | 38px · h2 | Giữ nguyên | Không |
| `quote-008` | Chiếc ô | POEM | 38px · h2 | 38px · h2 | Giữ nguyên | Không |
| `quote-009` | Ký ức | POEM | 38px · h1 | 38px · h1 | Giữ nguyên | Không |
| `quote-010` | Người nhà | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-011` | Gấp đôi | POEM | 39px · h0 | 39px · h0 | Giữ nguyên | Không |
| `quote-012` | Vitamin Em | POEM | 41px · h0 | 41px · h0 | Giữ nguyên | Không |
| `quote-014` | Thứ 2 | POEM | 40px · h0 | 40px · h0 | Giữ nguyên | Không |
| `quote-015` | Khỏe tưng | POEM | 39px · h0 | 40px · h0 | **39→40px, h0→h0** | Không |
| `quote-017` | Cập nhật | POEM | 43px · h0 | 43px · h0 | Giữ nguyên | Không |
| `quote-018` | Đường lui | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-019` | Điều kỳ diệu | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-020` | Dừng lại cũng là bản lĩnh | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-021` | Câu dặn | POEM | 39px · h0 | 40px · h0 | **39→40px, h0→h0** | Không |
| `quote-022` | Phò mã | POEM | 38px · h2 | 38px · h1 | **38px, h2→h1** | Không |
| `quote-023` | Góc nghiêng | POEM | 38px · h1 | 38px · h1 | Giữ nguyên | Không |
| `quote-024` | Nốt ruồi | POEM | 39px · h0 | 39px · h0 | Giữ nguyên | Không |
| `quote-025` | Trung hoà | POEM | 38px · h0 | 39px · h0 | **38→39px, h0→h0** | Không |
| `quote-026` | Chủ ngữ | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-027` | Danh xưng | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-028` | Lỗi tại em | POEM | 42px · h0 | 42px · h0 | Giữ nguyên | Không |
| `quote-029` | Đảo cực | POEM | 41px · h0 | 41px · h0 | Giữ nguyên | Không |

#### 3c. Preview & CI
- Director Preview mặc định: `qa-artifacts-ci/TQ9-preview-cu.png` (in log `Chữ: cu 400/600 sàn 38px (mặc định) — TN_CHU=500 để dùng bản đậm`, `0 lỗi chặn cứng · 0 cảnh báo vàng`).
- `npm run typecheck`: ✅ sạch `0` lỗi.
- `npm run ui:build`: ✅ xanh.
- `npm run qa:ci`: ✅ **PASS** — Gate 1 PASS, Gate 2 PASS **`41/41`** unit checks (gồm unit test TQ9 cập nhật cho `resolveQuoteTextStyleEnv` với `undefined`, `cu`, `500`, `500s40`, và giá trị lạ).

---

## TQ10 — Phòng thử CHẤT LIỆU & ÁNH SÁNG nền giấy theo ảnh tham chiếu (CHỈ trong phòng thử, KHÔNG đổi luồng xuất) (26/11)

### 1. Báo cáo trạng thái hiện tại (đo, không sửa)
- **Mặc định nền giấy hiện tại (`server/renderQueueService.ts` `resolvePaperBgConfig`)**:
  - `MINIMAL_LIGHT`: `{ paperMode: 'giay', paperStrength: 0.6, paperTexture: 'p5' }` (tấm `public/nen-giay/paper-remotion/p5.png`, `mixBlendMode: 'multiply'`, `opacity = 0.58 × 0.6 = 0.348`, nền dưới `#FAF5ED`, kèm lớp ánh sáng chéo tĩnh + vignette góc).
  - `MINIMAL_DARK` và `WARM_NOIR`: `paperMode: undefined` (dùng nền cũ: radial gradient + hạt động `feTurbulence`, `TN_GRAIN_BOOST = 1`).
- **Gobo các Chén hiện có (`29` Chén trong `data/cups/*.json`, đo qua `resolveVisualDNA`)**:
  - `NONE` (`23` Chén): `quote-001..007`, `014`, `015`, `017`, `019..031`.
  - `WARM_LANTERN` (`3` Chén): `quote-008` (`WARM_NOIR`), `quote-011` (`MINIMAL_DARK`), `quote-012` (`MINIMAL_LIGHT`).
  - `WINDOW_SLATS` (`1` Chén): `quote-009` (`WARM_NOIR`).
  - `FOLIAGE_DAPPLE` (`1` Chén): `quote-010` (`MINIMAL_LIGHT`).
  - `PORCH_MIST` (`1` Chén): `quote-018` (`MINIMAL_LIGHT`).
- **Trả lời hai câu Đúng / Sai**:
  - **(a) `FOLIAGE_DAPPLE` có phải chỉ gradient tròn?** → **ĐÚNG** (`src/components/MinimalistBackground.tsx:61–85`): chỉ gồm 2 `radial-gradient(circle 420px / 360px ...)` + 1 `linear-gradient(128deg, ...)`, **không có hình lá thật**.
  - **(b) Lớp ánh sáng chéo tĩnh của chế độ giấy có trôi theo thời gian không?** → **SAI** (`src/components/MinimalistBackground.tsx:277–278, 315–328`): hoàn toàn **tĩnh** (`paperLightAngleDeg = lightFromLeft ? 132 : 228` cố định theo `hashPaperSeed(jobId)`, không phụ thuộc `frame`/`loopProgress`).

### 2. Phòng thử & Bảng 8 biến thể (`scripts/tq10-paper-lab.tsx`, `scripts/tq10-variants.ts`, `scripts/tq10-run-lab.mjs`)
Dựng trên Chén 23 (`quote-023`, `MINIMAL_LIGHT`, `1080×1920`, khung cuối đủ chữ + vật đỏ `f = 810/930`, `t = 13.5s`, chữ mặc định `cu` 400/600). Mọi biến thể tạo bằng code Remotion (`@remotion/effects/paper`) và SVG, không dùng ảnh AI sinh, không sửa `src/`, `server/`, `data/`.

| Mã | Nhóm | Chất liệu giấy | Ánh sáng / Gobo |
| :--- | :--- | :--- | :--- |
| **A** | Đối chứng | `p5.png` × `0.6` (`opacity 0.348`, mặc định TQ6) | Ánh sáng chéo tĩnh + vignette mặc định, `NONE` |
| **M1** | Chất liệu | `paper()` hạt nhám nổi (`roughness 0.22`, `contrast 0.36`, `amount 0.38`, `folds 0.04`, `fiber 0.42`, `multiply 0.50`, kem trung tính `#FBF6EE`) | Ánh sáng chéo tĩnh mặc định |
| **M2** | Chất liệu | `paper()` sợi thủ công & loang nhẹ (`fiber 0.78`, `fiberSize 0.16`, `drops 0.34`, `roughness 0.14`, `folds 0.05`, `multiply 0.48`) | Ánh sáng chéo tĩnh mặc định |
| **M3** | Chất liệu | Như **M1** | Sáng chéo & vignette góc mạnh hơn (trung tính, không hổ phách) |
| **L1** | Ánh sáng | Như **A** | Gobo sẵn có `WINDOW_SLATS` |
| **L2** | Ánh sáng | Như **A** | Gobo sẵn có `FOLIAGE_DAPPLE` |
| **L3** | Ánh sáng (nguyên mẫu) | Như **A** | **Bóng lá thật SVG** (`feGaussianBlur stdDeviation=18`, `opacity 0.145`), đổ chéo, mờ dần lên vùng sân khấu trên (`mask 0.16→1.0`), trôi chậm khép vòng lặp chu kỳ nguyên `K` |
| **C1** | Kết hợp đề xuất | **M1** (hạt nhám nổi, không nếp gấp) | **L3** (bóng lá thật SVG khép vòng lặp + dải sáng kem-trắng) |

### 3. Bảng số đo thật (Chén 23 · khung `f = 810/930`)
- Công thức: **Tương phản chữ/giấy** = WCAG 2.1 `(L_paper + 0.05) / (L_ink + 0.05)` với mực `#1E1B18` lấy phân vị 1% tối nhất và 99% sáng nhất của pixel giấy trong vùng chữ (`x ∈ [116..848]`, `y ∈ [980..1440]`). **Vật đỏ** = CIELAB **ΔE76** giữa đỏ Chu Sa (`accentProp`) và nền giấy trung bình quanh biển báo đỏ (`x ∈ [460..660]`, `y ∈ [480..680]`). **Nén TikTok** = mã hóa 2 giây H.264 hồ sơ `base` (`CRF 19`, `5M/10M`, `medium`, `gop 60`, `aq-mode 3`, `aq-strength 1.08`, `bt709`), đếm số mức sáng Y khác nhau dọc đường gradient sạch `x = 920`, `y = 180..1740`.

| Biến thể | Tương phản chữ (min – max) | ΔE76 vật đỏ (so với A) | Số mức sáng dọc gradient (Gốc → H.264 `base`) | Lệch sáng TB sau H.264 |
| :--- | :---: | :---: | :---: | :---: |
| **A** *(đối chứng)* | `12.42 – 15.41 : 1` | `76.48` (`+0.00`) | `28 → 26` | `2.08` |
| **M1** | `12.11 – 15.13 : 1` | `75.49` (`-0.99`) | `36 → 34` | `2.10` |
| **M2** | `12.14 – 15.49 : 1` | `75.83` (`-0.65`) | `38 → 35` | `2.08` |
| **M3** | `11.85 – 15.17 : 1` | `75.95` (`-0.53`) | `48 → 46` | `2.11` |
| **L1** | `12.00 – 15.51 : 1` | `74.36` (`-2.12`) | `37 → 35` | `1.92` |
| **L2** | `11.51 – 15.14 : 1` | `76.35` (`-0.13`) | `28 → 26` | `2.03` |
| **L3** | `11.25 – 15.41 : 1` | `77.12` (`+0.64`) | `55 → 53` | `2.11` |
| **C1** | `10.69 – 15.15 : 1` | `76.21` (`-0.27`) | `61 → 58` | `2.13` |

### 4. Kiểm chứng khép vòng lặp `L3` & Không đổi luồng xuất
- **Khép vòng lặp `L3`** (đo `f = 0` vs `f = 929`, `1080×1920 = 2,073,600 px`):
  - **L3**: `f0Sha = 0ab70de5a8dddaf2` === `fEndSha = 0ab70de5a8dddaf2` (**`shaMatch = true`, `0 px` sai khác**).
  - *(Đối chiếu A: `diffPx = 161 / 2,073,600` ở viền chữ Header đang hồi lại ở frame `929`, còn lớp bóng lá `L3` khép chu kỳ `0 px`.)*
- **Luồng xuất thật không đổi (`MinimalQuoteVideo` Chén 23, mặc định hiện tại)**:
  - `f = 180`: `59d06028e65cd29a` === `59d06028e65cd29a` (**match**)
  - `f = 640`: `19a7c9e292595e4c` === `19a7c9e292595e4c` (**match**)
  - `f = 929`: `92754310fbbfc00a` === `92754310fbbfc00a` (**match**)
- **Kiểm tra**: `npm run typecheck` ✅ `0` lỗi · `npm run qa:ci` ✅ **PASS** (`41/41` unit checks) · không sửa file nào trong `src/`, `server/`, `data/`.

### 5. Đường dẫn ảnh & JSON thông số
- Tấm so sánh 8 biến thể: `qa-artifacts-ci/TQ10-tam-so-sanh.png`
- 8 ảnh gốc + 8 JSON thông số + `summary.json`: `qa-artifacts-ci/TQ10-variants/{A,M1,M2,M3,L1,L2,L3,C1}.{png,json}`
- 16 ảnh cắt phóng `3×` (vùng chữ & vùng sáng-tối/gradient, gốc PNG cạnh H.264 `base` CRF 19): `qa-artifacts-ci/TQ10-cat-phong/{A,M1,M2,M3,L1,L2,L3,C1}-{chu,gradient}-3x.png`

### 6. ĐỀ XUẤT (mặc định TẮT, chờ chủ kênh chọn bằng mắt)
- **Đề xuất chọn thử TikTok ở TQ11**: **C1** (`M1` chất liệu giấy bông hạt nhám nổi không nếp gấp + `L3` bóng lá thật SVG mờ viền mềm khép vòng lặp chu kỳ nguyên `K`, mờ dần lên vùng sân khấu trên). Số đo giữ tương phản chữ `10.69–15.15:1` (vượt xa chuẩn AAA `7:1`), ΔE76 vật đỏ `76.21` (gần như bằng đối chứng `76.48`), và sau nén H.264 `base` CRF 19 giữ `58/61` mức sáng mịn không sọc bậc.
- Nếu chủ kênh chọn **C1** (hoặc **M1** / **L3** riêng lẻ), ở TQ11 sẽ nướng sẵn tấm `M1` vào `public/nen-giay/paper-remotion/` và nâng cấp `FOLIAGE_DAPPLE` (hoặc công tắc `TN_NEN`) ngay trên cơ chế sẵn có trong `MinimalistBackground.tsx` (không dựng cơ chế thứ hai), mặc định vẫn chờ chủ kênh chốt sau khi đăng thử TikTok riêng tư.

---

## TQ10b — Giấy thật có ánh sáng nổi khối & Chữ mực thấm in vào giấy (Lab — Chén 23)

- **Chén thử nghiệm**: Chén 23 (`data/cups/quote-023.json`, *Góc nghiêng*, `MINIMAL_LIGHT`, `930` khung @ `60fps`, `1080×1920`).
- **Khung soi chuẩn**: `f = 810/930` (`13.5s` — đủ 4 dòng thơ + chữ pivot đỏ `"lệch trục anh quay!"` + biển báo đỏ Đỏ Chu Sa `#D44D33`). Đoạn nén H.264 `base`: `70` khung (`f = 780..849`, `-c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p -crf 19 -maxrate 5000k -bufsize 10000k -preset medium -g 60 -bf 2 -x264-params aq-mode=3:aq-strength=1.08 -colorspace bt709`, kiểm chứng bằng `ffprobe`).
- **Script / mã phòng thí nghiệm**: [tq10-variants.ts](file:///Volumes/Data/Quotes/scripts/tq10-variants.ts), [tq10-paper-lab.tsx](file:///Volumes/Data/Quotes/scripts/tq10-paper-lab.tsx), [tq10b-run-lab.mjs](file:///Volumes/Data/Quotes/scripts/tq10b-run-lab.mjs).

### 1. Bảng 8 biến thể & tham số thử nghiệm

| Biến thể | Lớp nền / Ánh sáng | Lớp chữ / Mực in | Tham số chính |
| :--- | :--- | :--- | :--- |
| **A** | Production gốc (`p5.png` `35%`, `#FAF5ED`/`#F1EAE0`) | Chữ DOM gốc (`#1E1B18`, `#C8432B`) | `<QuoteVideoComposition {...cupProps} />` nguyên bản |
| **R1** | Giấy relief SVG tĩnh (`feDiffuseLighting` + `feDistantLight`) + vệt nắng chéo & bóng lá tĩnh | Chữ thường `normal` (`#1E1B18`, `#73140D`) | `baseFrequency="0.09"`, `octaves=3`, `surfaceScale=1.65`, `azimuth=40°`, `elevation=54°`, `leafBlur=22px` |
| **R2** | `R1` + bóng lá đung đưa dịu mắt theo chu kỳ nguyên `K` | Chữ thường `normal` (`#1E1B18`, `#73140D`) | Chu kỳ `k1=2`, `k2=3` qua `frame/(durationInFrames-1)`, chốt 0 ở đầu/cuối |
| **R3** | `R1` + thớ sợi bông ngang mảnh & ánh phản xạ `feSpecularLighting` nhẹ | Chữ thường `normal` (`#1E1B18`, `#73140D`) | `baseFrequency="0.16 0.038"`, `specularConstant=0.26`, `specularExponent=24`, `opacity=0.14` |
| **I1** | Giữ nền **A** nguyên bản (`MinimalistBackground`) | Mực thấm cơ bản `I1` | `mix-blend-mode: multiply`, `#2E2A26` & `#7D170F`, hạt mực tần số cao `6%` (`baseFrequency=0.48`) cắt khít theo chữ |
| **R1_I2** | Nền **R1** | Mực thấm `I2` | `I1` + nhòe mép `0.25px` (`feGaussianBlur`) + xô mép theo hạt giấy `0.44px` (`feDisplacementMap`) |
| **R2_I2** | Nền **R2** (bóng lá rung chu kỳ `K`) | Mực thấm `I2` | `R2` + `I2` |
| **R1_I3** | Nền **R1** | Mực letterpress `I3` | `I2` + lún chữ nhẹ hướng nắng (`dx=-0.45, dy=-0.55`, `0.16`) + viền mực tụ đậm hơn lõi (`feMorphology erode 0.65px`, lõi `0.93`, viền đậm `+30%`) |

### 2. Thực nghiệm hỗ trợ SVG filter của `@resvg/resvg-js` vs Chromium/Remotion

Thử nghiệm trực tiếp bằng `new Resvg(svg).render()` trong `probeResvgFilterSupport()` ([tq10b-run-lab.mjs](file:///Volumes/Data/Quotes/scripts/tq10b-run-lab.mjs)):
- **`feTurbulence` + `feDiffuseLighting` + `feDistantLight`**: `resvg` **CÓ thực thi** trên SVG thuần (`14,400/14,400 px` đổi màu, sinh `65` sắc độ ánh sáng khác nhau, không phải hình chữ nhật phẳng).
- **`feGaussianBlur stdDeviation="3"`**: `resvg` **CÓ thực thi** (`5,044 px` đổi do làm mờ biên).
- **`feDisplacementMap scale="8"`**: `resvg` **CÓ thực thi** (`144 px` xô biên).
- **Giới hạn phân tầng**: `@resvg/resvg-js` chỉ xử lý **SVG thuần** (nhân vật, đạo cụ vector trong sân khấu), **không áp dụng được CSS `mix-blend-mode: multiply` trực tiếp lên thẻ DOM/React `<AdaptiveTypography>`** như trình duyệt Chromium của Remotion. Vì vậy toàn bộ hiệu ứng mực `multiply` + hạt/nhòe/lún trên typography đều chạy trong Chromium (`--gl=swangle`), còn nền relief hoàn toàn tương thích cả preview SVG lẫn export Remotion.

### 3. Bảng số liệu đo đạc (`f=810`, pre & post H.264 `base` CRF 19)

| Biến thể | Body CR (`p05 / med`) | Chữ đỏ CR (`p05 / med`) | ΔE76 vật đỏ vs `A` (pre / post) | Mức luma H.264 / `Flat%` (dung lượng `70f`) | Thời gian render (`still` / trung bình `ms/f`) | Vòng lặp `f=0` vs `f=929` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A** | `12.63 / 13.19 : 1` | `3.63 / 3.75 : 1` *(đỏ gốc `#C8432B`)* | `0.00 / 1.89` | `8` mức / `98.2%` (`207.1 KB`) | `3,675 ms` / `666.2 ms/f` | — |
| **R1** | `10.99 / 12.54 : 1` | `7.16 / 7.92 : 1` | `0.61 / 2.40` | `31` mức / `30.1%` (`595.0 KB`) | `4,870 ms` / `1,139.3 ms/f` | — |
| **R2** | `10.98 / 12.54 : 1` | `7.16 / 7.92 : 1` | `0.61 / 2.09` | `32` mức / `29.9%` (`611.3 KB`) | `4,907 ms` / `1,152.0 ms/f` | **`0 px` diff**, SHA `46dcf54ebab8d816` khớp tuyệt đối |
| **R3** | `11.06 / 12.57 : 1` | `7.18 / 7.97 : 1` | `0.58 / 2.16` | `30` mức / `29.6%` (`597.0 KB`) | `6,030 ms` / `1,466.8 ms/f` | — |
| **I1** | `10.70 / 11.72 : 1` | `7.58 / 8.96 : 1` | `1.04 / 2.67` | `22` mức / `92.4%` (`286.8 KB`) | `4,380 ms` / `1,087.0 ms/f` | — |
| **R1_I2** | `9.86 / 11.26 : 1` | `7.51 / 8.31 : 1` | `0.61 / 2.22` | `32` mức / `30.2%` (`595.8 KB`) | `6,790 ms` / `1,992.9 ms/f` | — |
| **R2_I2** | `9.85 / 11.26 : 1` | `7.51 / 8.31 : 1` | `0.61 / 1.98` | `31` mức / `30.1%` (`610.2 KB`) | `6,525 ms` / `2,119.7 ms/f` | **`0 px` diff**, SHA `46dcf54ebab8d816` khớp tuyệt đối |
| **R1_I3** | `10.83 / 12.38 : 1` | `8.25 / 9.13 : 1` | `0.61 / 2.17` | `32` mức / `30.2%` (`597.5 KB`) | `13,089 ms` / `4,598.8 ms/f` | — |

> Ghi chú tương phản: Ở baseline **A**, màu chữ nhấn gốc `#C8432B` chỉ đạt `3.63–3.75:1`. Khi hạ nhẹ sang tông chu sa mực in đậm (`#7D170F` cho mực thấm `I1–I3` và `#73140D` cho chữ `R1–R3`), toàn bộ 7 biến thể thử nghiệm đều vượt chuẩn AAA `>= 7:1` cả vùng chữ thường (`9.85–12.57:1`) lẫn vùng chữ đỏ (`7.16–9.13:1`), kể cả trong phần bóng lá mờ (`p05`). Đồng thời `ΔE76` của biển báo đỏ sân khấu so với `A` chỉ lệch `0.58–1.04` trước nén và `1.98–2.67` sau nén (trong ngưỡng `±3.0`).

### 4. Đường dẫn ảnh đối chiếu & nhận xét trực quan

- **Tấm so sánh 4×2**: [TQ10b-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-tam-so-sanh.png)
- **Ảnh cắt soi 3×** (`qa-artifacts-ci/TQ10b-cat-phong/`):
  - **A**: [A-chu-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-cat-phong/A-chu-3x.png) · [A-tho-gradient-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-cat-phong/A-tho-gradient-3x.png)
  - **R1_I2**: [R1_I2-chu-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-cat-phong/R1_I2-chu-3x.png) · [R1_I2-tho-gradient-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-cat-phong/R1_I2-tho-gradient-3x.png)
  - **R2_I2**: [R2_I2-chu-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-cat-phong/R2_I2-chu-3x.png) · [R2_I2-tho-gradient-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-cat-phong/R2_I2-tho-gradient-3x.png)
  - **R1_I3**: [R1_I3-chu-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-cat-phong/R1_I3-chu-3x.png) · [R1_I3-tho-gradient-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-cat-phong/R1_I3-tho-gradient-3x.png)
- **Nhận xét bằng mắt**:
  - Soi 3× vùng giấy chuyển sáng sau H.264 `base` CRF 19: nền **A** xuất hiện các bậc vuông macroblock `8×8`/`16×16` khá rõ (`8` mức luma, `Flat = 98.2%`); ngược lại các biến thể **R1_I2 / R2_I2 / R1_I3** giữ bề mặt hạt bông relief mịn liền (`31–32` mức luma, `Flat = 30.1–30.2%`), **không bị sọc bậc (banding)** và vẫn giữ tông kem trung tính ấm không ám cam.
  - Soi 3× vùng chữ tiếng Việt: **A** cho nét vector "dán nổi" tách khỏi nền; **R1_I2 / R2_I2** cho thấy sợi giấy xiên qua thân chữ nhờ `multiply`, mép chữ hữu cơ nhẹ (`0.44px`) mà các dấu nặng/mũ (`ệ`, `ụ`, `â`, `ư`) vẫn tách bạch sắc nét; **R1_I3** thấy rõ viền mực tụ hơi đậm hơn lõi + rãnh lún letterpress nhẹ bên trái-trên (nhưng thời gian render gấp ~`2.3×` so với `R1_I2`).

### 5. Thay đổi hành vi: Không

- `npm run typecheck`: ✅ PASS (0 lỗi kiểu).
- `npm run qa:ci`: ✅ Gate 1 PASS, Gate 2 **PASS (`0` lỗi cứng, `9` cảnh báo có sẵn của bộ Chén, `41/41` unit checks)**.
- Bit-exact production Chén 23 (`src/index.ts`, `MinimalQuoteVideo` @ `f=810`): SHA-256 `6f1272bfbc64835c` **trùng khớp 100%** với biến thể đối chứng **A** (`A-f810.png`: `6f1272bfbc64835c`).
- `git diff --stat -- src/components/ src/compositions/ src/engine/ src/stage/ src/theme/ src/schemas/ server/`: trống hoàn toàn (`0` tệp production bị sửa).

### 6. ĐỀ XUẤT (mặc định TẮT, chờ chủ kênh chọn bằng mắt)

- **Top khuyến nghị #1 (cân bằng chất lượng & tốc độ render)**: **`R1_I2`** (hoặc **`R2_I2`** nếu muốn bóng lá đung đưa nhẹ theo chu kỳ nguyên `K`, đã chứng minh lặp khít `0 px` diff). Giấy có relief hạt nổi + ánh nắng chéo tự nhiên khử sạch macroblock H.264 CRF 19 (`32` mức sáng vs `8` mức ở `A`), chữ mực `#2E2A26` & đỏ chu sa `#7D170F` thấm `multiply` rõ nét (`body 9.86–11.26:1`, `đỏ 7.51–8.31:1`), giữ nguyên màu biển báo sân khấu (`ΔE76 = 0.61`), mà chi phí render chỉ ~`2.0s/frame` trong lab (có thể nướng tĩnh tấm nền relief `R1` thành `.png` để tốc độ export ngang production).
- **Top khuyến nghị #2 (chất in chữ nổi bật nhất khi soi gần)**: **`R1_I3`** nếu ưu tiên tối đa cảm giác chữ lún letterpress & tụ mực viền ở các clip thơ ngắn (đánh đổi thời gian render bộ lọc `feMorphology` chậm hơn ~`2.3×`).
- Mặc định giữ nguyên tắt (`TQ10b` chỉ nằm trong `scripts/` thử nghiệm), chờ chủ kênh xem [TQ10b-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10b-tam-so-sanh.png) và ảnh soi `3×` rồi chốt cho TQ11.

---

## TQ10c — Ánh sáng định hướng + Bóng cành lá quy đổi đúng khung 9:16 (Lab — Chén 23)

- **Ảnh tham chiếu thật**: [IMG_7028.png](file:///Volumes/Data/Quotes/docs/tham-chieu/nen-giay/IMG_7028.png) (TikTok `#06`) & sơ đồ quy đổi vùng 9:16 [TQ10c-so-do-bo-cuc-anh-sang.png](file:///Volumes/Data/Quotes/docs/tham-chieu/nen-giay/TQ10c-so-do-bo-cuc-anh-sang.png).
- **Chén thử nghiệm**: Chén 23 (`data/cups/quote-023.json`, *Góc nghiêng*, `MINIMAL_LIGHT`, `930` khung @ `60fps`, `1080×1920`). Khung chính: `f = 810/930`; khung ảnh bìa kiểm tra Header `CHÉN 23 — GÓC NGHIÊNG`: `f = 425` (`recommendedCoverFrame = 407 + 18f`); đoạn nén H.264 `base` CRF 19: `36` khung (`f = 792..827`, `-c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p -crf 19 -maxrate 5000k -bufsize 10000k -preset medium -g 60 -bf 2 -x264-params aq-mode=3:aq-strength=1.08 -colorspace bt709`).
- **Tệp lab**: [tq10-variants.ts](file:///Volumes/Data/Quotes/scripts/tq10-variants.ts), [tq10-paper-lab.tsx](file:///Volumes/Data/Quotes/scripts/tq10-paper-lab.tsx), [tq10b-run-lab.mjs](file:///Volumes/Data/Quotes/scripts/tq10b-run-lab.mjs) (`--suite=tq10c`).

### 1. Bảng đo thống nhất: Tham chiếu (`IMG_7028.png`) vs `A` vs `R1_I2 (TQ10b)` vs `S1..S5`

Tất cả đều đo bằng cùng một hàm `analyzePaperAndLight()` (khử lớp chữ/nhân vật, lọc thông thấp `49×49` tính `L_smooth`, tách hạt `std(L - L_smooth)`):

| Mẫu | Trung vị sáng (`L 0–255`) | `p5 → p95` (`p95/p5`) | Low-pass `p98/p5` | Hạt `std` | Vùng sáng RGB | Vùng bóng RGB | Tỷ lệ bóng/sáng | Vignette mép |
| :--- | ---: | :--- | ---: | ---: | :--- | :--- | ---: | ---: |
| **IMG_7028 (Tham chiếu)** | **`191.9`** | `158.0 → 219.1` (`1.39`) | **`1.30`** | **`10.27`** | `(224,210,192)` | `(175,160,144)` | **`0.765`** | `9.0%` |
| **A (Đối chứng gốc)** | `223.0` | `217.9 → 229.4` (`1.05`) | `1.06` | `1.68` | `(236,229,218)` | `(226,217,203)` | `0.949` | `2.4%` |
| **R1_I2 (TQ10b cũ)** | `216.1` | `197.7 → 230.0` (`1.16`) | `1.16` | `2.90` | `(237,228,215)` | `(210,196,178)` | `0.863` | `4.7%` |
| **S1 (Hạ nền + Hạt, 0 bóng)** | `194.9` | `173.3 → 211.5` (`1.22`) | `1.08` | `10.90` | `(213,198,177)` | `(196,181,161)` | `0.915` | `3.0%` |
| **S2 (Bóng cành lá B0/B1/B2 tĩnh)** | **`189.4`** | `156.6 → 210.3` (`1.34`) | `1.23` | **`10.89`** | `(213,198,177)` | `(171,158,138)` | **`0.798`** | `3.5%` |
| **S3 (`S2` + đung đưa `K`)** | **`189.4`** | `156.1 → 210.3` (`1.35`) | `1.23` | **`10.89`** | `(213,197,177)` | `(171,157,137)` | **`0.797`** | `3.5%` |
| **S4 (`S2` vệt đậm ~0.70×)** | `188.7` | `146.0 → 210.3` (`1.44`) | `1.32` | `10.90` | `(213,198,177)` | `(160,145,129)` | `0.736` | `3.6%` |
| **S5 (`S3` lật ngang `flipX`)** | **`190.1`** | `157.0 → 210.4` (`1.34`) | `1.23` | **`10.99`** | `(213,198,177)` | `(172,158,138)` | **`0.799`** | `4.3%` |

### 2. Đo tương phản chữ, Header bìa (`f=425`), ΔE76 vật đỏ, H.264 & Vòng lặp

| Biến thể | Chữ trong bóng `B1` | Chữ trong sáng | Chữ đỏ `#C8432B` (`p05 / med`) | Header `f=425` (CR / rớt sáng) | ΔE76 vật đỏ vs `A` | H.264 CRF19 (`Luma` / `Flat%`) | Loop `f=0` vs `f=929` | Môi trường |
| :--- | ---: | ---: | :--- | :--- | ---: | :--- | :--- | :--- |
| **A** | `13.38 : 1` | `12.88 : 1` | `3.63 / 3.75 : 1` | `4.70 : 1` (`6.7%`) | `0.00` | `6` mức / **`98.9%`** | — | `Chromium` / `Resvg` (không filter) |
| **S1** | `10.45 : 1` | `10.30 : 1` | `3.71 / 4.29 : 1` | `6.40 : 1` (`1.1%`) | `2.61` | `63` mức / **`4.7%`** | — | **Chỉ Chromium** (`mix-blend-mode` + filter) |
| **S2** | **`8.40 : 1`** | `10.30 : 1` | `4.15 / 4.69 : 1` | `6.39 : 1` (`9.5%`) | `2.61` | `83` mức / **`4.9%`** | — | **Chỉ Chromium** |
| **S3** | **`8.40 : 1`** | `10.30 : 1` | `4.00 / 4.54 : 1` | `6.38 : 1` (`9.7%`) | `2.61` | `81` mức / **`4.9%`** | **`0 px`** (`b304e0d8e0f56c6a`) | **Chỉ Chromium** |
| **S4** | `8.61 : 1` | `10.30 : 1` | `4.48 / 5.09 : 1` | `6.41 : 1` (`11.2%`) | `2.61` | `95` mức / `5.0%` | — | **Chỉ Chromium** |
| **S5** | **`8.44 : 1`** | `10.31 : 1` | `4.12 / 4.70 : 1` | `6.35 : 1` (`0.0%`) | `2.55` | `86` mức / `4.8%` | **`0 px`** (`4da88f2ee3e35bcd`) | **Chỉ Chromium** |

> Lưu ý kỹ thuật: Toàn bộ `S1..S5` sử dụng `mix-blend-mode: overlay` (cho hạt relief), `mix-blend-mode: multiply` (cho mực chữ & bóng cành lá nhân lên cả giấy lẫn chữ mà không chạm lớp sân khấu phía trên) kết hợp SVG `feDiffuseLighting`/`feDisplacementMap`, do đó **chỉ chạy đúng trên Chromium/Remotion** (`--gl=swangle`), không render được nguyên vẹn trên `@resvg/resvg-js`.

### 3. Ảnh so sánh & ảnh soi `3×`

- **Tấm so sánh 4×2** (hàng 1: `IMG_7028` cắt giấy, `A`, `S1`, `S2`; hàng 2: `Sơ đồ bố cục B0/B1/B2`, `S3`, `S4`, `S5`): [TQ10c-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-tam-so-sanh.png)
- **Soi `3×` chữ trong bóng `B1` vs trong sáng (`S2`, `S3`)**:
  - `S2`: [S2-chu-trong-bong-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-cat-phong/S2-chu-trong-bong-3x.png) · [S2-chu-trong-sang-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-cat-phong/S2-chu-trong-sang-3x.png)
  - `S3`: [S3-chu-trong-bong-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-cat-phong/S3-chu-trong-bong-3x.png) · [S3-chu-trong-sang-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-cat-phong/S3-chu-trong-sang-3x.png)
- **Soi `3×` vùng bóng mềm sau nén H.264 `base` CRF 19 & Header `f=425`**:
  - `A` vs `S2` vs `S3` H.264: [A-bong-mem-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-cat-phong/A-bong-mem-h264-3x.png) · [S2-bong-mem-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-cat-phong/S2-bong-mem-h264-3x.png) · [S3-bong-mem-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-cat-phong/S3-bong-mem-h264-3x.png)
  - Header bìa `f=425`: [S2-header-f425-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-cat-phong/S2-header-f425-3x.png)
- **Nhận xét bằng mắt**:
  - Sau khi hạ nền về `medL ≈ 189–190` và tăng biên độ hạt về `std ≈ 10.9` (gấp ~`3.7×` `R1_I2` và ~`6.5×` `A`), chất giấy đã thoát khỏi cảm giác phẳng/bóng như giấy in thường, triệt tiêu hoàn toàn macroblock bậc của `A` (`98.9% flat -> 4.9%`).
  - Vệt `B1` (`t=1130`, `~0.80×` vùng sáng) đi chéo qua khối quote với hình khối cành lá nhận ra được (nhánh lá rõ hơn ở góc nguồn trên-phải rồi mờ mềm `~23px` về dưới-trái), để hành lang sáng rộng `t ∈ [480, 1000]` cho Lữ khách & biển báo đỏ (`ΔE76 = 2.61 <= 3.0`), đồng thời chữ mực đen `#2E2A26` trong bóng `B1` vẫn đạt `8.40–8.61:1` (`>> 4.5:1`), giữ nguyên đỏ `#C8432B`, và `header f=425` đạt `6.38–6.41:1` (rớt sáng `<= 9.7%` ở `S2/S3`).
  - **Giới hạn đã cảnh báo ở mục 6 của đề**: do khung Trà Nguội phủ kín giấy `100%` (không có nền bàn tối & mép giấy xé bao quanh như `IMG_7028.png`), cảm giác chiều sâu vẫn dựa hoàn toàn vào hạt nổi + tương phản sáng/bóng trên mặt phẳng giấy; nếu muốn tiến thêm bước nữa ở vòng sau, yếu tố "viền tối quanh tờ giấy / mép xé" là hướng thử kế tiếp ngoài phạm vi TQ10c.

### 4. Thay đổi hành vi: Không

- `npm run typecheck`: ✅ PASS (`0` lỗi).
- `npm run qa:ci`: ✅ Gate 1 PASS, Gate 2 **PASS (`0` lỗi cứng, `9` cảnh báo có sẵn của bộ Chén, `41/41` unit checks)**.
- Bit-exact production Chén 23 (`src/index.ts`, `MinimalQuoteVideo` @ `f=810`): SHA-256 `6f1272bfbc64835c` **trùng khớp 100%** với `A`.
- `git diff --stat -- src/components/ src/compositions/ src/engine/ src/stage/ src/theme/ src/schemas/ server/`: trống hoàn toàn.

### 5. ĐỀ XUẤT (mặc định TẮT, chờ chủ kênh chọn bằng mắt)

- **Đề xuất chọn thử nghiệm**: **`S3`** (hoặc **`S2`** nếu ưu tiên tĩnh hoàn toàn để bake nền). `S3` bám sát mọi số đo của ảnh tham chiếu `IMG_7028.png` (`medL=189.4`, `std=10.89`, `sh/br=0.797`), giữ nguyên màu vật đỏ (`ΔE=2.61`), chữ trong bóng `8.40:1`, header bìa `6.38:1` (`drop 9.7% <= 10%`), khép vòng `0 px` diff, và triệt sọc bậc H.264 (`81` mức luma / `4.9% flat`). (Biến thể đối chứng lật `S5` chứng minh cơ chế `flipX` khớp `paperFlipX` sẵn có hoạt động đối xứng hoàn chỉnh).
- **Cách tích hợp khi chủ kênh duyệt**: **MỞ RỘNG** ngay trên công tắc `TN_NEN` / `LightingGoboLayer` sẵn có trong `MinimalistBackground.tsx` (thêm preset gobo **`bong_la`** theo tọa độ `t = 0.82·x + 0.57·y` + chu kỳ nguyên `K`, tách lớp `Multiply` áp lên giấy + chữ trong `QuoteVideoComposition` mà không chạm lớp `MotionStageRouter`), **không dựng cơ chế thứ hai**; mặc định giữ TẮT cho tới khi chủ kênh duyệt qua [TQ10c-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10c-tam-so-sanh.png).

---

## TQ10d — Ánh sáng xuyên chéo tự nhiên (KHÔNG bóng lá) + Giấy mịn (Lab — Chén 23)

- **Ảnh tham chiếu**: [IMG_7028.png](file:///Volumes/Data/Quotes/docs/tham-chieu/nen-giay/IMG_7028.png) & sơ đồ bố cục 9:16 [TQ10c-so-do-bo-cuc-anh-sang.png](file:///Volumes/Data/Quotes/docs/tham-chieu/nen-giay/TQ10c-so-do-bo-cuc-anh-sang.png).
- **Cơ chế giấy & sáng mới** (bỏ hoàn toàn bóng cành lá và bỏ hạt gồ sần kiểu "vỏ cam" của TQ10c):
  - **Giấy mịn (`G1`, `G2`, `G3`)**: nền kem trắng ấm `#E0D2C0` (`≈ 224,210,192`), vignette nâu than trung tính mép ngoài, cộng thêm nhiễu mịn tần số cao (`baseFrequency="0.72"`) khử sọc bậc H.264:
    - `G1`: sợi bông mảnh đan chéo không đều + loang bột giấy tần số thấp (KHÔNG relief).
    - `G2`: relief siêu nhẹ tần số cao (`surfaceScale="0.60"`, `baseFrequency="0.26 0.34"`, `elevation=54°`), không gồ nốt to.
    - `G3`: `G2` (`surfaceScale="0.54"`) + sợi bông & loang nhẹ `G1`.
  - **Ánh sáng chéo mềm (`La`, `Lb`, `Lc`, hướng 55° `t = 0.82·x + 0.57·y`, giữ hành lang sáng sân khấu `t ∈ [480, 1000]` & không tối lớp sân khấu)**:
    - `La`: 3 dải mềm `B0/B1/B2` (`B0 ≈ -5.5%` bảo vệ header, `B1 ≈ -21%` qua quote, `B2 ≈ -12%`), chuyển tiếp cosin `~105px` (`80–140px`).
    - `Lb`: 3 dải siêu mềm (`~140–200px`), độ sâu nhẹ (`B1 ≈ -14%`).
    - `Lc`: MỘT dải nắng cửa sổ rộng chéo qua hành lang sân khấu, dịu dần còn lại (`~ -18..-21%`).
    - Màu bóng nhân ấm trung tính `R×0.795, G×0.781, B×0.771` -> ra **`(183,169,153)`** / **`(181,167,151)`** trên sáng `(224,211,193)`, **không ngả hồng/tím/ô-liu**.
- **Chén thử**: Chén 23 (`f = 810/930`, bìa `f = 425`, `36` khung H.264 `base` CRF 19). Mã phòng thử: [tq10-variants.ts](file:///Volumes/Data/Quotes/scripts/tq10-variants.ts), [tq10-paper-lab.tsx](file:///Volumes/Data/Quotes/scripts/tq10-paper-lab.tsx), [tq10b-run-lab.mjs](file:///Volumes/Data/Quotes/scripts/tq10b-run-lab.mjs) (`--suite=tq10d`).

### 1. Bảng số đo ghi nhận (`IMG_7028`, `A`, `N1..N6`)

| Biến thể | Giấy + Sáng | Trung vị sáng (`L`) | Hạt `std` | Vùng sáng RGB | Vùng bóng RGB | Bóng / Sáng | `CR` chữ trong bóng | `CR` chữ trong sáng | `CR` đỏ `#C8432B` (`p05/med`) | Header `f=425` (CR / rớt sáng) | ΔE76 vật đỏ vs `A` | H.264 CRF19 (`Luma` / `Flat%`) |
| :--- | :--- | ---: | ---: | :--- | :--- | ---: | ---: | ---: | :--- | :--- | ---: | :--- |
| **IMG_7028** | Tham chiếu | `191.9` | `10.27` | `(224,210,192)` | `(175,160,144)` | `0.765` | ~`6.5:1` | — | — | — | — | — |
| **A** | Gốc | `223.0` | `1.68` | `(236,229,218)` | `(226,217,203)` | `0.949` | `13.38:1` | `12.88:1` | `3.63 / 3.75:1` | `4.70:1` (`6.7%`) | `0.00` | `6` mức / **`98.9%`** |
| **N1** | `G1 + La` | `199.7` | `1.65` | **`(224,211,193)`** | **`(183,169,153)`** | `0.804` | `7.77:1` | `10.38:1` | `4.13 / 4.55:1` | `6.69:1` (`9.5%`) | `1.68` | `37` mức / `53.0%` |
| **N2** | `G2 + La` | `199.7` | `2.05` | **`(224,211,193)`** | **`(183,169,153)`** | `0.804` | `7.77:1` | `10.38:1` | `4.10 / 4.55:1` | `6.64:1` (`9.3%`) | `1.68` | **`42`** mức / **`30.7%`** |
| **N3** | `G3 + La` | `199.7` | `1.87` | **`(224,211,193)`** | **`(183,169,153)`** | `0.804` | `7.77:1` | `10.38:1` | `4.12 / 4.55:1` | `6.67:1` (`9.3%`) | `1.69` | `39` mức / `37.5%` |
| **N4** | `G3 + Lb` | `198.8` | `1.88` | **`(224,211,193)`** | `(194,181,164)` | `0.859` | `8.55:1` | `10.38:1` | `3.76 / 4.14:1` | `6.61:1` (`8.7%`) | `1.69` | `26` mức / `38.4%` |
| **N5** | `G3 + Lc` | **`193.4`** | `1.84` | **`(224,211,193)`** | **`(181,167,151)`** | **`0.795`** | **`8.62:1`** | `10.38:1` | `4.10 / 4.51:1` | `6.67:1` (`9.0%`) | `1.69` | `23` mức / `42.0%` |
| **N6** | `N3` trôi `K` | `199.6` | `1.84` | **`(224,211,193)`** | **`(183,169,153)`** | `0.804` | `7.76:1` | `10.37:1` | `4.02 / 4.41:1` | `6.68:1` (`9.2%`) | `1.69` | `39` mức / `38.7%` |

- **Vòng lặp `N6`** (`f=0` vs `f=929`, `dt <= 15px`, `K = 2`): **`0 px` diff**, SHA-256 `d3eca6bcd1d4e2a8` khớp tuyệt đối.
- **Môi trường chạy**: toàn bộ `N1..N6` dùng `mix-blend-mode` (`overlay` cho hạt + `multiply` cho mực & ánh sáng chéo) và SVG filter nên **chỉ chạy trên Chromium/Remotion** (không chạy đầy đủ trên `@resvg/resvg-js`).

### 2. Ảnh so sánh & ảnh soi `3×`

- **Tấm so sánh 4×2** (`IMG_7028` cắt giấy, `A`, `N1..N6`): [TQ10d-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-tam-so-sanh.png)
- **Soi `3×` chữ trong sáng & trong bóng (`N3`, `N5`)**:
  - `N3`: [N3-chu-trong-bong-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-cat-phong/N3-chu-trong-bong-3x.png) · [N3-chu-trong-sang-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-cat-phong/N3-chu-trong-sang-3x.png)
  - `N5`: [N5-chu-trong-bong-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-cat-phong/N5-chu-trong-bong-3x.png) · [N5-chu-trong-sang-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-cat-phong/N5-chu-trong-sang-3x.png)
- **Soi `3×` vùng dải sáng mềm sau H.264 `base` CRF 19 & Header `f=425`**:
  - H.264 `3×`: [A-dai-sang-mem-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-cat-phong/A-dai-sang-mem-h264-3x.png) · [N3-dai-sang-mem-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-cat-phong/N3-dai-sang-mem-h264-3x.png) · [N4-dai-sang-mem-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-cat-phong/N4-dai-sang-mem-h264-3x.png) · [N5-dai-sang-mem-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-cat-phong/N5-dai-sang-mem-h264-3x.png)
  - Header `f=425`: [N3-header-f425-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-cat-phong/N3-header-f425-3x.png)
- **Nhận xét bằng mắt**:
  - Ở `3×` zoom, cả `N3` lẫn `N5` có bề mặt mịn như giấy mỹ thuật sợi bông, **không còn nốt gồ "vỏ cam"** như TQ10c; nét chữ mực `#2E2A26` & đỏ `#C8432B` ăn vào nền tự nhiên.
  - Dải sáng `La` (`N3`) cho nhịp sáng-tối qua khung thơ rõ nét như rèm thưa; `Lc` (`N5`) cho cảm giác tự nhiên kiểu **nắng qua một ô cửa** chiếu vào sân khấu rồi dịu êm ra phần còn lại (`medL = 193.4`, `bodyB1 = 8.62:1`, `vignette = 6.6%`).
  - Sau nén H.264 `base` CRF 19, nhờ lớp nhiễu mịn `baseFrequency="0.72"` (`30%`), `N3`/`N4`/`N5` mịn sạch (`23–39` mức luma, `Flat = 37.5–42.0%`), không bị sọc bậc macroblock thô như `A` (`6` mức, `98.9% flat`).

### 3. Thay đổi hành vi: Không

- `npm run typecheck`: ✅ PASS (`0` lỗi).
- `npm run qa:ci`: ✅ Gate 1 PASS, Gate 2 **PASS (`0` lỗi cứng, `10` cảnh báo có sẵn của bộ Chén, `41/41` unit checks)**.
- Bit-exact production Chén 23 (`src/index.ts`, `MinimalQuoteVideo` @ `f=810`): SHA-256 `6f1272bfbc64835c` **trùng khớp 100%** với `A`.
- `git diff --stat -- src/components/ src/compositions/ src/engine/ src/stage/ src/theme/ src/schemas/ server/`: trống hoàn toàn.

### 4. ĐỀ XUẤT (mặc định TẮT, chờ chủ kênh chọn bằng mắt)

- **Hai phương án sáng giá cho chủ kênh chọn bằng mắt trên [TQ10d-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ10d-tam-so-sanh.png)**:
  1. **`N3` (`G3 + La`, hoặc `N6` nếu muốn nắng trôi rất nhẹ theo chu kỳ `K`)**: giấy mịn thớ bông + 3 dải sáng-tối tự nhiên kiểu rèm thưa (`80–140px`), khử sọc H.264 rất tốt (`39` mức luma / `37.5% flat`), hợp thẩm mỹ nhịp thơ.
  2. **`N5` (`G3 + Lc`)**: 1 ô cửa nắng rộng đơn giản hơn, không tạo cảm giác chia dải, giữ trung vị sáng `193.4` rất sát `IMG_7028` (`191.9`), tương phản chữ trong bóng `8.62:1` cao nhất.
- **Cách đưa vào khi duyệt**: **MỞ RỘNG** trực tiếp công tắc `TN_NEN` / `LightingGoboLayer` sẵn có trong `MinimalistBackground.tsx` (bake sẵn tấm giấy mịn `G3` + dải sáng chéo `La` hoặc `Lc` nhân lên giấy & chữ trong `QuoteVideoComposition` mà không chạm `MotionStageRouter`), **không dựng cơ chế thứ hai**, mặc định giữ TẮT. (Nếu sau khi xem `N3`/`N5` ở 9:16 vẫn thấy thiếu chiều sâu tách lớp so với `IMG_7028.png`, bước kế tiếp ngoài phạm vi sẽ là thử khung nền tối bao quanh tờ giấy).

---

## TQ11 — Đóng gói nền giấy mịn + Ánh sáng xuyên chéo thành tuỳ chọn thật (mặc định TẮT)

- **Kiến trúc đóng gói trên cơ chế sẵn có (Luật 1 & Luật 2)**:
  - Nướng sẵn **3 tấm nền tĩnh `1080×1920`** không relief (chỉ sợi bông mảnh + loang bột giấy nhẹ + nhiễu mịn khử sọc H.264 + vignette mép trung tính): [min-xam.png](file:///Volumes/Data/Quotes/public/nen-giay/paper-remotion/min-xam.png) (`#E0D2C0`), [min-giua.png](file:///Volumes/Data/Quotes/public/nen-giay/paper-remotion/min-giua.png) (`#E8D6C0`), [min-am.png](file:///Volumes/Data/Quotes/public/nen-giay/paper-remotion/min-am.png) (`#EFDAC1`).
  - Mở rộng `resolvePaperBgConfig()` trong [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts) & [videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts): `TN_NEN_TAM=p5|p1|min`, `TN_NEN_SANG=off|n3|n5`, `TN_NEN_MAU=xam|giua|am` (tất cả mặc định TẮT / giữ `p5, 0.6, off, xam`).
  - Xuất khẩu `PaperDiagonalLightOverlay` trong [MinimalistBackground.tsx](file:///Volumes/Data/Quotes/src/components/MinimalistBackground.tsx) và xếp tầng đúng trong [QuoteVideoComposition.tsx](file:///Volumes/Data/Quotes/src/compositions/QuoteVideoComposition.tsx) (CHỈ khi `paperLight='n3'|'n5'`): nền `min` → chữ `<AdaptiveTypography>` (`mix-blend-mode: multiply`) → `PaperDiagonalLightOverlay` (`mix-blend-mode: multiply`) → sân khấu `<MotionStageRouter>` giữ nguyên sắc & không chạm `LightingGoboLayer`.

### 1. Số đo màu `am` từ `D-am-hon.png` và điểm giữa `giua`

- Đo trực tiếp trên `/Users/tbc/Documents/Codex/2026-11-26/c-docs-tham-chieu-nen-giay/outputs/nen-giay-anh-sang/D-am-hon.png` (`941×1672`, cắt vùng giấy sạch bỏ vignette mép & dải bóng):
  - **`xam`** (gốc TQ10d): vùng sáng RGB **`(224, 211, 193)`**.
  - **`am`** (`D-am-hon.png` vùng sáng sạch): `bright > 205` trung vị RGB `[236, 214, 189]`, hành lang sáng `top 60–95%` `[241, 219, 194]` → nền `#EFDAC1` render vùng sáng đạt **`(239, 219, 194)`**, vùng bóng theo tỉ lệ nhân `R×0.795, G×0.781, B×0.771` đạt **`(195, 176, 154)`** (`n3`) / **`(193, 173, 152)`** (`n5`), tỉ lệ bóng/sáng `0.794–0.806`.
  - **`giua`** (trung bình từng kênh `xam`–`am`): vùng sáng **`(232, 215, 193)`**, vùng bóng **`(190, 173, 153)`** (`n3`) / **`(188, 170, 151)`** (`n5`), tỉ lệ bóng/sáng `0.795–0.807`.

### 2. Bảng 8 tổ hợp trên Chén 23 (`f=810`, bìa `f=425`, H.264 `base` CRF 19)

| Tổ hợp | Sáng RGB | Bóng RGB (`sh/br`) | Trung vị `L` (`std`) | `CR` chữ bóng `B1` (`Sun`) | `ΔE76` vật đỏ vs `A` | Header `f=425` (rớt sáng / `CR`) | H.264 CRF19 (`Luma` / `Flat%`) | Render (`ms/f`) |
| :--- | :--- | :--- | ---: | :--- | ---: | :--- | :--- | ---: |
| **A (mặc định `p5, 0.6`)** | `(246,240,230)` | `(230,221,209)` (`0.923`) | `236.9` (`2.32`) | `14.86:1` (`15.01:1`) | `0.00` | `0.0%` / `5.24:1` | `21` / `45.5%` | `490.4` |
| **min + n3 + xam** | `(224,211,193)` | `(183,170,153)` (`0.807`) | `199.7` (`1.53`) | **`8.60:1`** (`11.86:1`) | **`1.97`** | `9.7%` / `4.28:1` | `37` / `52.8%` | **`355.7`** |
| **min + n3 + giua** | `(232,215,193)` | `(190,173,153)` (`0.807`) | `204.2` (`1.52`) | **`8.73:1`** (`7.87:1`) | **`1.49`** | `9.5%` / `4.49:1` | `37` / `55.6%` | `388.4` |
| **min + n3 + am** | `(239,219,194)` | `(195,176,154)` (`0.806`) | `207.9` (`1.57`) | **`6.78:1`** (`6.81:1`) | **`1.48`** | `9.0%` / `4.69:1` | **`39`** / `56.4%` | `387.4` |
| **min + n5 + xam** | `(224,211,193)` | `(181,167,151)` (`0.795`) | `193.5` (`1.46`) | **`9.56:1`** (`11.86:1`) | **`1.97`** | `9.0%` / `4.33:1` | `21` / `58.1%` | `385.5` |
| **min + n5 + giua** | `(232,215,193)` | `(188,170,151)` (`0.795`) | `197.5` (`1.47`) | **`9.27:1`** (`7.89:1`) | **`1.49`** | `8.9%` / `4.54:1` | `22` / `60.4%` | `375.2` |
| **min + n5 + am** | `(239,219,194)` | `(193,173,152)` (`0.794`) | `197.8` (`1.50`) | **`6.73:1`** (`6.83:1`) | **`1.48`** | `8.5%` / `4.74:1` | `21` / `58.9%` | `375.7` |
| **min + off + giua** | `(232,215,193)` | `(222,205,184)` (`0.954`) | `214.4` (`1.67`) | `7.54:1` (`7.65:1`) | `1.49` | `0.7%` / `4.21:1` | `11` / `68.2%` | **`202.5`** |

- Do nướng tĩnh `min-*.png`, tốc độ render tổ hợp mới (**`202.5–388.4 ms/f`**) nhanh hơn ~`21–59%` so với mặc định `A` (`490.4 ms/f`).
- **Kiểm tra nền tĩnh `f=0` vs `f=929` (`min+n3+giua`)**: dải giấy trống dưới đáy (`y=1550..1860`) khớp **`0 px` diff**.
- **2 Chén khác (`A` vs `min+n3+giua`)**:
  - **Chén 02** (*Ngược lối*, chữ đỏ `"rẽ ngang"` ở **dòng 3/4**, `f=760`): `B1 CR = 8.73:1`, `Sun CR = 7.92:1`, `ΔE lõi vật đỏ = 0.07` (`1.44` gộp cả viền AA).
  - **Chén 30** (*Chữ ngỡ*, vật đỏ `thuyen_do` nằm thấp `y=5`, `f=810`): `B1 CR = 8.70:1`, `Sun CR = 7.92:1`, `ΔE lõi vật đỏ = 2.69` (`2.06` gộp cả viền AA — nằm trong ngưỡng `±3.0`).
- **Tương thích Preview (`npm run preview`)**: `@resvg/resvg-js` KHÔNG thực thi CSS `mix-blend-mode` của thẻ DOM/SVG lồng trong `QuoteVideoComposition` nên `npm run preview` hiện chỉ thấy lớp vector/SVG cơ bản, chưa hiển thị lớp ánh sáng chéo `TN_NEN_SANG` và độ hòa mực `multiply` (xem mục **ĐỀ XUẤT**).

### 3. Bằng chứng bit-exact, CI & Ảnh đối chiếu

- **Thay đổi hành vi: Không (mặc định giữ nguyên; chỉ thêm tuỳ chọn TẮT)**
- SHA-256 khung `f=810` Chén 23 khi không đặt biến môi trường (`resolvePaperBgConfig('MINIMAL_LIGHT')` = `{ paperMode: 'giay', paperStrength: 0.6, paperTexture: 'p5', paperLight: 'off', paperTone: 'xam' }`):
  - Trước khi sửa code: `448cbb9abc41d1b0856dee4d172aa46d753e2e9f705833e3edf3b117f38b8fcf`
  - Sau khi sửa code: `448cbb9abc41d1b0856dee4d172aa46d753e2e9f705833e3edf3b117f38b8fcf` (**trùng khớp 100%**)
- `npm run typecheck`: ✅ PASS (`0` lỗi kiểu).
- `npm run qa:ci`: ✅ Gate 1 PASS, Gate 2 **PASS (`0` lỗi cứng, `10` cảnh báo có sẵn của bộ Chén, `41/41` unit checks)**.
- Ảnh so sánh & ảnh cắt `3×`:
  - Tấm 8 tổ hợp Chén 23: [TQ11-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ11-tam-so-sanh.png)
  - Hai Chén phụ (`Chén 02` & `Chén 30`): [TQ11-hai-chen-phu.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ11-hai-chen-phu.png)
  - Ảnh soi `3×` vùng chữ trong bóng & vùng H.264 CRF 19 ([TQ11-cat-phong](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ11-cat-phong)): [chen23-min_n3_giua-chu-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ11-cat-phong/chen23-min_n3_giua-chu-3x.png) · [chen23-min_n3_giua-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ11-cat-phong/chen23-min_n3_giua-h264-3x.png) · [chen02-min_n3_giua-chu-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ11-cat-phong/chen02-min_n3_giua-chu-3x.png) · [chen30-min_n3_giua-chu-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ11-cat-phong/chen30-min_n3_giua-chu-3x.png).

### 4. Lệnh để chủ kênh tự thử trên Chén thật

- Đọc tuỳ chọn qua `resolvePaperBgConfig()` khi chạy render server/worker hoặc truyền props khi render trực tiếp:
```bash
# 1) Thử tổ hợp đề xuất cân bằng nhất (min + 3 dải sáng n3 + tông giữa ấm dịu)
TN_NEN_TAM=min TN_NEN_SANG=n3 TN_NEN_MAU=giua npm run app

# 2) Hoặc render nhanh qua CLI Remotion (ví dụ Chén 23) với đúng tổ hợp trên:
TN_NEN_TAM=min TN_NEN_SANG=n3 TN_NEN_MAU=giua npx tsx -e '
import fs from "node:fs"; import { resolvePaperBgConfig } from "./server/renderQueueService";
const p = JSON.parse(fs.readFileSync("data/cups/quote-023.json","utf8")).props;
const cfg = resolvePaperBgConfig(p.themeId);
console.log(JSON.stringify({ ...p, ...cfg }));
' > /tmp/p.json && npx remotion render src/index.ts MinimalQuoteVideo out-chen23-n3-giua.mp4 --props=/tmp/p.json --gl=swangle

# 3) Thử 1 ô cửa sổ sáng (n5) + tông ấm (am) hoặc tông kem xám (xam):
TN_NEN_TAM=min TN_NEN_SANG=n5 TN_NEN_MAU=giua npm run app
TN_NEN_TAM=min TN_NEN_SANG=n3 TN_NEN_MAU=am   npm run app
```

### 5. ĐỀ XUẤT (mặc định TẮT, không tự làm)

1. **Preview (`@resvg/resvg-js`)**: bổ sung nhánh tổng hợp raster/gradient SVG trực tiếp cho `min` + `n3`/`n5` trong `scripts/stage-preview.mjs` khi phát hiện `TN_NEN_SANG` bật để ảnh preview khớp màu với MP4 Remotion.
2. **Đổi mặc định (task riêng sau khi chủ kênh xem mắt)**: nếu chủ kênh chốt một tổ hợp từ [TQ11-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ11-tam-so-sanh.png) (gợi ý **`min + n3 + giua`** hoặc **`min + n5 + giua`**), chuyển mặc định cho `MINIMAL_LIGHT` từ `('p5', 'off', 'xam')` sang cấu hình được chọn.
3. **Ánh sáng chuyển động theo Chén**: sau khi nền tĩnh ổn định trên TikTok, có thể thêm công tắc dịch dải sáng `≤ 15px` theo chu kỳ nguyên `K` (giống `N6` của TQ10d, `f=0 === f=end`) trong `PaperDiagonalLightOverlay`.

---

## TQ12 — Ô "Thử nền giấy" trên giao diện Studio (xem trước + xuất)

- **Thay đổi hành vi: Không với mặc định (chỉ thêm công cụ thử, mặc định = như hiện tại)**
- **Phạm vi triển khai**:
  - Giao diện ([PaperTestPanel.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/PaperTestPanel.tsx), [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx), [App.tsx](file:///Volumes/Data/Quotes/studio-ui/src/App.tsx)): thêm khối gập **"Thử nền giấy"** ngay dưới thanh *"Cover chống spoiler"* với 3 hàng nút **Giấy** (`Như hiện tại` · `Mịn`), **Sáng** (`Tắt` · `3 dải` · `1 ô nắng`), **Màu** (`Xám kem` · `Giữa` · `Ấm`), nút **"Về như hiện tại"**, huy hiệu cảnh báo **`Đang thử nền: mịn · 3 dải · giữa`** + hậu tố **`-min-n3-giua.mp4`**, lưu phiên vào `localStorage` (`tra-nguoi-paper-test-v1`), và hiện ghi chú `"Chén này đang dùng nền cũ, tuỳ chọn không áp dụng"` khi mở Chén theme tối chưa bật `TN_NEN=giay`.
  - Backend ([server/index.ts](file:///Volumes/Data/Quotes/server/index.ts), [server/renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts)): `POST /api/render/enqueue` nhận tuỳ chọn `paperOverride?: { texture?, light?, tone? }` (thiếu = hành vi cũ), giữ trong `pendingPaperOverrideByCupId` theo `cupId` (mất khi khởi động lại server), ghi đè `resolvePaperBgConfig()` qua `resolvePaperBgWithOverride()`, **không** ghi trường nền nào vào `data/cups/*.json`, in 1 dòng log và gắn hậu tố `-<tam>-<sang>-<mau>.mp4` ở cả `output/<id>/` và `videos/` (đồng thời bỏ qua vòng dọn `.mp4` cũ trong `output/<id>/` khi xuất thử để không xoá bản chính).
  - Tài liệu: cập nhật dòng `#29` của [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md).

### 1. Bằng chứng bit-exact khi không chọn gì (mặc định)

- `resolvePaperBgWithOverride('MINIMAL_LIGHT', undefined)` trả `{ paperMode: 'giay', paperStrength: 0.6, paperTexture: 'p5', paperLight: 'off', paperTone: 'xam' }`, `appliedOverride = false`; với `'MINIMAL_DARK'` kể cả có truyền `paperOverride` vẫn trả `{ paperMode: undefined, ... }`, `appliedOverride = false`.
- **SHA-256 khung `f=810` Chén 23 (`gl: 'swangle'`, mặc định)**:
  - Trước TQ12: `448cbb9abc41d1b0856dee4d172aa46d753e2e9f705833e3edf3b117f38b8fcf`
  - Sau TQ12 ([TQ12-chen23-f810-default.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ12-chen23-f810-default.png)): `448cbb9abc41d1b0856dee4d172aa46d753e2e9f705833e3edf3b117f38b8fcf` (**bit-exact 100%**).

### 2. Ảnh giao diện & So sánh xem trước (`<Player>`) vs Render thật (`min + n3 + giua`)

- **Ảnh chụp giao diện thực tế** (Studio server cổng `3698`, Chén 23 `Góc nghiêng`, `0:13 / 0:15`):
  - Trạng thái mặc định (`Như hiện tại · Tắt · Xám kem`, không huy hiệu): [TQ12-ui-default.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ12-ui-default.png)
  - Trạng thái **`Mịn + 3 dải + Giữa`** (có huy hiệu vàng `Đang thử nền: mịn · 3 dải · giữa` + `-min-n3-giua.mp4` và ánh sáng chéo hiện ngay trong `<Player>`): [TQ12-ui-min-n3-giua.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ12-ui-min-n3-giua.png)
  - Trạng thái Chén nền tối (`Chén 08 — Chiếc ô`, `WARM_NOIR`): hiện rõ `"Chén này đang dùng nền cũ, tuỳ chọn không áp dụng"` ([TQ12-ui-dark-note.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ12-ui-dark-note.png)).
- **Kiểm chứng tài nguyên & DOM trong `<Player>`**: ảnh nền `/nen-giay/paper-remotion/min-giua.png` tải thành công qua Vite middleware (`HTTP 200`, `2,526,806 B`, khung hiển thị `288×512`) và `<svg>` chứa `<linearGradient id="tn-paper-diag-n3">` gắn cùng `mix-blend-mode: multiply` ngay trên giao diện. Tải lại trang giữ nguyên lựa chọn qua `localStorage`; bấm `"Về như hiện tại"` xoá sạch badge & đưa về mặc định sau khi reload.
- **Đối chiếu màu `<Player>` live vs khung `renderStill` (`f=810`) vs MP4 thật (`Chén 23`, `min + n3 + giua`)**:

| Nguồn kiểm | Điểm sáng trên vùng nắng | Vùng bóng chéo B1 / phải | Ghi chú sai khác |
| :--- | :--- | :--- | :--- |
| `<Player>` live trong [TQ12-ui-min-n3-giua.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ12-ui-min-n3-giua.png) (`0:13/0:15`) | `(229, 214, 194)` (dải sáng `y=287, x=578..703`) | `(180, 167, 150)` (`y=287, x=778`) · `(220, 206, 187)` (`uX=0.78,uY=0.64`) | Lệch 1–3 mức kênh do thu phóng trình duyệt xuống `288×512`; vân giấy mịn & 3 dải sáng-tối chéo khớp đúng tầng |
| `renderStill` `f=810` (`gl=swangle`, [TQ12-chen23-f810-min-n3-giua.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ12-chen23-f810-min-n3-giua.png)) | `(232, 214, 192)` (`420,420` & `uX=0.45,y=739`) | `(201, 184, 166)` (`uX=0.88,y=739`) · `(216, 198, 177)` (`840,1220`) | Khớp số đo TQ11 `min+n3+giua` |
| MP4 thật xuất qua `/api/render/enqueue` (`f=810`, `CRF 19`) | `(230, 212, 192)` (`420,420`) | `(214, 196, 175)` (`840,1220`) | Chênh ~2 mức RGB do nén H.264 `yuv420p` |

### 3. Xuất thật qua `POST /api/render/enqueue`, hậu tố tên file & CI

- **Lần 1 — Không gửi `paperOverride`** (`{ cupIds: ["quote-023"] }`):
  - Không có dòng log `[nen-thu]` (chỉ có log `Đuôi: 2.5s` và `Chữ: cu 400/600`).
  - Tên file giữ nguyên như cũ: `output/quote-023/Chén 23 - Góc nghiêng.mp4` và `videos/Chén 23 - Góc nghiêng.mp4`.
- **Lần 2 — Có gửi `paperOverride`** (`{ cupIds: ["quote-023"], paperOverride: { texture: "min", light: "n3", tone: "giua" } }`):
  - Dòng log server thực tế:
    ```text
    [nen-thu] min · n3 · giua (cup quote-023)
    ```
  - Tên file có hậu tố ở cả 2 nơi (và bản chính không hậu tố vẫn còn nguyên, không bị ghi đè hay xoá):
    - `output/quote-023/Chén 23 - Góc nghiêng-min-n3-giua.mp4`
    - `videos/Chén 23 - Góc nghiêng-min-n3-giua.mp4`
  - `ffprobe`: `h264`, `1080×1920`, `60/1` fps, `bt709`, âm thanh `aac`, thời lượng `15.509s`, dung lượng `5,937,274` bytes.
  - Xác nhận `data/cups/quote-023.json` không chứa trường `paper*` nào trong `props` (`paper keys in props: []`).
  - **Giới hạn ghi rõ**: bản đồ `pendingPaperOverrideByCupId` lưu trong RAM theo `cupId`, nên nếu Chén đang chờ trong hàng đợi mà khởi động lại server thì override đó mất (server dùng lại biến môi trường / mặc định).
- **Kiểm tra tĩnh & CI**:
  - `npm run typecheck`: ✅ PASS (`0` lỗi).
  - `npm run ui:build`: ✅ PASS (`dist-studio` built in `3.06s`).
  - `npm run qa:ci`: ✅ Gate 1 **PASS**, Gate 2 **PASS (`0` lỗi cứng, `11` cảnh báo vàng có sẵn của bộ Chén, `41/41` unit checks)**.

### 4. ĐỀ XUẤT (mặc định TẮT, không tự làm)

1. **Lưu override theo lô**: nếu chủ kênh muốn hẹn giờ xuất qua đêm không sợ mất khi restart server, có thể lưu kèm danh sách override hàng đợi vào file runtime tạm (ngoài `data/cups/*.json`).
2. **Nút xuất cả bộ Chén với tuỳ chọn thử**: thêm bước xác nhận rõ ràng trước khi bấm `"Xuất tất cả đã chọn"` nếu đang bật tuỳ chọn thử để tránh xuất nhầm cả lô hậu tố thử.
3. **Đổi mặc định sau khi chủ kênh chốt tổ hợp**: một task nhỏ chuyển cấu hình mặc định trong `resolvePaperBgConfig()` (gợi ý `min + n3 + giua` hoặc `min + n5 + giua`) sau khi chủ kênh tự bấm xem trên nhiều Chén qua ô "Thử nền giấy".
4. **Ánh sáng chuyển động theo Chén**: bổ sung tuỳ chọn dịch dải sáng chéo `≤ 15px` theo chu kỳ nguyên `K` (giữ `f=0 === f=end`) trong `PaperDiagonalLightOverlay`.

---

## TQ13 — Nắng thật · Thớ giấy nhận ra được · Chữ in vào giấy (LAB, Chén 32)

- **Thay đổi hành vi: Không (LAB)** — chỉ thêm `TQ13PaperLab` vào [tq10-variants.ts](file:///Volumes/Data/Quotes/scripts/tq10-variants.ts), [tq10-paper-lab.tsx](file:///Volumes/Data/Quotes/scripts/tq10-paper-lab.tsx), [tq10b-run-lab.mjs](file:///Volumes/Data/Quotes/scripts/tq10b-run-lab.mjs) (`--suite=tq13`) và ảnh bản đồ thớ [tq13-tho-2b-f.png](file:///Volumes/Data/Quotes/public/nen-giay/tq13-tho-2b-f.png); **không chạm `src/`, `server/`, `studio-ui/`, `data/`**.
- **Ranh giới mặc định hệ thống**:
  - Bit-exact mặc định Chén 23 `f=810` (`gl: 'swangle'`): `448cbb9abc41d1b0856dee4d172aa46d753e2e9f705833e3edf3b117f38b8fcf` (trùng khớp 100% trước TQ13).
  - `npm run typecheck`: ✅ PASS (`0` lỗi).
  - `npm run qa:ci`: ✅ Gate 1 **PASS**, Gate 2 **PASS (`0` lỗi cứng, `11` cảnh báo vàng có sẵn của bộ Chén, `41/41` unit checks)**.

### 1. Công thức LAB 3 trục (+ trục phụ S) & Nguồn thớ `2A` vs `2B`

1. **Nắng thật (`TQ13SunlightOverlay`, trục `E`)**:
   - Giữ hướng chéo `t = 0.819152·x + 0.573576·y`, hành lang sân khấu `t ∈ [470, 990]` và 3 dải `B0/B1/B2` của TQ11 (`min-giua.png`, kênh nhân bóng `R×0.795, G×0.781, B×0.771`).
   - Thay chuyển tiếp cosin `~105px` bằng bán ảnh mờ `0.72·smoothstep(u) + 0.28·raisedCos(u)` lấy mẫu `165` điểm dọc `0..1986`, bề rộng đúng **`E1 ≈ 18px`**, **`E2 ≈ 40px`**, **`E3 ≈ 80px`**.
   - Hai chi tiết thực: **(a)** vùng sáng không phẳng — thêm suy giảm khuếch tán `+0.016·sin(πu)` vào giữa hành lang sáng kết hợp dải rọi dọc `(980,160)→(80,1760)`; **(b)** mép nắng lệch nhịp nhẹ ≤ 2px theo thớ bằng `<feTurbulence baseFrequency="0.008 0.014" numOctaves="2" seed="17"/>` + `<feDisplacementMap scale="4.0"/>` (`±2.0px`).
2. **Thớ giấy lộ sau lớp bóng (`2A` vs `2B`, trục `F`)**:
   - Lọc thông cao `4px` (box blur 2 lượt) để loại bỏ hoàn toàn ánh sáng/màu/nếp nhăn lớn, đặt bằng `<Img mixBlendMode="overlay">` **sau** lớp bóng nắng nên thớ lộ đều ở vùng sáng, vùng bóng lẫn qua nét chữ.
   - Kết quả so trực tiếp trên [2A-vs-2B-tho-giay.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/2A-vs-2B-tho-giay.png) (`E2+I1+S0`, `F1`):
     - **`2A_P5`** (`p5.png` high-pass, `std=3.24`): còn lộ vệt ngoằn ngoèo/giun đặc trưng của `p5` → loại.
     - **`2A_P1`** (`p1.png` high-pass, `std=3.01`): hạt mịn đều nhưng hơi "cát kỹ thuật số".
     - **`2B_F`** ([tq13-tho-2b-f.png](file:///Volumes/Data/Quotes/public/nen-giay/tq13-tho-2b-f.png), trích vùng lõi `861×1592` của `F-chat-lieu-anh-phang.png` đã tách màu/ánh sáng, ghép biên đối xứng feather `140/160px` thành `1080×1920`, khuếch đại `5.5×` quanh `128`, `std=2.96` ở `F1` / `4.18` ở `F2`): thớ bông ngang tự nhiên nhất, không giun, không lặp ô → **chọn `2B_F`**. *(Ghi chú trung thực: khi đẩy `2B_F` lên `F2` `opacity 0.72`, nhìn zoom 3× hơi thấy vệt sợi cong ~6px do mẫu `F` gốc có vi nhăn nhẹ; ở xem điện thoại 100% lại tạo cảm giác giấy thật rõ rệt mà không sần).*
3. **Chữ in vào giấy (`TQ13InkFilterDefs`, trục `I`)**:
   - `I0`: chữ `multiply` thuần (đối chứng).
   - `I1`: đọc đúng ảnh thớ `tq13-tho-2b-f.png` qua `<feImage>` (`1080×1920` khớp toạ độ 1:1), xô mép siêu mảnh `0.34px`, thấm nhẹ `stdDeviation="0.24"` (`≤ 0.4px`), và dùng `<feColorMatrix>` chuyển độ sáng thớ thành alpha `1.19 - 0.48·R` (`±5–6%` mật độ mực đúng chỗ thớ, giữ đỏ `#C8432B` không bị xỉn khi nhân).
   - `I2`: tương tự `I1` nhưng hạ ngưỡng alpha trên đỉnh thớ sáng (`1.475 - 1.15·R`) tạo hở vi thớ nhẹ trong nét chữ.
4. **Sân khấu nhận nắng (`S1`)**: tách `TQ13SunlightOverlay` thành 2 lớp `0.68×` dưới `<MotionStageRouter>` + `0.35×` trên `<MotionStageRouter>` (nền+chữ vẫn nhận đủ ~100% độ sâu bóng, nhân vật & đạo cụ nhận 35% bóng nắng).

### 2. Bảng thông số & số đo ghi nhận (Chén 32 `f=600` & bìa `f=222`, chỉ ghi — không phán gate)

| Ô | Công thức tóm tắt | Sáng RGB | Bóng RGB | `std` hạt | `CR` B1 / Sáng | Đỏ chữ RGB (C32) / `ΔE` vật đỏ | `H.264` (`Luma` / `Flat%`) |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- | :--- |
| **Tham chiếu `IMG_7028`** | Giấy thật nắng chéo (cắt ROI giấy) | `(224,210,192)` | `(175,160,144)` | `10.27` | — | — | — |
| **A (mặc định `p5`)** | `p5.png×0.6`, chữ DOM | `(246,239,227)` | `(220,212,200)` | `1.97` | `14.77` / `14.88` | `(200,69,45)` / `0.00` | `28` / `40.7%` |
| **T0 (TQ11 `min+n3+giua`)** | Cosin `~105px`, không thớ, `I0` | `(234,217,195)` | `(187,170,151)` | `1.39` | `8.78` / `7.90` | `(163,54,33)` / `1.27` | `39` / `45.0%` |
| **E1** *(F1,I1,S0)* | Mép **`18px`**, thớ `2B_F` `0.44`, `I1` | `(230,213,191)` | `(186,169,150)` | `3.32` | `7.70` / `10.56` | `(158,58,38)` / `1.45` | — |
| **E2** *(F1,I1,S0)* | Mép **`40px`**, thớ `2B_F` `0.44`, `I1` | `(230,213,191)` | `(186,169,150)` | `2.96` | `7.70` / `10.56` | `(158,59,38)` / `1.45` | — |
| **E3** *(F1,I1,S0)* | Mép **`80px`**, thớ `2B_F` `0.44`, `I1` | `(230,212,191)` | `(186,169,150)` | `2.69` | `7.71` / `10.56` | `(159,59,39)` / `1.45` | — |
| **F0** *(E2,I1,S0)* | Mép `40px`, **không thớ `0`**, `I1` | `(230,212,191)` | `(186,169,150)` | `1.89` | `7.42` / `7.12` | `(158,58,38)` / `1.50` | — |
| **F1** *(E2,I1,S0)* | Mép `40px`, thớ `2B_F` **`0.44`**, `I1` | `(230,213,191)` | `(186,169,150)` | `2.96` | `7.70` / `10.56` | `(158,59,38)` / `1.45` | — |
| **F2** *(E2,I1,S0)* | Mép `40px`, thớ `2B_F` **`0.72`**, `I1` | `(230,213,191)` | `(186,169,150)` | `4.18` | `7.91` / `10.88` | `(158,59,38)` / `1.44` | — |
| **I0** *(E2,F1,S0)* | Mép `40px`, thớ `0.44`, **mực `I0`** | `(230,213,191)` | `(186,169,150)` | `2.99` | `8.72` / `12.51` | `(156,52,32)` / `1.45` | — |
| **I1** *(E2,F1,S0)* | Mép `40px`, thớ `0.44`, **mực `I1`** | `(230,213,191)` | `(186,169,150)` | `2.96` | `7.70` / `10.56` | `(158,59,38)` / `1.45` | — |
| **I2** *(E2,F1,S0)* | Mép `40px`, thớ `0.44`, **mực `I2`** | `(230,213,191)` | `(186,169,150)` | `2.96` | `7.35` / `9.96` | `(160,65,45)` / `1.45` | — |
| **S1** *(E2,F1,I1)* | Sân khấu nhận **35%** bóng nắng | `(230,213,191)` | `(184,167,149)` | `2.77` | `7.54` / `10.51` | `(157,58,38)` / `1.31` | — |
| **BEST1** | **`E1` (18px) + `F2` (`0.72`) + `I1` + `S1`** | `(230,213,191)` | `(184,167,149)` | `4.07` | `7.69` / `10.86` | `(157,58,38)` / `1.31` | **`64` / `17.5%`** |
| **BEST2** | **`E2` (40px) + `F1` (`0.44`) + `I2` + `S0`** | `(230,213,191)` | `(186,169,150)` | `2.96` | `7.35` / `9.96` | `(160,65,45)` / `1.45` | **`55` / `24.1%`** |

- Đối chứng **Chén 23 (`f=810`, chữ đỏ `"lệch trục anh quay!"` & biển báo đỏ)**: `A` đỏ `(201,70,47)` · `T0` `(168,57,35)` (`ΔE prop=1.49`, `B1 CR=8.70:1`) · **`BEST1`** `(166,62,41)` (`ΔE prop=1.63`, `B1 CR=7.69:1`) · **`BEST2`** `(169,69,48)` (`ΔE prop=1.95`, `B1 CR=7.31:1`). Chữ đỏ trên `BEST1`/`BEST2` giữ gần độ rực ấm tự nhiên, không bị tối bệt hơn `T0`.

### 3. Nhận xét bằng mắt trung thực (soi trực tiếp trên ảnh ghép & crop 100% / 3×)

- **`T0` (TQ11) & `E3` (`80px`)**: còn cảm giác *"rèm vải / gradient quét mềm"* vì vùng chuyển rộng; nền `T0` (`std=1.39`) phẳng, chữ vẫn mang cảm giác nổi trên mặt gradient hơn là ăn giấy.
- **`E1` (`18px`) vs `E2` (`40px`)**: **`E1` đọc ra nắng thật rõ rệt nhất** — mép gọn như ánh cửa sổ chiều xiên qua tờ giấy mà không bị gắt như cắt dao, trong khi `E2` cho cảm giác chiều tà dịu mắt hơn. Đường gợn `≤ 2px` phá được cảm giác thẳng bằng thước ở nhìn 100%.
- **`F0` vs `F1` vs `F2`**: `F0` phẳng rõ rệt; `F1` (`std=2.96`) mịn sạch hoàn hảo không dấu hiệu lỗi nào nhưng trên màn hình điện thoại nhỏ vẫn hơi hiền so với `IMG_7028`; `F2` (`std=4.07–4.18`) cho cảm giác chạm được thớ giấy bông ngay ở ảnh 100% cả vùng nắng lẫn vùng bóng `B1` (chú ý khi soi cận `3×` có vi gợn cong ~6px nhẹ do ảnh gốc `F`, nhưng chưa bị sần da hay vỏ cam).
- **`I0` vs `I1` vs `I2`**: `I0` mép chữ sắc kiểu DOM đứng riêng khỏi thớ; `I1` ăn khớp vào giấy với viền thấm 0.24px nhìn tự nhiên ở chữ đậm và dấu; `I2` lộ rõ thêm vi hạt thớ trắng li ti bên trong nét (phong cách máy chữ / letterpress rất hợp cạnh `IMG_7028`, dù hơi giảm nhẹ contrast từ `7.70` xuống `7.35`).
- **`S0` vs `S1`**: `S1` giúp dải đường dốc và bóng nhân vật phía phải ăn vào ánh sáng chung đỡ "dán" hơn hẳn `S0`, đồng thời giữ nguyên mặt trời đỏ và biển báo đỏ nằm gọn trong hành lang sáng.
- **Lựa chọn 2 hướng cho chủ kênh so trên [TQ13-canh-tham-chieu.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-canh-tham-chieu.png)**:
  1. **`BEST1` (`E1 + F2 + I1 + S1`) — Khuyên dùng nếu muốn tiệm cận chất "nắng thật trên giấy bông" của `IMG_7028`**: mép nắng 18px bật nắng rõ + thớ `F2` thấy ngay ở 100% + chữ `I1` gọn nét + sân khấu `S1` ăn nhịp bóng, nén `H.264 CRF 19` cho `64` mức luma / `17.5%` flat (không banding, không nhiễu khối).
  2. **`BEST2` (`E2 + F1 + I2 + S0`) — Phương án thứ 2 mềm & thiên chất chữ in cổ**: mép 40px êm dịu, thớ `F1` cực sạch ngay cả khi soi 3×, chữ `I2` có độ xước/hở thớ in cao hơn, giữ sân khấu nguyên độ đậm.

### 4. Liên kết ảnh & clip đối chứng (§4)

- Tấm so sánh toàn bộ 5 hàng trục: [TQ13-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-tam-so-sanh.png)
- Bảng đối chiếu 2 Chén (`Chén 32` bìa `f=222` & chữ `f=600` + `Chén 23` `f=810`): [TQ13-best-2chen.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-best-2chen.png)
- Đặt cạnh tham chiếu `IMG_7028.png` cùng cỡ hiển thị: [TQ13-canh-tham-chieu.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-canh-tham-chieu.png)
- Thư mục soi 100% & 3× ([TQ13-cat-phong](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong)):
  - Nguồn thớ `2A` vs `2B`: [2A-vs-2B-tho-giay.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/2A-vs-2B-tho-giay.png)
  - Chữ 100%: [A-c32-quote-100.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/A-c32-quote-100.png) · [T0-c32-quote-100.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/T0-c32-quote-100.png) · [BEST1-c32-quote-100.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST1-c32-quote-100.png) · [BEST2-c32-quote-100.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST2-c32-quote-100.png)
  - Chữ 3× (Chén 32 & Chén 23): [A-c32-quote-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/A-c32-quote-3x.png) · [T0-c32-quote-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/T0-c32-quote-3x.png) · [BEST1-c32-quote-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST1-c32-quote-3x.png) · [BEST2-c32-quote-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST2-c32-quote-3x.png) · [BEST1-c23-chu-do-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST1-c23-chu-do-3x.png) · [BEST2-c23-chu-do-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST2-c23-chu-do-3x.png)
  - Mép nắng 100% & 3×: [A-mep-nang-100.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/A-mep-nang-100.png) · [T0-mep-nang-100.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/T0-mep-nang-100.png) · [BEST1-mep-nang-100.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST1-mep-nang-100.png) · [BEST2-mep-nang-100.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST2-mep-nang-100.png) · [BEST1-mep-nang-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST1-mep-nang-3x.png) · [BEST2-mep-nang-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST2-mep-nang-3x.png)
  - Soi H.264 `CRF 19` 3×: [A-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/A-h264-3x.png) · [T0-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/T0-h264-3x.png) · [BEST1-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST1-h264-3x.png) · [BEST2-h264-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-cat-phong/BEST2-h264-3x.png)
- **Clip 6 giây xem trên điện thoại (`BEST1`, Chén 32 `f=390..749`, `1080×1920`, 60fps H.264 `CRF 19`, `3.84 MiB`)**: [TQ13-chen32-best1-6s.mp4](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-chen32-best1-6s.mp4)

### 5. ĐỀ XUẤT (mặc định TẮT, không tự làm)

1. **Đóng gói tổ hợp được chủ kênh chọn thành tuỳ chọn trong `TN_NEN_*` + ô `"Thử nền giấy"`**: sau khi chủ kênh xem [TQ13-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-tam-so-sanh.png), [TQ13-canh-tham-chieu.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-canh-tham-chieu.png) và clip [TQ13-chen32-best1-6s.mp4](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ13-chen32-best1-6s.mp4), nếu chốt `BEST1` hoặc `BEST2`, mở 1 task riêng để tích hợp vào `MinimalistBackground.tsx`/`AdaptiveTypography.tsx` và nối thành tuỳ chọn thử mới trên ô `"Thử nền giấy"` (mặc định hệ thống vẫn giữ nguyên hành vi hiện tại).
2. **Ánh sáng chuyển động nhẹ theo Chén**: sau khi nền nắng thật đứng yên ổn định, có thể thêm tuỳ chọn dịch nhẹ dải nắng `≤ 12px` theo chu kỳ nguyên `K` (giữ `f=0 === f=end`) qua `TQ13SunlightOverlay`.

---

## TQ14 — Nắng sinh từ vật chắn + Thớ giấy không đều (LAB, chỉ ra ẢNH)

- **Thay đổi hành vi: Không (LAB)** — chỉ bổ sung `--suite=tq14` vào [tq10-variants.ts](file:///Volumes/Data/Quotes/scripts/tq10-variants.ts), [tq10-paper-lab.tsx](file:///Volumes/Data/Quotes/scripts/tq10-paper-lab.tsx) (`TQ14PaperLab`) và [tq10b-run-lab.mjs](file:///Volumes/Data/Quotes/scripts/tq10b-run-lab.mjs); giữ nguyên `src/`, `server/`, `studio-ui/`, `data/`, chỉ xuất ảnh tĩnh Chén 32 (`f=600`).

### 1. Đo tham chiếu ngắn từ `IMG_7028.png`

| Hạng mục đo (`IMG_7028.png`) | Giá trị đo | Ghi chú dùng cho LAB |
| :--- | :--- | :--- |
| **Mép bóng (10%→90% qua `r=5` làm trơn)** | Tại vùng gần mép trên-phải `D=272–428`: `14–32px` (một mép rất gắt `10px`); xa dần `D=973`: `45px`; vùng đổ khuếch tán `D=1098`: `240px` *(điểm `D=156` `105px` dính vùng chuyển hai góc)* | Dùng giá trị khởi đầu gần đúng vật lý **`w0 ≈ 6px` (`σ0 = 2.4px`)**, **`k ≈ 0.08` (`k_σ = 0.031`)**; pha mờ ở 5 thang `σ ∈ {4, 10, 22, 48, 100}px` theo `D(x,y)` |
| **Thớ `std` (lọc thông cao `4px` trên `18` ô `80×80px`)** | `min = 6.51` · `median = 11.23` · `max = 19.02` (tỉ lệ `0.58 : 1.00 : 1.69`; dải sạch không lá/chữ ở `y=630..1540` đạt `0.58..1.31`) | Ánh xạ bản đồ biên độ thớ `A(x,y)` vào **`[0.55, 1.45]`** (thực tế `[0.58, 1.42]`, trung bình `1.00`) |

### 2. Mô tả vật chắn (`L1`, `L2`, `L3`) & thớ không đều (`G1`, `G2`)

- **Hệ toạ độ chiếu**: hướng tia sáng `t = 0.819152·x + 0.573576·y`, trục dọc theo tia `s = -0.573576·x + 0.819152·y`, `D(x,y) = max(20, (s + 640)·0.65)` (từ `20px` góc trên-phải tới `~1440px` góc dưới-trái). Kính gợn sóng tần thấp bước sóng `380–520px`, biên độ `3.0 + 0.0036·D` px (`3–8px`). Nhân bóng kênh `R×0.795, G×0.781, B×0.771`, chia `0.68×` dưới sân khấu + `0.35×` trên sân khấu (`S1`), vùng sáng rơi khuếch tán bất đối xứng `±3%`.
  - **`L1` (Khung cửa 2 thanh đứng + 1 thanh ngang + mảng rèm mép phải)**:
    - Khung trên-trái: `t < 285` nghiêng `-1.8°` (truyền `0.28`, giữ hành lang sân khấu `t ∈ [470,990]` sáng rõ).
    - Thanh đứng 1: rộng `46px` tại `t ≈ 1045`, nghiêng `+1.6°` (truyền bóng đầy đủ `1.00`).
    - Thanh đứng 2: rộng `38px` tại `t ≈ 1415`, nghiêng `-2.1°` (truyền bóng `0.74`).
    - Thanh ngang góc dưới-phải: rộng `52px` quanh `s = 460` (`t > 970`), nghiêng `+2.4°` (truyền `0.86`), cắt 2 thanh đứng tạo góc khung kính thật.
    - Mảng che phụ (mép rèm / cánh cửa): mép xiên phải `x > 955 - 0.085y` ở khoảng cách `D + 320px` nên mép nhoè rộng hơn khung kính.
  - **`L2`**: `L1` + nếp rèm mỏng nghiêng `~8°` đổi độ truyền `±3%` (bước sóng `~280px`) + sáng gián tiếp nâng rìa mép bóng `+1.5%` (`0.14·sh·(1-sh)`).
  - **`L3` (Cánh cửa hé + 1 thanh ngang)**: cửa hé đổ bóng mảng lớn góc dưới-phải (`t > 1135`, nghiêng `-2.4°`) kèm gờ hèm cửa rộng `26px` (mức `0.42`), kết hợp 1 thanh ngang rộng `48px` nghiêng `-14°` quanh `s ≈ 900` (`t < 1180`) cùng nếp rèm & sáng gián tiếp.
- **Thớ không đều theo `hashPaperSeed('quote-032')`**: `G1` = `128 + hp_2b_f · A(x,y) + cloud(±1%)`; `G2` = `G1` + tăng biên độ `+38%` trong `~40px` quanh mép bóng + `42` sợi lẻ cong dài `4–14px` (nét `1px`, chia `6` cụm, góc lệch trục ngang `±22°`, nửa sáng nửa tối `5–10%`) + `18` đốm thưa `1–2px`.

### 3. Nhận xét bằng mắt trung thực (trên ảnh ghép & 4 bản đồ)

- **`BEST1` (TQ13)** khi đặt ngay cạnh `L1`/`L2`/`L3`: rõ ràng lộ nhược điểm *"3 sọc rèm song song đều nhau"*; góc trên-phải và góc dưới-trái có độ mờ như hệt nhau.
- **`L1` & `L2` (`TQ14-A`)**: trong [L2-ban-do-sang.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-ban-do/L2-ban-do-sang.png) nhìn ra hình khối khung cửa sổ giao nhau (`52px` ngang × `46/38px` dọc + mép rèm), mép góc trên-phải sắc gọn rồi nhoè phình dần xuống dưới-trái đúng vật lý; **tuy vậy**, sóng nếp rèm `±3%` trên vùng sáng của `L2` nhìn kỹ vẫn gợi chút gợn đứng nhân tạo (trong khi `L1` trong veo hơn ở phần sáng), và vùng giao đỉnh trên-phải thanh đứng `46px` hơi mảnh đi ở góc trên.
- **`L3` (`TQ14-B`)**: [L3-ban-do-sang.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-ban-do/L3-ban-do-sang.png) nhìn như ánh nắng lọt qua khe cửa rộng rất sạch (mất hẳn cảm giác kẻ sọc), hèm cửa `26px` + thanh ngang dưới-trái tự nhiên; nhược điểm là mảng bóng lớn góc dưới-phải phủ nửa bên phải đoạn quote hơi tối đều (`sh/br = 0.783`) nếu nội dung có dòng thơ dài sang mép phải, và sóng rèm nhẹ trên nền cửa hé không cần thiết bằng `L2`.
- **`G0` → `G1` → `G2`**: `G0` rải hạt đều tăm tắp toàn trang; `G1` & `G2` cho cảm giác giấy thở có vùng mỏng/vùng dày (`[0.58..1.42]`, `std` tổng tăng `3.39 → 3.51 → 3.84`), các sợi lẻ & đốm ở `G2` tạo nét thủ công nhẹ nhàng, không bị giun hay lấm tấm rắc đều.

### 4. Ảnh nộp (§4)

1. Tấm so sánh 10 ô (`A`, `BEST1`, `L1`, `L2`, `L3`, `G0`, `G1`, `G2`, `TQ14-A`, `TQ14-B`): [TQ14-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-tam-so-sanh.png)
2. Cạnh tham chiếu `IMG_7028 + TQ14-A + TQ14-B` cùng cỡ hiển thị: [TQ14-canh-tham-chieu.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-canh-tham-chieu.png)
3. Thư mục 4 bản đồ ([TQ14-ban-do](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-ban-do)): [L2-ban-do-sang.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-ban-do/L2-ban-do-sang.png) · [L3-ban-do-sang.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-ban-do/L3-ban-do-sang.png) · [D-khoang-cach.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-ban-do/D-khoang-cach.png) · [A-bien-do-tho.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-ban-do/A-bien-do-tho.png)

### 5. ĐỀ XUẤT (mặc định TẮT, không tự làm)

1. **Nếu mô phỏng code vẫn chưa đủ chân thực như ảnh chụp**: nhờ GPT vẽ 1–2 **bản đồ ánh sáng thuần xám** (`1080×1920`, chỉ có ánh sáng/bóng đổ vật chắn thật, **không vẽ giấy hay chữ**), rồi code Studio chỉ chuyển bản đồ đó sang lớp nhân màu `R×0.795, G×0.781, B×0.771`.
2. **Tích hợp tổ hợp được chủ kênh chọn vào `TN_NEN_*` + ô `"Thử nền giấy"`** (mặc định giữ TẮT) sau khi chủ kênh xem [TQ14-tam-so-sanh.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-tam-so-sanh.png) và [TQ14-canh-tham-chieu.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ14-canh-tham-chieu.png).

---

## TQ15a — Công cụ lọc tấm nền giấy (chỉ script + báo cáo ảnh)

- **Thay đổi hành vi: Không (công cụ thử)** — không sửa `src/`, `server/`, `studio-ui/`, `data/`, `public/`, không thêm luật chặn vào engine; chỉ thêm [nen-loc-tam.mjs](file:///Volumes/Data/Quotes/scripts/nen-loc-tam.mjs) để đo 9 chỉ số, gắn nhãn thư viện (`yên`, `tối`) và xuất bảng + ảnh kiểm tra.

### 1. Cách chạy một lệnh

Chạy gộp cả `vong-3/`, `vong-4/` và 2 tấm đối chiếu (`p5.png`, `min-giua.png`):

```bash
node scripts/nen-loc-tam.mjs \
  docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3 \
  docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4 \
  --ref public/nen-giay/paper-remotion/p5.png \
  --ref public/nen-giay/paper-remotion/min-giua.png \
  --out qa-artifacts-ci/TQ15a-loc-tam
```

Chạy riêng 1 thư mục (tự bỏ qua `prompts.md`):

```bash
node scripts/nen-loc-tam.mjs docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3
```

### 2. Đường dẫn đầu ra

- Bảng tổng Markdown: [bang-tong.md](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15a-loc-tam/bang-tong.md)
- Dữ liệu JSON: [bang-tong.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15a-loc-tam/bang-tong.json)
- Lưới thumbnail 1/4 (`270×480` mỗi tấm): [tam-thumb.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15a-loc-tam/tam-thumb.png)
- Ảnh báo cáo chi tiết (`*-bao-cao.png`, vẽ khung Sân khấu `x132–948, y342–832` & Quote `x116–848, y862–1538` + 9 chỉ số): nằm cùng thư mục [TQ15a-loc-tam](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15a-loc-tam).

### 3. Tóm tắt kết quả `G1–G6`, `H1–H6` và đối chiếu (`p5`, `min-giua`)

Theo bộ ngưỡng gợi ý khởi đầu (không tự chỉnh ngưỡng trong script): **1 `Đạt` (`p5`), 0 `Cần xem`, 13 `Loại`**. Lý do từng nhóm:

- **Đối chiếu**:
  - `p5.png`: **`Đạt` (8/8)** — `CR=11.73 / 4.03`, sân khấu `4.33% / 232.4`, `B/R=0.927`, `H264=31 mức (14.8% flat)`, nhãn **`yên`** (`0.976`).
  - `min-giua.png`: **`Loại`** — ngoài `CR_đỏ = 3.32 < 4.0`, rớt đúng lỗi banding nén **`H264 = 19 mức (58.5% flat)`**, nhãn **`yên`** (`0.947`).
- **Vòng 3 (`G1–G6`)**:
  - `G5-chieu-muon`: **Tấm sáng giá nhất vòng 3 (đạt 7/8)** — `CR_mực = 8.59`, sân khấu êm (`3.07% / 230.2`), `B/R = 0.84`, `H264 = 35 mức (24.2%)`, `p10/p90 = 0.855` (có nắng nhẹ); chỉ bị gắn `Loại` vì **`CR_đỏ = 2.95 < 4.0`**.
  - `G4-mot-vet`: Đạt `CR_mực = 7.48`, sân khấu êm (`3.17% / 230`), `B/R = 0.866`, `p10/p90 = 0.789`, nhưng rớt `CR_đỏ = 2.57` và **`H264 = 25 mức (30% flat)`** (vùng nền chuyển êm dưới ngưỡng 30).
  - `G1-khung-cua`, `G2-canh-cua-he`, `G3-rem-mong`: Đều giữ được `H264 ≥ 32` và `B/R ≥ 0.84`, nhưng rớt bộ 3 **`CR_mực` (`5.10–5.44 < 7.0`)**, **`CR_đỏ` (`1.75–1.87`)**, và **`Êm_sân_khấu` (`cạnh max 11.02–18.25%`)** do vệt bóng đậm lẹm vào cả sân khấu lẫn điểm tối `p2` vùng quote (`G1`/`G2` bóng gắt rõ; `G3` `p99` chỉ `5.75%`).
  - `G6-som-gat`: **`Loại` nặng (6 lỗi, nhãn `tối`)** — bóng rất gắt và tối (`CR_mực = 2.80`, `CR_đỏ = 1.04`, cạnh `21.68%`, `Tỉ_lệ_tối = 39% > 35%`, `B/R = 0.814`).
- **Vòng 4 (`H1–H6`)**:
  - `H4-suong-som` (nhãn **`yên`**, `0.918`): Đạt **7/8** (`CR_mực = 10.02`, sân khấu `2.57% / 228.6`, `B/R = 0.923`, `H264 = 37`), chỉ rớt `CR_đỏ = 3.44`.
  - `H2-khe-hep`: Đạt **6/8**, mắt nhìn nắng xiên dịu rất hợp làm nền quote (`CR_mực = 8.25`, sân khấu `2.56% / 226.5`, `p10/p90 = 0.852`, `H264 = 40 mức`); chỉ rớt `CR_đỏ = 2.83` và sượt sát `B/R_sáng = 0.810` (ngưỡng `0.82`).
  - `H1-goc-cham` (nhãn **`yên`**, `0.912`): `CR_mực = 10.40`, sân khấu êm `2.98%`, nhưng rớt `CR_đỏ = 3.57`, `B/R = 0.807` và `H264 = 27 mức (30.2% flat)`.
  - `H3-den-ban`: Vàng cam quá gắt (`B/R_sáng = 0.640 ✗`), cộng thêm `CR_đỏ = 2.99`.
  - `H5-manh-thua`: Bóng mành thưa cắt mạnh vào sân khấu (`cạnh max 13.97%`, `p99 7.6% ✗`) + `CR_đỏ = 2.90`.
  - `H6-kinh-mo`: Hơi tối ở mép quote (`CR_mực = 6.52 < 7.0`), `CR_đỏ = 2.24`, cạnh sân khấu `max 6.28%` (nhưng `p99` chỉ `3.31%`).

### 4. Đối chiếu mắt thật & Đề xuất chỉnh ngưỡng (không tự đổi trong script)

1. **`CR_đỏ ≥ 4.0` tại điểm tối nhất `p2` vùng quote đang quá gắt (gây loại `13/14` tấm)**: bản thân `#C8432B` trên trắng tinh `#FFFFFF` cũng chỉ đạt `4.77:1`; với giấy kem ấm có nắng, `p2` ở vùng bóng nhẹ luôn cho `CR_đỏ` khoảng `2.5–3.6:1` (ngay cả `min-giua` cũng `3.32`). **Đề xuất**: hạ xuống **`≥ 2.5:1`** (nếu giữ đo tại `p2`) hoặc đo ở **`p50` vùng quote (`≥ 3.0:1`)** vì chữ đỏ là điểm nhấn nhỏ.
2. **`Êm_sân_khấu (cạnh ≤ 6%)` lấy `max` tuyệt đối nhạy với 1 pixel mép cục bộ**: `H6-kinh-mo` thực tế nhìn khá êm (`p99 = 3.31%`) vẫn bị báo lỗi vì `max = 6.28%`; tương tự `G3` (`p99 = 5.75%` vs `max = 11.02%`). **Đề xuất**: đo theo **`p99` ≤ 6%** (hoặc giữ `max` ở **`≤ 8–10%`**) để không loại nhầm kính mờ dịu trong khi vẫn chặn dứt khoát khung/mành gắt (`G1, G2, G6, H5` `14–22%`).
3. **`B/R_sáng ≥ 0.82` hơi khắt khe với nắng ấm tự nhiên**: máy bắt rất đúng **`H3-den-ban` (`0.640`)** vàng đậm quá tay, nhưng lại loại sát nút **`H2-khe-hep` (`0.810`)** và **`H1` (`0.807`)** vốn ấm dịu vừa mắt. **Đề xuất**: hạ nhẹ xuống **`≥ 0.78–0.80`**.
4. **`H264 ≥ 30 mức` & nhận diện `yên` hoạt động đúng hướng**: tách rõ `min-giua` mịn bệt (`19 mức / 58.5% flat`) khỏi các tấm có thớ giấy tốt (`31–42 mức / 15–25% flat`); `G4` (`25 mức / 30%`) và `H1` (`27 mức / 30.2%`) sát dưới ngưỡng nên cân nhắc ngưỡng **`≥ 26–28 mức`** kèm **`flat ≤ 35%`**. Nhãn `yên` (`p10/p90 > 0.90`) khớp mắt `100%` (`H1`, `H4`, `p5`, `min-giua`).

---

## TQ15b — Chỉnh nhẹ tấm nền GPT + Lọc lại theo ngưỡng mới

- **Thay đổi hành vi: Không (công cụ thử)** — không đụng `src/`, `server/`, `studio-ui/`, `data/`, `public/`, không ghi đè ảnh gốc trong `thu-vien-ung-vien/`; chỉ cập nhật [nen-loc-tam.mjs](file:///Volumes/Data/Quotes/scripts/nen-loc-tam.mjs), thêm [nen-chinh-tam.mjs](file:///Volumes/Data/Quotes/scripts/nen-chinh-tam.mjs) và composition preview `TQ15bPaperCupPreview` trong [tq10-paper-lab.tsx](file:///Volumes/Data/Quotes/scripts/tq10-paper-lab.tsx).

### 1. Cách chạy một lệnh (2 script)

```bash
# Việc 1 — Lọc lại thư viện vong-3 + vong-4 theo ngưỡng mới (bỏ p5 & min-giua):
node scripts/nen-loc-tam.mjs \
  docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3 \
  docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4 \
  --out qa-artifacts-ci/TQ15a-loc-tam

# Việc 2 — Chỉnh lp (σ≈40px, giữ nguyên thớ chi_tiet), tạo 10 biến thể + thumb 1/4 + ghép Chén 32:
node scripts/nen-chinh-tam.mjs --batch-tq15b

# Lọc lại 10 biến thể đã chỉnh:
node scripts/nen-loc-tam.mjs qa-artifacts-ci/TQ15b-chinh/*-{nhe,manh}.png \
  --out qa-artifacts-ci/TQ15b-chinh \
  --md-name bang-loc-bien-the.md --json-name bang-loc-bien-the.json --no-thumb --no-cards
```

### 2. Đường dẫn đầu ra

- Bảng tổng mới 12 tấm gốc: [bang-tong.md](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15a-loc-tam/bang-tong.md) · [bang-tong.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15a-loc-tam/bang-tong.json) · [tam-thumb.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15a-loc-tam/tam-thumb.png)
- Trước / sau trên khung Chén 32 (`Gốc · Nhẹ · Mạnh`): [truoc-sau-tren-khung-che32.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15b-chinh/truoc-sau-tren-khung-che32.png)
- Thumbnail `1/4` (`270×480`) 10 biến thể: [thumb.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15b-chinh/thumb.png)
- Bảng lọc 10 biến thể: [bang-loc-bien-the.md](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15b-chinh/bang-loc-bien-the.md) · [bang-loc-bien-the.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15b-chinh/bang-loc-bien-the.json)

### 3. Bảng tổng mới (`vong-3` + `vong-4`, 12 tấm)

Theo ngưỡng TQ15b (`CR_mực ≥ 4.5 / xem 3–4.5`, `CR_đỏ ≥ 2.5 / xem 1.5–2.5`, cạnh sân khấu chỉ ghi nhận, `Chói_cục_bộ p99.5` gắn `chói-góc` khi vượt trung vị `>+25%`, `B/R ≥ 0.82 / xem 0.80–0.82`, `H264 flat ≤ 35% & mức ≥ 20`):

- **4 `Đạt`**: **`G4-mot-vet`**, **`G5-chieu-muon`**, **`H4-suong-som`** (`yên`), **`H5-manh-thua`**.
- **6 `Cần xem`**: **`G1-khung-cua`** (`CR_đỏ = 1.75 ⚠`), **`G2-canh-cua-he`** (`CR_đỏ = 1.79 ⚠`, nhãn `chói-góc` `+30.6%`), **`G3-rem-mong`** (`CR_đỏ = 1.87 ⚠`), **`H6-kinh-mo`** (`CR_đỏ = 2.24 ⚠`), **`H1-goc-cham`** (`B/R_sáng = 0.807 ⚠`, nhãn `yên`), **`H2-khe-hep`** (`B/R_sáng = 0.810 ⚠`).
  - *Ghi nhận về `Chói_cục_bộ (p99.5)`*: `H1` đạt `242.7` trên trung vị sáng `220.9` (`+9.9%` sRGB luma / `+23.8%` linear), chưa vượt mốc `+25%`, nên không tự gắn nhãn `chói-góc` (khác với `G2` `+30.6%` do nền trung vị tối hơn `185.3`).
- **2 `Loại`**: **`G6-som-gat`** (`CR_mực = 2.80 ✗`, `CR_đỏ = 1.04 ✗`, `Tỉ_lệ_tối = 39% ✗`, nhãn `tối, chói-góc`) và **`H3-den-ban`** (`B/R_sáng = 0.640 ✗`).

### 4. Nhận xét bằng mắt trung thực trên 10 biến thể (`Chén 32`)

Kỹ thuật `lp (σ≈40px)` giữ nguyên **`chi_tiet`** hoạt động sạch ở cả 10 biến thể: **thớ giấy sắc nguyên vẹn** (`H264 27–46 mức, flat ≤ 29.7%`) và **giữ tông màu ổn định** (`B/R_sáng` lệch tối đa `0.002`, không ngả cam/hồng). Đánh giá từng tấm trên [truoc-sau-tren-khung-che32.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15b-chinh/truoc-sau-tren-khung-che32.png):

- **`H1-goc-cham`** (`yên`):
  - **Nhẹ (`αh=0.60`)**: Đạt cân bằng đẹp nhất — góc chói trên-phải dịu xuống rõ (`p99.5`: `242.7 → 235.5`), mảng sáng vẫn ấm và có chiều sâu, chữ đen + đỏ đọc rõ.
  - **Mạnh (`αh=0.40`)**: Hết chói hẳn (`p99.5 = 232.2`), nhưng phần trên-phải hơi **hụt rạng / mất sức sống** so với Nhẹ.
- **`H2-khe-hep`**:
  - **Nhẹ (`αh=0.85, αs=0.85`)**: Đẹp tự nhiên — khe nắng dưới vẫn giữ hình khối nhưng độ gắt dịu xuống nhẹ, đọc chữ êm (`CR` `8.52 / 2.93`).
  - **Mạnh (`αh=0.70, αs=0.70`)**: Độ tương phản đọc tốt hơn chút (`8.80 / 3.02`) nhưng dải khe nắng bắt đầu mờ nhạt, hơi phẳng hơn bản Nhẹ.
- **`G1-khung-cua`**:
  - **Nhẹ (`αs=0.88, σm=14`)**: Bóng khung bớt đen hơn rõ (`CR` `5.10 → 5.44`, `Tỉ_lệ_tối` `3.2% → 0.8%`), đường khung chữ thập vẫn rành mạch, chữ trên bóng đọc dễ hơn mà vẫn thật.
  - **Mạnh (`αs=0.78, σm=28`)**: Bóng nhạt thêm (`CR` `5.80 / 1.99`, `Tỉ_lệ_tối` `0.1%`), thanh ngang/dọc vẫn đọc ra nhưng mép khung nhoè hơi bồng bềnh thiếu cảm giác kính cửa sổ bằng mức Nhẹ.
- **`G2-canh-cua-he`**:
  - **Nhẹ (`αs=0.88, σm=14`)**: Vẫn giữ rõ mảng cửa hé, bóng đỡ gắt hơn nhẹ (`CR` `5.20 → 5.42`), nhưng nửa dưới vùng quote vẫn hơi tối quanh chữ đỏ.
  - **Mạnh (`αs=0.78, σm=28`)**: Vẫn nhận ra mảng cửa hé, mép mềm hơn (`CR = 5.62`) nhưng phần tối bên dưới trông hơi **xám/bùn nhẹ** do nền gốc vốn tối (`tv = 185.3`, vẫn còn nhãn `chói-góc +29.6%`).
- **`H6-kinh-mo`**:
  - **Nhẹ (`αh=0.88`)**: Giảm sáng đỉnh góc trên-phải vừa khéo (`p99.5`: `242.0 → 237.9`), các mảng kính mờ giữ nguyên cấu trúc rất dễ chịu.
  - **Mạnh (`αh=0.75`)**: Đỡ chói hơn nữa (`233.5`) nhưng phần nắng hơi xỉn độ rạng; vùng tối quote không sáng lên (`CR` giữ nguyên `6.52 / 2.24`) vì chỉ nén nhánh sáng `αh`.

*(Cả 10 biến thể trong [bang-loc-bien-the.md](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15b-chinh/bang-loc-bien-the.md) đều vào nhóm `Cần xem` vì giữ đúng ngưỡng gợi ý `B/R ≥ 0.82` cho `H1`/`H2` (`0.809–0.810`) và `CR_đỏ ≥ 2.5` cho `G1`/`G2`/`H6` (`1.86–2.24`)).*

### 5. ĐỀ XUẤT (mặc định TẮT, không tự làm)

1. Cách chỉnh tách `lp (σ≈40px)` giữ nguyên `chi_tiet` cho kết quả rất tốt ở **mức Nhẹ** cho `H1`, `H2`, `G1`, `H6`. Khi tích hợp vào thư viện `TN_NEN_TAM`, nên **đóng gói tham số riêng cho từng tấm** (ví dụ bảng cấu hình per-sheet `{ ah, as, sm }` trong thư viện nền, hoặc xuất sẵn bản đã chỉnh nhẹ đã chốt) thay vì bắt GPT vẽ lại.
2. Khi dùng `H1-goc-cham-nhe`, `H2-khe-hep-nhe`, `G1-khung-cua-nhe`, `H6-kinh-mo-nhe` cùng bộ chuẩn `G4`, `G5`, `H4`: giữ mặc định tắt cho đến khi chủ kênh chốt xong vòng thử giao diện.

---

## TQ15 — Thư viện 7 tấm nền giấy (xoay vòng theo Chén), mặc định TẮT

- **Thay đổi hành vi: Mặc định TẮT** — khi không đặt `TN_NEN_TAM=ts|ts:<id>` và không chọn trong ô `"Thử nền giấy"`, nền mặc định **bit-exact 100%** như cũ (`p5` / `strength = 0.6` cho `MINIMAL_LIGHT`; nền cũ cho `MINIMAL_DARK`/`WARM_NOIR`). Chỉ khi bật `ts` / `ts:<id>` mới xoay vòng hoặc ép 7 tấm tại `public/nen-giay/thu-vien/<id>.png`, tự ép `paperLight = 'off'` (bỏ qua `TN_NEN_SANG`), bỏ qua `TN_NEN_MAU`, và nhân (`multiply`) chữ + header lên tấm, giữ nguyên sân khấu.

### 1. Thư viện 7 tấm & mở rộng engine / Studio UI

- **Thư viện tệp cuối** (`1080×1920`, ghi đủ nguồn/mức/tham số trong [README.md](file:///Volumes/Data/Quotes/public/nen-giay/thu-vien/README.md)):
  - Gốc (copy nguyên): `g3.png` (`G3-rem-mong`), `g4.png` (`G4-mot-vet`), `g5.png` (`G5-chieu-muon`), `h5.png` (`H5-manh-thua`).
  - Đã chỉnh bằng [nen-chinh-tam.mjs](file:///Volumes/Data/Quotes/scripts/nen-chinh-tam.mjs): `g1.png` (`--as 0.78 --sm 28`), `h1.png` (`--ah 0.60`), `h6.png` (`--ah 0.88`).
- **Engine & Server**:
  - Thêm module dùng chung [paperLibrary.ts](file:///Volumes/Data/Quotes/src/theme/paperLibrary.ts) (`PAPER_LIBRARY_IDS = ['g3','g5','h5','g1','h6','h1','g4']`, `index = (hashPaperSeed(jobId) >>> 9) % 7`, `flipX = (hashPaperSeed(jobId) & 1) === 1`).
  - Mở rộng [videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts), [MinimalistBackground.tsx](file:///Volumes/Data/Quotes/src/components/MinimalistBackground.tsx), [QuoteVideoComposition.tsx](file:///Volumes/Data/Quotes/src/compositions/QuoteVideoComposition.tsx), [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts) (nhận `ts` & `ts:<id>`, ép `paperLight='off'` & `paperTone='xam'`, log `[nen-thu]` + hậu tố file ghi **id tấm thực tế** như `-ts-g5-off-xam.mp4`).
- **Studio UI ("Thử nền giấy")**: cập nhật [PaperTestPanel.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/PaperTestPanel.tsx) và [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx) thêm nút `"Thư viện (xoay vòng)"` (`ts`) + 7 nút ép từng tấm (`G3 rèm mỏng`, `G4 một vệt`, `G5 chiều muộn`, `H5 mành thưa`, `G1 khung cửa`, `H1 góc chạm`, `H6 kính mờ`), tự vô hiệu hoá `Sáng`/`Màu` khi chọn `ts*`, hiện tấm thực tế & hậu tố `-ts-<id>-off-xam.mp4`.
- **Đồng bộ bản đồ hệ thống**: cập nhật dòng 26 & cơ chế `#29` trong [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md).

### 2. Bằng chứng thật (render qua `MinimalQuoteVideo`)

#### 2a. Bit-exact khi mặc định TẮT (`quote-032`, `f=600`, `p5 / 0.6`)
- Trước sửa (`baseline-before-c32-f600.png`): `sha256 = efb4c4ffef5a6f11e50ebabe7bf7cb146e18fca021e6ac79411b188b1e39d0ec`
- Sau sửa (`after-default-c32-f600.png`): `sha256 = efb4c4ffef5a6f11e50ebabe7bf7cb146e18fca021e6ac79411b188b1e39d0ec`
- So từng pixel: **`diffPx = 0`, `maxDiff = 0`**.

#### 2b. 7 tấm trên khung Chén 32 (render thật, `paperLight=off`, chữ nhân lên tấm)
- Ảnh ghép: [7-tam-tren-che32.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15-thu-vien/7-tam-tren-che32.png) (dữ liệu đối chiếu tại [verify-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15-thu-vien/verify-summary.json)).

#### 2c. Xoay vòng trên 12 Chén thật liên tiếp (`quote-021..quote-032`, `TN_NEN_TAM=ts`)
- Ảnh ghép: [12-chen-xoay-vong.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15-thu-vien/12-chen-xoay-vong.png) — phủ đủ **7/7 tấm** (`h1, g3, h5, h6, g1, g5, g4`); render lại `quote-032` lần 2 cho **`diffPx = 0`**.

| Chén | Mã (`jobId`) | Tấm được chọn | Lật ngang (`paperFlipX`) | Frame lấy mẫu |
| :--- | :--- | :--- | :--- | :--- |
| Chén 21 | `quote-021` | `h1` (H1 góc chạm) | Có | `692` |
| Chén 22 | `quote-022` | `g3` (G3 rèm mỏng) | Không | `712` |
| Chén 23 | `quote-023` | `h5` (H5 mành thưa) | Có | `713` |
| Chén 24 | `quote-024` | `h6` (H6 kính mờ) | Không | `729` |
| Chén 25 | `quote-025` | `h1` (H1 góc chạm) | Có | `641` |
| Chén 26 | `quote-026` | `g3` (G3 rèm mỏng) | Không | `662` |
| Chén 27 | `quote-027` | `h5` (H5 mành thưa) | Có | `669` |
| Chén 28 | `quote-028` | `g1` (G1 khung cửa) | Không | `644` |
| Chén 29 | `quote-029` | `h1` (H1 góc chạm) | Có | `418` |
| Chén 30 | `quote-030` | `g5` (G5 chiều muộn) | Có | `707` |
| Chén 31 | `quote-031` | `g4` (G4 một vệt) | Không | `564` |
| Chén 32 | `quote-032` | `h1` (H1 góc chạm) | Có | `537` |

#### 2d. Chạy lại bộ lọc `scripts/nen-loc-tam.mjs` trên 7 file cuối (`public/nen-giay/thu-vien/`)
- Bảng đầy đủ: [bang-loc-7-tam.md](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ15-thu-vien/bang-loc-7-tam.md) (**3 `Đạt` (`g4, g5, h5`), 4 `Cần xem` (`g1, g3, h1, h6`), 0 `Loại`**):
  - `g1`: `Cần xem` (`CR=5.8/1.99 ⚠`, `B/R=0.841`, `H264=46/17.4%`, nhãn `—`).
  - `g3`: `Cần xem` (`CR=5.44/1.87 ⚠`, `B/R=0.863`, `H264=32/24.7%`, nhãn `—`).
  - `g4`: `Đạt` (`CR=7.48/2.57`, `B/R=0.866`, `H264=25/30%`, nhãn `—`).
  - `g5`: `Đạt` (`CR=8.59/2.95`, `B/R=0.84`, `H264=35/24.2%`, nhãn `—`).
  - `h1`: `Cần xem` (`CR=10.4/3.57`, `p99.5=235.5`, `B/R=0.809 ⚠`, `H264=28/29.7%`, nhãn **`yên`**).
  - `h5`: `Đạt` (`CR=8.44/2.9`, `B/R=0.84`, `H264=37/21.3%`, nhãn `—`).
  - `h6`: `Cần xem` (`CR=6.52/2.24 ⚠`, `B/R=0.838`, `H264=35/21.3%`, nhãn `—`).

#### 2e. Tự động hoá & CI
- `npm run typecheck`: sạch `0` lỗi.
- `npm run ui:build`: build Vite Studio thành công (`dist-studio/assets/index-Dg1Ze-t8.js`, `2.78s`).
- `npm run qa:ci`: **PASS** (Gate 1 PASS, Gate 2 PASS gồm unit check mới cho TQ15 `resolvePaperBgConfig('ts'/'ts:g5'/'ts:invalid')`, `resolveTsLibrarySheet`, `formatPaperOverrideSuffix`, `formatPaperOverrideLogLine`).

### 3. ĐỀ XUẤT (không làm, mặc định TẮT)

- Mật độ mực theo thớ giấy của tấm; kiểu chữ máy đánh; ánh sáng chuyển động; mép giấy rách; ghi tấm vào Chén để không phụ thuộc hash.

---

## TQ16 — Mực thấm thớ giấy + thử kiểu chữ (cả hai mặc định TẮT)

- **Thay đổi hành vi: Mặc định TẮT** — không đặt `TN_MUC` / `TN_CHU_FONT` và không chọn trong `"Thử nền giấy"` thì hệ thống **bit-exact 100%** (`TN_MUC='off'`, `TN_CHU_FONT='cu'` Noto Serif, không sửa sân khấu, không sửa `TN_CHU`, không thêm trường vào cup JSON, không đổi 7 tấm trong `public/nen-giay/thu-vien/*.png`).

### 1. Tóm tắt triển khai (`TN_MUC` & `TN_CHU_FONT`)

- **(A) Mực thấm thớ giấy (`TN_MUC=off|nhe|vua`, chỉ áp khi nền là `ts*`)**:
  - Mở rộng [nen-chinh-tam.mjs](file:///Volumes/Data/Quotes/scripts/nen-chinh-tam.mjs) thêm `--muc` (tách `chi_tiet` từ `lp σ≈40px` của chính từng tấm, chuẩn hoá `p02..p98`) xuất 7 mặt nạ xám `1080×1920` vào [public/nen-giay/thu-vien/muc/](file:///Volumes/Data/Quotes/public/nen-giay/thu-vien/muc/g5.png).
  - Trong [QuoteVideoComposition.tsx](file:///Volumes/Data/Quotes/src/compositions/QuoteVideoComposition.tsx): gắn SVG `<mask maskType="luminance">` tĩnh chiếu đúng mặt nạ của tấm (cùng `paperFlipX`, `opacity = 0.08` cho `nhe` và `0.15` cho `vua`) lên lớp `<AbsoluteFill style={{ mixBlendMode: 'multiply' }}>` bọc `<AdaptiveTypography />` (kèm làm mềm mép nhẹ qua `inkEdgeTextShadow`), không đụng `MotionStageRouter`, **không thêm `willChange`/GPU layer gây rung**.
- **(B) Thử kiểu chữ (`TN_CHU_FONT=cu|may|dan|sach|bao`)**:
  - Thêm tải lazy `@remotion/google-fonts/*` (subset `vietnamese`, `latin`) trong [AdaptiveTypography.tsx](file:///Volumes/Data/Quotes/src/components/AdaptiveTypography.tsx): `cu` (`Noto Serif`, mặc định), `may` (`IBM Plex Mono`), `dan` (`Roboto Slab`), `sach` (`Literata`), `bao` (`Newsreader`).
  - **Độ đậm**: cả 4 họ mới đều có đủ `'400'` và `'600'` (`700`) giữ đúng cặp `400/600`; riêng **`Roboto Slab` (`dan`) không có biến thể `italic`** nên chỉ tải bản `normal` (tác giả nếu có sẽ hiển thị nét đứng cùng font).
- **UI & Xuất**: mở rộng [paperLibrary.ts](file:///Volumes/Data/Quotes/src/theme/paperLibrary.ts), [videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts), [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts), [PaperTestPanel.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/PaperTestPanel.tsx), [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx) (dùng chung `paperOverride { texture?, light?, tone?, muc?, font? }`, ghi chú `"Mực chỉ áp cho nền thư viện"` nếu chọn mực khi chưa ở `ts*`, hậu tố `-<tam>-<sang>-<mau>[-m<muc>][-f<font>].mp4` & log `[nen-thu]` chỉ gắn thêm khi bật) và cập nhật dòng `19` + `29` + sơ đồ trong [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md).

### 2. Bằng chứng thật (`MinimalQuoteVideo`, Chén 32 & Chén 04)

- **Bit-exact mặc định TẮT (`quote-032`, `f=600`)**: trước (`baseline-before-c32-f600.png`) và sau (`after-default-c32-f600.png`) cùng `sha256 = efb4c4ffef5a6f11e50ebabe7bf7cb146e18fca021e6ac79411b188b1e39d0ec`, **`diffPx = 0`**.
- **Mực thấm thớ giấy (`off / nhe / vua`, cắt phóng 3× vùng chữ `[145..265, 1055..1175]`)**:
  - Tấm `g5`: [muc-g5-che32.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ16-muc-chu/muc-g5-che32.png) (`meanY` vùng mực: `44.03 → 51.65 → 58.11`; mắt thấy thớ giấy thấm rõ trong thân chữ `"Đừng"` ở `vua`, `nhe` viền chữ dịu nhẹ, không đổi màu).
  - Tấm `h1`: [muc-h1-che32.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ16-muc-chu/muc-h1-che32.png) (`meanY` vùng mực: `43.69 → 50.77 → 56.74`).
- **5 kiểu chữ (`cu / may / dan / sach / bao`) trên Chén 32 (POEM) & Chén 04 (PROSE, dòng dài nhất `57` ký tự)**:
  - Ảnh ghép 10 ô: [5-kieu-chu-che32-va-che04.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ16-muc-chu/5-kieu-chu-che32-va-che04.png) · số liệu [verify-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ16-muc-chu/verify-summary.json).
  - Cả **10/10** lượt render hiển thị đủ dấu tiếng Việt và **`0 px` tràn khối `116..848`**:
    - **Chén 32 (`3` câu thơ: `23/34/31` ký tự)**: `cu` (`3` dòng, không ngắt, `maxX=837`), `dan` (`3` dòng, không ngắt, `maxX=824`), `sach` (`3` dòng, không ngắt, `maxX=832`), `bao` (`3` dòng, không ngắt, `maxX=761`); riêng **`may` (`IBM Plex Mono`)** co xuống sàn `38px` và ngắt `+1` dòng nối thụt `1em` ở câu 2 (`"lòng"`, tổng `4` dòng thị giác, `maxX=836`).
    - **Chén 04 (`3` câu văn xuôi: `57/48/46` ký tự)**: `cu`/`dan`/`bao` = `6` dòng (`+3` ngắt, `maxX=799..811`); `may` & `sach` = `7` dòng (`+4` ngắt, `maxX=820` & `842`).
    - Kiểm rộng toàn kho `30` Chén (`quote-001..032`) dưới `may` (`IBM Plex Mono`, fit tối đa `30` ký tự/dòng tại sàn `38px` trên bề rộng chữ `710px`): **`21/30` Chén** có ít nhất 1 dòng `> 30` ký tự cần ngắt dòng (`001, 003, 004, 007, 008, 009, 011, 012, 014, 015, 020, 021, 022, 023, 024, 025, 026, 029, 030, 031, 032`).
- **Đo rung chữ 3 giây (`180` khung `f=420..599` @ `60fps`, `concurrency=4`, ngưỡng TF4c `σ ≤ 0.02px`)**:
  - `ts:g5` + `muc='nhe'`: `L1` **`σ = 0.003px`**, `span = 0.0091px` (**Đạt**).
  - `ts:g5` + `font='may'`: `L1` **`σ = 0.0003px`**, `span = 0.0011px` (**Đạt**).
- **Render video MP4 thật + nén kiểu TikTok `~2.5 Mbps` (Chén 32, `ts:g5`, `muc=vua`, `font=may`, `12.5s / 750f`)**:
  - Xuất `base` CRF 19: `che32-ts-g5-mvua-fmay-base.mp4` (`6.70 MB`, `4495.5 kbps`).
  - Nén TikTok `-b:v 2500k`: `che32-ts-g5-mvua-fmay-tiktok2500k.mp4` (`3.87 MB`, `2600 kbps`), khung giữa pivot (`f=477`, `7.95s`) tại [che32-tiktok2500k-pivot.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ16-muc-chu/che32-tiktok2500k-pivot.png) — chữ máy chữ thấm thớ sạch nét, không bệt viền.
- **Tự động hoá & CI**: `npm run typecheck` (`0` lỗi), `npm run ui:build` (`2.91s`, 4 font tách chunk lazy riêng), `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`43/43` unit checks** gồm unit check mới TQ16 cho `normalizePaperInk`, `normalizeQuoteFont`, `resolvePaperBgConfig`, hậu tố & log).

### 3. ĐỀ XUẤT (không làm, mặc định TẮT)

- Chọn mực/chữ theo từng tấm tự động; font của header riêng; mực lem theo chuyển động; chữ đậm hơn khi nền sáng; ghi tấm/mực/chữ vào Chén để không phụ thuộc hash.

---

## TQ17 — Font `Be Vietnam Pro` (`bvp`) + Công tắc **Giữ cỡ chữ** (`TN_CHU_CO=giu`) + Đo cỡ chữ thực tế toàn Tủ Chén

- **Thay đổi hành vi: Mặc định TẮT** (cả `TN_CHU_FONT` mặc định `cu` = `Noto Serif` và `TN_CHU_CO` mặc định `co` = co vừa khung; khi tắt hoàn toàn **bit-exact** như trước TQ17).

### 1. Đã làm gì

- **Thêm họ chữ `bvp` ("Be Vietnam Pro (sans tròn)") vào `TN_CHU_FONT` (nối dài TQ16)**:
  - Mở rộng [paperLibrary.ts](file:///Volumes/Data/Quotes/src/theme/paperLibrary.ts) thêm `bvp` (`QUOTE_FONT_VALUES` / `QUOTE_FONT_META` / `normalizeQuoteFont`, giá trị lạ rơi về `'cu'`).
  - Trong [AdaptiveTypography.tsx](file:///Volumes/Data/Quotes/src/components/AdaptiveTypography.tsx): `loadExtraQuoteFont('bvp')` tải lazy `@remotion/google-fonts/BeVietnamPro` subset `vietnamese`, `latin` với `normal` (`400/500/600/700`) và **nghiêng thật (`italic` `400/500/600`)**, giữ cặp đậm `400` thân / `600` chữ đỏ, khung chữ `X=[116..848]`, sàn `38px` (khi tắt `giu`), nhịp đọc, sân khấu và lớp nền/`TN_MUC`.
- **Thêm công tắc "Giữ cỡ chữ" — `TN_CHU_CO=co|giu` (mặc định `co`, áp dụng cho mọi font)**:
  - Mở rộng [paperLibrary.ts](file:///Volumes/Data/Quotes/src/theme/paperLibrary.ts) (`QUOTE_SIZE_MODE_VALUES`, `normalizeQuoteSizeMode`), [videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts) (`quoteSizeMode?`), và `computeQuoteTypographyLayout({ ..., keepFontSize })` trong [AdaptiveTypography.tsx](file:///Volumes/Data/Quotes/src/components/AdaptiveTypography.tsx).
  - Khi `keepFontSize = true`: giữ đúng `requestedFontSize = Math.round(42 × clamp(fontSizeScale ?? 1, 0.88, 1.15))`, bỏ vòng co thơ về sàn `38px` và bỏ Tầng B (giảm cỡ chữ theo trần đáy), **vẫn giữ Tầng A** (co nhẹ khoảng thưa dọc `rowGap`/`sealMarginTop`/`lineHeight`) và tự xuống dòng bình thường (câu thơ tràn giữ thụt dòng nối `1em`). Nếu vượt trần đáy `y=1538` (`overflowBottomPx > 0`), **không tự co / không chặn xuất** — chỉ ghi cảnh báo `[chu-co-giu]` ở log server và hiện thẻ nhắc vàng ở Studio UI.
- **Studio UI & API Render (`PaperTestPanel` + `renderQueueService`)**:
  - Mở rộng [PaperTestPanel.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/PaperTestPanel.tsx) và [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx): thêm nút **"Be Vietnam Pro (sans tròn)"** trong hàng `Kiểu chữ`, hàng `Cỡ chữ` với nút bật/tắt **"Giữ cỡ chữ (không co)"**, dòng nhắc vàng `"Chén này vượt vùng an toàn X px, cỡ chữ đang giữ"` khi tràn đáy, xem trước và xoá sạch ở `"Về như hiện tại"`.
  - Mở rộng [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts): đọc `TN_CHU_CO`, `paperOverride.co`, nối hậu tố `-fbvp` / `-cgiu` & dòng log `[nen-thu]` (`font=bvp`, `co=giu`) **chỉ khi bật**, và cập nhật dòng `19` & `29` trong [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md).

### 2. Trả lời câu hỏi chủ kênh: Cỡ chữ yêu cầu vs thực tế (đo trong Chromium thật)

- **Khi `TN_CHU_CO` TẮT (mặc định `co`)**, cỡ chữ `42px` (hoặc `Math.round(42 × fontSizeScale)`) **CHỈ LÀ CỠ KHỞI ĐIỂM**, không phải cỡ cố định: nếu một dòng thơ dài tràn bề rộng chữ `704px` hoặc cả khối cao hơn trần đáy `maxAllowedHeight`, engine tự co `1px/bước` xuống tối đa tới sàn **`38px`** (chi tiết từng Chén xem [bang-co-chu.md](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ17-bvp/bang-co-chu.md) và [bang-co-chu.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ17-bvp/bang-co-chu.json)).
- **Thống kê trên 30 Chén chính (`quote-001..032`) và toàn bộ 32 Chén trong `data/cups/` (`quote-001..034`)**:
  - **Số Chén bị co dưới `cu` (`Noto Serif`)**: **`12/30`** ở dải `quote-001..032` (`quote-007, 008, 009, 012, 015, 021, 022, 023, 024, 025, 029, 030`), cộng thêm `quote-034` thành **`13/32`** tổng kho.
  - **Số Chén bị co dưới `bvp` (`Be Vietnam Pro`)**: **`14/30`** ở dải `quote-001..032` (`quote-007, 008, 009, 012, 015, 021, 022, 023, 024, 026, 029, 030, 031, 032`), cộng thêm `quote-034` thành **`15/32`** tổng kho.
  - **Khác biệt `bvp` so với `cu`**: **`0/30` Chén** (`0/32` toàn kho) bị `bvp` co nhiều hơn `cu` từ `>= 2px` (**< 5 Chén — an toàn**; mức lệch tối đa chỉ `1px`: `quote-021, 026, 029, 031, 032` nhỏ hơn `1px`, trong khi `quote-025, 030` ở `bvp` lại lớn hơn `1px`).
  - **Top 3 Chén bị co nhiều nhất**: `quote-008` (`req=44px` → `38px`, `-6px`), `quote-007` (`req=42px` → `38px`, `-4px`), `quote-009` (`req=42px` → `38px`, `-4px`) — ngang hạng `42 → 38px` còn `022, 023, 034` và `021` ở `bvp`.
  - **Khi bật `TN_CHU_CO=giu`**: toàn bộ `32/32` Chén giữ đúng cỡ yêu cầu (`39..44px`), **`0` Chén vượt trần đáy `y=1538`** (`overflowBottomPx = 0`).

### 3. Bằng chứng thực tế (`qa-artifacts-ci/TQ17-bvp/`)

- **Bit-exact mặc định TẮT (`quote-032`, `f=600`)**: `baseline-before-c32-f600.png` và `baseline-after-c32-f600.png` cùng `sha256 = a2a10ca88a0077e9b15c205d80d985db274d94d589278311863a8a26e94f971a`, **`diffPx = 0`**.
- **So sánh `cu` vs `bvp` trên `ts:g5`**: [so-sanh-cu-vs-bvp-g5.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ17-bvp/so-sanh-cu-vs-bvp-g5.png) (Chén `32` `42px → 41px`, Chén `04` văn xuôi dài nhất giữ `44px`, Chén `07` thơ dài đều `38px` — đủ dấu tiếng Việt, `italic` thật, không sứt nét).
- **So sánh `co` mặc định vs `giu` không co (3 Chén co nhiều nhất)**: [so-sanh-giu-vs-co-3-chen.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ17-bvp/so-sanh-giu-vs-co-3-chen.png) (`quote-008` `38 → 44px`, `quote-007` `38 → 42px`, `quote-009` `38 → 42px` — câu dài xuống dòng gọn, thụt lề `1em`, không đè chữ/cạnh).
- **Đo rung chữ 3 giây (`180` khung `f=520..699` @ `60fps`, ngưỡng `<= 0.02px`)**: `bvp` trên `ts:g5` Chén `32` đạt `L1` **`σ_y = 0.000066 px`** (đạt tuyệt đối).
- **Xuất MP4 thật Chén 32 (`ts:g5`, `bvp`, hồ sơ `base` + nén TikTok `~2.5 Mbps`)**:
  - Gốc `base`: [che32-ts-g5-fbvp.mp4](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ17-bvp/che32-ts-g5-fbvp.mp4) (`7.71 MB`, `4934.9 kbps`, `H.264 High L4.2`, `1080×1920`, `60fps`).
  - Nén TikTok `-b:v 2500k`: [che32-ts-g5-fbvp-tiktok2500k.mp4](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ17-bvp/che32-ts-g5-fbvp-tiktok2500k.mp4) (`3.89 MB`, `2487.0 kbps`), ảnh trích tại `pivotFrame` ở [che32-ts-g5-fbvp-tiktok2500k-pivot.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ17-bvp/che32-ts-g5-fbvp-tiktok2500k-pivot.png).
- **Kiểm tra tự động**: `npm run typecheck` (`0` lỗi), `npm run ui:build` (`3.13s`), `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`43/43` unit checks** gồm unit check `TQ16+TQ17`).

### 4. ĐỀ XUẤT (không làm, mặc định TẮT)

- Mở thêm ngưỡng cảnh báo vàng ngay ở `85%` chiều cao vùng chữ cho câu thơ nhiều dòng; hoặc thêm preset cỡ chữ nhỏ hơn (`36px`) dành riêng cho nền `may` nếu muốn giữ 1 dòng không ngắt.

---

## TQ18 — Nét mực "như viết/in thật" (`TN_MUC=mep`): đổi hình dạng mép, KHÔNG làm nhạt

- **Thay đổi hành vi: Mặc định TẮT** (`TN_MUC=off` giữ bit-exact như trước; `nhe`/`vua` của TQ16 giữ bit-exact không đổi; chỉ `mep` bật bộ lọc mép mực khi nền là `ts*`).

### 1. Đã làm gì

- **Mở rộng `TN_MUC` thêm giá trị `mep` ("Mép mực") trên hạ tầng mặt nạ TQ16**:
  - [paperLibrary.ts](file:///Volumes/Data/Quotes/src/theme/paperLibrary.ts) (`PAPER_INK_VALUES` / `PAPER_INK_META` / `normalizePaperInk`, giá trị lạ rơi về `'off'`), [videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts), [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts) (chú thích; hậu tố `-mmep` và log `[nen-thu]` `muc=mep` tái dùng sẵn), [PaperTestPanel.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/PaperTestPanel.tsx) (4 nút hàng `Mực`: `Tắt | Nhẹ | Vừa | Mép mực`).
  - Trong [AdaptiveTypography.tsx](file:///Volumes/Data/Quotes/src/components/AdaptiveTypography.tsx): riêng chế độ `mep` dùng màu mực thân nâu đen ấm `#211912` (thay `#1E1B18` trên `MINIMAL_LIGHT`), bỏ `inkEdgeTextShadow` để giữ cạnh vector sắc trước khi qua bộ lọc mép. **Header `"TRÀ NGUỘI"` vẫn nằm trên `MinimalistBackground` như cũ (không áp bộ lọc mép)**; bộ lọc chỉ bọc `<AdaptiveTypography />` (gồm quote, tác giả và dấu triện `• TRÀ NGUỘI`).
  - Trong [QuoteVideoComposition.tsx](file:///Volumes/Data/Quotes/src/compositions/QuoteVideoComposition.tsx): nhánh `tsResolved && activePaperInk === 'mep'` dựng SVG `<filter>` tĩnh dùng chính ảnh thớ `public/nen-giay/thu-vien/muc/<sheetId>.png` (cùng `paperFlipX`, **không `willChange`/không nhấp nháy**):
    1. `feDisplacementMap` (`scale=1.2`, kênh X = thớ gốc, kênh Y = thớ dịch `dx=3, dy=5`) làm sần bờ nét tối đa `±0.6px` theo sợi giấy.
    2. `poolRGB` (`1 -> 0.72` ở rãnh thớ tối) làm đậm không đều trong lòng nét mà không bạc viền.
    3. `pinholeMask` (`fiber <= 0.05` hạ nhẹ alpha tại đỉnh sợi giấy sáng) tạo lỗ li ti `~1.4–3.6%` diện tích lõi nét, phần lõi còn lại giữ `alpha = 1`.
  - Đồng bộ [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md) (dòng `30` sơ đồ & dòng `29`) và thêm unit test `mep` vào [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ18-mep/`, Chén 32 `f=600`)

- **Bit-exact mặc định & `nhe`/`vua` (`quote-032`, `f=600`)**:
  - Mặc định TẮT (`off`): `sha256 = a2a10ca88a0077e9b15c205d80d985db274d94d589278311863a8a26e94f971a`, **`diffPx = 0`**.
  - `TN_MUC=nhe` (`ts:g5`): `sha256 = 057199c7df07d9d8e7b4c922ce34c0ec6be60dc58684a579b17233e5c60aa6b3`, **`diffPx = 0`**.
  - `TN_MUC=vua` (`ts:g5`): `sha256 = 7413532a0ca142a2d5491b93534fdccbfddd046bddb1533714a8c69ab224dbbe`, **`diffPx = 0`**.
- **Đo độ đậm lõi nét (lõi thân chữ co 1px vào trong tránh viền AA) & Ảnh phóng 3× 4 ô**:
  - Ảnh quyết định trên `g5`: [so-sanh-3x-g5.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ18-mep/so-sanh-3x-g5.png) · trên `h1`: [so-sanh-3x-h1.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ18-mep/so-sanh-3x-h1.png).

| Tấm | `(b) off` lõi (`mean` / `med` `Y`) | `(c) vua` TQ16 (`mean` / `med` `Y`) | `(d) mep` TQ18 (`mean` / `med` `Y`) | Chênh `mep - off` (`mean` / `med`) | Tỷ lệ lỗ li ti |
|---|---:|---:|---:|---:|---:|
| **`g5`** | `24.56` / `24.70` | `40.73` / `40.77` | `27.23` / `23.34` (`RGB 34.9, 25.9, 17.7`) | **`+2.67`** / **`-1.36`** (≤ 3) | `3.64%` |
| **`h1`** | `24.14` / `24.42` | `39.41` / `39.77` | `23.97` / `23.12` (`RGB 31.4, 22.7, 14.9`) | **`-0.17`** / **`-1.30`** (≤ 3) | `1.42%` |

- **Đo rung chữ L1 3 giây (`180` khung `f=520..699` @ `60fps`)** ở Chén `32` `ts:g5` + `mep`: **`σ_y = 0.000243 px`** (`≤ 0.02 px`, không nhấp nháy).
- **MP4 Chén 32 (`ts:g5`, `mep`, `base` CRF 19 + nén TikTok `~2.5 Mbps`)**:
  - Gốc `base`: [che32-ts-g5-mmep.mp4](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ18-mep/che32-ts-g5-mmep.mp4) (`7.72 MB`, `4943.1 kbps`).
  - Nén TikTok `-b:v 2500k`: [che32-ts-g5-mmep-tiktok2500k.mp4](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ18-mep/che32-ts-g5-mmep-tiktok2500k.mp4) (`3.88 MB`, `2485.8 kbps`), khung giữa pivot [che32-ts-g5-mmep-tiktok2500k-pivot.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ18-mep/che32-ts-g5-mmep-tiktok2500k-pivot.png) — dấu thanh và chấm rõ nét, không vỡ khi xem ở 38–42px.
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build` (`2.51s`), `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS `43/43` unit checks gồm test mới `TN_MUC=mep`).

### 3. ĐỀ XUẤT (không làm, mặc định TẮT)

- Mực đọng ở đầu/cuối nét; nét hơi nghiêng ngẫu nhiên từng chữ (cảm giác viết tay); phông viết tay thật; mép mực lem theo chuyển động.

---

## TQ21 — Đưa thư viện nền giấy `ts` (7 tấm xoay vòng) làm mặc định cho `MINIMAL_LIGHT`

- **Thay đổi hành vi: ĐỔI mặc định** — khi `TN_NEN` không truyền tay và theme là `MINIMAL_LIGHT` (hoặc rỗng), nền mặc định chuyển từ `p5` sang **`ts`** (xoay vòng 7 tấm thư viện `public/nen-giay/thu-vien/<id>.png` theo `index = (hashPaperSeed(jobId) >>> 9) % 7` + `paperFlipX`, `paperLight='off'`, `paperTone='xam'`).
- **Ngoại lệ giữ cũ (bit-exact)**:
  - **7 Chén cũ đã đăng (`quote-001..007`)** tiếp tục giữ mặc định `p5` bit-exact khi không truyền biến môi trường. Các Chén khác khi xuất lại không gắn cờ sẽ chuyển sang `ts`.
  - **`MINIMAL_DARK` và `WARM_NOIR`** giữ nguyên nền cũ bit-exact (không áp nền giấy nếu không ép `TN_NEN=giay`).
  - **Quay lại tức thì (rollback)**: truyền `TN_NEN_TAM=p5` (hoặc `p1`/`min`) để xuất về giấy cũ bit-exact, hoặc `TN_NEN=cu` để xuất về gradient/hạt cũ bit-exact.
  - Các thử nghiệm **mực (`TN_MUC`)**, **kiểu chữ (`TN_CHU_FONT`)** và **giữ cỡ chữ (`TN_CHU_CO`)** giữ nguyên mặc định **TẮT** (`off` / `cu` / `co`).

### 1. Đã làm gì

- **Cơ chế mặc định server & ghi vết `metadata.json`**:
  - [paperLibrary.ts](file:///Volumes/Data/Quotes/src/theme/paperLibrary.ts): mở rộng `normalizePaperTexture(raw, fallback = 'p5')` để caller truyền fallback `'ts'` cho nhánh `MINIMAL_LIGHT` không thuộc nhóm di sản.
  - [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts):
    - `resolvePaperBgConfig` & `resolvePaperBgWithOverride`: kiểm tra `isLegacyPublishedCupId(cupId)`. Nếu `TN_NEN` để trống và `MINIMAL_LIGHT`, chọn `paperTexture = 'ts'` khi `!isLegacyPublishedCupId(cupId)` (giữ `'p5'` cho `quote-001..007` và khi bật `TN_NEN=giay` trên nền tối).
    - Khi render thực tế trong `processRenderQueue` và `renderCupWithProfileToFile`, giải `resolvePaperLibrarySelection(paperTexture, id)` và ghi trực tiếp vào `metadata.json` (`paperTexture: "ts:<id>"`, `paperLibrarySheet: "<id>"`, `paperFlipX: boolean`) kèm log `[nen-ts] <id> → ts:<id> (flipX=...)`.
- **Studio UI ("Thử nền giấy" & Preview)**:
  - [PaperTestPanel.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/PaperTestPanel.tsx): `DEFAULT_PAPER_TEST.texture = 'ts'`, cập nhật nhãn/nút hàng `Giấy` thành `Như hiện tại | Nền cũ (p5) | Mịn`, bổ sung huy hiệu `Mặc định thư viện` (`paper-test-default-ts-badge`) hiển thị đúng tấm `ts:<id>` + tên + trạng thái lật thực tế của Chén đang xem (hoặc `Nền cũ (p5) · Chén cũ giữ mặc định` cho `quote-001..007`), đồng bộ `formatPaperTestBadge`.
  - [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx): khi `Thử nền giấy` ở mặc định, preview tự truyền `paperMode: 'giay', paperTexture: 'ts'` cho Chén `MINIMAL_LIGHT` hợp lệ (và `paperTexture: 'p5'` cho `quote-001..007`).
- **Tài liệu & kiểm thử tự động**:
  - Cập nhật dòng `#29` của [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md) (ghi rõ `ĐỔI mặc định`, nhóm ngoại lệ `quote-001..007`, các Chén khác xuất lại theo `ts`, lệnh quay lại `TN_NEN_TAM=p5`, và ghi chú treo dung lượng `ts` ≈ `+40%` chạm trần `max 5M` / `TQ19` tạm bỏ qua).
  - Cập nhật unit test `4h` (`TQ6+TQ21`) trong [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs) và viết script xác minh [tq21-verify.mjs](file:///Volumes/Data/Quotes/scripts/tq21-verify.mjs).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ21-ts-default/`)

- **Bit-exact 5 trường hợp quay lại & giữ cũ (`f=600`, `2,073,600 px`)** — dữ liệu trong [tq21-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ21-ts-default/tq21-summary.json):

| Trường hợp kiểm tra | `sha256` trước = `sha256` sau | `diffPx` |
|---|---|---:|
| `TN_NEN_TAM=p5` (Chén `32`) | `d6d0d0dbcee1735828ada511f42f62e5560c103041c731028836dbd817985491` | **`0`** |
| `TN_NEN=cu` (Chén `32`) | `293b69e532f305782e2f1f9b41a49f141edcffb64a5fa5a63ce3f9375af4fb16` | **`0`** |
| Chén cũ `quote-001` (mặc định không cờ) | `10414d049fbc5734b489800692a379749e1e90ab619f05405b1b2b6119a0c8df` | **`0`** |
| `WARM_NOIR` `quote-008` (mặc định không cờ) | `4c429c652dc3530ffe06014ddab1975d9b94eeb6deb9ca2e1f31dc53a143f85f` | **`0`** |
| `MINIMAL_DARK` `quote-011` (mặc định không cờ) | `ca645468c88a04e801d1fd65a189148f919e4eab673715ad320b2ff3c716b1c5` | **`0`** |

- **Xuất thật mặc định Chén `32` (`MINIMAL_LIGHT`, không env)**:
  - Khung mặc định mới [after-c32-default-ts-f600.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ21-ts-default/after-c32-default-ts-f600.png) dùng tấm **`ts:h1`** (`flipX=true`); MP4 xuất ra `6,953,184 bytes` (`~6.63 MiB`, `base`).
  - [c32-default-metadata.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ21-ts-default/c32-default-metadata.json) ghi rõ `"paperTexture": "ts:h1"`, `"paperLibrarySheet": "h1"`, `"paperFlipX": true`.
- **Lưới 12 Chén liên tiếp mặc định mới (`quote-021..032`)**: [12-chen-mac-dinh-ts.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ21-ts-default/12-chen-mac-dinh-ts.png)
  - Phân bố tấm: `021: h1(lật)`, `022: g3`, `023: h5(lật)`, `024: h6`, `025: h1(lật)`, `026: g3`, `027: h5(lật)`, `028: g1`, `029: h1(lật)`, `030: g5(lật)`, `031: g4`, `032: h1(lật)` — **`7/7` tấm thư viện đều xuất hiện** (`missingSheets = []`; giữ nguyên công thức hash theo yêu cầu nên `h1` lặp 4 lần trên dải ID `021..032`).
- **Ảnh chụp Studio UI ("Thử nền giấy" ở mặc định mới)**: [studio-paper-test-panel.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ21-ts-default/studio-paper-test-panel.png) — hiện huy hiệu `Mặc định thư viện: H1 góc chạm · lật` (`ts:h1`), nút `"Như hiện tại"` đang bật, nút `"Nền cũ (p5)"` đặt ngay cạnh để quay lại từng Chén.
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build` (`3.16s`), `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS `43/43` unit checks gồm test `TQ6+TQ21`).

### 3. ĐỀ XUẤT (không làm, mặc định TẮT)

- Trong 12 Chén `021..032`, hash `(hashPaperSeed >>> 9) % 7` tạo bước nhảy khiến `h1` lặp 4 lần (`021, 025, 029, 032`): nếu muốn tránh lặp trên ID liên tiếp ở đợt nâng cấp sau, có thể trộn thêm hàm băm (Murmur/FNV avalanche) sau bước tách bit — hiện giữ nguyên theo ràng buộc TQ21.

---

## TQ22 — Kho cảnh: "Lưu trữ" thay vì xoá (tách cảnh không dùng ra khỏi gói render)

- **Thay đổi hành vi**:
  - Tạo kho lưu trữ riêng `data/stage-scripts-archive.json` (cùng cấu trúc `{ [sceneId]: StageScript }`), tách biệt hoàn toàn khỏi [stageScriptRegistry.ts](file:///Volumes/Data/Quotes/src/stage/stageScriptRegistry.ts) và gói Remotion / Studio UI runtime — **kho chính (`data/stage-scripts.json`) chỉ còn chứa cảnh đang dùng + cảnh giữ lại; engine không còn thấy cảnh đã lưu trữ**.
  - Nếu Chén tham chiếu một cảnh đang nằm trong Lưu trữ, Studio UI hiện cảnh báo rõ `"Cảnh X nằm trong Lưu trữ"` kèm nút **"Khôi phục"**, vô hiệu hóa nút xuất trên preview, và [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts) chặn render bằng thông báo rõ ràng (KHÔNG render im lặng ra cảnh trống).
- **Trạng thái dữ liệu & git**: Đã chạy `npx tsx scripts/kho-canh-luu-tru.mjs --cu-co-ban-moi --apply` **MỘT lần** trên đĩa để thu thập bằng chứng; **KHÔNG commit `data/**`** (để Điều phối xem diff dữ liệu riêng).

### 1. Đã làm gì

- **Kho lưu trữ, ghi nguyên tử & chốt chặn tham chiếu ([sceneManagerService.ts](file:///Volumes/Data/Quotes/server/sceneManagerService.ts), [index.ts](file:///Volumes/Data/Quotes/server/index.ts), [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts))**:
  - `writeJsonFileAtomic()` ghi ra file tạm `.tmp.<pid>.<ts>.<rand>` rồi `fs.renameSync()` để tránh hỏng JSON nếu ngắt giữa chừng; giữ nguyên văn từng entry (`loadRawStageScriptsFile` / `saveRawStageScriptsFileAtomic`), đồng bộ `data/vault-meta.json` và lọc entry `SCRIPT_*` mồ côi trong `loadVaultMeta()`.
  - `findSceneReferences()` quét chính xác theo ranh giới từ `(?<![A-Za-z0-9_])id(?![A-Za-z0-9_])` (không khớp nhầm `SCRIPT_FOO` vào `SCRIPT_FOO_V2`) trên `data/cups/*.json` (bao gồm `scriptGoc`/`goiChenGoc`), `docs/goi-mau/*.json`, `.agents/skills/**`, `scripts/qa-gates-ci.mjs` và các script khác trong `scripts/`.
  - `archiveStageScript` (ghi archive trước rồi mới rút khỏi kho chính) và `restoreStageScript` (ghi kho chính trước rồi mới rút khỏi archive), phục vụ qua `GET /api/vault`, `POST /api/stage-scripts/:sceneId/archive`, `POST /api/stage-scripts/:sceneId/restore`.
  - `prepareCupPropsForRender` / `hydrateFreshStageScriptForRender` chặn render nếu `sceneId` đang nằm ở archive.
- **Studio UI ([VaultExplorerModal.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/VaultExplorerModal.tsx), [StoryDirectorDesk.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/StoryDirectorDesk.tsx), [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx), [App.tsx](file:///Volumes/Data/Quotes/studio-ui/src/App.tsx), [api.ts](file:///Volumes/Data/Quotes/studio-ui/src/api.ts), [types.ts](file:///Volumes/Data/Quotes/studio-ui/src/types.ts))**:
  - Mở rộng `VaultExplorerModal` với 2 tab `"Kho chính"` / `"Lưu trữ"`, nút **"Lưu trữ"** (chỉ hiện cho `origin === 'script'` chưa ai tham chiếu) và **"Khôi phục"**.
  - `StoryDirectorDesk` và `LivePhonePreview` hiện cảnh báo `"Cảnh X nằm trong Lưu trữ"` kèm nút **"Khôi phục"** và khoá nút xuất khi cảnh đang nằm ở Lưu trữ.
- **Script dọn & sinh tờ thumbnail ([kho-canh-luu-tru.mjs](file:///Volumes/Data/Quotes/scripts/kho-canh-luu-tru.mjs))**:
  - Hỗ trợ `--dry-run` (mặc định), `--apply`, `--cu-co-ban-moi` (xuất [danh-sach-cu.md](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ22-kho-canh/danh-sach-cu.md)), `--id <a,b,c>`, `--file <txt>`, và `--thumbnails` (dựng 1 khung tại pivot bằng `@resvg/resvg-js`, không dùng Remotion, ~30 ô/tờ).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ22-kho-canh/`)

- **Trước / Sau `--cu-co-ban-moi --apply`** ([tq22-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ22-kho-canh/tq22-summary.json) & [danh-sach-cu.md](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ22-kho-canh/danh-sach-cu.md)):
  - Trước: `193` cảnh trong `data/stage-scripts.json` (`1,476,370 bytes`).
  - Sau: kho chính **`170`** cảnh (`1,293,797 bytes`, giảm `182,573 bytes`) + kho lưu trữ **`23`** cảnh (`182,576 bytes`) = **`193`** cảnh (không mất cảnh nào; `sha256` từng cảnh trùng bản gốc **`193/193`**).
  - *Giải thích số lượng (`23` so với dự kiến `22`)*: khi rà chính xác ranh giới từ, `SCRIPT_MAI_NHO_CHOI_DO_MAY_MUA` (V1) không bị `data/cups/quote-034.json` (dùng `_V2`) khớp nhầm theo tiền tố nên đủ điều kiện lưu trữ; còn 2 bản cũ đang được tham chiếu bị chốt chặn giữ lại là `SCRIPT_BIEN_BAN_HOP_HOA_TO_BUN_NONG` (`scripts/stage-audit.mjs`) và `SCRIPT_C22_PHO_MA_HIEN_CONG_DEN_LONG_V2` (`data/cups/quote-022.json`).
  - Bundle Studio UI (`npm run ui:build`): giảm từ `2,222.25 kB` xuống `2,130.70 kB` (không import `stage-scripts-archive.json`).
- **35 cảnh đang được Chén tham chiếu**: **`35/35 OK`** (quét `36` file Chén, tất cả vẫn phân giải đầy đủ sau `--apply`).
- **Round trip (`SCRIPT_RUOU_MAY_DUYEN_DAU`)**: lưu trữ → xác minh `prepareCupPropsForRender` chặn render (`"Cảnh \"SCRIPT_RUOU_MAY_DUYEN_DAU\" đang nằm trong Lưu trữ..."`) → khôi phục → `sha256` trước = sau = `82e9ef3ce7f0e8b8c8938244a37338dd9247c7ac361157090a167fb47a55caea`.
- **Chốt chặn tham chiếu**:
  - Thử lưu trữ `SCRIPT_GOC_SAN_THU_BAY_HOA_NO_V4` → bị từ chối: `Không thể lưu trữ cảnh "SCRIPT_GOC_SAN_THU_BAY_HOA_NO_V4" vì đang được tham chiếu bởi: data/cups/quote-035.json`.
  - Thử lưu trữ `SCRIPT_C19_NET_DAT_NAY_MAM` → bị từ chối: `Không thể lưu trữ cảnh "SCRIPT_C19_NET_DAT_NAY_MAM" vì đang được tham chiếu bởi: .agents/skills/dao-dien-tra-nguoi/references/c19.json, scripts/gen-stage-skill.mjs, scripts/stage-preview.mjs`.
- **Bit-exact & `check-goi`**:
  - Chén `19` (`tu_do`, `f=600`): `sha256 = dcacfb24e5941de6730592b4b665a0ecb182b752a0d4e895bafbd7463e794a00`, **`diffPx = 0 / 2,073,600`**.
  - Chén `32` (`f=600`): `sha256 = facc39228ee82cc4e6ed016143c97348195df57d9a58d10a4423d890c28fa3d6`, **`diffPx = 0 / 2,073,600`**.
  - `check-goi`: `docs/goi-mau/q001.json` → **✅ OK** (`14.5s · 870f · AUTO_SEED`); `data/stage-scripts.json SCRIPT_C19_NET_DAT_NAY_MAM` → **✅ QUA** (`0 lỗi chặn cứng, 1 cảnh báo vàng`).
- **5 tờ thumbnail (`132` cảnh chưa tham chiếu còn lại trong kho chính, `0` lỗi dựng)** — [loi-dung-anh.md](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ22-kho-canh/loi-dung-anh.md):
  - [to-1.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ22-kho-canh/to-1.png) (`30` ô) · [to-2.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ22-kho-canh/to-2.png) (`30` ô) · [to-3.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ22-kho-canh/to-3.png) (`30` ô) · [to-4.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ22-kho-canh/to-4.png) (`30` ô) · [to-5.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ22-kho-canh/to-5.png) (`12` ô).
- **Kiểm tra tự động (sau `--apply`)**: `npm run typecheck`, `npm run ui:build` (`3.05s`), `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`44/44`** unit checks gồm unit test TQ22 mới `4h4` trong [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs)).

### 3. ĐỀ XUẤT (không làm, mặc định TẮT)

- Nhãn `"gợi ý lưu trữ"` cho bản `_Vn` cũ khi Chén đã chuyển sang bản mới; khi Gemini sửa cảnh thì ghi đè cùng ID thay vì tạo `_Vn+1`; tên hiển thị tiếng Việt cho cảnh.

---

## TQ23 — Lưu trữ đợt hai: mọi cảnh chưa Chén nào dùng

- **Thay đổi hành vi**: Không (chỉ dữ liệu; không thêm cơ chế mới và không sửa code engine).
- **Trạng thái dữ liệu & git**: Đã sao lưu bản trước vào `qa-artifacts-ci/TQ23-luu-tru-2/truoc/`, chạy `npx tsx scripts/kho-canh-luu-tru.mjs --file qa-artifacts-ci/TQ23-luu-tru-2/danh-sach.txt --apply` **MỘT lần** trên đĩa; **KHÔNG `git add data/` / KHÔNG commit `data/**`** (chỉ commit `tasks/REPORT-TF.md`).

### 1. Đã làm gì

- Lọc toàn bộ cảnh trong `data/stage-scripts.json` có `findReferencesForScenes` trả về rỗng (`0` tham chiếu từ `data/cups/*.json`, `docs/goi-mau/*.json`, `.agents/skills/**`, `scripts/qa-gates-ci.mjs`, `scripts/*`), ghi [danh-sach.txt](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ23-luu-tru-2/danh-sach.txt) gồm đúng **`132`** `sceneId`.
- Sao lưu `data/stage-scripts.json` (`170` cảnh) và `data/stage-scripts-archive.json` (`23` cảnh) vào `qa-artifacts-ci/TQ23-luu-tru-2/truoc/`, chạy `--dry-run` (132/132 đủ điều kiện, 0 từ chối) rồi `--apply` một lần.

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ23-luu-tru-2/`)

- **Trước / Sau đợt hai** ([tq23-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ23-luu-tru-2/tq23-summary.json)):
  - **Trước TQ23**: kho chính `170` cảnh (`1,293,797 bytes`), kho lưu trữ `23` cảnh (`182,576 bytes`), tổng `193` cảnh.
  - **Sau TQ23**: kho chính **`38`** cảnh (`313,937 bytes`, gồm `33` cảnh `SCRIPT_*` được `data/cups/*.json` dùng + `5` cảnh tham chiếu bởi script/skill), kho lưu trữ **`155`** cảnh (`1,162,436 bytes`), tổng = **`193`** cảnh (không mất cảnh nào).
  - **Toàn vẹn nội dung**: `sha256` của toàn bộ **`132/132`** cảnh vừa chuyển khớp `truoc/stage-scripts.json`, và **`193/193`** cảnh khớp bản gốc `TQ22/before-snapshot.json`.
- **Phân giải cảnh của Chén**: **`35/35 OK`** (`36` file trong `data/cups/*.json` được quét, toàn bộ `35` cảnh duy nhất đều phân giải được).
- **Bit-exact sau TQ23**:
  - Chén `19` (`tu_do`, `f=600`): [after-c19-f600.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ23-luu-tru-2/after-c19-f600.png), `sha256 = dcacfb24e5941de6730592b4b665a0ecb182b752a0d4e895bafbd7463e794a00`, **`diffPx = 0 / 2,073,600`**.
  - Chén `32` (`f=600`): [after-c32-f600.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ23-luu-tru-2/after-c32-f600.png), `sha256 = facc39228ee82cc4e6ed016143c97348195df57d9a58d10a4423d890c28fa3d6`, **`diffPx = 0 / 2,073,600`**.
- **Kiểm tra tự động**: `npm run typecheck` và `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`44/44`** unit checks).

---

## TQ24 — Mang lại "chọn file nhạc nền" (tuỳ chọn, mặc định TẮT)

- **Thay đổi hành vi: Mặc định TẮT (tuỳ chọn mới)** — mở rộng đối tượng `bgm` hiện có với `trackFile?`, `trackStartSec?` (`0`), `trackGainDb?` (`-18`), `trackMode?` (`MIX | ONLY`). Khi không chọn nhạc (`trackFile` trống/không đặt), video khung hình và audio giữ **bit-exact** 100% như trước (bản sạch TikTok không đổi).

### 1. Đã làm gì

- **Thư mục nhạc & Gate 1**: thêm `nhac-nen/` vào [.gitignore](file:///Volumes/Data/Quotes/.gitignore) (hỗ trợ `mp3`, `wav`, `m4a`; không commit file nhạc). Trong [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs), Gate 1 **chỉ miễn trừ duy nhất** thư mục gốc `nhac-nen/` khỏi kiểm tra `.mp3` vật lý — mọi file `.mp3` đặt ngoài `nhac-nen/` vẫn bị Gate 1 chặn lỗi.
- **Schema & Backend ([videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts), [nhacNenService.ts](file:///Volumes/Data/Quotes/server/nhacNenService.ts), [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts), [index.ts](file:///Volumes/Data/Quotes/server/index.ts))**:
  - `GET /api/nhac-nen` (liệt kê tên, dung lượng, thời lượng qua `ffprobe`), `POST /api/nhac-nen` (tải lên tối đa `30 MB`, ghi nguyên tử, chặn `..`/`/`/`\`/tên ẩn/đuôi lạ), `GET /api/nhac-nen/file/:fileName` (phục vụ nghe thử trong Studio).
  - Khi render Chén có `trackFile`: `buildCupAudioWavWithMusic()` cắt từ `trackStartSec` đủ độ dài video (không tự lặp — báo lỗi ngay nếu thiếu), chuẩn hoá tuyến tính 2-pass `loudnorm` về `-14 LUFS / -1.5 dBTP` bằng ffmpeg, áp `fade-in 0.4s` / `fade-out 1.2s`, cộng `trackGainDb`, trộn 48kHz stereo PCM với foley nếu `MIX` (hoặc `ONLY`), giới hạn đỉnh `-1.5 dBTP`, xuất ra đúng 1 file WAV trong `public/audio/`. Remotion giữ 1 đường phát duy nhất, encode AAC `192k`, xuất ra `videos/Chén XX - Tên (nhac).mp4` (không đè bản sạch, không vào `videos/seo-master/`) và ghi `trackFile`, `trackStartSec`, `trackGainDb`, `trackMode` vào `metadata.json`.
- **Preview & Studio UI ([BgmController.tsx](file:///Volumes/Data/Quotes/src/components/BgmController.tsx), [StoryDirectorDesk.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/StoryDirectorDesk.tsx), [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx), [api.ts](file:///Volumes/Data/Quotes/studio-ui/src/api.ts), [types.ts](file:///Volumes/Data/Quotes/studio-ui/src/types.ts))**:
  - Thêm cụm **"Nhạc nền tuỳ chọn"** ngay cạnh 3 chế độ âm thanh: chọn file trong `nhac-nen/`, nút **"Tải file lên"**, nút **"Không dùng nhạc"**, chọn `MIX`/`ONLY`, ô `Bắt đầu (s)` và thanh trượt `Âm lượng nhạc (dB)` mặc định `-18 dB`; nghe thử đồng bộ cùng preview trình duyệt.
- **Tài liệu**: cập nhật dòng `#21` của [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ24-nhac-nen/`)

- **Bit-exact Chén không chọn nhạc (`tq24-summary.json`)** — [tq24-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ24-nhac-nen/tq24-summary.json):
  - Chén `19` (sạch): khung `f=600` `sha256 = aeb88ae7574bfe83b9080287713958274a2ee352f95aba574c50cc450f93c8ce`, **`diffPx = 0`**; audio PCM decoded `sha256 = 12a73f1e5c2c4ce4ee94bed1c25022b7ab8d00a977c719781b27ab8c574b0aee`, **`audioPcmMatch = true`**.
  - Chén `32` (sạch): khung `f=600` `sha256 = 31c703476c5142fa91af5d197491852754e44eb1fe23b931e4ed4059c8f1c2da`, **`diffPx = 0`**; audio PCM decoded `sha256 = 6df8f42d93a35478400fbafa9f5d4036280f120c374b18d9e197e3e2798ea132`, **`audioPcmMatch = true`**.
- **Render thật Chén 32 có nhạc tự sinh bằng ffmpeg (`_tq24-test-pad-25s.wav` 25s, không bản quyền)**:
  - Bản **`ONLY @ 0 dB`**: [Chén 32 - Ghé qua (only-0db-nhac).mp4](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ24-nhac-nen/Ch%C3%A9n%2032%20-%20Gh%C3%A9%20qua%20(only-0db-nhac).mp4) — `ffprobe`: `aac`, `2 channels`, `48000 Hz`, `bit_rate = 189380 bps`; `loudnorm`: integrated **`-14.42 LUFS`** (`≈ -14`), true peak **`-13.08 dBTP`** (`≤ -1 dBTP`); năng lượng fade: `0..0.15s = -29.39 dB` → `2..4s = -16.11 dB` → `0.15s cuối = -39.01 dB`.
  - Bản **`MIX @ -18 dB` (tên hậu tố chuẩn)**: [Chén 32 - Ghé qua (nhac).mp4](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ24-nhac-nen/Ch%C3%A9n%2032%20-%20Gh%C3%A9%20qua%20(nhac).mp4) — `ffprobe`: `aac`, `2 channels`, `48000 Hz`, `bit_rate = 189547 bps`; [c32-music-mix-metadata.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ24-nhac-nen/c32-music-mix-metadata.json) ghi đủ `"trackFile": "_tq24-test-pad-25s.wav"`, `"trackStartSec": 1`, `"trackGainDb": -18`, `"trackMode": "MIX"`.
- **Chốt chặn an toàn**:
  - File ngắn `3s` (`_tq24-short-3s.wav` cho video `12.00s`) → báo lỗi: `File nhạc "_tq24-short-3s.wav" từ mốc 0.0s chỉ còn 3.00s, ngắn hơn độ dài video cần (12.00s). Không tự lặp — hãy chọn đoạn sớm hơn hoặc file dài hơn.`
  - Đường dẫn `../evil.wav`, `..\evil.wav`, `sub/track.wav`, `.hidden.wav`, `bad.exe` → đều bị `sanitizeMusicTrackFileName` từ chối.
  - Gate 1 thử đặt file `.mp3` ngoài `nhac-nen/` → **FAIL** (`exit 1`); đặt file `.mp3` trong `nhac-nen/` → **PASS** (`exit 0`); đã xoá các file thử sau khi chạy xong.
- **Ảnh chụp Studio UI**: [studio-nhac-nen-panel.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ24-nhac-nen/studio-nhac-nen-panel.png).
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build` (`2.62s`), và `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS **`45/45`** unit checks gồm test TQ24 `4h5`).











## TQ25 — Ảnh Bìa Chén Riêng (`CHÉN XX` + `title` + Hình Cảnh)

### 1. Đã làm gì

- **Schema & Bố cục Ảnh Bìa ([videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts), [coverLayout.ts](file:///Volumes/Data/Quotes/src/theme/coverLayout.ts))**:
  - Thêm `coverMode?: boolean` (mặc định `false`) và `coverFrame?: number` (tuỳ chọn theo giây hoặc frame; mặc định `sync.recommendedCoverFrame`) vào `VideoInputSchema`.
  - Gom toàn bộ hằng số & tính toán vào `src/theme/coverLayout.ts` (`COVER_LAYOUT`, `resolveCoverFrame`, `layoutCoverTitleLines`, `estimateStageWorldBBoxAtFrame`, `computeCoverLayout`, `validateCoverLayout`): chuẩn khung an toàn `3:4` (`34..1046 × 240..1680`), lưu sẵn `1:1` (`34..1046 × 420..1500`), kẹp ngang hình cảnh `60..1020`, tâm hình quanh `y≈740`, phóng `1.0–1.5×`, tiêu đề tối đa 2 dòng cân (`maxFontSize=132px`, sàn `88px`).
  - Máy **chỉ chặn** khi thiếu `props.title`, hình/chữ lọt ngoài vùng an toàn hoặc chữ đè hình; tiêu đề quá dài vượt sàn `88px` hoặc `coverFrame >= pivotFrame` chỉ phát **cảnh báo vàng** không chặn.
- **Pipeline Render & Lớp phủ Bìa ([MinimalistBackground.tsx](file:///Volumes/Data/Quotes/src/components/MinimalistBackground.tsx), [MotionStageRouter.tsx](file:///Volumes/Data/Quotes/src/components/MotionStageRouter.tsx), [AdaptiveTypography.tsx](file:///Volumes/Data/Quotes/src/components/AdaptiveTypography.tsx), [CoverOverlay.tsx](file:///Volumes/Data/Quotes/src/components/CoverOverlay.tsx), [QuoteVideoComposition.tsx](file:///Volumes/Data/Quotes/src/compositions/QuoteVideoComposition.tsx))**:
  - Mở rộng `MinimalistBackground` (`hideHeader`), `MotionStageRouter` (`coverStageOverride`, dùng `STAGE_VIEWBOX` thật `'62 126 416 250'` & `frameMode="NONE"`), và tạo `CoverOverlay` hiển thị **CHỈ** nền giấy theo seed của Chén + hình cảnh phóng cân giữa + `• CHÉN XX` (`Be Vietnam Pro` 600, `56px`, letter-spacing `0.18em` + chấm đỏ) + `props.title` (`Noto Serif` mặc định hoặc `TN_CHU_FONT`), tuyệt đối ẩn thơ, con dấu `• TRÀ NGUỘI` và header cũ.
- **Server, CLI & Studio UI ([renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts), [index.ts](file:///Volumes/Data/Quotes/server/index.ts), [xuat-bia.mjs](file:///Volumes/Data/Quotes/scripts/xuat-bia.mjs), [package.json](file:///Volumes/Data/Quotes/package.json), [api.ts](file:///Volumes/Data/Quotes/studio-ui/src/api.ts), [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx))**:
  - Thêm `renderCupCoverToFile()` xuất `1080×1920` PNG bằng `renderStill` ra `chen-XX-bia.png` (dọn `-cover.png` di sản nếu còn sót) tại `output/<cupId>/` & `videos/bia/`, cập nhật `metadata.json` (`coverFile`, `coverFrame`, `coverSafeZone`), và giữ nguyên 3 trường bìa nếu render MP4 sau đó.
  - Gắn endpoint `POST /api/cups/:id/cover`, nút **"Xuất bìa"** trên Studio UI (`LivePhonePreview`), và CLI `npm run bia -- <cupId>`.
- **Tài liệu & Unit Test**: cập nhật dòng `#20` của [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md) và bổ sung test TQ25 `4h6` trong [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ25-bia/`)

- **Bit-exact video thường (`coverMode=false`) ở `f=600` ([tq25-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ25-bia/tq25-summary.json))**:
  - Chén `19` (`quote-019`): `sha256 = aeb88ae7574bfe83b9080287713958274a2ee352f95aba574c50cc450f93c8ce`, **`diffPx = 0 / 2,073,600`**.
  - Chén `32` (`quote-032`): `sha256 = 31c703476c5142fa91af5d197491852754e44eb1fe23b931e4ed4059c8f1c2da`, **`diffPx = 0 / 2,073,600`**.
- **Xuất bìa 5 Chén thật** (`15, 17, 19, 21, 32`) -> đủ cặp `output/<cupId>/chen-XX-bia.png` + `videos/bia/chen-XX-bia.png` & `metadata.json`:
  - `chen-15-bia.png` (`302f/458f`, `scale=1.42`, `title=132px`, `["Khỏe tưng"]`)
  - `chen-17-bia.png` (`329f/436f`, `scale=1.42`, `title=132px`, `["Cập nhật"]`)
  - `chen-19-bia.png` (`522f/656f`, `scale=1.42`, `title=132px`, `["Điều kỳ diệu"]`)
  - `chen-21-bia.png` (`425f/602f`, `scale=1.42`, `title=132px`, `["Câu dặn"]`)
  - `chen-32-bia.png` (`222f/460f`, `scale=1.42`, `title=132px`, `["Ghé qua"]`) + chạy CLI `npm run bia -- quote-032` thành công.
- **Các ca biên**:
  - `"Khỏe tưng công việc"` gãy cân 2 dòng `["Khỏe tưng", "công việc"]` tại `132px`, 0 cảnh báo.
  - Tiêu đề dài quá ngưỡng xuống sàn `88px` kèm cảnh báo vàng (không chặn).
  - `coverFrame=460f >= pivotFrame=460f` phát cảnh báo vàng (không chặn).
  - Tiêu đề rỗng (`"   "`) bị chặn cứng (`400`: *"Chén chưa có tiêu đề (props.title) — không thể xuất ảnh bìa."*).
- **Ảnh kiểm tra trực quan**:
  - Lưới 6 ô cỡ thật `125×167`: [luoi-6-o-125x167.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ25-bia/luoi-6-o-125x167.png)
  - 5 Chén + mẫu 2 dòng phóng lớn 3×: [bia-5-chen-3x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ25-bia/bia-5-chen-3x.png)
  - Chồng khung an toàn `3:4` & `1:1`: [bia-vung-cat-34-11.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ25-bia/bia-vung-cat-34-11.png)
  - Nút **"Xuất bìa"** trên Studio UI: [studio-nut-xuat-bia.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ25-bia/studio-nut-xuat-bia.png)
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` (Gate 1 & Gate 2 **PASS** `46/46` unit tests gồm test TQ25 `4h6`), và `npm run bia -- quote-032`.

## TQ26 — Kiểu bìa "Nhãn hộp trà" (`coverStyle: 'nhan' | 'lon'`, mặc định `'nhan'`)

### 1. Đã làm gì

- **Schema & Engine bố cục bìa ([videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts), [coverLayout.ts](file:///Volumes/Data/Quotes/src/theme/coverLayout.ts))**:
  - Thêm `coverStyle?: 'nhan' | 'lon'` (mặc định `'nhan'` khi Xuất bìa; `'lon'` giữ nguyên TQ25). Video thường (`coverMode=false`) giữ nguyên 100%.
  - Gom hằng số `COVER_NHAN_LAYOUT` trong `coverLayout.ts`: khung nhãn `x80..1000, y470..1450` (`920×980`, viền ngoài `3px`, viền trong `1px` lùi `16px`, sáng `#3C342E` / tối lấy `palette.inkPrimary`), `CHÉN XX` (`Be Vietnam Pro 600, 52px, 0.18em, tâm y=566`, **không** chấm đỏ), cửa sổ hình `x120..960 × y640..985` cắt ở mép với chân nhân vật cố định `y=960` và tỉ lệ phóng `s = min(1.42, 800 / bềRộngNộiDungCảnh)` căn tâm `x=540`, tiêu đề **VIẾT HOA** (`toLocaleUpperCase('vi')`, `Noto Serif 500` hoặc theo `TN_CHU_FONT`, giãn `0.04em`, 1 dòng `104px @ y=1115` nếu vừa `800px`, ngược lại tách 2 dòng cân `92px @ y=1085 / 1185` và co tới sàn `80px`), nét kẻ `y=1300` (`x450..630, 2px`), và `• TRÀ NGUỘI` (`Be Vietnam Pro 500, 28px, 0.36em, y=1355` + chấm đỏ `12px` bên trái cách `14px`).
- **Pipeline render & Đo tương phản ([MotionStageRouter.tsx](file:///Volumes/Data/Quotes/src/components/MotionStageRouter.tsx), [CoverOverlay.tsx](file:///Volumes/Data/Quotes/src/components/CoverOverlay.tsx), [QuoteVideoComposition.tsx](file:///Volumes/Data/Quotes/src/compositions/QuoteVideoComposition.tsx), [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts))**:
  - Giữ đúng nền thực tế của chính từng Chén (`ts:<id>`, lật `paperFlipX`, gradient `MINIMAL_DARK`/`WARM_NOIR`, ánh sáng gobo/bóng cửa sổ), KHÔNG cố định một tấm chung.
  - `renderCupCoverToFile` truyền `coverStyle` (mặc định `'nhan'`), đo tương phản WCAG 2.1 vùng tiêu đề trên PNG xuất thực (`measureTitleContrastOnPng`), chỉ phát **cảnh báo vàng** nếu tương phản `< 4.5:1`, tiêu đề tràn sàn `80px` hoặc `coverFrame >= pivotFrame`; cập nhật `coverStyle` & `coverContrastRatio` vào `metadata.json`.
- **Studio UI, CLI & Tài liệu ([index.ts](file:///Volumes/Data/Quotes/server/index.ts), [xuat-bia.mjs](file:///Volumes/Data/Quotes/scripts/xuat-bia.mjs), [api.ts](file:///Volumes/Data/Quotes/studio-ui/src/api.ts), [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx), [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md), [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs))**:
  - Thêm ô chọn **"Kiểu bìa"** (`Nhãn hộp trà` / `Tiêu đề lớn`) cạnh nút **"Xuất bìa"**, `--style=nhan|lon` cho `npm run bia`, cập nhật dòng `#20` của `BAN-DO-HE-THONG.md` và thêm test TQ26 `4h7` vào `qa-gates-ci.mjs`.

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ26-bia/`)

- **Bit-exact video thường (`coverMode=false`, `f=600`) & Tương thích `'lon'` TQ25 ([tq26-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ26-bia/tq26-summary.json))**:
  - Video Chén `19` (`quote-019`) & `32` (`quote-032`) `f=600`: **`diffPx = 0 / 2,073,600`**.
  - Xuất lại `coverStyle='lon'` Chén `17`: `sha256 = 2bd2e605...` khớp tuyệt đối TQ25 (`diffPx = 0`).
  - Xuất lại `coverStyle='lon'` Chén `32`: `sha256 = e1fc670e...` khớp tuyệt đối TQ25 (`diffPx = 0`).
- **Bảng 8 mẫu kiểu `"nhãn hộp trà"` (`nhan`, chân nhân vật `footY = 960px`, khung `80..1000 / 470..1450`)**:

| Chén | Nền thật | Tiêu đề (VIẾT HOA) | Cỡ chữ · Số dòng | Chân `footY` | Tương phản | Cảnh báo |
| :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| `quote-015` | `MINIMAL_DARK / gradient (NONE)` | `KHỎE TƯNG` | `104px` · 1 dòng | `960px` | `8.3:1` | `0` |
| `quote-017` | `MINIMAL_LIGHT / ts:g1` | `CẬP NHẬT` | `104px` · 1 dòng | `960px` | `8.94:1` | `0` |
| `quote-019` | `MINIMAL_LIGHT / ts:g3` | `ĐIỀU KỲ DIỆU` | `104px` · 1 dòng | `960px` | `8.65:1` | `0` |
| `quote-021` | `MINIMAL_LIGHT / ts:h1 (lật)` | `CÂU DẶN` | `104px` · 1 dòng | `960px` | `9.32:1` | `0` |
| `quote-032` | `MINIMAL_LIGHT / ts:h1 (lật)` | `GHÉ QUA` | `104px` · 1 dòng | `960px` | `9.32:1` | `0` |
| `quote-011` | `MINIMAL_DARK / WARM_LANTERN` | `GẤP ĐÔI` | `104px` · 1 dòng | `960px` | `8.47:1` | `0` |
| `quote-008` | `WARM_NOIR / WARM_LANTERN` | `CHIẾC Ô` | `104px` · 1 dòng | `960px` | `13.37:1` | `0` |
| `quote-032` (thử) | `MINIMAL_LIGHT / ts:h1 (lật)` | `KHỎE TƯNG / CÔNG VIỆC` | `92px` · 2 dòng | `960px` | `9.3:1` | `0` |

- **Ca rìa**:
  - Tiêu đề rất dài -> co xuống sàn `80px` + cảnh báo vàng: `Tiêu đề quá dài ngay cả ở cỡ chữ sàn 80px (2603.2px > 800px).` (không chặn).
  - `coverFrame=460f >= pivotFrame=460f` -> cảnh báo vàng (không chặn).
  - Tiêu đề rỗng -> chặn cứng `400`.
- **Ảnh kiểm tra**:
  - Lưới 8 ô `125×167`: [luoi-8-o-125x167.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ26-bia/luoi-8-o-125x167.png)
  - 8 bìa phóng 2×: [bia-8-chen-2x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ26-bia/bia-8-chen-2x.png)
  - Vùng cắt `3:4` & `1:1`: [bia-vung-cat-34-11.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ26-bia/bia-vung-cat-34-11.png)
  - Studio UI ô chọn Kiểu bìa: [studio-kieu-bia.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ26-bia/studio-kieu-bia.png)
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` (Gate 1 PASS, Gate 2 PASS gồm test TQ26 `4h7`), và `npm run bia -- quote-032`.

## TQ27 — Thu nhỏ tiêu đề bìa "Nhãn hộp trà" (`76px / 68px / sàn 56px`, chỉ đổi hằng số)

### 1. Đã làm gì

- **Hằng số `COVER_NHAN_LAYOUT.title` ([coverLayout.ts](file:///Volumes/Data/Quotes/src/theme/coverLayout.ts))**:
  - Tiêu đề 1 dòng: `104px → 76px` (`Noto Serif 500`, giãn `0.04em`, tâm `y=1115`, vừa `<= 800px`).
  - Tiêu đề 2 dòng cân: `92px → 68px`, tâm `y=1075` & `1155` (cách dòng `80px`, giữ cân quanh `y=1115`).
  - Sàn co chữ: `80px → 56px` (vượt sàn vẫn chỉ cảnh báo vàng, không chặn).
  - Không thay đổi khung, `CHÉN XX`, `TRÀ NGUỘI`, cửa sổ hình, chân nhân vật `y=960`, nền, `coverStyle='lon'` hay render video thường.
- **Đồng bộ test & tài liệu**: cập nhật unit test `4h7` trong [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs) và dòng `#20` + `"Thay đổi hành vi"` trong [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ27-bia/`)

- **Bit-exact video thường (`coverMode=false`, `f=600`) & Đối chứng `'lon'` ([tq27-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ27-bia/tq27-summary.json))**:
  - Video Chén `19` & Chén `32` `f=600`: **`diffPx = 0 / 2,073,600`**.
  - `coverStyle='lon'` Chén `17`: `sha256 = 2bd2e605...` khớp TQ25 (**`diffPx = 0 / 2,073,600`**).
  - `coverStyle='lon'` Chén `32`: ở lượt gọi thứ 2 nối tiếp trong `tq27-verify.mjs` lệch `9 / 2,073,600` pixel (`shaAfter = c38726c0...`) tại hàng ngang `x=518..526, y=915` (mép đỉnh dấu sắc `É` trong `"CHÉN 32"` trồi `4px` trên `cupLabel.top=919` — do Chromium Skia subpixel glyph raster jitter khi gọi liên tiếp; ở lượt chạy đơn lập `run1` khớp đúng `e1fc670e...` `diffPx = 0`).

- **Bảng 8 mẫu `nhan` TQ27 (không tiêu đề nào chạm cửa sổ hình `y<=985` hay nét kẻ `y=1300`)**:

| Chén | Nền thật | Cỡ chữ · Số dòng | Vùng chữ `y0..y1` (khoảng trống trên/dưới) | Chân `footY` | Tương phản | Cảnh báo |
| :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| `quote-015` | `MINIMAL_DARK / gradient (NONE)` | `76px` · 1 dòng (`KHỎE TƯNG`) | `1075..1155` (`90px` / `145px`) | `960px` | `8.32:1` | `0` |
| `quote-017` | `MINIMAL_LIGHT / ts:g1` | `76px` · 1 dòng (`CẬP NHẬT`) | `1075..1155` (`90px` / `145px`) | `960px` | `9.22:1` | `0` |
| `quote-019` | `MINIMAL_LIGHT / ts:g3` | `76px` · 1 dòng (`ĐIỀU KỲ DIỆU`) | `1075..1155` (`90px` / `145px`) | `960px` | `8.51:1` | `0` |
| `quote-021` | `MINIMAL_LIGHT / ts:h1 (lật)` | `76px` · 1 dòng (`CÂU DẶN`) | `1075..1155` (`90px` / `145px`) | `960px` | `9.33:1` | `0` |
| `quote-032` | `MINIMAL_LIGHT / ts:h1 (lật)` | `76px` · 1 dòng (`GHÉ QUA`) | `1075..1155` (`90px` / `145px`) | `960px` | `9.33:1` | `0` |
| `quote-011` | `MINIMAL_DARK / WARM_LANTERN` | `76px` · 1 dòng (`GẤP ĐÔI`) | `1075..1155` (`90px` / `145px`) | `960px` | `8.5:1` | `0` |
| `quote-008` | `WARM_NOIR / WARM_LANTERN` | `76px` · 1 dòng (`CHIẾC Ô`) | `1075..1155` (`90px` / `145px`) | `960px` | `13.31:1` | `0` |
| `quote-032` (thử) | `MINIMAL_LIGHT / ts:h1 (lật)` | `68px` · 2 dòng (`KHỎE TƯNG / CÔNG VIỆC`) | `1039..1191` (`54px` / `109px`) | `960px` | `9.32:1` | `0` |

- **Ca tiêu đề rất dài**: co xuống sàn `56px` kèm cảnh báo vàng `Tiêu đề quá dài ngay cả ở cỡ chữ sàn 56px (1822.2px > 800px).` (không chặn).
- **Ảnh kiểm tra trực quan**:
  - Lưới 8 ô `125×167`: [luoi-8-o-125x167.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ27-bia/luoi-8-o-125x167.png)
  - 8 bìa phóng 2×: [bia-8-chen-2x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ27-bia/bia-8-chen-2x.png)
  - Lớp phủ `3:4` & `1:1`: [bia-vung-cat-34-11.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ27-bia/bia-vung-cat-34-11.png)
- **Kiểm tra tự động**: `npm run typecheck` và `npm run qa:ci` **PASS** (`47/47` unit tests gồm `4h7`).

## TQ28 — Bìa "Nhãn hộp trà": chữ mảnh & nhỏ lại thanh nhã (trọng `400`, `36 / 68 / 22px`)

### 1. Đã làm gì

- **Hằng số `COVER_NHAN_LAYOUT` & đo độ rộng trọng 400 ([coverLayout.ts](file:///Volumes/Data/Quotes/src/theme/coverLayout.ts))**:
  - `"CHÉN XX"` (`Be Vietnam Pro`): `52px / 600 / 0.18em` → **`36px / 400 / 0.24em`**, tâm `y=566`, vẫn không chấm đỏ.
  - Tiêu đề 1 dòng (`Noto Serif` / `TN_CHU_FONT`): `76px / 500 / 0.04em` → **`68px / 400 / 0.05em`**, tâm `y=1115`.
  - Tiêu đề 2 dòng cân: `68px @ 1075/1155` → **`62px / 400`, tâm `1081 / 1149`** (cách dòng `68px`).
  - Sàn co chữ: `56px` → **`50px`** (tràn sàn chỉ cảnh báo vàng, không chặn).
  - `"• TRÀ NGUỘI"` (`Be Vietnam Pro`): `28px / 500 / 0.36em` + chấm `12px`/cách `14px` → **`22px / 400 / 0.40em`** + chấm đỏ **`10px`**, cách **`12px`**, tâm `y=1355`.
  - Bổ sung `weightFactor = 0.965` trong `estimateCoverTextWidthPx` khi `fontWeight <= 400` (chỉ áp đường `nhan`; đường `'lon'` giữ nguyên 100%).
- **Nạp font trọng `400` / `300` riêng cho bìa `nhan` ([CoverOverlay.tsx](file:///Volumes/Data/Quotes/src/components/CoverOverlay.tsx), [videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts), [QuoteVideoComposition.tsx](file:///Volumes/Data/Quotes/src/compositions/QuoteVideoComposition.tsx), [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts))**:
  - `Noto Serif 400` đã nạp sẵn trong `AdaptiveTypography.tsx`; riêng `Be Vietnam Pro` trước đây chỉ nạp `['500', '600']`, nay `CoverOverlay` nạp động trọng `'400'` (hoặc `'300'` khi thử Biến thể B via `coverLabelWeight`) **CHỈ khi `layout.style === 'nhan'`**, tuyệt đối không chạm đường `'lon'` hay video thường.
- **Đồng bộ kiểm thử & tài liệu**: cập nhật unit test `4h7` trong [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs) và dòng `#20` + `"Thay đổi hành vi"` trong [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ28-bia/`)

- **Bit-exact ([tq28-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ28-bia/tq28-summary.json))**:
  - Video thường (`coverMode=false`, `f=600`) Chén `19` & Chén `32`: **`diffPx = 0 / 2,073,600`**.
  - `coverStyle='lon'` Chén `17`: `sha256 = 2bd2e605...` khớp TQ25 (**`diffPx = 0 / 2,073,600`**).
- **Bảng 8 mẫu `nhan` TQ28 (trọng `400`, chân `footY = 960px`, mọi tương phản `≥ 8.36:1`)**:

| Chén | Nền thật | Cỡ chữ · Số dòng | Vùng chữ `y0..y1` | Chân `footY` | Tương phản | Cảnh báo |
| :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| `quote-015` | `MINIMAL_DARK / gradient (NONE)` | `68px` (400) · 1 dòng (`KHỎE TƯNG`) | `1079..1151` | `960px` | `8.36:1` | `0` |
| `quote-017` | `MINIMAL_LIGHT / ts:g1` | `68px` (400) · 1 dòng (`CẬP NHẬT`) | `1079..1151` | `960px` | `9.26:1` | `0` |
| `quote-019` | `MINIMAL_LIGHT / ts:g3` | `68px` (400) · 1 dòng (`ĐIỀU KỲ DIỆU`) | `1079..1151` | `960px` | `8.5:1` | `0` |
| `quote-021` | `MINIMAL_LIGHT / ts:h1 (lật)` | `68px` (400) · 1 dòng (`CÂU DẶN`) | `1079..1151` | `960px` | `9.33:1` | `0` |
| `quote-032` | `MINIMAL_LIGHT / ts:h1 (lật)` | `68px` (400) · 1 dòng (`GHÉ QUA`) | `1079..1151` | `960px` | `9.34:1` | `0` |
| `quote-011` | `MINIMAL_DARK / WARM_LANTERN` | `68px` (400) · 1 dòng (`GẤP ĐÔI`) | `1079..1151` | `960px` | `8.53:1` | `0` |
| `quote-008` | `WARM_NOIR / WARM_LANTERN` | `68px` (400) · 1 dòng (`CHIẾC Ô`) | `1079..1151` | `960px` | `13.25:1` | `0` |
| `quote-032` (thử) | `MINIMAL_LIGHT / ts:h1 (lật)` | `62px` (400) · 2 dòng (`KHỎE TƯNG / CÔNG VIỆC`) | `1048..1182` | `960px` | `9.33:1` | `0` |

- **Ca tiêu đề rất dài**: co xuống sàn `50px` kèm cảnh báo vàng `Tiêu đề quá dài ngay cả ở cỡ chữ sàn 50px (1599.1px > 800px).` (không chặn).
- **Ảnh kiểm tra & Biến thể B (trọng 300 không đổi mặc định)**:
  - Lưới 8 ô `125×167`: [luoi-8-o-125x167.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ28-bia/luoi-8-o-125x167.png)
  - 8 bìa phóng 2×: [bia-8-chen-2x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ28-bia/bia-8-chen-2x.png)
  - So sánh cạnh nhau **TQ27 vs TQ28** (Chén 17 & Chén 08): [so-sanh-TQ27-vs-TQ28-c17-c08.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ28-bia/so-sanh-TQ27-vs-TQ28-c17-c08.png)
  - **Biến thể B (`Be Vietnam Pro` trọng `300`)** trên Chén 17 & Chén 08: [bien-the-B-300-c17-c08.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ28-bia/bien-the-B-300-c17-c08.png)
- **Kiểm tra tự động**: `npm run typecheck` và `npm run qa:ci` **PASS** (`47/47` unit tests gồm `4h7`).

## TQ29 — Chốt Biến thể B (trọng `300`) làm mặc định cho `"CHÉN XX"` & `"• TRÀ NGUỘI"`

### 1. Đã làm gì

- **Chuyển mặc định trọng `300` trên đường `nhan` ([coverLayout.ts](file:///Volumes/Data/Quotes/src/theme/coverLayout.ts), [CoverOverlay.tsx](file:///Volumes/Data/Quotes/src/components/CoverOverlay.tsx))**:
  - `COVER_NHAN_LAYOUT.cupLabel.fontWeight` (`36px`, `0.24em`): `400` → **`300`**.
  - `COVER_NHAN_LAYOUT.brand.fontWeight` (`22px`, `0.40em`, chấm `10px`/cách `12px`): `400` → **`300`**.
  - `COVER_NHAN_LAYOUT.title.fontWeight`: giữ **`400`** (`68px` 1 dòng `@y=1115`, `62px` 2 dòng `@1081/1149`, sàn `50px`).
  - `CoverOverlay`: `activeNhanLabelWeight = labelWeightOverride ?? COVER_NHAN_LAYOUT.cupLabel.fontWeight` mặc định nạp `Be Vietnam Pro 300` riêng cho nhánh `nhan` (vẫn hỗ trợ ghi đè `coverLabelWeight: 300 | 400`; đường `'lon'` và video thường không nạp thêm gì).
  - `estimateCoverTextWidthPx`: cập nhật `weightFactor = 0.94` cho `fontWeight <= 300` (trọng `400`: `0.965`, `500+`: `1.0`).
- **Đồng bộ kiểm thử & tài liệu**: cập nhật unit test `4h7` trong [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs) và dòng `#20` + `"Thay đổi hành vi"` trong [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ29-bia/`)

- **Bit-exact ([tq29-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ29-bia/tq29-summary.json))**:
  - Video thường (`coverMode=false`, `f=600`) Chén `19` & Chén `32`: **`diffPx = 0 / 2,073,600`**.
  - `coverStyle='lon'` Chén `17`: `sha256 = 2bd2e605...` khớp TQ25 (**`diffPx = 0 / 2,073,600`**).
- **Bảng 8 mẫu `nhan` TQ29 (nhãn/kênh trọng `300`, tiêu đề trọng `400`, chân `footY = 960px`, `0` cảnh báo)**:

| Chén | Nền thật | Trọng `CHÉN XX` · `TRÀ NGUỘI` · `Tiêu đề` | Cỡ tiêu đề | Tương phản | Cảnh báo |
| :--- | :--- | :---: | :--- | ---: | :--- |
| `quote-015` | `MINIMAL_DARK / gradient (NONE)` | `300` · `300` · `400` | `68px` (1 dòng) | `8.36:1` | `0` |
| `quote-017` | `MINIMAL_LIGHT / ts:g1` | `300` · `300` · `400` | `68px` (1 dòng) | `9.26:1` | `0` |
| `quote-019` | `MINIMAL_LIGHT / ts:g3` | `300` · `300` · `400` | `68px` (1 dòng) | `8.5:1` | `0` |
| `quote-021` | `MINIMAL_LIGHT / ts:h1 (lật)` | `300` · `300` · `400` | `68px` (1 dòng) | `9.33:1` | `0` |
| `quote-032` | `MINIMAL_LIGHT / ts:h1 (lật)` | `300` · `300` · `400` | `68px` (1 dòng) | `9.34:1` | `0` |
| `quote-011` | `MINIMAL_DARK / WARM_LANTERN` | `300` · `300` · `400` | `68px` (1 dòng) | `8.53:1` | `0` |
| `quote-008` | `WARM_NOIR / WARM_LANTERN` | `300` · `300` · `400` | `68px` (1 dòng) | `13.25:1` | `0` |
| `quote-032` (thử) | `MINIMAL_LIGHT / ts:h1 (lật)` | `300` · `300` · `400` | `62px` (2 dòng) | `9.33:1` | `0` |

- **Ảnh kiểm tra trực quan** (`CHÉN XX` và `• TRÀ NGUỘI` vẫn đọc rõ trên ô `125px`):
  - Lưới 8 ô `125×167`: [luoi-8-o-125x167.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ29-bia/luoi-8-o-125x167.png)
  - 8 bìa phóng 2×: [bia-8-chen-2x.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ29-bia/bia-8-chen-2x.png)
- **Kiểm tra tự động**: `npm run typecheck` và `npm run qa:ci` **PASS** (`47/47` unit tests gồm `4h7`).

## TQ30 — Căn khối chữ theo bề rộng thật `W` & khe dọc cố định (`TN_KHOI=cu|ngang|ngang+khe`)

### 1. Đã làm gì

- **Công tắc mới `TN_KHOI=cu|ngang|ngang+khe` (mặc định `cu`, bit-exact 100%)**:
  - [palettes.ts](file:///Volumes/Data/Quotes/src/theme/palettes.ts): thêm `QUOTE_BLOCK_ALIGN_VALUES`, `QUOTE_BLOCK_TARGET_CENTER_X = 540`, `QUOTE_BLOCK_STAGE_GAP_DEFAULT_PX = 110`, `QUOTE_BLOCK_STAGE_GAP_MIN_PX = 40`, `normalizeQuoteBlockAlign`, `formatQuoteBlockAlignLogLine`, và `computeQuoteBlockPlacement`.
  - [videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts): thêm trường tùy chọn `quoteBlockAlign`.
  - [AdaptiveTypography.tsx](file:///Volumes/Data/Quotes/src/components/AdaptiveTypography.tsx): tách `measureWrappedVisualMetrics` đo `maxVisualLineWidthPx` một lần tất định trong `computeQuoteTypographyLayout` (khóa theo `(segments, font)` không đổi suốt reveal); gắn nhánh **`ngang`** (`left = clamp(540 - W/2, 80, 880 - W)`, trượt mượt khi `W >= 680`) và **`ngang+khe`** (bỏ `topSpacerFlexGrow`, chốt mép trên dòng đầu = `stageBottom + 110 = 942px`, ưu tiên thu khe tối thiểu `40px` khi chạm trần `1538px` trước khi co cỡ chữ). Chỉ áp cho `CLASSIC_TOP_STAGE` có `typographyLeft === 80` và bỏ qua 7 Chén cũ (`quote-001..007`).
  - [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts) & [stage-preview.mjs](file:///Volumes/Data/Quotes/scripts/stage-preview.mjs): nối `TN_KHOI` vào `renderInputProps`, log `[khoi-chu]` + `metadata.json` (chỉ khi `!== 'cu'`), và đồng bộ preview `npm run preview`.
- **Tài liệu & đề xuất**: cập nhật dòng `#19` + `"Thay đổi hành vi"` ở [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md); ghi nhận 2 đề xuất hậu TQ30 ở [DE-XUAT.md](file:///Volumes/Data/Quotes/docs/DE-XUAT.md) (`#12` cân dòng mồ côi khi `> 778px`, `#13` thử tâm ngang `x ≈ 482` TikTok safe-zone — tắt mặc định, chưa làm); thêm unit test `4h8` ở [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ30-khoi/`)

- **Bit-exact khi KHÔNG đặt `TN_KHOI`** ([tq30-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ30-khoi/tq30-summary.json)):
  - `quote-019` (`f=600` vs `TQ24/before-c19-f600.png`): `shaMatch = true`, **`diffPx = 0 / 2,073,600`**.
  - `quote-032` (`f=600` vs `TQ24/before-c32-f600.png`): `shaMatch = true`, **`diffPx = 0 / 2,073,600`**.
- **Bảng đo 5 Chén × 3 chế độ** (đo tại khung hiện đủ chữ, từ pixel thật Remotion/Chromium):

| Chén | Ghi chú | `cu` (`L..R`, `top`, `khe`) | `W` thực | `ngang` (`L..R`, `top`, `khe`) | `ngang+khe` (`L..R`, `top`, `bottom`, `khe`) |
| :--- | :--- | :--- | ---: | :--- | :--- |
| `quote-017` (*Cập nhật*) | Ngắn, 4 dòng | `80..608`, `top=998`, `khe=166` | `528px` | `276..804`, `top=998`, `khe=166` | `276..804`, `top=942`, `bottom=1321`, `khe=110` |
| `quote-010` (*Người nhà*) | Ngắn, 4 dòng | `80..622`, `top=1001`, `khe=169` | `542px` | `269..811`, `top=1001`, `khe=169` | `269..811`, `top=942`, `bottom=1315`, `khe=110` |
| `quote-032` (*Ghé qua*) | Vừa (`>= 680`) | `80..803`, `top=1011`, `khe=179` | `723px` | `157..880`, `top=1011`, `khe=179` | `157..880`, `top=942`, `bottom=1236`, `khe=110` |
| `quote-023` (*Góc nghiêng*) | Dài (`>= 680`) | `80..872`, `top=1001`, `khe=169` | `792px` | `88..880`, `top=1001`, `khe=169` | `88..880`, `top=942`, `bottom=1315`, `khe=110` |
| `quote-007` (*Chấm công*) | Legacy `001–007` | `80..880`, `top=1009`, `khe=177` | `800px` | **Giữ `cu`** (`diffPx = 0`) | **Giữ `cu`** (`diffPx = 0`) |

- **Ảnh ghép 5 Chén × 3 cột**: [so-sanh-5-chen-cu-ngang-khe.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ30-khoi/so-sanh-5-chen-cu-ngang-khe.png) — 100% không tràn `x > 880`, không chạm đáy `1538`, không đè sân khấu/nhân vật.
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` đều **PASS**.

## TQ31 — Đưa tâm mục tiêu khối chữ `TN_KHOI` về giữa vùng chữ (`x = 480`)

### 1. Đã làm gì

- **Đổi tâm mục tiêu từ `540` về `480 = (marginLeft + typographyRight) / 2` trên [palettes.ts](file:///Volumes/Data/Quotes/src/theme/palettes.ts#L181-L280)**:
  - `QUOTE_BLOCK_TARGET_CENTER_X = (LAYOUT_TOKENS.swissGrid.marginLeft + LAYOUT_TOKENS.swissGrid.typographyRight) / 2` (`480px` cho vùng chữ `X=[80..880]`).
  - Trong `computeQuoteBlockPlacement`: tính `targetCenterX = (marginLeft + typographyRight) / 2` và `left = clamp(targetCenterX - W / 2, 80, 880 - W)`. Với `W <= 800`, mép phải luôn `<= 880` (`W = 800 → left = 80`); không còn điểm gấp khúc ở `W = 680`.
  - Giữ nguyên `TN_KHOI=ngang+khe` (`110px`/`40px`), mặc định `cu` bit-exact 100%, bỏ qua 7 Chén cũ `quote-001..007` và layout khác `CLASSIC_TOP_STAGE`.
- **Tài liệu & kiểm thử**: cập nhật dòng `#19` + `"Thay đổi hành vi"` tại [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md#L69), đánh dấu mục `#13` tại [DE-XUAT.md](file:///Volumes/Data/Quotes/docs/DE-XUAT.md#L22) thành `đã thành task TQ31`, và cập nhật unit test `4h8` tại [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs#L1791-L1918).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ31-khoi/`)

- **Bit-exact khi KHÔNG đặt `TN_KHOI`** ([tq31-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ31-khoi/tq31-summary.json)):
  - `quote-019` (`f=600` vs `TQ24/before-c19-f600.png`): `shaMatch = true`, **`diffPx = 0 / 2,073,600`**.
  - `quote-032` (`f=600` vs `TQ24/before-c32-f600.png`): `shaMatch = true`, **`diffPx = 0 / 2,073,600`**.
- **Bảng 5 Chén (`cu` vs `ngang` mới tâm `480`)**:

| Chén | Ghi chú | `W` thực | `cu` (`L..R`, tâm) | `ngang` mới (`L..R`, tâm) |
| :--- | :--- | ---: | :--- | :--- |
| `quote-017` (*Cập nhật*) | Ngắn, 4 dòng | `528px` | `80..608` (tâm `344`) | **`216..744`** (tâm **`480`**) |
| `quote-010` (*Người nhà*) | Ngắn, 4 dòng | `542px` | `80..622` (tâm `351`) | **`209..751`** (tâm **`480`**) |
| `quote-032` (*Ghé qua*) | Vừa | `722px` | `80..802` (tâm `441`) | **`119..841`** (tâm **`480`**) |
| `quote-023` (*Góc nghiêng*) | Dài | `792px` | `80..872` (tâm `476`) | **`84..876`** (tâm **`480`**) |
| `quote-007` (*Chấm công*) | Legacy `001–007` | `800px` | `80..880` (tâm `480`) | **Giữ `cu` `80..880`** (`diffPx = 0`) |

- **Ảnh ghép 5 Chén × 2 cột + vạch `x=480` / `x=540`**: [so-sanh-5-chen-cu-ngang-480.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ31-khoi/so-sanh-5-chen-cu-ngang-480.png) — toàn bộ khối nằm gọn trong `[80..880]` & `Y <= 1538`, không đè sân khấu/nhân vật.
- **Thay đổi hành vi**: chỉ đổi tâm mục tiêu của `TN_KHOI=ngang`/`ngang+khe` từ `540` về `480` (mặc định `cu` vẫn tắt hoàn toàn).
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` (Gate 1 & Gate 2 **PASS**, unit tests **`48/48` PASS** gồm `4h8`) và `npx tsx scripts/tq31-verify.mjs` đều **PASS**.

## TQ32 — Chốt `TN_KHOI=ngang` (tâm `x = 480`) làm MẶC ĐỊNH

### 1. Đã làm gì

- **Chuyển mặc định `normalizeQuoteBlockAlign` sang `'ngang'`** ([palettes.ts](file:///Volumes/Data/Quotes/src/theme/palettes.ts#L181-L202), [videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts#L176)):
  - Thêm `DEFAULT_QUOTE_BLOCK_ALIGN = 'ngang'`; khi không đặt `TN_KHOI`, rỗng hoặc giá trị lạ → trả về `'ngang'` (tâm vùng chữ `x = 480 = (80+880)/2`, kẹp `[80..880]`).
  - Đặt **`TN_KHOI=cu`** quay lại hành vi lề trái trước TQ30 (bit-exact); `TN_KHOI=ngang+khe` giữ nguyên tắt mặc định.
  - Giữ nguyên miễn trừ: 7 Chén legacy `quote-001..007`, layout khác `CLASSIC_TOP_STAGE`, và `coverMode`.
- **Nối đồng nhất + log + `metadata.json`** ([renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts#L345-L1435), [stage-preview.mjs](file:///Volumes/Data/Quotes/scripts/stage-preview.mjs#L1506-L1509)):
  - Luôn truyền `quoteBlockAlign` vào `renderInputProps` (kể cả khi `TN_KHOI=cu`), luôn in `[khoi-chu]` và luôn ghi `encodingSpec.quoteBlockAlign` vào `metadata.json` (kể cả mặc định `'ngang'`).
- **Tài liệu & kiểm thử**: cập nhật dòng `#19` + `#29` tại [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md#L69-L79) và unit test `4h8` tại [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs#L1791-L1921).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ32-khoi/`)

- **Đối chứng Chén `19` & `32` (`f=600`, [tq32-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ32-khoi/tq32-summary.json))**:
  - **`quote-019` (`f=600`)**: không đặt `TN_KHOI` khớp **`TN_KHOI=ngang`** bit-exact (**`diffPx = 0 / 2,073,600`**, `encodingSpec.quoteBlockAlign = "ngang"`); **`TN_KHOI=cu`** khớp **`TQ24/before-c19-f600.png`** bit-exact (**`diffPx = 0 / 2,073,600`**); mặc định vs `cu` khác **`35,560` px** chỉ trong vùng chữ (`bbox = X:[82..777], Y:[971..1267]`, trên `y < 832` = **`0` px**).
  - **`quote-032` (`f=600`)**: không đặt `TN_KHOI` khớp **`TN_KHOI=ngang`** bit-exact (**`diffPx = 0 / 2,073,600`**, `encodingSpec.quoteBlockAlign = "ngang"`); **`TN_KHOI=cu`** khớp **`TQ24/before-c32-f600.png`** bit-exact (**`diffPx = 0 / 2,073,600`**); mặc định vs `cu` khác **`35,949` px** chỉ trong vùng chữ (`bbox = X:[82..840], Y:[1017..1292]`, trên `y < 832` = **`0` px**).
- **Bảng 5 Chén (`cu` vs mặc định không đặt `TN_KHOI` → `ngang` tâm `480`)**:

| Chén | Ghi chú | `W` thực | `TN_KHOI=cu` (`L..R`, tâm) | Mặc định mới (`L..R`, tâm) | `diffPx` |
| :--- | :--- | ---: | :--- | :--- | ---: |
| `quote-017` | Ngắn | `528px` | `80..608` (tâm `344`) | **`216..744`** (tâm **`480`**) | `39,806` |
| `quote-010` | Ngắn | `542px` | `80..622` (tâm `351`) | **`209..751`** (tâm **`480`**) | `40,480` |
| `quote-032` | Vừa | `722px` | `80..802` (tâm `441`) | **`119..841`** (tâm **`480`**) | `35,949` |
| `quote-023` | Dài | `792px` | `80..872` (tâm `476`) | **`84..876`** (tâm **`480`**) | `52,258` |
| `quote-007` | Legacy `001–007` | `800px` | `80..880` (tâm `480`) | **Giữ `cu` `80..880`** (tâm `480`) | **`0`** |

- **Ảnh đối chứng**: [so-sanh-c19-c32-mac-dinh-vs-cu.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ32-khoi/so-sanh-c19-c32-mac-dinh-vs-cu.png).
- **Thay đổi hành vi**: **video xuất lại từ nay có khối chữ dịch ngang (`ngang`, tâm `x=480`); video đã xuất không đổi** (đặt `TN_KHOI=cu` để quay lại hành vi trước TQ30; 7 Chén cũ `001..007`, layout khác `CLASSIC_TOP_STAGE` và `coverMode` không đổi).
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` (Gate 1 & Gate 2 **PASS**, unit tests **`48/48` PASS** gồm `4h8`) và `npx tsx scripts/tq32-verify.mjs` đều **PASS**.

## TQ33 — Nhớ lựa chọn nhạc nền cuối của người dùng (`tn.bgm.lastChoice`)

### 1. Đã làm gì

- **Ghi nhớ lựa chọn cuối & nút `"Dùng lại"` tại [StoryDirectorDesk.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/StoryDirectorDesk.tsx#L82-L3338)**:
  - Thêm `normalizeBgmChoice`, `readLastBgmChoice`, `writeLastBgmChoice` (bọc `try/catch`, khoá `localStorage` **`tn.bgm.lastChoice`** gồm `{ trackFile, trackMode, trackStartSec, trackGainDb }`).
  - Mọi thao tác chọn/tải file hoặc đổi chế độ (`MIX`/`ONLY`), bắt đầu (`s`), âm lượng (`dB`) tự lưu bản ghi nhớ dùng chung toàn Studio. Bấm `"Không dùng nhạc"` chỉ gỡ nhạc khỏi Chén đó, **không xoá** bộ nhớ.
  - Ở Chén chưa có nhạc: hiện thêm nút **`Dùng lại: <file> · <mode> [· <start>s] · <gain> dB`** (chỉ hiện khi file còn trong `nhac-nen/`); bấm áp đủ 4 trường vào `props.bgm`. Khi chọn file mới ở Chén chưa có nhạc, chế độ/bắt đầu/âm lượng mặc định lấy từ bản ghi nhớ (nếu có). Nếu file không còn trong `nhac-nen/`, nút tự ẩn và không báo lỗi.
- **Sửa giữ trường `bgm.track*` khi lưu Chén ở [cupStore.ts](file:///Volumes/Data/Quotes/server/cupStore.ts#L128-L151)**: `compactCupForStorage` trước đây tự ghi đè `bgm` chỉ còn `audioMode` + `foleyPivotStyle` khiến tải lại trang bị mất nhạc đã chọn trên Chén; nay giữ lại `trackFile/trackStartSec/trackGainDb/trackMode` khi Chén có đặt nhạc (Chén không dùng nhạc giữ nguyên 100%).
- **Tài liệu & đề xuất**: cập nhật dòng `#21` + `"Thay đổi hành vi"` tại [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md#L71) và ghi đề xuất `#14` (tự động áp nhạc đã nhớ cho mọi Chén mới — tắt mặc định, chưa làm) tại [DE-XUAT.md](file:///Volumes/Data/Quotes/docs/DE-XUAT.md#L23).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ33-nho-nhac/`)

- **Ảnh kiểm thử đủ 5 bước (a)–(e)**: [bang-chung-tq33-a-den-e.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ33-nho-nhac/bang-chung-tq33-a-den-e.png) & [tq33-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ33-nho-nhac/tq33-summary.json):
  - `(a)` Chén A (`quote-017`): chọn `audio01-cut-14-34.mp3`, `MIX`, `2.5s`, `-14 dB` → `localStorage['tn.bgm.lastChoice']` lưu đủ 4 trường.
  - `(b)` Chuyển Chén B (`quote-010`, chưa có nhạc): hiện nút **`Dùng lại: audio01-cut-14-34.mp3 · MIX · 2.5s · -14 dB`**, bấm xong áp khớp đủ 4 trường.
  - `(c)` Tải lại trang, sang Chén `39` chưa có nhạc: nút **"Dùng lại"** vẫn còn, dropdown giữ trống (`""`, **không tự bật nhạc**).
  - `(d)` Bấm **"Không dùng nhạc"** ở Chén A rồi sang Chén C (`quote-032`): nút **"Dùng lại"** vẫn còn nguyên.
  - `(e)` Đổi tên tạm file trong `nhac-nen/` rồi bấm Quét lại: nút **"Dùng lại"** tự ẩn sạch, `hasMusicCardError = false`, không báo lỗi, khôi phục tên file ngay trong `finally`.
- **Chứng minh không bật ngầm**: Chén `39` (`Yêu ai`, chưa chọn nhạc) dù đang có `tn.bgm.lastChoice` trong trình duyệt vẫn giữ `props.bgm.trackFile = null`, xuất thử tạo đúng bản sạch `Chén 39 - Yêu ai.mp4` (`hasMusicTrackInMetadata = false`, không sinh `(nhac).mp4`).
- **Dọn trùng Gate 1**: đã xoá bản sao dư `public/audio/audio01-cut-14-34.mp3` (trùng SHA-256 `8f8db258...` với `nhac-nen/audio01-cut-14-34.mp3`).
- **Thay đổi hành vi**: thêm nhớ lựa chọn nhạc cuối trong Studio (`localStorage` `tn.bgm.lastChoice`), **không tự bật nhạc** cho Chén mới; khi không chọn `trackFile` cho Chén vẫn giữ mặc định TẮT & xuất bản sạch bit-exact.
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` (Gate 1 & Gate 2 **PASS**, unit tests **`48/48` PASS**) và [tq33-verify.mjs](file:///Volumes/Data/Quotes/scripts/tq33-verify.mjs) đều **PASS**.

## TQ34 — Tự động dùng lại nhạc lần trước cho Chén mới chưa render (`tn.bgm.autoReuse`, mặc định BẬT)

### 1. Đã làm gì

- **Tuỳ chọn `"Tự dùng nhạc lần trước cho Chén mới"` (mặc định BẬT)** tại [StoryDirectorDesk.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/StoryDirectorDesk.tsx#L82-L3435):
  - Thêm đọc/ghi `localStorage` cho `tn.bgm.autoReuse` (`'1'` / `'0'`, **mặc định `'1'`** khi khoá chưa tồn tại; bỏ tick lưu `'0'` và giữ qua các lần mở Studio) và `tn.bgm.optOutCups` (danh sách id Chén đã bấm **"Không dùng nhạc"**). Ô tick luôn hiện ngay trong khối "Nhạc nền tuỳ chọn" khi có `tn.bgm.lastChoice`.
  - Khi đang bật và mở Chén thoả đủ 3 điều kiện (chưa có `props.bgm.trackFile`, `status !== 'completed'`, không nằm trong `tn.bgm.optOutCups`) kèm file nhớ còn trong `nhac-nen/` → tự áp đủ 4 trường và hiện rõ dòng **`tự áp từ lần trước · bấm "Không dùng nhạc" để gỡ`** (`data-testid="bgm-auto-applied-note"`).
  - Bấm **"Không dùng nhạc"** ghi id Chén vào `tn.bgm.optOutCups` (rời/quay lại không tự áp lại); chọn lại nhạc cho Chén đó sẽ gỡ id khỏi `optOutCups`. Nút **"Dùng lại"** (TQ33) giữ nguyên cho lúc bỏ tick hoặc Chén `completed` / `optOut`.
- **Gate 1 miễn trừ `trackFile` hợp lệ trong `data/cups/`** tại [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs#L139-L147): miễn kiểm tra chuỗi `.mp3` cho riêng dòng `"trackFile": ...` trong `data/cups/*.json` (do Chén 39 đã chọn nhạc `nhac-nen/` từ Studio), vẫn chặn mọi file/tham chiếu `.mp3` khác ngoài `nhac-nen/`.
- **Tài liệu & đề xuất**: cập nhật dòng `#21` + `"Thay đổi hành vi"` tại [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md#L71) và đánh dấu mục `#14` tại [DE-XUAT.md](file:///Volumes/Data/Quotes/docs/DE-XUAT.md#L23) thành `đã thành task TQ34 (mặc định BẬT, bỏ tick để tắt)`.

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ34-tu-dung-nhac/`)

- **Ảnh kiểm thử đủ 6 bước (a)–(f)**: [bang-chung-tq34-a-den-f.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ34-tu-dung-nhac/bang-chung-tq34-a-den-f.png) & [tq34-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ34-tu-dung-nhac/tq34-summary.json):
  - `(a)` Bỏ tick (`tn.bgm.autoReuse = "0"`): mở Chén `39` (`draft`) → không tự áp nhạc (`selectVal = ""`), hiện nút **"Dùng lại"**.
  - `(b)` Mặc định BẬT (chưa đặt khoá `tn.bgm.autoReuse`): mở Chén `39` chưa render → ô tick BẬT, tự áp đủ `audio01-cut-14-34.mp3 · MIX · 2.5s · -14 dB` và hiện dòng `tự áp từ lần trước · bấm "Không dùng nhạc" để gỡ`.
  - `(c)` Mở Chén đã render (`quote-017`, `completed`) → không tự áp (`selectVal = ""`).
  - `(d)` Bấm **"Không dùng nhạc"** ở Chén `39` (`optOutCups = ["quote-039"]`), rời sang Chén `10` rồi quay lại Chén `39` → không tự áp lại.
  - `(e)` Tải lại trang → ô tick vẫn BẬT (`true`).
  - `(f)` Đổi tên tạm file trong `nhac-nen/` → mở Chén `32` (`draft`): không áp, nút **"Dùng lại"** ẩn sạch, `hasMusicCardError = false`.
- **Đối chứng xuất bản sạch vs `(nhac).mp4` trên Chén `39`**:
  - Xuất đồng thời bản sạch `Chén 39 - Yêu ai.mp4` (`aac-128k-48khz`) và bản có nhạc tự áp `Chén 39 - Yêu ai (nhac).mp4` (`aac-192k-48khz`, `trackFile = audio01-cut-14-34.mp3`, `MIX`, `2.5s`, `-14 dB`); đối chiếu `f=600` của bản sạch trước/sau: `shaMatch = true`, **`diffPx = 0 / 2,073,600`**.
- **Thay đổi hành vi**: thêm tự áp nhạc nhớ cho Chén mới chưa render (**mặc định BẬT**, bỏ tick để tắt); không đổi `BgmController`, schema, thứ tự file hay bản sạch TikTok.
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` (Gate 1 & Gate 2 **PASS**, unit tests **`48/48` PASS**) và [tq34-verify.mjs](file:///Volumes/Data/Quotes/scripts/tq34-verify.mjs) đều **PASS**.

## TQ35 — Bỏ 2 tấm nền H5 (`H5 mành thưa`) & G1 (`G1 khung cửa`) khỏi thư viện `ts` (còn 5 tấm)

### 1. Đã làm gì

- **Thu gọn thư viện về 5 tấm** tại [paperLibrary.ts](file:///Volumes/Data/Quotes/src/theme/paperLibrary.ts#L1-L185):
  - Bỏ `'h5'` và `'g1'` khỏi `PAPER_LIBRARY_IDS` (thứ tự xoay vòng mới: `['g3', 'g5', 'h6', 'h1', 'g4']`, công thức `(hashPaperSeed(jobId) >>> 9) % 5`), `PAPER_LIBRARY_DISPLAY_ORDER` (`['g3', 'g4', 'g5', 'h1', 'h6']`), `PAPER_LIBRARY_META` và `PAPER_TEXTURE_VALUES`.
  - Đồng bộ mảng `ids` xuất mặt nạ mực còn 5 tấm tại [nen-chinh-tam.mjs](file:///Volumes/Data/Quotes/scripts/nen-chinh-tam.mjs#L318-L325). Studio UI [PaperTestPanel.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/PaperTestPanel.tsx#L401-L428) đọc trực tiếp từ `PAPER_LIBRARY_DISPLAY_ORDER` nên ô **Ép tấm** tự động chỉ còn 5 nút `G3, G4, G5, H1, H6`.
- **Chuyển ảnh cũ sang thư mục lưu trữ (KHÔNG xoá)**:
  - Chuyển nguyên file `public/nen-giay/thu-vien/{h5,g1}.png` và `public/nen-giay/thu-vien/muc/{h5,g1}.png` sang [thu-vien-loai/](file:///Volumes/Data/Quotes/public/nen-giay/thu-vien-loai/) (`h5.png`, `g1.png`, `muc/h5.png`, `muc/g1.png`), và ghi rõ lý do + ngày `02/12` tại [README.md](file:///Volumes/Data/Quotes/public/nen-giay/thu-vien/README.md).
- **Tương thích ngược không crash khi gặp `ts:h5` / `ts:g1`**:
  - Bổ sung `DEPRECATED_PAPER_LIBRARY_IDS` & `isDeprecatedTsPaperTexture` ở [paperLibrary.ts](file:///Volumes/Data/Quotes/src/theme/paperLibrary.ts#L19-L185): `normalizePaperTexture`, `resolveTsLibrarySheet`, [videoSchema.ts](file:///Volumes/Data/Quotes/src/schemas/videoSchema.ts#L170-L176) (`z.preprocess` cho `paperTexture`) và `sanitizePaperOverride` ở [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts#L381-L389) khi nhận `ts:h5` / `ts:g1` đều tự đưa về `'ts'` (xoay vòng 5 tấm) và in cảnh báo `[nen-giay] ts:<id> đã bị loại (TQ35), dùng xoay vòng`, không ném lỗi.
- **Tài liệu & kiểm thử tự động**: cập nhật dòng 26 và hàng `#29` tại [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md#L79), cập nhật assertion `quote-030` (`h1` dưới mod 5) và bổ sung unit test `4h2b` TQ35 tại [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs#L1331-L1522).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ35-bo-h5-g1/`)

- **Unit test 250 `jobId` + fallback** (`4h2b` trong `npm run qa:ci`, tổng **`49/49` unit checks PASS**):
  - Duyệt `quote-001..quote-250`: chỉ trả về 5 tấm `g3, g5, h6, h1, g4` (tuyệt đối không ra `h5`/`g1`), tất định 100%, phân bố đều **`{ g3: 45, g5: 39, h6: 58, h1: 56, g4: 52 }`**.
  - Truyền `ts:h5` / `ts:g1` vào `normalizePaperTexture`, `resolvePaperBgConfig`, `resolveTsLibrarySheet`, `sanitizePaperOverride`, `VideoInputSchema.safeParse`: không lỗi, đều trả `'ts'` (hoặc tấm xoay vòng) và in đủ log `[nen-giay] ts:h5 đã bị loại (TQ35), dùng xoay vòng` / `[nen-giay] ts:g1 đã bị loại (TQ35), dùng xoay vòng`.
- **Đối chứng bit-exact `f=600`** ([tq35-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ35-bo-h5-g1/tq35-summary.json)):
  - `quote-019` (`TN_NEN_TAM=ts:g3`): `shaMatch = true`, **`diffPx = 0 / 2,073,600`**.
  - `quote-019` (`TN_NEN_TAM=ts:g4`): `shaMatch = true`, **`diffPx = 0 / 2,073,600`**.
  - `quote-032` (`TN_NEN_TAM=ts:g3`, nạp từ `HEAD` do `quote-032.json` vắng trên workspace): `shaMatch = true`, **`diffPx = 0 / 2,073,600`**.
  - Chén cũ `quote-007` (mặc định `p5`): `shaMatch = true`, **`diffPx = 0 / 2,073,600`**; cả `quote-001..007` giữ `paperTexture = 'p5'`.
- **Ảnh chụp Studio UI panel `"Thử nền giấy"`**: [studio-thu-nen-5-tam.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ35-bo-h5-g1/studio-thu-nen-5-tam.png) — xác nhận DOM và hình ảnh chỉ hiện đúng 5 nút Ép tấm (`G3 rèm mỏng`, `G4 một vệt`, `G5 chiều muộn`, `H1 góc chạm`, `H6 kính mờ`), không còn `H5` hay `G1`.
- **Bảng hệ quả tất cả Chén `MINIMAL_LIGHT` hiện có trong `data/cups/*.json`** (34 Chén trên disk: **12 giữ nguyên**, **22 đổi tấm** gồm **7 Chén trước đây dùng `g1`/`h5`**; không làm cơ chế ghim Chén):

| Chén | Tên | Trước (`% 7`) | Sau (`% 5`) | Lật X | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `quote-001..007` (7 Chén) | Câu đơn / Ngược lối / Câu đơn / Lốp / Trốn / Say / Chấm công | `p5` (cũ) | `p5` (cũ) | theo seed | Giữ nguyên `p5` (legacy) |
| `quote-010` | Người nhà | `g5` | `h6` | Có | Đổi tấm |
| `quote-012` | Vitamin Em | `h1` | `g3` | Có | Đổi tấm |
| `quote-014` | Thứ 2 | `g5` | `h6` | Có | Đổi tấm |
| **`quote-017`** | **Cập nhật** | **`g1` (đã loại)** | **`g5`** | Không | **Trước dùng `g1` -> đổi tấm** |
| `quote-018` | Đường lui | `g5` | `h6` | Có | Đổi tấm |
| `quote-019` | Điều kỳ diệu | `g3` | `g4` | Không | Đổi tấm |
| **`quote-020`** | **Dừng lại cũng là bản lĩnh** | **`g1` (đã loại)** | **`g5`** | Không | **Trước dùng `g1` -> đổi tấm** |
| `quote-021` | Câu dặn | `h1` | `g3` | Có | Đổi tấm |
| `quote-022` | Phò mã | `g3` | `g4` | Không | Đổi tấm |
| **`quote-023`** | **Góc nghiêng** | **`h5` (đã loại)** | **`h1`** | Có | **Trước dùng `h5` -> đổi tấm** |
| `quote-024` | Nốt ruồi | `h6` | `h6` | Không | Giữ nguyên `h6` |
| `quote-025` | Trung hoà | `h1` | `g3` | Có | Đổi tấm |
| `quote-026` | Chủ ngữ | `g3` | `g4` | Không | Đổi tấm |
| **`quote-027`** | **Danh xưng** | **`h5` (đã loại)** | **`h1`** | Có | **Trước dùng `h5` -> đổi tấm** |
| **`quote-028`** | **Lỗi tại em** | **`g1` (đã loại)** | **`g5`** | Không | **Trước dùng `g1` -> đổi tấm** |
| `quote-029` | Đảo cực | `h1` | `g3` | Có | Đổi tấm |
| `quote-030` | Chữ ngỡ | `g5` | `h1` | Có | Đổi tấm |
| `quote-031` | Ghé qua | `g4` | `g4` | Không | Giữ nguyên `g4` |
| **`quote-033`** | **Hoang đường** | **`g1` (đã loại)** | **`h6`** | Không | **Trước dùng `g1` -> đổi tấm** |
| `quote-034` | Mấy mùa | `g5` | `h1` | Có | Đổi tấm |
| `quote-035` | Cần thơ | `g3` | `g3` | Không | Giữ nguyên `g3` |
| `quote-036` | Giữa dòng | `h1` | `g5` | Có | Đổi tấm |
| **`quote-037`** | **Gần hơn** | **`g1` (đã loại)** | **`h6`** | Không | **Trước dùng `g1` -> đổi tấm** |
| `quote-038` | Cầm thì khổ | `g5` | `h1` | Có | Đổi tấm |
| `quote-039` | Yêu ai | `g4` | `g4` | Không | Giữ nguyên `g4` |
| `quote-040` | Lời hẹn cũ | `h6` | `h6` | Không | Giữ nguyên `h6` |
| `quote-041` | Thuyền giấy | `g4` | `g5` | Có | Đổi tấm |

> *Ghi chú*: `quote-032.json` hiện đã bị xoá khỏi workspace (nên không tính vào 34 Chén trên disk); đối chiếu theo `HEAD`: `quote-032` (`MINIMAL_LIGHT`, `flipX = true`) chuyển từ `h1` (`% 7`) sang `g5` (`% 5`). Các Chén `MINIMAL_DARK`/`WARM_NOIR` (`008`, `009`, `011`, `015`) vẫn giữ nền cũ, không đổi.

- **Thay đổi hành vi**: thư viện `ts` chuyển từ xoay vòng 7 tấm sang 5 tấm (`g3, g5, h6, h1, g4`), các Chén `MINIMAL_LIGHT` không phải legacy/không ép tấm `ts:<id>` khi xuất lại sẽ chia lại trên 5 tấm (video đã xuất sẵn không đổi); mọi giá trị cũ `ts:h5` / `ts:g1` không lỗi mà tự rơi về `'ts'` kèm log `[nen-giay]`.
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` (Gate 1 & Gate 2 **PASS**, unit tests **`49/49` PASS**) và [tq35-verify.mjs](file:///Volumes/Data/Quotes/scripts/tq35-verify.mjs) đều **PASS**.

## TQ36 — Bìa "nhãn hộp trà": tự nâng cảnh khi có vật nằm dưới chân nhân vật (Chén 42)

### 1. Đã làm gì

- **Mở rộng `computeNhanCoverLayout` & `validateCoverLayout`** tại [coverLayout.ts](file:///Volumes/Data/Quotes/src/theme/coverLayout.ts#L87-L1115):
  - Thêm `bottomPadding: 8` (`maxAllowedBottom = 985 - 8 = 977`) và `minScale: 0.5` vào `COVER_NHAN_LAYOUT.stageWindow`; thêm `stageLiftDeltaPx` và `depthBelowFootPx` vào `ComputedCoverLayout`.
  - Giữ nguyên công thức `footTargetY = 960` cho mọi cảnh đã vừa (`screenBBox.y1 <= 977`, 0 pixel đổi trên 7 bìa cũ). Khi có vật nằm dưới chân khiến `screenBBox.y1 > 977`, tự nâng cả cảnh (`containerTop`, `footScreenY`, `screenBBox`) lên `delta = screenBBox.y1 - 977`; nếu sau khi nâng mà chạm đỉnh `y0 < 640`, hạ dần `scale` từng bước `0.02` tới sàn `0.5` để thu vừa cửa sổ (`y0 >= 640`, `y1 <= 977`). Khi tới sàn `0.5` vẫn không vừa, `validateCoverLayout` vẫn giữ nguyên điều kiện chặn như cũ.
  - Khi có nâng cảnh (`stageLiftDeltaPx > 0`), thêm cảnh báo vàng không chặn: `Cảnh có phần dưới chân nhân vật (<N>px): đã nâng cảnh <delta>px`.
- **Lưu & bảo toàn `coverFootY` trong `metadata.json`** tại [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts#L1118-L1770): ghi `coverFootY` (= `layout.footScreenY`) khi xuất bìa và bảo toàn trường này khi render lại video.
- **Tài liệu & kiểm thử tự động**: cập nhật hàng `#20` + `"Thay đổi hành vi"` tại [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md#L70) và thêm unit test `4h7b` (nhánh nâng cảnh, hạ `scale` chạm đỉnh `640`, chặn khi vẫn vượt ở sàn `0.5`, cảnh vừa giữ `960`) tại [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs#L1910-L2020).

### 2. Bằng chứng thực tế (`qa-artifacts-ci/TQ36-bia/`)

- **Xuất bìa Chén 42 (`Say cả đời`) thành công cả qua CLI & Studio API**:
  - CLI `npm run bia -- quote-042` & Studio endpoint `POST /api/cups/quote-042/cover`: xuất thành công `chen-42-bia.png` (lưu bản đối chứng tại [chen-42-bia.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ36-bia/chen-42-bia.png)), `metadata.json` ghi rõ `"coverFootY": 943`.
  - Thông số Chén 42 ([tq36-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ36-bia/tq36-summary.json)): `coverFrame = 425f` (`pivot = 619f`), `scale = 1.06`, `depthBelowFootPx = 34px`, **`delta = 17px`**, **`coverFootY = 943px`**, `screenBBox = { x0: 140, y0: 812, x1: 940, y1: 977 }`, `contrastRatio = 9.72:1`, cảnh báo vàng: `Cảnh có phần dưới chân nhân vật (34px): đã nâng cảnh 17px`.
- **Đo mực thật dưới cùng Chén 42 vs `screenBBox.y1`**:
  - Mực thật mép đáy mái ngói nằm tại **`actualInkMaxY = 974px`** (`y = 972..974`, `0px` mực từ `y = 975..985`), so với `screenBBox.y1 = 977px` chỉ chênh **`3px`** (`<= 6px`). Vì ước lượng sát mực thật, **không cần ghi đề xuất mới** vào `docs/DE-XUAT.md`.
- **7 bìa cũ xuất lại bit-exact (`diffPx = 0 / 2,073,600`)** so với baseline trước sửa:
  - `quote-015`: `diffPx = 0`, `quote-017`: `diffPx = 0`, `quote-019`: `diffPx = 0`, `quote-021`: `diffPx = 0`, `quote-032` (từ `HEAD`): `diffPx = 0`, `quote-011`: `diffPx = 0`, `quote-008`: `diffPx = 0`.
- **Ảnh so sánh 2× cạnh nhau**: [so-sanh-2x-chen42-va-chen17.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ36-bia/so-sanh-2x-chen42-va-chen17.png) — kiểm tra mắt xác nhận mái ngói cổ ở Chén 42 nằm trọn vẹn trong cửa sổ hình, không bị cắt mép dưới, cách xa tiêu đề `SAY CẢ ĐỜI`; Chén 17 giữ nguyên từng pixel.
- **Thay đổi hành vi**: bìa `nhan` tự nâng cảnh (và hạ `scale` tối đa về sàn `0.5` nếu chạm đỉnh `640`) khi có phần nằm dưới chân nhân vật đẩy đáy vượt `977`, đồng thời ghi `coverFootY` vào `metadata.json`; cảnh đã vừa, kiểu `lon` và video thường (`coverMode=false`) không đổi.
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` (Gate 1 & Gate 2 **PASS**, unit tests **`50/50` PASS** gồm `4h7b` TQ36) và [tq36-verify.mjs](file:///Volumes/Data/Quotes/scripts/tq36-verify.mjs) đều **PASS**.

## TQ37 — Trạng thái "Đã cất" cho Chén (`shelved`) & Điều tra nguyên nhân Chén 32 về `draft`

### 1. Đã làm gì

- **Cờ hiển thị `shelved?: boolean` + `shelvedAt?: string`** (không đổi `status` hay `publishTrack`, không xoá dữ liệu):
  - Bổ sung vào `CupRecord` tại [cupStore.ts](file:///Volumes/Data/Quotes/server/cupStore.ts#L40-L43) và [types.ts](file:///Volumes/Data/Quotes/studio-ui/src/types.ts#L103-L104); `dehydrateCupForDisk` ([cupStore.ts](file:///Volumes/Data/Quotes/server/cupStore.ts#L129-L143)) giữ nguyên `shelved: true` & `shelvedAt` khi lưu và xoá sạch trường thừa khi bỏ cất.
  - Cập nhật `PUT /api/cups/:id` tại [server/index.ts](file:///Volumes/Data/Quotes/server/index.ts#L414-L432) & thêm `studioApi.setCupShelved` tại [api.ts](file:///Volumes/Data/Quotes/studio-ui/src/api.ts#L203-L210): khi chỉ đổi `shelved`, giữ nguyên hoàn toàn `status`, `progress`, `videoUrl`, `captionText`, `props` và không đụng `output/`/Airtable.
- **Sidebar `"Cất"` / `"Đã cất (N)"` / `"Bỏ cất"`** tại [CupQueueSidebar.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/CupQueueSidebar.tsx#L127-L1490):
  - Thêm nút nhỏ **`Cất`** trên từng Chén ở cả tab `"Đang làm"` và `"Đã làm"`, hiện chip **`Đã cất (N)`** dưới thanh tab chính khi có Chén đang cất (`N > 0`), trong tab `"Đã cất"` hiện nhãn trạng thái gốc (`Nháp` / `Đã xuất` / `Đã đăng` / `Lỗi`) kèm nút **`Bỏ cất`** trả về đúng tab cũ.
  - Đếm `"Đang làm"`, `"Đã làm"`, `"Tất cả / Chờ đăng / Đã đăng"`, tỷ trọng `40·30·20·10` và cảnh báo DNA đều lọc `!cup.shelved`. Nếu đang mở đúng Chén vừa cất, `handleSetCupShelved` tại [App.tsx](file:///Volumes/Data/Quotes/studio-ui/src/App.tsx#L1135-L1178) chuyển sang Chén kế tiếp trong cùng tab (hoặc trạng thái rỗng nếu hết).
- **Loại khỏi mọi thao tác hàng loạt & tự động**:
  - Bỏ checkbox chọn hàng loạt & ẩn nút Xuất Lô ở tab `"Đã cất"`; chặn chọn/nạp hàng loạt trong [App.tsx](file:///Volumes/Data/Quotes/studio-ui/src/App.tsx#L68-L1460); `enqueueCupsForRender` ([renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts#L670-L673)) bỏ qua mọi Chén có `cup.shelved === true`; `syncAllCupsToAirtableTracker` ([airtableCupTracker.ts](file:///Volumes/Data/Quotes/studio-ui/src/airtableCupTracker.ts#L1031-L1037)) bỏ qua Chén đã cất.
- **Kiểm thử & tài liệu**: thêm unit test `4h11` tại [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs#L2260-L2318) và cập nhật hàng `#28` + `"Thay đổi hành vi"` tại [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md#L78).

### 2. Kết quả điều tra nguyên nhân Chén 32 tự về `draft` (chỉ báo cáo, không sửa)

- **Nguồn gốc trong code**: hàm `setCupDraftOnDisk(cupId)` tại [tq34-verify.mjs](file:///Volumes/Data/Quotes/scripts/tq34-verify.mjs#L209-L243):
  - Dòng 242–243 gọi `setCupDraftOnDisk('quote-039')` và `setCupDraftOnDisk('quote-032')` **trước** khối `try/finally` sao lưu/khôi phục file. Hàm này đặt `d.status = 'draft'` trực tiếp lên `data/cups/quote-032.json` mà **giữ nguyên** `d.progress` (`100`) và `d.videoUrl`.
- **Dấu vân tay khớp 100% `HEAD:data/cups/quote-032.json` (commit `540d688`)**:
  - `status: "draft"`, nhưng vẫn còn `"progress": 100` và `"videoUrl": "/output/quote-032/...mp4?v=1795869690449"` (`2026-11-28T12:41:30.449Z`). Các đường UI/API chính thức khác như `reopenCupAsDraft` (`PUT /api/cups/:id` `resetToDraft: true`) đều đặt `progress: 0`, còn nạp Gói Chén mới tạo object không có `videoUrl` — chỉ `setCupDraftOnDisk` trong `tq34-verify.mjs` để lại cặp `status: "draft"` + `progress: 100` + `videoUrl`.
- **Điều kiện có thể xảy ra lại**: (1) `tq34-verify.mjs` gặp lỗi trước khi vào `try` (ví dụ chưa `npm run ui:build` ở dòng 250–252 sau khi dòng 243 đã ghi đĩa), (2) script bị ngắt ngang bằng `SIGKILL`/timeout giữa lúc chạy khiến `finally` không kịp khôi phục, hoặc (3) chạy `tq34-verify.mjs` song song khi Studio đang mở/lưu Chén.
- **Đề xuất**: đã ghi dòng `#15` tại [DE-XUAT.md](file:///Volumes/Data/Quotes/docs/DE-XUAT.md#L24) (chỉ báo cáo, chưa sửa `tq34-verify.mjs`).

### 3. Bằng chứng thực tế (`qa-artifacts-ci/TQ37-da-cat/`)

- **Ảnh kiểm thử đủ bước (a)–(e)**: [bang-chung-tq37-a-den-e.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ37-da-cat/bang-chung-tq37-a-den-e.png) & [tq37-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/TQ37-da-cat/tq37-summary.json):
  - `(a)` Cất Chén nháp (`quote-996-tq37-draft`, `Nháp`): biến khỏi `"Đang làm"` (`1 → 0`), chuyển giao diện chính, hiện trong `"Đã cất (1)"` giữ nguyên trạng thái `Nháp`.
  - `(b)` Cất Chén `completed` (`quote-044`, `Đã xuất`): biến khỏi `"Đã làm"` (`41 → 40`), hiện trong `"Đã cất (2)"`.
  - `(c)` Dừng hẳn server 1, khởi động server 2 và tải lại trang: cả 2 Chén vẫn ở `"Đã cất (2)"`. Trích `data/cups/quote-044.json` lúc đang cất: `{ "id": "quote-044", "status": "completed", "shelved": true, "shelvedAt": "2026-12-02T03:30:55.663Z" }` (và nháp: `{ "id": "quote-996-tq37-draft", "status": "draft", "shelved": true, "shelvedAt": "2026-12-02T03:30:54.774Z" }`).
  - `(d)` Bỏ cất cả 2 Chén: `quote-996-tq37-draft` trở về `"Đang làm (1)"`, `quote-044` trở về `"Đã làm (41)"`, nội dung và `status` nguyên vẹn.
  - `(e)` Tab `"Đã cất"` không có ô tick chọn hàng loạt; `POST /api/render/enqueue` gửi cả 2 id đang cất trả `enqueued: []` (`0` Chén vào hàng đợi); **`output/` không đổi** (`outputUntouched = true`) và **không có request Airtable nào được gửi** (`airtableCallCount = 0`).
- **Thay đổi hành vi**: thêm trạng thái hiển thị **"Đã cất"** (`shelved`/`shelvedAt`) trên Studio UI + lưu đĩa; Chén đã cất bị loại khỏi tab chính, chọn hàng loạt, hàng đợi render và đồng bộ Airtable hàng loạt; không xoá dữ liệu hay đổi `status`/`output`/Airtable.
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` (Gate 1 & Gate 2 **PASS**, unit tests **`51/51` PASS** gồm `4h11` TQ37) và [tq37-verify.mjs](file:///Volumes/Data/Quotes/scripts/tq37-verify.mjs) đều **PASS**.

## TQ38 — Cài skill `unslop-anything` (MIT) & Review giao diện Studio (`studio-ui/src/**`, KHÔNG sửa code)

### 1. Kiểm tra an toàn gói bên thứ ba & Cài theo dự án

- **Kiểm trước khi chạy** (`github.com/erkamyaman/unslop-anything`, phiên bản `3.4.0`, giấy phép **MIT**):
  - `package.json`: **0 dependency**, không có hook `postinstall`/`preinstall`/`install`; `scripts` chỉ có `test`.
  - `cli/install.js`: chỉ dùng `fs`, `os`, `path` chuẩn Node; **không gọi mạng**, không dùng `child_process`/`exec`/`spawn`; tham số `--dir <folder>` chỉ chép `skills/unslop-anything` vào `<folder>/unslop-anything`.
  - `skills/unslop-anything/scripts/detect.js`: chỉ dùng `fs` và `path`, không dependency, không gọi mạng, chỉ đọc tĩnh mã nguồn.
- **Lệnh cài đã chạy**:
  - `npx --yes unslop-anything --dir .agents/skills` (chạy tại `/Volumes/Data/Quotes`).
  - Đường dẫn cài đặt: [unslop-anything](file:///Volumes/Data/Quotes/.agents/skills/unslop-anything/) (`SKILL.md`, `agents/`, `reference/`, `scripts/detect.js`), **chỉ ghi đúng vào `.agents/skills/unslop-anything/`** (không ghi ra `~/.claude` hay đụng `sang-tac-tra-nguoi`). Không tạo `.unslop-anything/chart.md` ngoài ý muốn.
  - **Nhận diện trong Antigravity**: `unslop-anything` đã xuất hiện trong danh sách `<skills>` phiên làm việc hiện tại (`SKILL.md` có đầy đủ YAML frontmatter `name` & `description`).

### 2. Kết quả Review `studio-ui/src/**` (chỉ chẩn đoán, KHÔNG sửa 1 dòng code)

- **Báo cáo đầy đủ**: [REVIEW-STUDIO-UI.md](file:///Volumes/Data/Quotes/docs/REVIEW-STUDIO-UI.md) (kèm ảnh quan sát chạy thật tại `qa-artifacts-ci/TQ38-review-studio/` — `studio-1440-archived.png`, `studio-1440-music-and-paper.png`, `studio-1280-800.png`).
- **Detector**: `node .agents/skills/unslop-anything/scripts/detect.js studio-ui/src --platform web --json` → **`116` hits** (`20` Noticeable: `15` `placeholder-label`, `3` `focus-removed`, `1` `clickable-div` lặp cho 41 thẻ Chén, `1` `nested-cards`; `96` Minor gồm `56` `emoji-icon`, `15` `sparkle-icon`, `12` `tracked-caps-label`, `8` `status-dot`, `2` `buzzword-copy`, `1` `decorative-pulse`, `1` `reduced-motion`, `1` `transition-all`).
- **Điểm đánh giá (thang 24)**: **`17 / 24` (`Outpatient`)** — `Task path 3 · Truth 4 · Native fit ~2 · States 3 · Access ~2 · Specificity 3` (`Performance: Not profiled`).
- **5 mục nên sửa trước** (đã ghi trạng thái `chờ` ở [DE-XUAT.md](file:///Volumes/Data/Quotes/docs/DE-XUAT.md#L25-L29), chưa sửa):
  1. **Sidebar Chén** (`CupQueueSidebar.tsx:465-595`): tách thẻ Chén từ `<div onClick>` sang `<button>` chuẩn cho bàn phím/screen reader, nâng chữ phụ lên `>= 11px` & chuyển `sceneId` dài vào tooltip *(vì sao: bấm chọn nhiều nhất hằng ngày; công: **M ~2–3h**)*.
  2. **Thử nền giấy & Bìa** (`PaperTestPanel.tsx:380-485`, `LivePhonePreview.tsx:1805-1865`): mở rộng nhãn `w-9 → w-14`, ẩn/gộp 2 hàng `Sáng/Màu` bị khoá khi dùng `ts`, neo nút **Xuất bìa** gần Preview *(vì sao: mở Thử nền giấy đẩy Xuất bìa & Caption khuất dưới `920px`; công: **S ~1h**)*.
  3. **Ô Nhạc nền** (`StoryDirectorDesk.tsx:1424,3250-3492`): đặt lối nhảy nhanh tới `"Nhạc nền"` ở đầu cột giữa hoặc thu gọn ngăn ít dùng & bỏ card lồng card *(vì sao: khối nhạc nằm đáy cột cuộn `3,196px`; công: **M ~2h**)*.
  4. **Focus ring & Nhãn ô nhập** (`LivePhonePreview.tsx:1826,1112,1242`, `StoryDirectorDesk.tsx:1344`, `15` input `placeholder-label`): thay `focus:outline-none` bằng `focus-visible:ring-2` & thêm `<label>`/`aria-label` *(vì sao: mất con trỏ khi dùng phím & mất gợi ý khi nhập; công: **S ~1.5h**)*.
  5. **Chữ kỹ thuật & Emoji/Sparkles thừa** (`StoryDirectorDesk.tsx:1428,3023`, `PaperTestPanel.tsx:320`): đổi copy tiếng Anh (`Universal Stage Script Engine · Seamless Loop`) sang tiếng Việt gọn & giảm emoji/sparkles trang trí *(vì sao: giảm nhiễu mắt khỏi câu thơ & trạng thái đăng bài; công: **S ~1h**)*.
- **Xác nhận không sửa mã**: `git status -s studio-ui/src src/` **trống hoàn toàn**; `npm run typecheck` và `npm run ui:build` **PASS**.
- **Thay đổi hành vi**: không có; chỉ thêm skill `.agents/skills/unslop-anything/` và tài liệu review/đề xuất.

## TQ39 — Sửa nhanh giao diện Studio: mục 2, 4, 5 của `docs/REVIEW-STUDIO-UI.md`

- **Phạm vi**: chỉ sửa trong `studio-ui/src/components/**` (8 file); **không** đụng `src/**`, video, bìa, nền giấy, chữ quote, sân khấu, Sidebar Chén (mục 1), hay ô Nhạc nền (mục 3); cập nhật trạng thái mục `2, 4, 5` trong [DE-XUAT.md](file:///Volumes/Data/Quotes/docs/DE-XUAT.md#L26-L29) thành `đã làm TQ39` (giữ mục `#16` và `#18` ở trạng thái `chờ`).

### 1. Mục 2 — "Thử nền giấy" & Xuất bìa + Caption (`1440×920` & `1280×800`)

- [PaperTestPanel.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/PaperTestPanel.tsx):
  - Nới nhãn hàng `w-9` → `w-14 whitespace-nowrap` (`Giấy`, `Ép tấm`, `Sáng`, `Màu`, `Mực`, `Kiểu chữ`, `Cỡ chữ`): đo DOM sau sửa toàn bộ nhãn **1 dòng** (`width: 56px`, `"Kiểu chữ"` từ `height: 34px` xuống `19px`, `singleLine: true`).
  - Khi nền là `ts` (`isTsMode = true`): ẩn 2 hàng `Sáng` và `Màu` bị khoá, thay bằng 1 dòng chú thích gọn `[data-testid="paper-test-ts-note"]`: `"Sáng & Màu: đã khoá theo nền ts (Tắt · Xám kem)"`; logic khoá (`normalizePanelSelection`, `effectiveLight`, `effectiveTone`) giữ nguyên 100% — kiểm click sang `Nền cũ (p5)` vẫn mở lại `Sáng` & `Màu`, bấm về `Như hiện tại (ts)` ẩn lại gọn.
- [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx):
  - Neo cụm **`Kiểu bìa / Xuất bìa`** và **`Caption TikTok`** (`p-2`, textarea `rows={2}`) lên ngay dưới thanh `Cover chống spoiler / Xem Cover 3:4` (phía trên `Thử nền giấy` — không còn bị đẩy xuống đáy khi mở `Thử nền giấy`).
- **Ảnh & toạ độ trước / sau** (`qa-artifacts-ci/TQ39-studio-ui/`):
  - Trước (`before-1440x920-paper-open.png`, `before-1280x800-paper-open.png`, cuộn `0` với `Thử nền giấy` mở):
    - `export-cover-btn`: `top=1820, bottom=1856` (`visibleIn920 = false`, `visibleIn800 = false`).
    - `caption-panel`: `top=1329, bottom=1544` (`visibleIn920 = false`).
  - Sau (`after-1440x920-paper-open.png`, `after-1440x920-paper-open-scrolled.png`, `after-1280x800-paper-open.png`, cuộn `0` với `Thử nền giấy` mở):
    - `1440×920`: `export-cover-btn` ở `top=664, bottom=696` (`visibleIn920 = true`), `caption-panel` ở `top=704, bottom=851` (`visibleIn920 = true`), thanh mở `Thử nền giấy` bắt đầu ở `top=859` (hiện ngay trong cửa sổ 920px).
    - `1280×800`: `export-cover-btn` ở `top=664, bottom=696` (`visibleIn800 = true`), `caption-panel` bắt đầu ở `top=704` ngay dưới Preview.

### 2. Mục 4 — Focus bàn phím (`:focus-visible`) & 15 ô nhập có nhãn truy cập

- **Kiểm tra phím `Tab` (ảnh `after-1440x920-focus-visible.png`)**:
  - `cover-style-select` (`LivePhonePreview.tsx`), `quoteTextareaRef` (`StoryDirectorDesk.tsx`), `SKILL.md` readOnly textarea (`GeminiSkillInstallModal.tsx`) và các ô nhập vừa gắn nhãn đều giữ nguyên giao diện khi dùng chuột (`focus:outline-none`) và hiện rõ vòng ring màu `tea-accent` khi điều hướng bằng phím `Tab` (`matches(':focus-visible') === true`, `boxShadow` đo thực tế tại Chrome headless: `rgba(206, 71, 46, 0.5–0.6) 0px 0px 0px 2px`).
- **Đối chiếu đủ 15 ô nhập `placeholder-label` đã có nhãn** (kèm 3 `<textarea>` bổ sung không đổi chữ hiển thị):
  1. `AirtableSyncModal.tsx` (`tokenInput`): `aria-label="Mã Personal Access Token Airtable"`
  2. `AirtableSyncModal.tsx` (`searchQuery`): `aria-label={isKhoCauActive ? 'Tìm kiếm trong Kho câu' : 'Tìm kiếm trong bảng Airtable'}`
  3. `CupQueueSidebar.tsx` (`newTitle`): `aria-label="Tiêu đề ngắn cho Chén mới"`
  4. `CupQueueSidebar.tsx` (`newRawText`): `aria-label="Nội dung đoạn thơ hoặc quote cho Chén mới"`
  5. `CupQueueSidebar.tsx` (`archiveSearch`): `aria-label="Tìm Chén trong danh sách Đã làm"`
  6. `GeminiBundleImportModal.tsx` (`rawPaste`): `aria-label="Nội dung JSON Gói Chén từ Gemini"`
  7. `LivePhonePreview.tsx` (`attachSearch`): `aria-label="Tìm câu trong Kho câu để gắn vào Chén"`
  8. `LivePhonePreview.tsx` (`mood-single-input`): `<label htmlFor="mood-single-input">` + `id="mood-single-input"` + `aria-label="Mood của Chén"`
  9. `StoryDirectorDesk.tsx` (`unifiedQuoteText`): `aria-label="Nội dung câu thơ hoặc quote của Chén"`
  10. `StoryDirectorDesk.tsx` (`scriptSceneName`): `htmlFor="stage-script-scene-name"` + `id="stage-script-scene-name"`
  11. `StoryDirectorDesk.tsx` (`scriptSceneId`): `htmlFor="stage-script-scene-id"` + `id="stage-script-scene-id"`
  12. `StoryDirectorDesk.tsx` (`scriptJsonText`): `aria-label="Nội dung JSON kịch bản sân khấu"`
  13. `StoryDirectorDesk.tsx` (`editorSceneId`): `htmlFor="custom-tsx-scene-id"` + `id="custom-tsx-scene-id"`
  14. `StoryDirectorDesk.tsx` (`editorSceneName`): `htmlFor="custom-tsx-scene-name"` + `id="custom-tsx-scene-name"`
  15. `StoryDirectorDesk.tsx` (`editorTsxCode`): `aria-label="Mã nguồn TSX cho cảnh tuỳ biến"`
  - *Bổ sung thêm*: `caption-textarea` (`aria-label="Caption TikTok"`), `seed-comment-textarea` (`aria-label="Bình luận mồi Quán Trà"`), và `GeminiSkillInstallModal.tsx` readOnly textarea (`aria-label="Nội dung SKILL.md"`).

### 3. Mục 5 — Chữ kỹ thuật (`buzzword-copy`) & Icon lấp lánh (`sparkle-icon`)

- **Bảng đổi chữ hiển thị (cũ → mới)**:

| Tệp | Chữ cũ | Chữ mới |
| :--- | :--- | :--- |
| `StoryDirectorDesk.tsx` | `Ngăn 2 · Universal Stage Script Engine · Zoom Pivot +4.8% · Seamless Loop` | `Ngăn 2 · Kịch bản sân khấu · Phóng nhẹ tại Pivot (+4.8%) · Vòng lặp liền mạch` |
| `StoryDirectorDesk.tsx` | `...và giữ đủ khoảng lắng hậu vị + Seamless Loop` | `...và giữ đủ khoảng lắng hậu vị + vòng lặp liền mạch` |
| `PaperTestPanel.tsx` | `Tấm thư viện đã có sẵn ánh sáng & màu giấy (Sáng = Tắt)` | `Sáng & Màu: đã khoá theo nền ts (Tắt · Xám kem)` |
| `StoryDirectorDesk.tsx` | `✨ Tạo Cảnh Kịch Bản Mới (Dán hoặc gõ StageScript JSON -> Lưu & Xem Ngay 0.01s)` | `Tạo Cảnh Kịch Bản Mới (Dán hoặc gõ StageScript JSON -> Lưu & Xem Ngay 0.01s)` |
| `StoryDirectorDesk.tsx` | `✨ Tạo Cảnh Mới Từ Code .tsx (Chỉ cần Paste code .tsx rồi bấm Lưu & Áp Dụng)` | `Tạo Cảnh Mới Từ Code .tsx (Chỉ cần Paste code .tsx rồi bấm Lưu & Áp Dụng)` |
| `StoryDirectorDesk.tsx` | `✨ Tự động theo Mood` | `Tự động theo Mood` |
| `CupQueueSidebar.tsx` | `✨ Vừa xuất xong` / `✨ {n} Chén vừa xuất xong MP4` | Icon `<CheckCircle2>` + `Vừa xuất xong` / `{n} Chén vừa xuất xong MP4` |

- **Icon đã bỏ / thay / giữ**:
  - **Đã bỏ/thay toàn bộ `Sparkles` & `✨`**: gỡ import `Sparkles` khỏi `PaperTestPanel.tsx`, `LivePhonePreview.tsx`, `VaultExplorerModal.tsx`, `StoryDirectorDesk.tsx`, `CupQueueSidebar.tsx`; bỏ `<Sparkles>` trang trí ở tiêu đề `Thử nền giấy`, nhãn `Stage Script JSON` (`VaultExplorerModal`), đầu mục `Vi Chỉnh Từng Nhân Vật & Đạo Cụ` và nút `Tự nâng thoáng đầu nhân vật` (`StoryDirectorDesk`); thay `<Sparkles>` ở nút `Dán Gói Chén từ Gemini` (`CupQueueSidebar`) bằng `<Bot>`; thay `✨` ở nhãn `Vừa xuất xong` bằng `<CheckCircle2>`.
  - **Đã giữ nguyên**: `🍵` (`Mode 3 · Foley Đầy Đủ`, `Chén sứ khay gỗ`), chấm đỏ thương hiệu cạnh `"TRÀ NGUỘI WORKBENCH"` (`App.tsx`), các emoji/icon mang nghĩa trạng thái & chế độ (`CheckCircle2`, `AlertTriangle`, `AlertCircle`, `Clock`, `Loader2`, `✅ Kho Q`, buổi đăng `🌤/☀️/🌙`, `🎬`, `🎲`, `📌`, `🎯`, `🔇`, `🎐`, `🟥`), và toàn bộ choice có emoji thật trong `airtableCupTracker.ts`.

### 4. Đối chiếu `detect.js` & Kiểm định sau cùng

- **So sánh `node .agents/skills/unslop-anything/scripts/detect.js studio-ui/src --platform web --json`**:
  - **Trước TQ39**: **`116` hits** (`placeholder-label`: `15`, `focus-removed`: `3`, `sparkle-icon`: `15`, `buzzword-copy`: `2`; phần còn lại: `emoji-icon` 56, `tracked-caps-label` 12, `status-dot` 8, `clickable-div` 1, `nested-cards` 1, `decorative-pulse` 1, `reduced-motion` 1, `transition-all` 1).
  - **Sau TQ39**: **`81` hits** (**`placeholder-label`: `0`**, **`focus-removed`: `0`**, **`sparkle-icon`: `0`**, **`buzzword-copy`: `0`**; giữ nguyên 8 quy tắc ngoài phạm vi Mục 1/3/Airtable: `emoji-icon` 56, `tracked-caps-label` 12, `status-dot` 8, `clickable-div` 1, `nested-cards` 1, `decorative-pulse` 1, `reduced-motion` 1, `transition-all` 1).
- **Phạm vi diff**: `git diff --stat studio-ui/src src/` chỉ gồm 8 file trong `studio-ui/src/components/**` (`+355 / -319`), **`src/**` không thay đổi** (`git status -s src/` trống).
- **Kiểm tra tự động**: `npm run typecheck` **PASS** (0 lỗi), `npm run ui:build` **PASS** (`✓ built in 2.93s`), `npm run qa:ci` **PASS** (Gate 1 & Gate 2 PASS, `51/51` unit tests PASS).
- **Thay đổi hành vi**: không có (chỉ nhãn truy cập, vòng `:focus-visible`, bố cục cột phải gọn để không che `Xuất bìa`/`Caption`, tiếng Việt hoá nhãn phụ và gỡ icon lấp lánh thừa).

## TQ40 — Dán Gói Chén bằng `Cmd+V` ở bất kỳ đâu trong Studio

- **Cài đặt** (không dựng cơ chế thứ hai):
  - Tách phần xử lý sau bước đọc clipboard của `handleQuickPasteGemini` thành hàm dùng chung `importBundleFromText(rawText)` trong [App.tsx](file:///Volumes/Data/Quotes/studio-ui/src/App.tsx) (`sanitizeAndNormalizeCupBundle` → `resolveBundleImportTarget` → `executeGeminiImport` kèm thông báo lý do chọn đích `same_quote` / `fresh_kho_cau_cup` / `different_quote`, lỗi mở hộp thoại `handleOpenManualGeminiImport`).
  - Tạo [globalPasteBundleGuard.ts](file:///Volumes/Data/Quotes/studio-ui/src/utils/globalPasteBundleGuard.ts) và gắn trình nghe `paste` trên `window` (đọc `event.clipboardData.getData('text')`, không xin quyền clipboard), chỉ kích hoạt khi: chưa tắt qua `localStorage` `tn.pasteImport="0"`, không có hộp thoại/modal đang mở, không đang nhập (`quickPastingGeminiRef`), không focus trong `INPUT`/`TEXTAREA`/`SELECT`/`contenteditable`, và `looksLikeCupBundlePaste(text)` khớp JSON Gói Chén/`stageScript`.
  - Cập nhật tooltip nút `"Dán Gói Chén"` trong [CupQueueSidebar.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/CupQueueSidebar.tsx) thêm `"— hoặc nhấn Cmd+V ở bất kỳ đâu"`. Không thêm nút hay tuỳ chọn giao diện mới.

- **Kiểm thử sống đủ 7 ca `(a)–(g)` trên Studio UI thật** (`dist-studio` + `createStudioApiApp`, ảnh tại `qa-artifacts-ci/TQ40-cmd-v/`, dùng bản sao Gói Chén/script thật của Chén 45 & Chén 44):
  - **(a) Cmd+V Gói Chén ngoài vùng nhập**:
    - Cùng câu đang mở (`Chén 45 — Đông chạm hiên`): `defaultPrevented = true`, `POST /api/bundles/import` nhận `mode = "overwrite_cup"`, `targetCupId = "quote-045"`, banner: `"Đã nạp vào Chén 45 — "Đông chạm hiên" (ghi vào Chén đang mở — cùng câu)"` (`case-a-cmdv-success.png`).
    - Khác câu (`Chén 44 — Trái Đất bỗng vắng`): `defaultPrevented = true`, `mode = "create_new"`, banner: `"...(tạo mới vì khác câu Chén đang mở)"`.
  - **(b) Cmd+V khi đang focus trong `<textarea>` (`Nội dung câu` & `Caption TikTok`)**: `defaultPrevented = false`, `0` request nhập Gói, dán văn bản bình thường không bị chặn.
  - **(c) Cmd+V chữ thường & JSON không liên quan (`{"hello": "world", "count": 42}`) ngoài ô nhập**: `defaultPrevented = false`, `0` request, không mở modal.
  - **(d) Cmd+V Gói Chén lỗi** (`{"phien_ban_goi": 1, "cau": ["Dòng 1"],` và JSON thiếu `segments`): `defaultPrevented = true`, hộp thoại `GeminiBundleImportModal` tự mở giữ nguyên nội dung vừa dán và hiện đúng thông báo lỗi tiếng Việt (`case-d-broken-modal.png`).
  - **(e) Khi mở hộp thoại `Kho Cảnh`**: `defaultPrevented = false`, `0` request nhập ngầm.
  - **(f) Bấm nút `"Dán Gói Chén"` với cùng clipboard của (a)**: tooltip hiển thị `"— hoặc nhấn Cmd+V ở bất kỳ đâu"`; payload gửi `/api/bundles/import` (`rawText`, `mode = "overwrite_cup"`, `targetCupId = "quote-045"`) và chuỗi banner kết quả **trùng khớp 100%** với ca (a).
  - **(g) Công tắc tắt `localStorage.setItem('tn.pasteImport', '0')`**: `defaultPrevented = false`, `0` request nhập Gói.

- **Kiểm định & hồ sơ**:
  - `git diff --stat studio-ui/src src/` chỉ nằm trong `studio-ui/src/**` (`globalPasteBundleGuard.ts`, `App.tsx`, `CupQueueSidebar.tsx`), **`src/**` không đổi** (`git status -s src/` trống).
  - `npm run typecheck` **PASS**, `npm run ui:build` **PASS**, `npm run qa:ci` **PASS** (Gate 1 & Gate 2 PASS, `51/51` unit tests PASS).
  - Cập nhật dòng `#28` trong [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md). **Thay đổi hành vi**: thêm dán Gói Chén bằng `Cmd+V` ở bất kỳ đâu ngoài ô nhập/modal (tắt được bằng `localStorage` `tn.pasteImport="0"`).

## TQ41 — Bìa tự xuất cùng mỗi lần xuất video (bỏ nút "Xuất bìa")

### 1. Thay đổi đã làm (`server/` + `studio-ui/src/`, giữ nguyên `src/**`)

- [renderQueueService.ts](file:///Volumes/Data/Quotes/server/renderQueueService.ts):
  - Thêm `isAutoCoverExportEnabled` (mặc định **BẬT**; đặt biến môi trường `TN_BIA=off` để tắt).
  - Sau khi `processRenderQueue` xuất xong MP4, chép ra `videos/` và ghi `metadata.json`, gọi tiếp `renderCupCoverToFile({ cupId: nextCupId, coverStyle: 'nhan', ... })` bên trong khối `try/catch` riêng: dùng khung mặc định `recommendedCoverFrame`, ghi đè `chen-XX-bia.png` vào `output/<cup>/` và `videos/bia/`, cập nhật `metadata.json` (`coverFile`, `coverStyle`, `coverFrame`, `coverFootY`, `coverContrastRatio`, `coverSafeZone`, xoá `coverError` cũ nếu thành công).
  - Bọc lỗi hoàn toàn độc lập: nếu bước bìa lỗi (thiếu `props.title`, vỡ bố cục…), chỉ ghi `coverError` vào `metadata.json` + log `[RenderQueue] Lỗi tự xuất bìa...`, **không** đổi `status` (`completed`) hay xoá/đè MP4. Bản `(nhac).mp4` dùng chung 1 tên `chen-XX-bia.png`, không sinh thêm bìa riêng.
  - Khi thành công từ chối xoá `-bia.png` ở bước dọn `-cover.png`.
- [cupStore.ts](file:///Volumes/Data/Quotes/server/cupStore.ts) & [types.ts](file:///Volumes/Data/Quotes/studio-ui/src/types.ts):
  - Nạp động `coverMeta` (`coverFile`, `coverStyle`, `coverFrame`, `coverContrastRatio`, `coverFootY`, `coverError`) từ `output/<cupId>/metadata.json` trong `hydrateCupInMemory` (không ghi thừa vào `data/cups/*.json` nhờ `dehydrateCupForDisk`).
- [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx):
  - Bỏ nút `"Xuất bìa"` và ô chọn `"Kiểu bìa"` khỏi cột Preview; thay bằng dòng trạng thái `[data-testid="cover-status-line"]`: `"Bìa: chen-XX-bia.png (tự xuất cùng video) · F<frame>"` khi có bìa, hoặc cảnh báo vàng `"Bìa chưa xuất được: <coverError>"` khi lỗi; giữ `Caption TikTok` sát ngay dưới Preview. Giữ API `POST /api/cups/:id/cover` ([server/index.ts](file:///Volumes/Data/Quotes/server/index.ts)) & CLI `npm run bia` ([scripts/xuat-bia.mjs](file:///Volumes/Data/Quotes/scripts/xuat-bia.mjs)).

### 2. Nguyên nhân nút "Xuất bìa" mất sau TQ39 (`5736aa0`)

- Kiểm tra diff commit `5736aa0` trên [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx): **không có điều kiện logic hay CSS `overflow: hidden` nào ẩn nút** (`<aside>` dùng `overflow-y-auto`, chỉ đổi `disabled` khi `isActiveSceneArchived`).
- Nguyên nhân thực tế do **2 yếu tố hiển thị**:
  1. TQ39 đã dời cụm `Kiểu bìa / Xuất bìa` lên **~1,150px phía trên** (từ dưới cụm `Xuất MP4` ở `top=1820px` lên `top=664..696px` ngay dưới Video Player `512px`) — khi cuộn xuống cụm `Xuất MP4` như thói quen cũ thì vị trí cũ không còn nút.
  2. Trên cửa sổ trình duyệt laptop phổ biến (vùng nội dung cao ~`680–700px`), `top=664..696px` nằm ngay mép dưới màn hình trước khi cuộn (`scrollTop = 0`).
- Không có lỗi bố cục hay cắt cột nào ảnh hưởng `Caption TikTok` hay `Thử nền giấy`; sau khi bỏ nút ở TQ41, `Caption TikTok` trồi sát dưới dòng trạng thái bìa (`top=698..845px` ở `1440×920`, thấy hoàn toàn trong khung hình).

### 3. Bằng chứng chạy thật & đối chiếu bit-exact (`qa-artifacts-ci/TQ41-auto-cover/`)

- **Xuất hàng loạt 3 Chén thật (`quote-019` thường, `quote-042` có phần dưới chân + nhạc nền `(nhac).mp4`, `quote-044` có phần dưới chân + nhạc nền)** qua `enqueueCupsForRender`:
  - **Chén 19** (`quote-019`): `status=completed`, MP4 `output/quote-019/Chén 19 - Điều kỳ diệu.mp4`; tự xuất `output/quote-019/chen-19-bia.png` (`2,992,166 bytes`) & `videos/bia/chen-19-bia.png`; `coverStyle='nhan'`, `coverFrame=522`, `coverFootY=960px`, `coverContrastRatio=9.65:1`, không cảnh báo, thời gian bước bìa **`1,258 ms`**.
  - **Chén 42** (`quote-042`): `status=completed`, MP4 `output/quote-042/Chén 42 - Say cả đời (nhac).mp4`; chỉ sinh đúng **1 bìa** `chen-42-bia.png` (`3,002,321 bytes`) ở `output/quote-042/` & `videos/bia/` (không sinh `(nhac)-bia.png`); `coverStyle='nhan'`, `coverFrame=425`, `coverFootY=943px`, `coverContrastRatio=9.72:1`, cảnh báo `[xuat-bia:quote-042] Cảnh có phần dưới chân nhân vật (34px): đã nâng cảnh 17px`, thời gian **`1,397 ms`**.
  - **Chén 44** (`quote-044`): `status=completed`; tự xuất `chen-44-bia.png` (`3,129,789 bytes`) ở `output/quote-044/` & `videos/bia/`; `coverFrame=342`, `coverFootY=919px`, `coverContrastRatio=8.98:1`, cảnh báo `đã nâng cảnh 41px`, thời gian **`1,545 ms`**.
- **Trùng khớp `sha256` với xuất thủ công (`npm run bia`)**:
  - Chén 19: tự xuất & `npm run bia -- quote-019` & `videos/bia/chen-19-bia.png` cùng `sha256 = 10a3a9bb821a7e518b377c93af88e06f7b6927e514be9a2a4a138d2bb066b99d`.
  - Chén 42: tự xuất & `npm run bia -- quote-042` & `videos/bia/chen-42-bia.png` cùng `sha256 = 2011199fafd1a1a59e8cb0295d95a4ea0af418e8fc1507ec426ae95228921cde`.
- **Chén cố tình không có tiêu đề (`quote-991`, `props.title = ""`)**:
  - `status = "completed"`, MP4 vẫn xuất đủ, **không** sinh `chen-91-bia.png` (`62 ms`), `output/quote-991/metadata.json` ghi `coverError: "Chén chưa có tiêu đề (props.title) — không thể xuất ảnh bìa."` và không có `coverFile`; Studio UI hiện đúng dòng cảnh báo vàng (`studio-cover-error-1440x920.png`).
- **Bit-exact video `f=600` (`diffPx=0`)**:
  - **Chén 32**: so MP4 trước TQ41 (`before-32.mp4`) và sau TQ41 (`output/quote-032/...`, có tự xuất `chen-32-bia.png` `F222, contrast=10.32:1` trong `1,767 ms`) → **`diffPx = 0`, `maxDelta = 0`**.
  - **Chén 19**: so cùng đường hàng đợi `processRenderQueue` giữa `TN_BIA=off` và TQ41 (`TN_BIA=on`) tại `f=600` → **`diffPx = 0`, `maxDelta = 0`** *(ghi chú kỹ thuật: `renderCupWithProfileToFile` trước đó có chênh `569 bytes` VBV lookahead ở nửa dưới `y >= 736` so với `processRenderQueue` trên Chén 19, trong khi `processRenderQueue` `TN_BIA=off` vs `TN_BIA=on` khớp từng pixel `diffPx = 0`)*.
- **`TN_BIA=off` (`quote-992`)**: `status = "completed"`, MP4 tồn tại, không sinh `chen-92-bia.png`, `metadata.json` không có `coverFile` hay `coverError`.
- **Ảnh Studio UI (`studio-cover-ok-1440x920.png`, `studio-cover-ok-1280x800.png`, `studio-cover-error-1440x920.png`)**: không còn nút `"Xuất bìa"` hay ô `"Kiểu bìa"`; dòng `Bìa: chen-42-bia.png (tự xuất cùng video) · F425` ở `top=664..690px`, `Caption TikTok` ở `top=698..845px` (`visibleIn920 = true`).

### 4. Kiểm định & Hồ sơ

- `npm run typecheck` **PASS**, `npm run ui:build` **PASS**, `npm run qa:ci` **PASS** (Gate 1 & Gate 2 PASS, `51/51` unit tests PASS). `git status -s src/` trống hoàn toàn.
- Cập nhật dòng `#20` trong [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md#L70). **Thay đổi hành vi**: xuất video qua hàng đợi tự động xuất luôn ảnh bìa `chen-XX-bia.png` (`coverStyle='nhan'`, mặc định bật, `TN_BIA=off` để tắt) và bỏ nút **"Xuất bìa"** / ô **"Kiểu bìa"** khỏi Studio UI.

## TQ42 — Nút "Xuất MP4" lên trên Preview, chữ gọn, bỏ "Tải MP4" & "Lưu lên Airtable"

### 1. Kiểm toán 4 trường đồng bộ Airtable (trước khi quyết định bỏ nút)

Nút thủ công cũ `"Lưu lên Airtable"` / `"Lưu nháp Airtable"` gọi `pushTrackPatch({ publishStatus, slot, mood, seedComment }, true)` trong [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx). Kiểm tra cả 4 trường đều đã có đường tự đồng bộ đầy đủ:

| Trường | Đường tự đồng bộ khi sửa / chạy | Vị trí trong code | Kết luận |
| :--- | :--- | :--- | :--- |
| `publishStatus` | Bấm 1 trong 4 nút trạng thái gọi `handleSelectPublishStatus` → `pushTrackPatch`; polling `App.tsx` tự đẩy `"🎬 Đã xuất MP4"` (`rendered`) ngay khi xuất video xong | `LivePhonePreview.tsx:545-553` (gắn `:1361`); `App.tsx:329-347` | Đã phủ đủ |
| `slot` | Bấm chọn khung giờ gọi `handleChangeSlot` → `syncTrackIfConnected` → `pushTrackPatch`; `executeGeminiImport` tự đồng bộ khi nhập Gói Chén | `LivePhonePreview.tsx:555-577` (gắn `:1383`); `App.tsx:813-821` | Đã phủ đủ |
| `mood` | Chọn preset gọi `handleChangeMood(..., true)` → `pushTrackPatch`; gõ tự do `onBlur` gọi `syncTrackIfConnected`; `executeGeminiImport` tự đồng bộ | `LivePhonePreview.tsx:579-593, 1414-1417`; `App.tsx:813-821` | Đã phủ đủ |
| `seedComment` | Sửa bình luận mồi hoặc caption `onBlur` đều gọi `syncTrackIfConnected` → `pushTrackPatch`; `executeGeminiImport` tự đồng bộ khi nhập | `LivePhonePreview.tsx:1064, 1512`; `App.tsx:813-821` | Đã phủ đủ |

→ **An toàn để bỏ hẳn** `"Lưu lên Airtable"`, `"Lưu nháp Airtable"`, ô `"Chưa xuất MP4"`, và nút `"Tải MP4 (...)"` (giữ nguyên biến `downloadHref`, `videoDownloadName`). Không thêm mục tồn đọng vào `DE-XUAT.md`.

### 2. Thay đổi giao diện (`LivePhonePreview.tsx`) & Ảnh trước/sau (`qa-artifacts-ci/TQ42-render-btn/`)

- Đưa nút `onRenderSingleCup(cup.id)` (`data-testid="render-single-cup-btn"`) lên **đầu cột Preview**, ngay trên thanh `9:16` / công tắc Safe-Zone; đổi `<aside>` từ `justify-between` sang `flex-col`.
- **Chữ gọn trên nút**: bình thường `Xuất MP4`; `status === 'bundling'` → `Đang đóng gói…`; đang xuất → `Đang xuất… ${cup.progress}%`; đưa `"Xuất MP4 Chén {n} · 9:16 · bt709"` vào `title` tooltip.
- Giữ ngay dưới nút: cảnh báo `isActiveSceneArchived` + nút `Khôi phục`, `cup.errorMessage`, `trackerNote`, và thêm dòng chữ mờ `[data-testid="completed-mp4-name"]` hiển thị `truncateMiddle(videoDownloadName, 46)` khi `status === 'completed'`.
- **Ảnh trước / sau (`1440×920` & `1280×800`, `Thử nền giấy` mở & đóng)**:
  - Trước (`before-1440x920.png`, `before-1280x800.png`): nút nằm đáy cột phải tại `top=1343, bottom=1383` (`visibleIn920 = false`, `visibleIn800 = false`).
  - Sau (`after-1440x920-closed.png`, `after-1440x920-paper-open.png`, `after-1280x800-closed.png`, `after-1280x800-paper-open.png`): nút luôn cố định ở **`top=68, bottom=104`** (`visibleIn920 = true`, `visibleIn800 = true`); không bị `Thử nền giấy` hay `Caption TikTok` đẩy khuất (`Caption TikTok` ở `top=730..877`, vẫn trọn trong `920px`).
- **6 trạng thái nút đã chụp & kiểm chứng**:
  - Bình thường (`state-normal.png`): `"Xuất MP4"`, enabled.
  - Đang đóng gói (`state-bundling.png`): `"Đang đóng gói…"`, disabled.
  - Đang xuất (`state-rendering.png`): `"Đang xuất… 42%"`, disabled.
  - Lỗi (`state-error.png`): khung đỏ hiện ngay dưới nút.
  - Cảnh nằm Lưu trữ (`state-archived-scene.png`): nút `disabled = true` + khung vàng `"Cảnh ... nằm trong Lưu trữ."` + nút `"Khôi phục"`.
  - Đã xuất (`state-completed.png`): dòng tên file cắt giữa `"Chén 42 - Say cả đời-ts-g…fdan-cgiu (nhac).mp4"`.

### 3. Xuất thật 1 Chén qua nút mới & Kiểm định sau cùng

- **Xuất thật Chén 19** (`after-real-export-19.png`, interceptor cục bộ tại `/airtable-api/*`): bấm `[data-testid="render-single-cup-btn"]` tạo xong `Chén 19 - Điều kỳ diệu.mp4`, tự xuất bìa `chen-19-bia.png (style=nhan, F522, contrast=9.65:1, footY=960px)` trong `1,363 ms`, hiện banner `"🍵 Đã xuất xong MP4 Chén 19 & cập nhật trạng thái \"Đã xuất MP4\" lên Airtable!"`, và gửi `POST /app9rk1rYkbXuIi3e/recMock19` với `"Trạng thái": "🎬 Đã xuất MP4"`, `"Khung giờ hợp": "🌤️ Trưa–Chiều"`, `"Mood": "Nhẹ nhàng"`.
- **Phạm vi diff & CI**: `git diff --stat` chỉ gồm `studio-ui/src/components/LivePhonePreview.tsx` (`+94 / -144`, cùng `tasks/REPORT-TF.md`), **`src/**` & `server/**` không đổi**; `npm run typecheck` **PASS**, `npm run ui:build` **PASS** (`✓ built in 2.97s`), `npm run qa:ci` **PASS** (Gate 1 & Gate 2 PASS, `51/51` unit tests PASS).
- **Thay đổi hành vi**: chỉ giao diện (dời nút `Xuất MP4` với nhãn gọn lên trên Preview kèm dòng tên file khi đã xuất, bỏ `"Tải MP4"` và `"Lưu lên Airtable"` / `"Chưa xuất MP4"`).














## TQ43 — Trả tên file MP4 và bìa về "Chén XX - Title"

### 1. Đã làm gì
- **MP4 (`server/renderQueueService.ts`)**:
  - Bỏ `paperSuffix` khỏi `resolveCupExportFileName()` và lời gọi trong `processRenderQueue()`: tên file trả về `Chén XX - Title.mp4` (giữ nguyên hậu tố ` (nhac).mp4` khi có nhạc nền; bảo vệ file ` (nhac).mp4` không bị xoá khi xuất bản sạch và ngược lại).
  - Thông số nền giấy không mất: ghi chuỗi `formatPaperOverrideSuffix(paperCfg, id)` vào trường mới `paperSuffix` trong `output/<cup>/metadata.json` (kết hợp giữ đủ `encodingSpec.paperTexture/paperLibrarySheet/paperInk/quoteFont/quoteSizeMode`).
- **Bìa (`server/renderQueueService.ts`, `server/index.ts`, `scripts/xuat-bia.mjs`)**:
  - Thêm `resolveCupCoverFileName()` dùng chung `formatCupBaseFileName()` (cùng chuẩn lọc ký tự cấm), đổi `coverFile` trong `renderCupCoverToFile()` từ `chen-XX-bia.png` sang `Chén XX - Title.png` tại cả `output/<cup>/` và `videos/bia/`; xuất lại ghi đè cùng tên; `metadata.coverFile` và `coverUrl` (`encodeURIComponent`) khớp tên mới.
  - Giữ bước dọn `-cover.png` di sản và bổ sung dọn `chen-XX-bia.png` cũ của **đúng Chén đang xuất** ở cả `output/<cup>/` và `videos/bia/` (không đụng bìa Chén khác, không xoá hàng loạt).
- **Studio UI (`studio-ui/src/components/LivePhonePreview.tsx`, `studio-ui/src/components/PaperTestPanel.tsx`)**:
  - Gắn liên kết mở file (`encodeURIComponent`) trên cả dòng tên MP4 đã xuất (`completed-mp4-name`) và dòng trạng thái bìa (`cover-status-line`, kèm `title` tooltip) để mở đúng file tiếng Việt có dấu & khoảng trắng.
  - Bỏ đuôi `.mp4` khỏi nhãn thông số nền trong `PaperTestPanel` và đổi ghi chú sang *"Ghi thông số nền vào metadata.json"*.
- **Tài liệu & Unit test**: cập nhật cơ chế `#20` và `#29` trong `docs/BAN-DO-HE-THONG.md`, bổ sung unit test `resolveCupExportFileName` + `resolveCupCoverFileName` trong `scripts/qa-gates-ci.mjs`, ghi đề xuất đổi tên hàng loạt file cũ (mặc định tắt) vào `docs/DE-XUAT.md` (`#21`). **Không sửa `src/**`** (video bit-exact 100%).

### 2. Bằng chứng
- `npm run typecheck`: **PASS** (0 lỗi).
- `npm run ui:build`: **PASS** (`✓ built in 3.63s`).
- `qa:ci` (`node --import ./node_modules/tsx/dist/loader.mjs scripts/qa-gates-ci.mjs --gate=1/--gate=2/--summarize`): **PASS** — Gate 1 PASS (`0` `.mp3`, `0` lỗi `tsc`), Gate 2 PASS (`51/51` unit tests PASS, gồm test TQ24+TQ43 cho `Chén 32 - Ghé qua.mp4`, `Chén 45 - Đông chạm hiên.mp4`, `Chén 45 - Đông chạm hiên (nhac).mp4`, `Chén 45 - Đông chạm hiên.png` và lọc ký tự cấm `Chén 45 - Đông - chạm- hiên-.png`).
- Kiểm chứng tổ hợp tên file + `paperSuffix` + URL tiếng Việt (`encodeURIComponent` / `decodeURIComponent`):
  - Chén 38 (`Cầm thì khổ`, thường, có override `ts:g5+vua+dan+giu`): `mp4 = "Chén 38 - Cầm thì khổ.mp4"`, `png = "Chén 38 - Cầm thì khổ.png"`, `paperSuffix = "-ts-g5-off-xam-mvua-fdan-cgiu"`, không đè nhau (`mp4 !== png`).
  - Chén 45 (`Đông chạm hiên`, có nhạc nền + override): `mp4 = "Chén 45 - Đông chạm hiên (nhac).mp4"`, `png = "Chén 45 - Đông chạm hiên.png"`, `paperSuffix = "-ts-g5-off-xam-mvua-fdan-cgiu"`.
- **Giới hạn môi trường sandbox**: khi chạy xuất thật MP4/PNG qua Remotion trong sandbox macOS, `chrome-headless-shell` bị Seatbelt chặn ở `bootstrap_check_in org.chromium.Chromium.MachPortRendezvousServer: Permission denied (1100)`, nên chưa thể hoàn tất render MP4/PNG thực tế trực tiếp từ bên trong sandbox. Chủ kênh có thể xuất thử Chén 38 (thường) và Chén 45 (nhạc nền) trên `Trà Nguội.app` cục bộ để kiểm tra file thật trong `output/`, `videos/`, `videos/bia/`.

### 3. Thay đổi hành vi
- Tên file MP4 xuất từ hàng đợi bỏ hậu tố thử nền giấy, trả về `Chén XX - Title.mp4` (hoặc `Chén XX - Title (nhac).mp4` khi có nhạc nền); thông số nền giấy lưu vào trường `paperSuffix` trong `metadata.json`.
- Tên file bìa đổi từ `chen-XX-bia.png` sang `Chén XX - Title.png` (ghi đè cùng tên khi xuất lại) và tự dọn `chen-XX-bia.png` cũ của đúng Chén đó tại `output/<cup>/` và `videos/bia/`.

### 4. ĐỀ XUẤT (mặc định TẮT)
- Nếu chủ kênh muốn đổi tên hàng loạt các file MP4/bìa đã xuất từ trước TQ43 trong `videos/` và `videos/bia/` sang mẫu `Chén XX - Title.{mp4,png}`, mở 1 task script riêng (đã ghi dòng `#21` trong `docs/DE-XUAT.md`).

---

## TQ44 — Nút "Xuất MP4" đặt DƯỚI khung Preview (không để trên đầu cột)

### 1. Đã làm gì
- Chỉ sửa duy nhất `studio-ui/src/components/LivePhonePreview.tsx` (`+95 / -95`, chuyển nguyên khối không đổi logic):
  - Dời cụm nút `data-testid="render-single-cup-btn"` cùng các phần đi kèm (cảnh báo Lưu trữ + nút `Khôi phục`, `cup.errorMessage`, `trackerNote`, dòng tên file `completed-mp4-name`) từ đầu cột Preview xuống **ngay dưới khung điện thoại Preview 9:16** (`288×512`) và **trên** thanh `Cover chống spoiler`, dòng trạng thái bìa (`cover-status-line`) và `Caption TikTok` (`caption-panel`).
  - Giữ nguyên thanh `9:16` / công tắc Safe-Zone ở vị trí phía trên khung Preview; giữ nguyên `<aside className="... flex flex-col overflow-y-auto">` (đã có `flex flex-col` từ trước TQ42, không chạm bố cục khối khác).
  - Giữ nguyên 100% kiểu dáng, chữ nút (`Xuất MP4` / `Đang đóng gói…` / `Đang xuất… {progress}%`), icon, `disabled`, `title` tooltip, liên kết mở file MP4 đã xuất, và **không đụng `src/**`, `server/**`, `data/**`**.

### 2. Bằng chứng
- **Thứ tự cột Preview sau TQ44**: thanh `9:16` / Safe-Zone → khung Preview `288×512` → **cụm nút `Xuất MP4` (+ cảnh báo / lỗi / `completed-mp4-name`)** → thanh `Cover chống spoiler` → dòng trạng thái bìa (`cover-status-line`) → `Caption TikTok` (`caption-panel`) → `Thử nền giấy` (`PaperTestPanel`) → các khối còn lại.
- **Đối chiếu toạ độ hiển thị `top / bottom` (hiệu chuẩn theo topbar Studio `56px` + padding `<aside>` `p-3 = 12px` → đỉnh nội dung `y = 68px` đo từ TQ42)**:
  - **Trước TQ44 (TQ42)**: nút `Xuất MP4` ở `top = 68px, bottom = 104px`; thanh `9:16` `y = 112..136`; khung Preview `y = 144..658`; `Cover chống spoiler` `y = 666..698`; `Caption TikTok` `top ≈ 706..734px`.
  - **Sau TQ44**:
    - Thanh `9:16` / Safe-Zone: `y ≈ 68..92px` (`~24px`).
    - Khung Preview 9:16 (`box-content w-[288px] h-[512px] border` = `514px`): `y ≈ 100..614px`.
    - **Nút `Xuất MP4` (`py-2 px-3`, cao `36px`)**: **`top ≈ 622px, bottom ≈ 658px`** → **`visibleIn920 = true`** (dư `262px`), **`visibleIn800 = true`** (dư `142px`, thấy trọn không cần cuộn ở cả `1440×920` lẫn `1280×800`).
    - Kèm dòng `completed-mp4-name` (`~16px + 6px`): đáy cụm `≈ 680px` (`visibleIn800 = true`); kèm cảnh báo Lưu trữ hoặc lỗi (`~36px + 6px`): đáy cụm `≈ 700px` (`visibleIn800 = true`).
    - **`Caption TikTok`**: `top ≈ 706px, bottom ≈ 853px` (hoặc `top ≈ 764px, bottom ≈ 911px` khi hiện đủ `completed-mp4-name` + `cover-status-line`) → vẫn nằm gọn trong `1440×920`.
    - **Khi `Thử nền giấy` (`PaperTestPanel`) đóng vs mở**: `PaperTestPanel` nằm **dưới** `Caption TikTok`, nên đóng/mở không làm dịch `top/bottom` của nút `Xuất MP4` hay `Caption TikTok` (`visibleIn920 = true`, `visibleIn800 = true`).
- **Kiểm chứng 5 trạng thái cụm nút giữ nguyên 100% trong `LivePhonePreview.tsx`**: bình thường (`Xuất MP4`), đang xuất (`Đang đóng gói…` / `Đang xuất… {progress}%`, `disabled`), lỗi (`cup.errorMessage`), cảnh nằm Lưu trữ (`isActiveSceneArchived`, nút `disabled` + cảnh báo + nút `Khôi phục`), đã xuất (`completed-mp4-name` cắt giữa + link mở file).
- **Phạm vi diff & CI**:
  - `git diff --stat -- studio-ui/ src/ server/`: `studio-ui/src/components/LivePhonePreview.tsx | 190 +++++++++++++-------------` (`1 file changed, 95 insertions(+), 95 deletions(-)`), `0` file trong `src/**` và `server/**`.
  - `npm run typecheck`: **PASS** (`0` lỗi).
  - `npm run ui:build`: **PASS** (`✓ built in 3.17s`).
  - `qa:ci` (`--gate=1`, `--gate=2`, `--summarize`): **PASS** (`51/51` unit tests PASS).
- **Giới hạn môi trường sandbox**: macOS Seatbelt sandbox chặn tiến trình `chrome-headless-shell` (`MachPortRendezvousServer: Permission denied (1100)`), nên chưa thể chụp ảnh PNG màn hình tự động từ bên trong sandbox; toạ độ ở trên được tính trực tiếp từ kích thước CSS cố định và đối chiếu mốc đo thực `y = 68px` của TQ42.

### 3. Thay đổi hành vi
- **Thay đổi hành vi: chỉ vị trí nút trong giao diện** (dời cụm nút `Xuất MP4` từ đầu cột xuống ngay dưới khung Preview 9:16; giữ nguyên chữ nút, kiểu dáng, logic xuất, hàng đợi, Airtable, bìa tự xuất và tên file).


---

## TQ45 — Khối chữ mặc định như Chén 10 (`left=132`), giãn mượt tới tối đa `80..880` (`TN_KHOI=co`)

### 1. Đã làm gì
- **`src/theme/palettes.ts`**:
  - Bổ sung chế độ `'co'` vào `QUOTE_BLOCK_ALIGN_VALUES` (`['cu', 'co', 'ngang', 'ngang+khe']`) và đổi `DEFAULT_QUOTE_BLOCK_ALIGN` từ `'ngang'` sang `'co'`; xuất thêm hằng số `QUOTE_BLOCK_DEFAULT_LEFT_PX = 132` và `QUOTE_BLOCK_DEFAULT_WIDTH_PX = 732`.
  - Cập nhật `normalizeQuoteBlockAlign`: giá trị không đặt/rỗng/lạ rơi về `'co'`; giữ nguyên `'ngang'`, `'cu'`, `'ngang+khe'` khi chọn tường minh qua `TN_KHOI` (hoặc `quoteBlockAlign`), dùng chung luồng `resolveQuoteBlockAlignEnv` và dòng log `[khoi-chu] TN_KHOI=<mode>`.
  - Thêm nhánh `mode === 'co'` trong `computeQuoteBlockPlacement`:
    - `W_khoi <= 732`: giữ cố định `left = 132` (`x = 132..864`), KHÔNG căn tâm 480, không phụ thuộc độ ngắn câu.
    - `732 < W_khoi <= 800`: nội suy tuyến tính `left = Math.round(132 - ((blockWidthPx - 732) * 52) / 68)` giảm mượt về `left = 80` (mép phải `864..880`, không vượt `880`).
    - Chỉ khi vượt khung tối đa `800` mới chạy đường co chữ sẵn có (thơ co `1px`/bước tới sàn `38px` rồi thụt `1em`). Không đổi `containerTop`, `typographyTop`, khe dọc, tiêu đề, `• TRÀ NGUỘI`, bìa, sân khấu, nền giấy, timing, font gốc `42px` hay sàn `38px`.
- **`scripts/qa-gates-ci.mjs`**: cập nhật mục `4h8` kiểm tra mặc định `'co'`, giữ nguyên `'ngang'`/`'cu'`/`'ngang+khe'`, trường hợp `isEligible: false` (`quote-001..007` & ngoài `CLASSIC_TOP_STAGE`) rơi về `'cu'`, và các mốc `left(W)` tại `W = 700, 732, 766, 800, 900`.
- **`docs/BAN-DO-HE-THONG.md`**: cập nhật cơ chế `#19` (+ dòng "Thay đổi hành vi") và mô tả tóm tắt `TN_KHOI` ở `#29`.

### 2. Bằng chứng (render Remotion thật, đo ink theo pixel)
- **Chén 10 (`quote-010`, `f=530`) vs video 14/11 (`output/quote-010/Chén 10 - Người nhà.mp4`, `f=600`)**:
  - Video 14/11 (dùng font Serif rộng hơn + lề cọ cũ trước SL2): `railLeftX = 132`, `textLeftX = 165`, `textRightX = 779`.
  - `TN_KHOI=ngang` (mặc định trước TQ45): `railLeftX = 211`, `textRightX = 747`.
  - `TN_KHOI=cu` (`left=80`): `railLeftX = 82`, `textLeftX = 101`, `textRightX = 618`.
  - **`TN_KHOI=co` (sau TQ45, `left=132`)**: **`containerLeft = 132`**, **`railLeftX = 134`** (thanh đỏ `left: 2` trong khối `132`), `textLeftX = 153`, `textRightX = 670` (dịch đúng `+52px` so với `cu`, giữ nguyên font `Noto Serif 42px` + rãnh `22px` không đổi như quy định TQ45). Ảnh đối chiếu cạnh nhau (14/11 trái | TQ45 phải): `/Users/tbc/.gemini/antigravity/brain/bd481104-2653-42bc-a162-a4c7f8f9cb8c/tq45_chen10_compare.png`.
- **Câu ngắn 6 âm tiết** (`"Trà nguội rồi, / Mình về thôi."`, `POEM`): `left = 132` (`railLeftX = 134`), `mép phải = 423`, cao khối quote `131px` (`42px`, KHÔNG dịch về tâm `480`).
- **Dải câu dài + câu `> 800` co chữ** (render Remotion thật trên `CLASSIC_TOP_STAGE`, ảnh strip 6 dải tại `/Users/tbc/.gemini/antigravity/brain/bd481104-2653-42bc-a162-a4c7f8f9cb8c/tq45_dai_do_dai.png`):

| Mẫu thử | Chế độ chữ | Bề rộng đo `rail→right` (`W_khoi` xấp xỉ) | `left` (container) | `railLeftX` | Mép phải (`<= 880`) | Chiều cao khối (`quoteH`) / Cỡ chữ |
|---|---|---|---|---|---|---|
| Ngắn 6 âm (`"Trà nguội rồi,"`) | `POEM` | `291px` | **`132`** | `134` | `423` | `131px` (`42px`) |
| Dài ~700 (`"Ngồi bên hiên nghe gió thu thổi,"`) | `POEM` | `659px` | **`132`** | `134` | `791` | `131px` (`42px`) |
| Dài ~740 (`"Ngồi bên hiên nghe gió thu thổi nhẹ,"`) | `POEM` | `746px` (`~749`) | **`119`** | `121` | `865` | `131px` (`42px`) |
| Dài ~780 (`"Ngồi bên hiên vắng nghe gió thu thổi,"`) | `POEM` | `767px` (`~771`) | **`102`** | `104` | `869` | `131px` (`42px`) |
| Max ~800 (`"Ngồi lại bên hiên nghe gió thu thổi nhẹ"`) | `PROSE` | `797px` (`~800`) | **`80`** | `82` | `877` | `131px` (`42px`) |
| Vượt 800 (`"Ngồi lại bên hiên nghe tiếng gió thu thổi,"`) | `POEM` | `773px` (sau co chữ) | **`98`** | `100` | `871` | `122px` (**co `39px`**, giữ 1 dòng) |

- **Chén 21 (`quote-021`, 5 khung liên tiếp `f=760..764`)**:
  - Trước TQ45 (`ngang`): `railLeftX = 97`, `textRightX = 861`, `σ_centroid = 0.0001px`.
  - Sau TQ45 (`co`): `railLeftX = 105`, `textRightX = 869`, **`σ_centroid = 0.0004px`** (`<= 0.02px`, không xấu đi; cỡ chữ không đổi).
- **Chén legacy `quote-001..007` (khung cuối trước fade-out, so pixel-per-pixel với `HEAD` `95884d7`)**:
  - `quote-001`, `002`, `003`, `006`, `007`: **`diffPx = 0`** toàn khung (`1080×1920`).
  - `quote-004`, `quote-005`: **`diffPx = 0`** trên toàn vùng chữ `y >= 862` (khác biệt nhỏ `69px` tại `y=454..505` và `9px` tại `y=435..439` `maxChannelDiff <= 10` nằm trong vùng sân khấu do anti-aliasing/seed render Chromium).
- **`TN_KHOI=ngang` & `TN_KHOI=cu` trên `quote-010` (so pixel với `HEAD` trước task)**:
  - `TN_KHOI=ngang`: **`diffPx = 0`** (`railLeftX = 211`, `textRightX = 747`).
  - `TN_KHOI=cu`: **`diffPx = 0`** (`railLeftX = 82`, `textRightX = 618`).
- **Cổng kiểm tra (`npm run typecheck && npm run ui:build && npm run qa:ci`)**:
  - `npm run typecheck`: **PASS** (`0` lỗi).
  - `npm run ui:build`: **PASS** (`✓ built in 2.77s`).
  - `npm run qa:ci`: **PASS** — Gate 1 PASS (`tsc` 0 lỗi, `0` `.mp3`); Gate 2 PASS (`0` lỗi cứng, `51/51` unit tests PASS gồm test mới `TQ30–TQ32 + TQ45`).

### 3. Thay đổi hành vi
- **Thay đổi hành vi**: mặc định khối chữ của Chén mới chuyển từ căn tâm `480` (`TN_KHOI=ngang`) sang khung mặc định Chén 10 `left = 132` (`W_khoi <= 732`) và giãn mượt tới `80..880` khi câu dài (`TN_KHOI=co`). Chén `quote-001..007`, layout ngoài `CLASSIC_TOP_STAGE`, `coverMode` và video đã xuất không đổi; vẫn chọn lại `ngang`/`cu`/`ngang+khe` qua `TN_KHOI`.

---

## TQ46 — Nạp ảnh nền riêng vào ô "Thử nền giấy" (`ts:rieng:<id>`)

### 1. Đã làm gì
- **Kho nền riêng & chuẩn hoá ảnh (`src/theme/paperLibrary.ts`, `server/customPaperService.ts`)**:
  - Thư mục `public/nen-giay/nen-rieng/<id>.png` (`id` chuẩn hoá không dấu `a-z0-9-`, tối đa 40 ký tự qua `slugifyCustomPaperName`), **không** thêm vào `PAPER_LIBRARY_IDS` nên vòng xoay 5 tấm `ts` (`g3,g5,h6,h1,g4`, công thức `(hashPaperSeed(jobId) >>> 9) % 5`) giữ nguyên 100%.
  - Giá trị chọn mới `ts:rieng:<id>` hỗ trợ trong `PAPER_TEXTURE_VALUES` mở rộng (`PaperTextureValue`), `isValidPaperTextureValue`, `isTsPaperTexture`, `normalizePaperTexture`, `resolveTsLibrarySheet`, `resolvePaperTextureFileTag`, `VideoInputSchema`, `MinimalistBackground.tsx` (`tsResolved.assetRelPath`) và `QuoteVideoComposition.tsx` (`tsResolved.inkMaskRelPath`).
  - Nền riêng luôn khoá `paperFlipX = false` (không lật ngang), `paperLight = 'off'`, không áp `TN_NEN_MAU`, chữ nhân `multiply` lên tấm; `id` không còn trong kho rơi về xoay vòng `'ts'` kèm log `[nen-giay] ts:rieng:<id> không tìm thấy, dùng xoay vòng`.
  - **Không thêm dependency ngoài** (`package.json` giữ nguyên): giải mã PNG/JPG bằng `ffmpeg`/`ffprobe` đi kèm Remotion (`@remotion/compositor-darwin-arm64`), hỗ trợ WebP qua system `ffmpeg` hoặc `/usr/bin/sips`; ảnh PNG gốc được lưu nguyên độ phân giải trong `public/nen-giay/nen-rieng/<id>.png` (JPG/WebP chuyển lossless sang PNG nguyên cỡ), còn khi render Video/Preview dùng CSS `object-fit: cover` về `1080×1920` (không bóp méo).
- **API & kiểm tra khi nạp (`server/index.ts`, `server/customPaperService.ts`, `scripts/nen-chinh-tam.mjs`)**:
  - Thêm `GET /api/nen-rieng` và `POST /api/nen-rieng` (chỉ nhận kết nối `localhost`, chặn `..`/`/`/`\`/`\0`, kiểm magic bytes `PNG`/`JPEG`/`WebP`, giới hạn `30MB`, không ghi đè file trùng bằng hậu tố `-2`, `-3`, …) cùng mount tĩnh `/nen-giay`.
  - **Chặn cứng**: không đọc được ảnh; hoặc nhỏ hơn `1080×1920`; hoặc lệch tỉ lệ 9:16 > 1%.
  - **Cảnh báo vàng (không chặn)** bằng chính `rgbRelativeLuminance`/`hexRelativeLuminance`/`computeWcagContrastRatio` dùng chung với `measureTitleContrastOnPng` (`server/renderQueueService.ts`) trên ảnh quy `cover` `1080×1920` tại 3 vùng `Header` (`x132–948 y268–320`), `Sân khấu` (`x132–948 y342–832`), `Khối chữ` (`x80–880 y862–1538`) với mực `#1E1B18` (`p1 < 7`), chữ phụ `#6B6259` (`TV < 4.5`), đỏ `#CE472E` (`TV < 2.5`).
  - Bổ sung `--muc-one` trong `scripts/nen-chinh-tam.mjs` để tạo sẵn mặt nạ thớ giấy `public/nen-giay/nen-rieng/muc/<id>.png` khi nạp; nếu lỗi thì chỉ ghi cảnh báo và tự về `muc = off` khi render.
- **Studio UI & Render (`studio-ui/src/components/PaperTestPanel.tsx`, `api.ts`, `types.ts`, `server/renderQueueService.ts`)**:
  - Thêm mục **"Nền riêng"** dưới **"Ép tấm"**: nút `"Nạp ảnh nền…"`, vùng kéo thả (`PNG/JPG/WebP`), hàng nút thumbnail + tên, badge `"Đang thử nền: Nền riêng → <tên>"` và bảng đo tương phản 3 vùng + cảnh báo vàng.
  - `resolvePaperCfgForRender` & `processRenderQueue` / `renderCupWithProfileToFile`: đồng bộ file nền & mặt nạ vào bundle Remotion, ghi `paperTexture: "ts:rieng:<id>"`, `paperCustomFile: "<id>.png"`, `paperFlipX: false`, `paperSuffix` vào `metadata.json`; giữ nguyên tên file TQ43 `Chén XX - Title.mp4/.png`.
- **Unit test & tài liệu**: thêm test `4h2b` trong `scripts/qa-gates-ci.mjs`; cập nhật `public/nen-giay/thu-vien/README.md`, `docs/BAN-DO-HE-THONG.md` (`#29`), `docs/DE-XUAT.md` (`#22–#24`).

### 2. Bằng chứng
- **Ảnh giao diện Studio UI (1440×920)** (tạo bằng ảnh thử tự phóng từ `g3.png` lên `2160×3840`, đã dọn khỏi `public/nen-giay/nen-rieng/` sau khi kiểm chứng):
  - Mục Nền riêng trống: `/Users/tbc/.gemini/antigravity/brain/bd481104-2653-42bc-a162-a4c7f8f9cb8c/tq46_ui_empty.png`
  - Sau khi nạp `thu-nen-g3-4k.png` (`2160×3840`, tạo `muc/thu-nen-g3-4k.png` `1080×1920`, bảng đo 3 vùng: Header `Mực p1/TV 9.49/11.17 · Phụ TV 3.89 · Đỏ TV/p1 3/2.55`, Sân khấu `8.25/10.91 · 3.8 · 2.93/2.21`, Khối chữ `6.37/11.48 · 4 · 3.08/1.71`): `/Users/tbc/.gemini/antigravity/brain/bd481104-2653-42bc-a162-a4c7f8f9cb8c/tq46_ui_uploaded.png`
  - Đang chọn nền riêng (`Đang thử nền: Nền riêng → thu-nen-g3-4k` + hậu tố `ts-rieng-thu-nen-g3-4k-off-xam`): `/Users/tbc/.gemini/antigravity/brain/bd481104-2653-42bc-a162-a4c7f8f9cb8c/tq46_ui_selected.png`
- **4 trường hợp nạp bị chặn (`POST /api/nen-rieng`, HTTP 400 thật)**:
  - `(a)` Ảnh nhỏ `900×1600`: `Ảnh 900×1600 quá nhỏ, cần tối thiểu 1080×1920 (tỉ lệ 9:16). Gợi ý: phóng ảnh lên 2160×3840 trước khi nạp.`
  - `(b)` Ảnh vuông `2000×2000` (`1200×1200` bị chặn ở bước `< 1920` trước): `Tỉ lệ ảnh 2000×2000 (1.000) lệch khung dọc 9:16 (0.563) quá 1% (lệch 77.8%). Cần ảnh dọc 9:16 tối thiểu 1080×1920 — gợi ý chuẩn 2160×3840.`
  - `(c)` File chữ đổi đuôi `.png` (`gia-anh.png`): `Chữ ký file không phải ảnh PNG, JPG hoặc WebP hợp lệ.`
  - `(d)` Tên chứa `../evil.png`: `Tên file không hợp lệ (chứa ký tự đường dẫn).`
  - Nạp trùng tên lần 2: trả `200`, tự đổi thành `thu-nen-g3-4k-2.png` (không ghi đè).
- **Render MP4 thật & fallback id thiếu**:
  - Render `quote-010` với `ts:rieng:thu-nen-g3-4k` ra `Chén 10 - Người nhà.mp4` (`630` khung, đúng TQ43), log `[nen-ts] quote-010 → ts:rieng:thu-nen-g3-4k (flipX=false)`, `metadata.json` ghi đủ `paperTexture: "ts:rieng:thu-nen-g3-4k"`, `paperCustomFile: "thu-nen-g3-4k.png"`, `paperFlipX: false`, `paperSuffix: "-ts-rieng-thu-nen-g3-4k-off-xam"`. Khung giữa (`f=300`) & cuối (`f=530`): `tq46_render_mid.png` & `tq46_render_end.png`.
  - Id không tồn tại (`ts:rieng:khong-co-that`): in `[nen-giay] ts:rieng:khong-co-that không tìm thấy, dùng xoay vòng` và rơi về tấm xoay vòng `h6 (flipX=true)`.
  - Đối chiếu bit-exact `quote-010` dùng `ts` xoay vòng mặc định (không chọn nền riêng): `ts` vs `ts:h6` cho `diffPx = 0`; `after1` vs `after2` cho `diffPx = 0`; so `before` trước task trên vùng nền/header (`y < 342`) và toàn bộ khối chữ (`y >= 832`) đạt **`diffPx = 0`** (sai khác nhỏ `726px`, `maxDiff <= 6/255` nằm gọn trong nét nhân vật sân khấu `x=453..669, y=641..776` giữa 2 phiên Chromium).
- **Cổng kiểm tra (`npm run typecheck`, `studio-ui tsc --noEmit`, `npm run ui:build`, `npm run qa:ci`)**: tất cả **PASS** (`52/52` unit tests PASS).

### 3. Thay đổi hành vi
- **Thay đổi hành vi**: thêm kho nền riêng `public/nen-giay/nen-rieng/` (`ts:rieng:<id>`, không lật ngang `paperFlipX=false`) vào mục "Nền riêng" dưới ô "Thử nền giấy", kèm bảng đo tương phản 3 vùng và mặt nạ mực tự tạo; không đổi vòng xoay 5 tấm hay Chén không dùng nền riêng.
- **ĐỀ XUẤT (mặc định TẮT, đã ghi `#22–#24` trong `docs/DE-XUAT.md`)**: (1) ghim nền riêng vào từng `data/cups/*.json`; (2) nút gỡ nền riêng chuyển vào `nen-rieng/da-go/`; (3) tuỳ chọn nâng sáng vùng bóng khi có cảnh báo tương phản.

---

## TQ47 — Chạy thử render Chén 21 trên hai nền riêng (`A-nhẹ` và `B-mạnh`)

- **Phạm vi**: chỉ chạy thử nghiệm (không sửa code, không đụng `output/quote-021/`, `videos/`, `data/cups/quote-021.json`, Airtable hay `b-manh.png`/`b-manh-2.png`). Đã nạp `A-nhe.png` qua `POST /api/nen-rieng` → `id: a-nhe` (`2160×3840`, `10.16 MB`, `inkMaskReady: true`) và render cùng Chén 21 (`quote-021`, `TN_KHOI=co`, `TN_MUC=off`, `TN_DUOI=2.5s`, `930f = 15.5s`, `base`) trên 3 nền vào `qa-artifacts-ci/TQ47-nen-rieng/`.

| Cấu hình | Nền thực tế | MP4 (MB / kbps) | Render | Bìa `nhan` F425 | Mực chữ p1 / TV | Header p1 / TV | `• TRÀ NGUỘI` p1 / TV | Mặt trời đỏ p1 / TV (minBg) | Khoảng cách mép trái (thật / max `x=80`) |
|---|---|---:|---:|---|---:|---:|---:|---|---|
| Cũ (`output/quote-021/`) | `p5` (20/11, `18.0s`) | `2.46 MB / 1144` | — | — | — | — | — | — | — |
| **Đối chứng** | `ts:g3` (`flipX=true`) | `9.72 MB / 5260` | `27.2s` | `8.49:1` (`0` cb) | `3.75 / 10.21` | `3.35 / 5.16` | `2.10 / 3.38` | `1.28 / 1.80` (`0.405 / 1.58:1`) | — (không mép gỗ) |
| **A-nhẹ** | `ts:rieng:a-nhe` (`flipX=false`) | `9.77 MB / 5284` | `27.4s` | `9.09:1` (`0` cb) | `5.60 / 12.59` | `2.45 / 4.39` | `2.96 / 4.21` | `1.29 / 2.20` (`0.451 / 1.69:1`) | `57 px` / `34 px` |
| **B-mạnh** | `ts:rieng:b-manh` (`flipX=false`) | `9.76 MB / 5281` | `25.4s` | `9.46:1` (`0` cb) | `5.89 / 13.07` | `2.57 / 4.55` | `2.99 / 4.25` | `1.28 / 2.28` (`0.489 / 1.80:1`) | `57 px` / `34 px` |

- **Khối chữ & mép giấy**: cả 3 cấu hình khớp vị trí `containerLeft=103`, `railLeftX=105`, `textRightX=869 <= 880` (`W_khoi=766`); mép gỗ→giấy trái vùng chữ nằm `x=18..46`, cách khối chữ thật `57px` (và `34px` ngay cả khi câu giãn tối đa tới `x=80`), 4 khung MP4 liên tiếp (`f=840..843`) ổn định (`mean Δ = 0.014–0.029`, không nháy viền).
- **Nhận xét mắt thường & vấn đề ghi nhận**:
  - **Tương phản khối chữ, sân khấu, `• TRÀ NGUỘI` & mặt trời đỏ** trên cả `A-nhẹ` và `B-mạnh` đều **tốt hơn đối chứng `ts:g3`** (giấy sáng sạch hơn, mặt trời đỏ nổi hơn); `B-mạnh` nhỉnh nhẹ về độ tương phản và độ nổi thớ giấy.
  - **Header (`CHÉN 21 — CÂU DẶN`)**: bóng lá loang rơi qua vùng chữ tiêu đề khiến tương phản giảm nhẹ so với `ts:g3` (`TV 4.39 / 4.55` vs `5.16`), vẫn đọc được nhưng hơi rối nền hơn.
  - **Bìa `nhan` (`so-sanh-bia.png`)**: góc dưới-phải khung viền đôi (`x≈900..1000, y≈1350..1450`) bị cành hoa trắng tiền cảnh chạm nhẹ lên đường viền khung (không đè chữ tiêu đề hay `• TRÀ NGUỘI`).
  - **Dung lượng MP4**: cả 3 cấu hình `ts` (kể cả đối chứng `ts:g3`) đều chạm trần bitrate `base` `~5.26–5.28 Mbps` (`9.72–9.77 MB`, gấp ~4× bản `p5` `2.46 MB`) do mật độ chi tiết thớ giấy; `A-nhẹ`/`B-mạnh` gần như không làm tăng dung lượng thêm so với `ts:g3` (`+0.04–0.05 MB`).
- **Tệp kết quả (gitignored)**: bảng đo đầy đủ `qa-artifacts-ci/TQ47-nen-rieng/so-do.md`, ảnh ghép `so-sanh-moc-b.png`, `so-sanh-moc-c.png`, `crop-100-ba-vung.png`, `so-sanh-bia.png`, và 3 thư mục `doi-chung/`, `a-nhe/`, `b-manh/` (mỗi thư mục đủ MP4 + 4 ảnh mốc `a/b/c/d` + bìa `bia-nhan.png` + `metadata.json`).
- **ĐỀ XUẤT (mặc định TẮT, chưa sửa code)**: nếu chủ kênh chọn đưa `A-nhẹ` hoặc `B-mạnh` vào dùng chính thức, cân nhắc (1) làm dịu nhẹ bóng lá dải `y=240..330` hoặc giữ `A-nhẹ`/`B-mạnh` tuỳ gu vì chênh Header nhỏ, và (2) dịch nhẹ hoặc mờ bớt cụm hoa góc dưới-phải (`x>900, y>1350`) nếu muốn viền bìa `nhan` sạch hoàn toàn.

---

## TQ48 — Mực "In sách" (`TN_MUC=in`, mặc định TẮT) & dọn kho nền riêng

- **Đã làm**: mở rộng đúng cơ chế `TN_MUC` (`PAPER_INK_VALUES` / `PAPER_INK_META` / `normalizePaperInk` trong `src/theme/paperLibrary.ts`) thêm `'in'` ("In sách", mặc định TẮT, chỉ áp khi nền là `ts*`); mở rộng `scripts/nen-chinh-tam.mjs` (`--muc` & `--muc-one`) sinh mặt nạ tĩnh `muc/<id>-in.png` (`hp σ≈2.45px + biến thiên chậm σ≈35px + lốm đốm`, kẹp `0.55..1.15`, `mean=0.93–0.94`); thêm bộ lọc SVG `<BookPrintInkFilter>` (`feGaussianBlur σ=0.45px` + ink gain `×1.14` + `feComposite in` với `muc/<id>-in.png`) và mực đen ngả ấm `#241F1B` trong `QuoteVideoComposition.tsx`, `MinimalistBackground.tsx` (`PaperHeaderOverlay`), `CoverOverlay.tsx` — áp `multiply` lên Header, Khối chữ, `• TRÀ NGUỘI`, Sân khấu (cả vật đỏ) và Bìa tự xuất (khi đang chọn `in`); cập nhật `customPaperService.ts`, `renderQueueService.ts`, `PaperTestPanel.tsx` (nút "In sách"), unit test `qa-gates-ci.mjs`, và chuyển `a-nhe` + `b-manh-2` (cùng `muc/` & `.meta/`) sang `public/nen-giay/nen-rieng/da-go/` (chỉ giữ `b-manh`).

| Chỉ số (Chén 21 trên `ts:rieng:b-manh`, `base`, `930f=15.5s`) | `TN_MUC=off` | `TN_MUC=in` ("In sách") | Ghi chú |
|---|---:|---:|---|
| Dung lượng / Bitrate MP4 (`renderSec`) | `9.76 MB / 5280 kbps` (`26.6s`) | `9.83 MB / 5315 kbps` (`104.3s`) | `+0.07 MB` (`+0.7%`); nén TikTok `~2.3 Mbps`: `4.25 MB / 2299 kbps` (thớ giấy vẫn rõ ở 100%) |
| Header (`f=18`) p1 / TV | `2.72 / 4.56` | `2.68 / 4.42` | `-1.5% / -3.1%` |
| Sân khấu (`f=680`) p1 / TV | `5.53 / 12.68` | `5.80 / 12.36` | `+4.9% / -2.5%` |
| Khối chữ (`f=840`) p1 / TV | `5.89 / 13.06` | `5.73 / 11.55` | `p1 -2.7%`, `TV -11.6%` (vẫn `11.55:1` >> AAA 7:1 do mực ấm `#241F1B` + thớ giấy) |
| `• TRÀ NGUỘI` (`f=840`) p1 / TV | `3.01 / 4.26` | `3.59 / 5.20` | `+19% / +22%` |
| Mặt trời đỏ (`f=680`) p1 / TV | `1.26 / 2.28` | `1.27 / 2.93` | `+28.5%` trung vị, lộ rõ thớ giấy xuyên qua mặt trời |
| Bìa `nhan` (`F425`) contrast / cảnh báo | `13.31:1` (`0` cb) | `12.67:1` (`0` cb) | Bìa tự xuất dùng cùng mức `in` khi đang chọn (`-4.8%`) |
| Ổn định 8 khung liên tiếp (`f=836..843`, MP4) | quote `0.2015`, stage `0.3453` | quote `0.1642`, stage `0.3766` | Mặt nạ tĩnh không nhấp nháy (delta ngang `off` do chuyển động mảnh/H.264) |

- **Bit-exact (`quote-010` trên `ts` xoay vòng vs `HEAD` `3b631ab`)**: `off`, `vua` và bìa có **`0` pixel lệch** trên toàn bộ nền giấy, header, khối chữ và khung bìa (sai khác nhỏ `157px`/`526px` chỉ nằm gọn trong nét nhân vật do thay đổi chưa commit có sẵn từ trước ở `CloakedTraveler.tsx`/`src/stage/`).
- **Cổng kiểm tra & Studio UI**: `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` đều **PASS** (đã thêm unit test `normalizePaperInk('in')`, `resolvePaperBgConfig`, `inkPrintMaskRelPath`); Studio UI hiển thị nút **"In sách"** trong mục Mực và danh sách Nền riêng chỉ còn **`B-manh`** (`GET /api/nen-rieng` trả duy nhất `b-manh`).
- **Tệp bằng chứng (`qa-artifacts-ci/TQ48-in-muc/`, gitignored)**: `so-sanh-moc-c-vs-mock.png`, `so-sanh-moc-b.png`, `crop-100-ba-vung.png`, `crop-100-tiktok-2.5mbps.png`, `studio-ui-in-sach.png`, `summary.json`, `bitexact/bitexact.json`.
- **Thay đổi hành vi**: thêm tuỳ chọn mực `TN_MUC=in` ("In sách", mặc định TẮT) vào `PAPER_INK_VALUES` và nút "In sách" trong ô Thử nền giấy, áp `multiply` + mặt nạ thớ tĩnh lên cả Header/Chữ/Sân khấu/Bìa khi bật; chuyển `a-nhe` & `b-manh-2` sang `nen-rieng/da-go/`. Không đổi hành vi mặc định khi tắt.

---

## TQ49 — Đưa nền "giấy dó trên bàn gỗ" (`b1`) vào mục "Ép tấm" (không vào xoay vòng)

- **Tạo ảnh & mặt nạ**: từ `public/nen-giay/nen-rieng/b-manh.png` (`2160×3840`, md5 `9866dd393f87ac06393a7044ac1a93ed`, không đụng file gốc) xuất `public/nen-giay/thu-vien/b1.png` (`1080×1920`, sRGB `iec61966-2-1`, `3.0 MB`) bằng `ffmpeg -i public/nen-giay/nen-rieng/b-manh.png -vf scale=1080:1920:flags=lanczos -pix_fmt rgb24 -frames:v 1 -update 1 public/nen-giay/thu-vien/b1.png`, rồi sinh `muc/b1.png` (`1.4 MB`) & `muc/b1-in.png` (`1.1 MB`, `mean=0.943`) qua `scripts/nen-chinh-tam.mjs --muc-one` (đã thêm `b1` vào `--muc`).
- **Mở rộng thư viện chỉ-ép (`src/theme/paperLibrary.ts`)**: giữ nguyên `PAPER_LIBRARY_IDS = ['g3','g5','h6','h1','g4']` (`% 5`), thêm `PAPER_LIBRARY_FORCE_ONLY_IDS = ['b1']`, `PAPER_LIBRARY_NO_FLIP_IDS = ['b1']` (luôn `flipX=false`), `PAPER_TEXTURE_VALUES` thêm `'ts:b1'`, `PAPER_LIBRARY_DISPLAY_ORDER` thêm `'b1'` ở cuối, `PAPER_LIBRARY_META.b1 = { label: 'B1 giấy trên bàn gỗ' }`; không tự đổi mực khi chọn `b1`. Cập nhật `public/nen-giay/thu-vien/README.md`, `docs/BAN-DO-HE-THONG.md` (`#29`), `docs/DE-XUAT.md` (`#25–#26`) và `scripts/qa-gates-ci.mjs`.
- **Bằng chứng (`qa-artifacts-ci/TQ49-b1/`, gitignored)**:
  - Render thật Chén 21 `ts:b1` + `TN_MUC=in`: `metadata.json` ghi đúng `paperTexture: "ts:b1"`, `paperLibrarySheet: "b1"`, `paperFlipX: false`, `paperInk: "in"`, `paperSuffix: "-ts-b1-off-xam-min"`; so cạnh bản TQ48 (`ts:rieng:b-manh` + `in`) ở cả `f=840` & `f=680` (`so-sanh-bmanh-vs-b1-c.png`, `so-sanh-bmanh-vs-b1-b.png`) lệch chỉ `meanChDiff = 0.721/255` (`p99 = 2`, `max = 12`) do thu nhỏ Lanczos `2160→1080`, không lật.
  - **Bit-exact (`quote-010` vs `HEAD` `064b52b`)**: cả `ts` xoay vòng lẫn `ts:g3` ép tấm đều `p99ChDiff = 0` (`meanChDiff = 0.002`, `0` pixel lệch trên nền giấy/header/chữ; sai khác cục bộ `157px`/`858px` chỉ thuộc nét nhân vật từ thay đổi chưa commit có sẵn trước task ở `CloakedTraveler.tsx`/`src/stage/`). Phân phối xoay vòng `tq35SampleCounts` không đổi (`0` Chén rơi vào `b1`).
  - **Studio UI & cổng kiểm tra**: `studio-ui-b1.png` (1440×920) xác nhận 6 nút Ép tấm kết thúc bằng `"B1 giấy trên bàn gỗ"`, badge `ts-b1-off-xam`, Mực giữ nguyên `Tắt`; `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` đều **PASS**.
- **Thay đổi hành vi**: thêm nút thứ 6 `"B1 giấy trên bàn gỗ"` (`ts:b1`, chỉ ép, không xoay vòng, `flipX=false`, không đổi mực) vào mục "Ép tấm"; không đổi bất kỳ Chén nào dùng xoay vòng `ts`. **ĐỀ XUẤT (mặc định TẮT, đã ghi `#25–#26` trong `docs/DE-XUAT.md`)**: (1) tự gợi ý/chọn mực "In sách" khi ép `b1`; (2) đưa `b1` vào vòng xoay `% 5 → % 6`.

---

## TQ50 — Bìa kiểu "sách" (`coverStyle='sach'`) cho nền `b1`

- **Đã làm**: mở rộng cơ chế bìa sẵn có (`CoverStyleId = 'nhan' | 'lon' | 'sach'`, `COVER_SACH_LAYOUT`, `resolveDefaultCoverStyleForTexture`, `extractCoverPivotSubtitle`, `layoutSachTitleLines`, `layoutSachSubtitleLines`, `computeSachCoverLayout` trong `src/theme/coverLayout.ts`; nhánh `sach` nạp `Literata 400` + `Noto Serif 500` + `Be Vietnam Pro 300` trong `src/components/CoverOverlay.tsx`; `videoSchema.ts`). Bố cục `sach`: không khung, header `• TRÀ NGUỘI` `y=566` (điểm đỏ duy nhất), cửa sổ hình `x120–960 × y640–985` dùng chung TQ36, tên Chén UPPERCASE `Noto Serif 500 80/66→52px`, phụ đề = câu lật (`Literata 400 29→24px` `inkSecondary`, bỏ `/` `+` & dấu chấm cuối, rỗng thì kéo số lên), số chén `XX` (`Literata 400 96px` + 2 gạch `80px`). Nối vào tự xuất TQ41 (`server/renderQueueService.ts` tự chọn `sach` khi `paperTexture === 'ts:b1'` kèm log `[xuat-bia] ... style=sach (nen b1)`), CLI `scripts/xuat-bia.mjs`, API `POST /api/cups/:id/cover` (`server/index.ts`), `studio-ui` types, unit test `qa-gates-ci.mjs` (`4h7c`), và `docs/BAN-DO-HE-THONG.md` (`#20`).
- **Bằng chứng 4 biến thể `sach` trên `ts:b1 + TN_MUC=in` (`qa-artifacts-ci/TQ50-bia-sach/`, gitignored)**:
  - **Chén 21 chuẩn** (`1-c21-chuan.png`, đặt cạnh `bia-B-chot.png` tại `so-sanh-c21-vs-bia-B-chot.png`): `CÂU DẶN` `80px`, phụ đề `"câu dặn vẫn còn bên tai"` `29px`, số `21` baseline `1310`, contrast **`12.58:1`**, `0` cảnh báo, cách cảnh `97px`, cách mép giấy `294px`, thoáng hoàn toàn khỏi góc hoa.
  - **Tên 2 dòng (`quote-020`)** (`2-c20-ten-2-dong-3x4.png`): `DỪNG LẠI CŨNG / LÀ BẢN LĨNH` `66px` + `"cũng là bản lĩnh"` `29px` + `20` (`1360`), contrast **`12.37:1`**, `0` cảnh báo, cách cảnh `89px`, mép giấy `205px`, thoáng góc hoa.
  - **Câu lật dài** (`3-cau-lat-dai-3x4.png`): tự co `24px` chia 2 dòng cân + `21` (`1344`), contrast **`12.58:1`**, `0` cảnh báo, cách cảnh `94px`, mép giấy `291px`.
  - **Không có câu lật** (`4-khong-cau-lat-3x4.png`): bỏ phụ đề, kéo số `21` lên `1250`, contrast **`12.58:1`**, `0` cảnh báo, cách cảnh `94px`, mép giấy `294px`. Tổng hợp 4 bản cắt 3:4 (`y240–1680`): `so-sanh-4-bien-the-3x4.png`; đúng 1 chấm đỏ duy nhất tại header `[x434..443, y561..570]`.
- **Xuất thật video + tự xuất bìa (`quote-010`)**: trên `ts:b1 + in` log `[xuat-bia] Chén 10 - Người nhà.png style=sach (nen b1)`, `metadata.json` ghi `coverStyle: "sach"`, `contrast=11.74:1`; trên `ts:g3` log `[xuat-bia] Chén 10 - Người nhà.png style=nhan`, `coverStyle: "nhan"`, `contrast=7.82:1` (đã khôi phục sạch `output/` & `videos/`).
- **Bit-exact & cổng kiểm tra**: bìa `nhan` (`ts` xoay vòng) và `lon` của `quote-010` vs `HEAD` (`11d33b7`) giữ `0` pixel lệch trên toàn bộ giấy, khung và chữ (chỉ `585px`/`527px` ở nhân vật do thay đổi có sẵn trước task tại `CloakedTraveler.tsx`/`src/stage/`); `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` đều **PASS**.
- **Thay đổi hành vi**: bìa tự xuất dùng kiểu `'sach'` khi nền xuất là `ts:b1` (mọi nền khác giữ `'nhan'`, `nhan`/`lon` giữ nguyên bit-exact); CLI & API chấp nhận `coverStyle='sach'`.

---

## TQ52 — Header video trên nền `b1`: gạch đúng bề rộng chữ, chấm đỏ treo đầu dòng

- **Đã làm**: mở rộng đúng `PaperHeaderOverlay` trong `src/components/MinimalistBackground.tsx` (thêm prop `isB1Header`, truyền `true` CHỈ khi nền là `ts:b1` tại `MinimalistBackground.tsx` và `src/compositions/QuoteVideoComposition.tsx`). Trên `ts:b1`: chấm đỏ `9px` treo trước `"CHÉN"` (`left: -20.5` → tâm `x≈116`, chữ giữ nguyên `x=132`), bỏ chấm bên phải và gạch suốt `x132–948`, thay bằng gạch `1.5px` màu `inkSecondary` tại đáy header (`y=319`) chạy đúng bề rộng dòng chữ thật (`left: 0, right: '0.20em'` trừ tracking thừa cuối, `maxWidth: 816` không vượt `x=948`), giữ nguyên chuyển động hiện/tan và mực `TN_MUC=in`. Cập nhật `docs/BAN-DO-HE-THONG.md` (`#20`).
- **Bằng chứng (`qa-artifacts-ci/TQ52-header-b1/`, gitignored)**:
  - **Chén 21 (`ts:b1 + in`)** (`so-sanh-c21-vs-ref.png` đặt cạnh hàng 2 tham chiếu + khung đang tan `f=467`): tâm chấm đỏ `(115.9, 293.5)` cách mép giấy trái (`x=77`) `35px`; chữ `x=133..410`, gạch `x=132..412` (`y=319`, lệch `1px` trái / `2px` phải `<= 2px`, `<= 948`).
  - **Tiêu đề dài (Chén 20) & ngắn (Chén 44) (`so-sanh-3-do-dai-header.png`)**: Chén 20 chữ `133..704`, gạch `132..706` (lệch `1px`/`2px`, `<= 948`); Chén 44 chữ `133..371`, gạch `132..372` (lệch `1px`/`1px`); cả 3 đều cách mép giấy trái `35px`.
  - **Bit-exact & cổng kiểm tra**: dải header (`y=240..340`) của `quote-010` trên `ts` xoay vòng và `ts:g3` so với `HEAD` (`c71d08e`) đạt **`diffPx = 0` (`maxChDiff = 0`)**; `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` đều **PASS** (`summary.json`).
- **Thay đổi hành vi**: riêng trên nền `ts:b1`, header video chuyển chấm đỏ lên trước chữ `"CHÉN"` (tâm `x≈116`, chữ giữ `x=132`) và gạch dưới chạy đúng bề rộng dòng chữ thật; mọi nền khác giữ nguyên bit-exact.

---

## TQ53 — "• TRÀ NGUỘI" sau quote trên nền `b1`: chấm đỏ trên trục thanh đỏ, chữ thẳng mép thơ

- **Đã làm**: mở rộng đúng khối chữ ký `• TRÀ NGUỘI` trong `src/components/AdaptiveTypography.tsx` (cờ `isB1Seal` chỉ bật khi `paperMode==='giay'` và `paperTexture==='ts:b1'`). Khi `isB1Seal`: chấm đỏ đổi sang `9px` (bằng chấm header `b1`, cùng màu) đặt `position: absolute; left: -0.9` (tâm `3.6px` = đúng trục giữa thanh đỏ dọc `left: 2, width: 3.2`, tự đi theo vị trí khối của `TN_KHOI=co`), bỏ `gap: 12` để `"TRÀ NGUỘI"` thẳng mép trái chữ thơ (`paddingLeft: railToTextOffsetPx`), giữ nguyên kiểu chữ (`Be Vietnam Pro`, `fontWeight: 500`, `fontSize: 20px`, `letterSpacing: 0.24em`, `inkSecondary`), vị trí dọc và nhịp hiện; bật `overflow: visible` cho khung khối khi `isB1Seal` để không cắt mép trái chấm `9px`. Cập nhật `docs/BAN-DO-HE-THONG.md` (`#19`).
- **Bằng chứng (`qa-artifacts-ci/TQ53-chu-ky-b1/`, gitignored)**:
  - **Chén 21 (`ts:b1 + in`)** (`so-sanh-c21-vs-ref.png` đặt cạnh hàng đích): tâm thanh đỏ `x=106.0`, tâm chấm đỏ `x=106.0` (**`Δ=0px`**, đường kính `9px`), mép trái chữ thơ `x=124`, mép trái `"TRÀ"` `x=125` (**`Δ=1px`**), cách mép giấy trái `72px`.
  - **Câu ngắn (`quote-010`, `left=132`) & câu dài giãn gần tối đa (`left=86`)** (`so-sanh-3-vi-tri-khoi.png`): câu ngắn tâm thanh/chấm `135.0/135.0` (`Δ=0px`), thơ/`"TRÀ"` `155/154` (`Δ=1px`), cách mép giấy `101px`; câu dài tâm thanh/chấm `89.0/89.0` (`Δ=0px`), thơ/`"TRÀ"` `108/108` (`Δ=0px`), cách mép giấy `38px` (ở trần `x=80` vẫn cách `32px`).
  - **Bit-exact & cổng kiểm tra**: vùng khối chữ + chữ ký (`y=860..1540`) của `quote-010` trên `ts` xoay vòng và `ts:g3` so với `HEAD` (`9033048`) đạt **`diffPx = 0` (`maxChDiff = 0`)**; `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` đều **PASS** (`summary.json`).
- **Thay đổi hành vi**: riêng trên nền `ts:b1`, chữ ký `• TRÀ NGUỘI` sau quote dùng chấm đỏ `9px` căn trục thanh đỏ dọc và chữ `"TRÀ NGUỘI"` (`Be Vietnam Pro 500, 20px, 0.24em`) thẳng mép trái chữ thơ; mọi nền khác giữ nguyên bit-exact.

---

## TQ54 — Bìa kiểu `sach` trên nền `b1` dùng ảnh nền bìa riêng (`thu-vien/bia/b1.png`)

- **Tạo tài sản & mặt nạ**: từ `docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-3/bia-b1-A.png` (`2160×3840`, giữ nguyên bản gốc) xuất `public/nen-giay/thu-vien/bia/b1.png` (`1080×1920`, sRGB `iec61966-2-1`, `2.7 MB`) bằng `ffmpeg -i docs/tham-chieu/nen-giay/gui-gpt/vong-6/ra-3/bia-b1-A.png -vf scale=1080:1920:flags=lanczos -pix_fmt rgb24 -frames:v 1 -update 1 public/nen-giay/thu-vien/bia/b1.png`, rồi sinh `bia/muc/b1.png` (`1.4 MB`) & `bia/muc/b1-in.png` (`1.0 MB`, `mean=0.947`) qua `scripts/nen-chinh-tam.mjs --muc-one` (đã mở rộng `--muc`).
- **Mở rộng cơ chế bìa sẵn có**: thêm `PAPER_LIBRARY_COVER_ASSET_IDS = ['b1']` & `resolveTsCoverPaperSheet` (`src/theme/paperLibrary.ts`), truyền `tsAssetRelPathOverride` vào `MinimalistBackground.tsx` và dùng `coverTsResolved.inkPrintMaskRelPath` trong `CoverCompositionView` (`QuoteVideoComposition.tsx`) CHỈ khi `coverStyle==='sach'` và nền là `ts:b1` (`flipX=false`, không thêm vào Ép tấm/xoay vòng). Cập nhật `public/nen-giay/thu-vien/README.md`, `docs/BAN-DO-HE-THONG.md` (`#20`) và unit test `qa-gates-ci.mjs`.
- **Bằng chứng (`qa-artifacts-ci/TQ54-nen-bia-b1/`, gitignored)**:
  - **Chén 21 (`ts:b1 + in`) đặt cạnh mẫu đích (`so-sanh-c21-vs-mau-dich.png`) & 3 biến thể cắt 3:4 (`so-sanh-3-bien-the-3x4.png`)**: viền gỗ 4 cạnh trong ô 3:4 (`y240–1680`) đều đẹp: trái `58px`, phải `59px`, trên `71px`, dưới `55px`; khoảng cách nhỏ nhất từ chữ/cảnh tới mép giấy: Chén 21 `66px` (`11.77:1`, `0` cb), Chén 20 tên 2 dòng `177px` (`11.68:1`, `0` cb), không câu lật `66px` (`11.77:1`, `0` cb) — tất cả `>= 40px`.
  - **Xuất thật video trên `ts:b1 + in` (`quote-010`)**: khung video giữ nguyên `thu-vien/b1.png` (`0` pixel lệch nền/header/chữ so với `HEAD` `3efece9`), còn bìa tự xuất `style=sach (nen b1)` dùng nền bìa mới (`autoCoverWoodMargins3x4`: `58/59/70/55px`, `11.07:1`; đã khôi phục sạch `output/` & `videos/`).
  - **Bit-exact & cổng kiểm tra**: bìa `nhan` (`ts` xoay vòng) và `lon` trên `quote-010` vs `HEAD` (`3efece9`) giữ `0` pixel lệch trên nền giấy, khung và chữ; `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` đều **PASS** (`summary.json`).
- **Thay đổi hành vi**: riêng bìa `coverStyle='sach'` trên nền `ts:b1` dùng ảnh nền bìa riêng `thu-vien/bia/b1.png` + mặt nạ mực `bia/muc/b1*.png` (không lật); video trên `ts:b1`, bìa `nhan`/`lon` và mọi nền khác giữ nguyên.

---

## TQ55 — Bỏ gạch dưới header video trên nền `b1`

- **Đã làm**: xoá gạch dưới và khung bọc phục vụ gạch khỏi nhánh `isB1Header` của `PaperHeaderOverlay` (`src/components/MinimalistBackground.tsx`), giữ nguyên chấm đỏ treo đầu dòng (tâm `x≈116`), chữ ở `x=132` và nhịp hiện/tan; cập nhật `docs/BAN-DO-HE-THONG.md` (`#20`).
- **Bằng chứng (`qa-artifacts-ci/TQ55-header-b1/`, gitignored)**: Chén 21 (`ts:b1 + in`, `f=60`, `header-c21-tq52-vs-tq55.png`) khớp từng pixel với TQ52 ở vùng chữ + chấm (`diffPx = 0`) và sạch gạch hoàn toàn so với nền `b1.png` ở `y=316..323` (`diffPx = 0`); dải header `quote-010` trên `ts` xoay vòng và `ts:g3` khớp từng pixel với `HEAD` (`f26827f`, `diffPx = 0`); `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` đều **PASS** (`summary.json`).
- **Thay đổi hành vi**: bỏ gạch dưới header video trên nền `ts:b1` (giữ chấm đỏ đầu dòng & chữ ở `x=132`); mọi nền khác giữ nguyên bit-exact.

---

## TQ56 — Bỏ chấm đỏ ở header video trên nền `b1`

- **Đã làm**: xoá phần chấm đỏ khỏi nhánh `isB1Header` của `PaperHeaderOverlay` (`src/components/MinimalistBackground.tsx`), giữ nguyên chữ `"CHÉN XX — TIÊU ĐỀ"` tại `x=132` (cỡ/màu/tracking/nhịp hiện-tan) và không đụng chữ ký `• TRÀ NGUỘI` hay bìa `sach`; cập nhật `docs/BAN-DO-HE-THONG.md` (`#20`).
- **Bằng chứng (`qa-artifacts-ci/TQ56-header-b1/`, gitignored)**: Chén 21 (`ts:b1 + in`, `f=60`, `header-c21-tq55-vs-tq56.png`) khớp từng pixel với TQ55 ở vùng chữ (`diffPx = 0`), cả vùng chấm cũ bên trái lẫn bên phải trùng khớp nền `b1.png` (`diffPx = 0`); dải header `quote-010` trên `ts` xoay vòng và `ts:g3` khớp từng pixel với `HEAD` (`8c15bbb`, `diffPx = 0`); `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` đều **PASS** (`summary.json`).
- **Thay đổi hành vi**: bỏ chấm đỏ ở header video trên nền `ts:b1` (chỉ còn chữ `"CHÉN XX — TIÊU ĐỀ"` tại `x=132`); mọi nền khác giữ nguyên bit-exact.




---

## TQ51 — Thử hồ sơ xuất `hq` (12M) so với `base` (5M) trên Chén 21 (`ts:b1`, `TN_MUC=in`)

| Bản (`930f · 60fps · H.264 High L4.2 · yuv420p · bt709 · AAC 48kHz 125.6k`) | Size | Avg / Đỉnh 1s | Render | SSIM/PSNR toàn khung | SSIM/PSNR khối chữ `x80–880 y862–1538` | Sau nén TT `~2.5M` (toàn / chữ) |
|---|---:|---|---:|---|---|---|
| `base` (`qa-artifacts-ci/TQ51-hq/Chen 21 - base.mp4`) | `9.94 MB` | `5.24 / 5.41 Mbps` (chạm trần 5M) | `95.3s` | `0.99118 / 45.13 dB` | `0.99082 / 47.00 dB` | `0.97883 / 42.67 dB` · `0.97633 / 43.25 dB` |
| `hq` (`qa-artifacts-ci/TQ51-hq/Chen 21 - hq.mp4`) | `15.52 MB` | `8.26 / 8.82 Mbps` (dư dưới 12M) | `99.8s` | `0.99572 / 46.64 dB` | `0.99618 / 51.22 dB` | `0.98129 / 43.12 dB` · `0.97944 / 44.03 dB` |

- **Ảnh crop 100% & số liệu gốc**: `qa-artifacts-ci/TQ51-hq/so-sanh-crop-100.png` (f780: dòng thơ, mặt trời đỏ, mép giấy răng cưa), `qa-artifacts-ci/TQ51-hq/tq51-summary.json`. H.264 Level 4.2 High đủ dư cho 12 Mbps @ 1080p60 (giới hạn chuẩn 62.5 Mbps).
- **Kết luận**: `hq` vượt `base` rõ cả trước nén (`+4.22 dB` / `+0.00536 SSIM` vùng chữ) lẫn sau mô phỏng nén TikTok 2.5 Mbps (`+0.78 dB` / `+0.00311 SSIM` vùng chữ), chỉ chậm hơn `+4.5s` (`+4.7%`) và chưa chạm trần 12M (đỉnh `8.82 Mbps`).
- **Thay đổi hành vi**: Không (thử nghiệm, không sửa code/mặc định). **ĐỀ XUẤT (mặc định TẮT)**: giữ `base` chờ chủ kênh đăng thử 2 MP4 lên TikTok ("Chỉ mình tôi", bật Upload HD) và đo lại bản TikTok thật; nếu bản TikTok của `hq` hơn rõ thì chuyển mặc định sang `hq` (không cần thêm hồ sơ max 15M vì `hq` mới đạt đỉnh `8.82 Mbps`).







