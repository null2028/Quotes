# Báo Cáo SL1 — Nới lề khối chữ (`X=[104..862]`) & Giới hạn co đều thơ `~6%`

- **Thay đổi hành vi**: Khối chữ toàn kênh nới ngang từ `X=[116..848]` (`732px`, phần chữ `710px`) sang **`X=[104..862]`** (`758px`, phần chữ `736px`), đồng bộ từ nguồn duy nhất [palettes.ts](file:///Volumes/Data/Quotes/src/theme/palettes.ts); khi dòng thơ dài hơn khối, engine thu đều cả bài tối đa `~6%` (`maxPoemShrinkRatio = 0.06`, kẹp ≥ sàn `38px`), nếu vẫn không vừa mới gãy dòng thụt lề `1em`; đồng bộ khung & nhãn `SAFE ĐA KÊNH` ở [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx) và dòng `#19` trong [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md) (sân khấu, tiêu đề, vùng Shop và toạ độ Y giữ nguyên).

---

## 1. Kết quả đo trước khi sửa (Chromium thật, `Noto Serif` 400/600 đã nạp)

- **Ca đo**: `data/cups/quote-036.json` (*Giữa dòng*, `textFormat: "POEM"`, `fontSizeScale: 1`, khối cũ `X=[116..848]`, rộng `732px`, phần chữ `710px`, ngưỡng lọt thơ `poemFitWidthPx = 704px`).
- **Dòng dài nhất** (dòng 2): `"Gặp cơn gió ngược vẫn ngang mặt trời."` (có dấu chấm) và biến thể không chấm `"Gặp cơn gió ngược vẫn ngang mặt trời"` trong ảnh preview UI chủ kênh gửi:

| Cỡ chữ (`Noto Serif`, thân `400`) | `"Gặp cơn gió ngược vẫn ngang mặt trời."` | `"Gặp cơn gió ngược vẫn ngang mặt trời"` | `"Bên kia giữ lái... chơi vơi giữa dòng."` (dòng 4, có pivot `600`) |
|---|---:|---:|---:|
| **`42px` (yêu cầu / fallback trước nạp font `716.91px`)** | **`773.81 px`** | **`763.31 px`** | `708.97 px` |
| `41px` | `755.39 px` | `745.14 px` | `692.09 px` |
| `40px` | `736.97 px` | `726.97 px` | `675.20 px` |
| `39px` | `718.55 px` | `708.80 px` | `658.33 px` |
| **`38px` (sàn TF4b cũ)** | **`700.13 px`** (`w500`: `712.34 px`) | **`690.63 px`** (`w500`: `702.39 px`) | `641.45 px` |

- **Vì sao trong ảnh Studio UI chữ vẫn gãy `"trời"` ở `~41–42px` mà TF4b-chu (thu về `38px`) không giữ 1 dòng**:
  1. Ở khối cũ `710px` (`704px`), dòng 2 rộng `763–774px` tại `42px` (vượt ~`60–70px`). Trong pipeline render ảnh tĩnh đã nạp font xong (`renderStill`), TF4b-chu co hết biên độ `-4px` (`-9.5%`) xuống tận sàn `38px` (`700.13px <= 704px`, [before-c36.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/SL1-le-chu/before-c36.png)).
  2. Trên Studio UI (`<Player>` trong trình duyệt, ảnh chủ kênh chụp): ở cỡ hiển thị `~41–42px` (xảy ra khi **`TN_CHU_CO=giu`** tắt vòng co của TF4b-chu, hoặc khi `<Player>` đo lần đầu lúc `Noto Serif` `vietnamese` chưa nạp xong — font fallback hệ thống `Georgia` ở `42px` chỉ rộng `716.91px`, TF4b chỉ lùi `1px` về `41px` rồi sau đó chữ thật `Noto Serif` rộng tới `755.39px > 710px` mà thiếu listener `document.fonts.loadingdone`), nên `"Gặp cơn gió ngược vẫn ngang mặt"` chạm mép `710px` (dòng 4 `708.97px` chạm sát ranh `848px`), đẩy chữ `"trời"` rớt xuống dòng thụt lề `1em`.
  3. Ngoài ra, ngay cả khi `TN_CHU=500` chạy đúng TF4b-chu tới sàn `38px`, dòng có dấu chấm vẫn đạt `712.34px > 704px` nên vẫn gãy dòng nếu không nới lề.

---

## 2. Những gì đã sửa

1. **Một nguồn chân lý ở [palettes.ts](file:///Volumes/Data/Quotes/src/theme/palettes.ts)**:
   - Gom thành hằng số `QUOTE_SAFE_LEFT = 104`, `QUOTE_SAFE_RIGHT_X = 862`, `QUOTE_BLOCK_WIDTH = 758`, `QUOTE_RAIL_OFFSET_PX = 22`; `LAYOUT_TOKENS.swissGrid` suy ra trực tiếp (`marginLeft = 104`, `typographyRight = 862`, `quoteBlockWidth = 758`, `typographyMaxWidth = 736`, giữ nguyên `stageLeft = 132`, `stageWidth = 816`, `headerTop = 268`, `typographyTop = 862`, `typographyMaxBottom = 1538`).
   - Thêm `LAYOUT_TOKENS.typography.maxPoemShrinkRatio = 0.06` (`~6%`).
2. **Thứ tự xử lý tràn dòng ở [AdaptiveTypography.tsx](file:///Volumes/Data/Quotes/src/components/AdaptiveTypography.tsx)**:
   - `(a)` Thơ (`POEM`, khi không bật `TN_CHU_CO=giu`) thu đều cả bài từ cỡ yêu cầu, tối đa tới `Math.max(poemMinFontSize, Math.round(qFontSize * (1 - 0.06)))` (không xuống dưới sàn `38px`, với `42px` là `39px`); `(b)` nếu ở ngưỡng đó vẫn > `poemFitWidthPx` (`730px`) mới gãy dòng thụt lề `1em` (kèm giữ Tầng A/B bảo vệ tràn đáy `1538`).
   - Bổ sung listener `document.fonts.loadingdone` + `document.fonts.ready` trong `useEffect` của `AdaptiveTypography` để Studio `<Player>` luôn đo lại ngay khi glyph tiếng Việt tải xong.
3. **Đồng bộ overlay Studio ở [LivePhonePreview.tsx](file:///Volumes/Data/Quotes/studio-ui/src/components/LivePhonePreview.tsx)**:
   - Khung `SAFE ĐA KÊNH`, tooltip nút `Đa Kênh`, nhãn `SAFE ĐA KÊNH · X[104..862] · <layout>`, comment và bề rộng cột nút phải đọc từ `LAYOUT_TOKENS.swissGrid`, không rải số cũ `116/848`; giữ nguyên vùng Shop (`X=[217..803], Y=[240..1260]`).
4. **Cập nhật [qa-gates-ci.mjs](file:///Volumes/Data/Quotes/scripts/qa-gates-ci.mjs) & [BAN-DO-HE-THONG.md](file:///Volumes/Data/Quotes/docs/BAN-DO-HE-THONG.md)** (dòng `#19`).

---

## 3. Bằng chứng & Kiểm thử từ pipeline thật ([sl1-summary.json](file:///Volumes/Data/Quotes/qa-artifacts-ci/SL1-le-chu/sl1-summary.json))

- **Preview Trước / Sau Chén 36 (`quote-036`)**: [so-sanh-c36-truoc-sau.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/SL1-le-chu/so-sanh-c36-truoc-sau.png)
  - Trước SL1 ([before-c36.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/SL1-le-chu/before-c36.png), `X=[116..848]`): `38px` (`-9.5%`, chạm sàn).
  - Sau SL1 ([after-c36.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/SL1-le-chu/after-c36.png), `X=[104..862]`): **`39px`**, cả 4 dòng nằm gọn trên **1 dòng**, cỡ chữ bằng nhau (`poemLineOverflows = [false,false,false,false]`). Biến thể không dấu chấm dòng 2 ([after-c36-nodot.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/SL1-le-chu/after-c36-nodot.png)) nằm gọn 1 dòng ở **`40px`** (`726.97px <= 730px`).
- **2 Chén cũ có câu ngắn giữ nguyên cỡ (`42px`)**: [chen-ngan-c01-c32-sau-sl1.png](file:///Volumes/Data/Quotes/qa-artifacts-ci/SL1-le-chu/chen-ngan-c01-c32-sau-sl1.png)
  - `quote-001`: **`42px`** (`4d`, không co/không gãy).
  - `quote-032`: **`42px`** (`3d`, không co/không gãy; chỉ dịch lề trái `116 → 104`).
- **Kiểm tra tự động**: `npm run typecheck`, `npm run ui:build` (`3.28s`), `npm run qa:ci` **PASS** (Gate 1 PASS, Gate 2 PASS, `43/43` unit checks PASS).

---

## 4. ĐỀ XUẤT (không làm, mặc định TẮT)

- Trong `data/cups/quote-036.json`, nếu chủ kênh bỏ dấu chấm cuối dòng 2 (`"Gặp cơn gió ngược vẫn ngang mặt trời"` giống ảnh chụp Studio) thì chữ tự giữ được ở mức **`40px`** thay vì `39px`.
