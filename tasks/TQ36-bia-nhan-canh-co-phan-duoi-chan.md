# TQ36 — Bìa "nhãn hộp trà": cảnh có phần nằm dưới chân nhân vật (Chén 42) không được chặn xuất

## Lỗi (chủ kênh báo 2/12, Chén 42 "Say cả đời")
Xuất bìa báo: `Hình cảnh (140..940, 829..994) lọt ngoài cửa sổ hình (120..960, 640..985).` và chặn xuất.

## Nguyên nhân (đọc code + dữ liệu, chưa chạy)
- Cảnh `SCRIPT_SAY_CA_DOI_MAI_NGOI_SAO_BANG_V4`: Lữ khách và người thương ngồi trên bờ nóc **mái ngói cổ** (`seatedOn: mai_ngoi_co`), `terrain flat y=350`.
- `computeNhanCoverLayout` (src/theme/coverLayout.ts) ghim **chân nhân vật** `groundY` ở `y=960` (TQ26). Mái ngói, nằm dưới mặt ngồi, kéo bbox cảnh xuống tới **y=994**, vượt đáy cửa sổ (985) 9px. Đây là **cảnh hợp lệ**, không phải vỡ hình: chữ tiêu đề bắt đầu từ y≥1079, cách xa.
- Chỉ lỗi khi một vật nằm sâu hơn chân nhân vật (mái, bậc, bục, thuyền…). 8 bìa trước đó (Chén 15, 17, 19, 21, 32, 11, 08) không có vật như vậy nên chưa gặp.

## Cách sửa (mở rộng `computeNhanCoverLayout`, không dựng cơ chế mới; tra BAN-DO #20)
1. Sau khi tính `footScreenY` và `screenBBox` như hiện nay, tính `depthBelowFootPx = screenBBox.y1 − footScreenY`.
2. Nếu `screenBBox.y1 > stageWindow.bottom − 8` (đệm an toàn 8px), **nâng cả cảnh lên** `delta = screenBBox.y1 − (stageWindow.bottom − 8)` px (dịch `containerTop`, `footScreenY`, `screenBBox` cùng `delta`). Với Chén 42 kỳ vọng `delta ≈ 17`, chân nhân vật ≈ y=943, đáy cảnh ≈ 977.
3. Nếu sau khi nâng mà `screenBBox.y0 < stageWindow.top` (cảnh cao hơn cửa sổ): giảm thêm `clampedScale` theo từng bước nhỏ (sàn 0.5, cùng sàn đang dùng) tới khi vừa; không vừa tới sàn thì mới giữ lỗi chặn như cũ.
4. Chỉ đổi khi cần: Chén 15, 17, 19, 21, 32, 11, 08 (bbox đã vừa) **không được đổi một pixel** (`diffPx=0` so với bìa TQ29).
5. Khi có nâng: thêm **cảnh báo vàng không chặn** `Cảnh có phần dưới chân nhân vật (<N>px): đã nâng cảnh <delta>px` và ghi `coverFootY` (y chân thực tế) vào `metadata.json` cùng các trường bìa hiện có. Validator (`validateCoverLayout`) giữ nguyên: vẫn chặn khi cảnh không thể vừa cửa sổ.
6. Không đổi: khung nhãn, tiêu đề, "CHÉN XX", "TRÀ NGUỘI", kiểu `lon`, video.

## Cần đo kèm (báo trong REPORT, không sửa trong task này)
Với Chén 42, đo **mực thật** dưới cùng của bìa sau khi sửa và so với `screenBBox.y1` ước lượng. Nếu ước lượng (`getPropWorldBBox`/viền terrain `+8`) lớn hơn mực thật đáng kể (>6px), ghi vào `docs/DE-XUAT.md` (ước lượng bbox quá rộng) thay vì tự đổi.

## Bằng chứng (REPORT-TF.md)
- Xuất bìa Chén 42 thành công (Studio nút "Xuất bìa" và CLI `npm run bia -- quote-042`): file `chen-42-bia.png`, ảnh lưu `qa-artifacts-ci/TQ36-bia/`, in `delta`, `coverFootY`, `screenBBox`, tương phản, cảnh báo.
- 7 bìa cũ xuất lại: `diffPx=0`.
- Ảnh 2×: Chén 42 cạnh Chén 17 (cùng kiểu nhãn), mắt kiểm: mái ngói không bị cắt, không chạm tiêu đề.
- `typecheck`, `qa:ci` xanh; thêm 1 test đơn vị cho nhánh nâng cảnh. Thay đổi hành vi: bìa `nhan` tự nâng cảnh khi có phần dưới chân; cập nhật BAN-DO #20.
