# TQ15b — Chỉnh nhẹ tấm nền GPT (giảm chói, làm mềm bóng) + lọc lại theo ngưỡng mới

Ngày 27/11. Vai: Gemini. Công cụ thử: **không sửa `src/`, `server/`, `studio-ui/`, không đổi hành vi hệ thống.** Chỉ `scripts/`, ảnh và bảng. Xong ảnh thì báo "done".

## 0. Chủ kênh đã nói

- `H1`: ổn, chỉ là góc sáng hơi chói. → giảm độ chói của góc.
- `H2`: giảm cường độ sáng chắc là ổn.
- `H6`: giảm sáng một chút là được.
- `G4`, `G5`, `H4`: ổn, **không chỉnh**; chỉ đo và giữ nguyên làm tấm chuẩn của thư viện.
- `G1`, `G2`: làm bớt gắt đi chắc được.
- **Không sợ bóng hắt vào vùng sân khấu.** Vì vậy "cạnh bóng trong vùng sân khấu" **không còn là chỉ số loại tấm**; chỉ in ra làm ghi chú.
- `p5` là nền kiểu cũ, "không có nét gì cả": **bỏ khỏi bảng lọc** (không in hàng `p5`, cũng không dùng làm đối chiếu). `min-giua` cũng bỏ.

## 1. Việc 1 — cập nhật ngưỡng và lọc lại (`scripts/nen-loc-tam.mjs`)

Ba mức **Đạt / Cần xem / Loại**, chỉ sửa ngưỡng và cách kết luận, **không sửa cách đo**:

- `CR_mực`: đạt ≥ 4.5; loại < 3.
- `CR_đỏ`: đạt ≥ 2.5; cần xem 1.5–2.5; loại < 1.5 (đo ở điểm tối nhất vùng quote; chữ đỏ chỉ là một từ, vị trí đổi theo từng Chén, nên chỉ là cảnh báo).
- `Êm_sân_khấu`: **chỉ ghi nhận** (không tính vào kết luận). Trung vị sáng sân khấu vẫn ≥ 200.
- `Tỉ_lệ_tối` ≤ 35% (đạt), > 35% loại.
- `Chói` (trung vị độ sáng) ≤ 235. **Thêm** chỉ số `Chói_cục_bộ`: độ sáng p99.5 của cả tấm, ghi nhận để nhận ra góc quá chói như `H1` (nếu p99.5 vượt trung vị hơn ~25% thì gắn nhãn `chói-góc`).
- `B/R_sáng`: đạt ≥ 0.82; cần xem 0.80–0.82; loại < 0.80.
- `H264`: đạt khi `flat% ≤ 35%` và số mức ≥ 20; cần xem `flat% 35–45%`; loại `flat% > 45%` hoặc số mức < 15.

Giữ nhãn `yên` / `tối`. Chạy lại đúng lệnh cũ trên `vong-3`, `vong-4` (không còn tham số `--ref`), xuất bảng tổng mới.

## 2. Việc 2 — chỉnh nhẹ tấm (không cần vẽ lại bằng GPT)

Viết `scripts/nen-chinh-tam.mjs`: chỉnh **ánh sáng** của một tấm mà giữ nguyên **thớ giấy** của chính nó.

Cách làm:
1. Tách tấm thành hai phần: `lp` = độ sáng tần thấp (làm mờ σ ≈ 40px), `chi_tiet` = tấm / `lp` (thớ, nhân theo từng điểm).
2. Chỉnh `lp` theo ba tham số rồi ghép lại `tấm' = lp' × chi_tiet`, và áp tỉ lệ `lp'/lp` lên cả ba kênh để **giữ nguyên màu**:
   - `αh`: nén vùng sáng hơn trung vị (`lp' = M·(lp/M)^αh`, `M` = trung vị `lp`). `αh < 1` giảm chói góc/vệt sáng.
   - `αs`: nén vùng tối hơn trung vị theo cùng công thức. `αs < 1` làm bóng nhạt đi.
   - `σm`: làm mờ thêm `lp` với σ này (px) trước khi ghép, để mép bóng bớt gắt.
3. **Không** làm mờ `chi_tiet`: thớ giấy giữ nguyên. Không đổi kích thước, không đổi màu nền ngoài việc nén như trên.

Tạo các biến thể sau (mỗi tấm hai mức: **nhẹ** và **mạnh**), lưu `qa-artifacts-ci/TQ15b-chinh/<tên>-<mức>.png`:

| Tấm | Mức nhẹ | Mức mạnh | Ý |
| :--- | :--- | :--- | :--- |
| `H1-goc-cham` | `αh=0.60` | `αh=0.40` | giảm chói góc trên-phải, giữ hình mảng sáng |
| `H2-khe-hep` | `αh=0.85, αs=0.85` | `αh=0.70, αs=0.70` | giảm cường độ nắng khe |
| `G1-khung-cua` | `σm=14, αs=0.88` | `σm=28, αs=0.78` | bớt gắt, vẫn thấy hình khung |
| `G2-canh-cua-he` | `σm=14, αs=0.88` | `σm=28, αs=0.78` | bớt gắt, vẫn thấy mảng cửa hé |
| `H6-kinh-mo` | `αh=0.88` | `αh=0.75` | giảm sáng một chút (chủ kênh: "H6 giảm sáng 1 chút là được"), giữ các mảng kính mờ |

Mặc định cố gắng giữ B/R (không để tấm ngả cam/hồng). Nếu một mức làm tấm "bẹt/xám đục", ghi rõ.

## 3. Ảnh bắt buộc (3 thứ)

1. `qa-artifacts-ci/TQ15b-chinh/truoc-sau-tren-khung-che32.png`: với mỗi tấm trong bảng trên, một hàng 3 cột (**gốc / nhẹ / mạnh**), **ghép lên khung Chén 32** (cùng cách ghép đã dùng ở TQ13/TQ14: nền = tấm, chữ nhân lên, sân khấu giữ nguyên; không cần mô phỏng bóng lên sân khấu). Nhãn rõ mức và tham số.
2. `qa-artifacts-ci/TQ15b-chinh/thumb.png`: thumbnail 1/4 của toàn bộ biến thể (cho mắt xem kiểu cuộn nhanh).
3. Bảng tổng mới `qa-artifacts-ci/TQ15a-loc-tam/bang-tong.md` (việc 1) **và** thêm các biến thể đã chỉnh chạy qua bộ lọc (trong một bảng `qa-artifacts-ci/TQ15b-chinh/bang-loc-bien-the.md`).

## 4. Ràng buộc

1. `git diff --stat` chỉ ở `scripts/`, `qa-artifacts-ci/`, `tasks/REPORT-TF.md`. Không đụng `src/`, `server/`, `studio-ui/`, `data/`, `public/`, và không ghi đè các tấm gốc trong `thu-vien-ung-vien/`.
2. Biến thể đã chỉnh chỉ nằm trong `qa-artifacts-ci/TQ15b-chinh/`. Không commit PNG nào ngoài thư mục đó.
3. Không đụng file đang sửa dở không thuộc task (skill sang-tac-tra-nguoi, docs/DE-XUAT.md, data/*, CloakedTraveler, geminiBundleBridge, airtableCupTracker, tasks/NS1).
4. Không cần `typecheck`/`qa:ci` nếu không sửa `src/`. Không thêm luật chặn.

## 5. Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ15b")

Ngắn: cách chạy hai script, đường dẫn ảnh, bảng tổng mới (Đạt/Cần xem/Loại), nhận xét mắt **trung thực** từng biến thể (ví dụ "H1 mạnh: hết chói nhưng mất sức sống", "G1 mạnh: bóng nhạt nhưng thanh ngang vẫn đọc ra"), và dòng **"Thay đổi hành vi: Không (công cụ thử)"**. ĐỀ XUẤT (mặc định TẮT, không tự làm): nếu cách chỉnh `lp` / `chi_tiet` cho kết quả tốt, đóng gói thành tham số riêng cho mỗi tấm trong thư viện khi tích hợp vào `TN_NEN_TAM`.
