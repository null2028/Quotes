# TQ50 — Bìa kiểu "sách" (`coverStyle='sach'`) cho nền `b1`: bỏ khung, tên lớn, phụ đề là cú lật, số chén

Làm SAU TQ49 (cần tấm `b1`). Mở rộng ĐÚNG cơ chế bìa sẵn có (`renderCupCoverToFile`, `COVER_NHAN_LAYOUT` trong `src/theme/coverLayout.ts`, `src/components/CoverOverlay.tsx`, `coverStyle 'nhan'|'lon'`; dòng #20 `BAN-DO-HE-THONG.md`). Không dựng cơ chế bìa thứ hai.

## Vì sao
Trên nền `b1` (giấy dó trên bàn gỗ), bìa `nhan` thành khung lồng trong khung, sát mép giấy, cụm hoa chạm góc khung. Chủ kênh đã dùng bìa thật và thấy đọc rõ nhưng "simple quá, không gợi cảm giác một tấm bìa". Điều phối dựng thử, chủ kênh chọn kiểu B (chỉnh): bỏ khung, header "• TRÀ NGUỘI", tên lớn, phụ đề là câu lật, số chén lớn ở dưới.

## Tham chiếu (commit cùng task)
`docs/tham-chieu/bia-sach/`: `bia-B-chot.png` (đích, 1080×1920, dựng tay bằng Python trên bìa thật Chén 21), `bia-B-chot-xem.png` (kèm cắt 3:4), `bia-chu-so-sanh.png` (các kiểu đã loại).

## Bố cục `sach` (toạ độ khung 1080×1920)
1. **Không khung** (không vẽ khung đôi). Mép tờ giấy là khung.
2. **Header** `• TRÀ NGUỘI` ở vị trí của `CHÉN XX` hiện nay (y=566): Be Vietnam Pro 300, 22px, tracking 0.40em, màu `inkSecondary`; chấm đỏ 10–11px bên trái chữ (cách ~10px). Đây là **điểm đỏ duy nhất** của bìa.
3. **Cửa sổ cảnh** giữ nguyên `x120–960 × y640–985`, chân và tự nâng cảnh như `nhan` (TQ36).
4. **Tên Chén** UPPERCASE Noto Serif 500, tracking ≈0.075em, căn giữa: 1 dòng 80px baseline y=1120; 2 dòng 66px (baseline 1100/1170); sàn 52px; rộng tối đa 760px.
5. **Phụ đề = câu lật** (đúng đoạn chữ đỏ/pivot của câu thơ mà video đang tô đỏ, lấy từ dữ liệu Chén, bỏ ký hiệu nhịp `/` `+`, bỏ dấu chấm cuối), chữ thường như trong thơ, Literata 400 29px, màu `inkSecondary` (KHÔNG đỏ), baseline = baseline tên cuối + 60; rộng tối đa 760px, quá thì co tới 24px rồi xuống 2 dòng. Không có câu lật thì bỏ phụ đề và kéo phần dưới lên.
6. **Số chén** `21` (cùng định dạng 2 chữ số như `CHÉN XX` hiện nay), Literata 400 96px, màu mực, baseline = baseline phụ đề + 130; hai gạch ngang mảnh 80px hai bên cách số ~40px, ngang giữa chiều cao số. Không có chữ "CHÉN THỨ".
7. Không có dòng "• TRÀ NGUỘI" ở dưới (đã lên header), không gạch ngang y=1300 như `nhan`.
8. Mực: theo mức mực đang chọn (TQ48 `in` áp cho cả bìa như hiện nay).

## Khi nào dùng
- Bìa tự xuất (TQ41) dùng `sach` **khi nền của lần xuất là `ts:b1`**; mọi nền khác giữ `nhan` y như cũ. Ghi rõ dòng log `[xuat-bia] ... style=sach (nen b1)`.
- CLI `npm run bia -- <cupId> --style=sach` và API `POST /api/cups/:id/cover` nhận `sach`.
- `metadata.json` ghi `coverStyle: "sach"` như các trường bìa sẵn có.

## Không làm
Không đổi `nhan`/`lon` (phải bit-exact). Không áp `sach` cho nền khác. Không đổi tên file bìa (TQ43). Không thêm vật đỏ.

## Bằng chứng (`qa-artifacts-ci/TQ50-bia-sach/`, báo cáo ≤ 10 dòng)
- Bìa `sach` trên `ts:b1` + `TN_MUC=in` cho: Chén 21 (đặt cạnh `bia-B-chot.png`), một Chén tên dài 2 dòng, một Chén câu lật dài (co/2 dòng), một Chén không có câu lật (nếu có; nếu không, dựng props thử). Mỗi bìa kèm bản cắt 3:4 (y240–1680) và cảnh báo/tương phản của bước bìa.
- Kiểm: không chữ nào chạm cảnh, mép giấy hay cụm hoa (liệt kê khoảng cách nhỏ nhất); đúng 1 điểm đỏ.
- **Bit-exact**: bìa `nhan` (nền `ts` xoay vòng) và `lon` của một Chén khớp từng pixel với `HEAD` trước task.
- Xuất thật một video trên `ts:b1`: bìa tự xuất là `sach`; xuất trên nền khác: bìa vẫn `nhan`.
- `typecheck`, `ui:build`, `qa:ci` xanh; unit test chọn kiểu bìa theo nền và trích câu lật. Cập nhật `BAN-DO-HE-THONG.md` #20 + dòng "Thay đổi hành vi".
