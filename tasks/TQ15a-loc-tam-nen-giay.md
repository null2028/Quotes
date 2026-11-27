# TQ15a — Công cụ lọc tấm nền giấy (chỉ script + báo cáo ảnh)

Ngày 27/11. Vai: Gemini. Công cụ thử: **không sửa `src/`, `server/`, `studio-ui/`, không đổi hành vi hệ thống, không thêm luật vào engine.** Chỉ thêm một script trong `scripts/` và xuất ảnh/bảng.

## 0. Mục đích

Các tấm GPT vẽ (1080×1920, chỉ có giấy + nắng, không chữ) đã được gom vào `docs/tham-chieu/nen-giay/thu-vien-ung-vien/`. Chủ kênh cần một vòng lọc để khỏi xem từng tấm bằng mắt từ đầu. Máy chỉ báo **tấm nào có nguy cơ vỡ hình hoặc khó đọc**; mắt chủ kênh vẫn quyết. Ngưỡng bên dưới là **gợi ý khởi đầu**, in ra giá trị đo kèm đạt/không, **không ẩn số**.

## 1. Việc cần làm

Viết `scripts/nen-loc-tam.mjs` (hoặc `.py` nếu tiện hơn, tự chọn, nhưng chạy được bằng một lệnh, ghi cách chạy vào báo cáo). Đầu vào: một thư mục chứa các PNG 9:16, mặc định đọc từ tham số. Với **mỗi tấm**, đo:

| # | Chỉ số | Cách đo | Ngưỡng gợi ý (đạt nếu) |
| :--- | :--- | :--- | :--- |
| 1 | `CR_mực` | độ tương phản mực `#2E2A26` với nền ở **điểm tối nhất** của vùng quote (x116–848, y862–1538), dùng độ sáng làm mờ nhẹ (σ≈6px) và lấy phân vị 2% | ≥ 7:1 |
| 2 | `CR_đỏ` | tương tự với `#C8432B` | ≥ 4:1 |
| 3 | `Êm_sân_khấu` | vùng x132–948, y342–832: cạnh bóng lớn nhất = chênh sáng tương đối trong 20px (sau làm mờ σ≈4px); và trung vị độ sáng | cạnh ≤ ~6%; trung vị ≥ ~200 |
| 4 | `Tỉ_lệ_tối` | phần trăm pixel có độ sáng < 75% trung vị của cả tấm | ≤ 35% |
| 5 | `Dải_sáng_qua_chữ` | trong vùng quote có tồn tại dải sáng rộng ≥ ~150px liên tục (độ sáng ≥ 90% so với p90 cả tấm)? | có |
| 6 | `Chói` | trung vị độ sáng cả tấm | ≤ ~235 |
| 7 | `B/R_sáng` | trung bình `B/R` ở vùng sáng (độ sáng ≥ p90) | ≥ ~0.82 |
| 8 | `Tỉ_lệ_bóng` | p10 / p90 của độ sáng đã làm mờ σ≈6px | ghi giá trị; **≤ 0.90** = "có nắng nhìn thấy", **> 0.90** = gắn nhãn "tấm yên" |
| 9 | `H264` | ghép tấm thành clip tĩnh 2 giây 60fps, H.264 `base` CRF 19 (đúng hồ sơ xuất), giải mã một khung; đếm số mức độ sáng trong vùng gradient mềm nhất 300×300 và `flat%` | mức ≥ ~30 |

Thêm hai nhãn cho **thư viện** (in ở bảng tổng, không phải đạt/không): `yên` (chỉ số 8 > 0.90), `tối` (chỉ số 4 > 25%).

## 2. Đầu ra

1. `qa-artifacts-ci/TQ15a-loc-tam/bang-tong.md`: một bảng, mỗi hàng một tấm, đủ 9 chỉ số, đạt/không từng chỉ số, nhãn `yên`/`tối`, và dòng "kết luận gợi ý" (Đạt / Cần xem / Loại).
2. `qa-artifacts-ci/TQ15a-loc-tam/bang-tong.json`: cùng dữ liệu để dùng lại.
3. `qa-artifacts-ci/TQ15a-loc-tam/tam-thumb.png`: tất cả tấm xếp cạnh nhau ở cỡ **1/4** (để chủ kênh xem kiểu thumbnail/cuộn nhanh), có nhãn.
4. `qa-artifacts-ci/TQ15a-loc-tam/<tên-tấm>-bao-cao.png`: một ảnh nhỏ cho mỗi tấm, gồm tấm nền thu nhỏ với **khung đánh dấu vùng sân khấu và vùng quote**, và các giá trị đo trên đó.

## 3. Chạy thử ngay (để hiệu chỉnh ngưỡng)

Chạy trên:
- Thư mục ứng viên trong dự án: `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-3/` (`G1`…`G6`) và `docs/tham-chieu/nen-giay/thu-vien-ung-vien/vong-4/` (`H1`…`H6`). Mỗi thư mục có `prompts.md` (bỏ qua khi đo). Script nhận thư mục làm tham số nên chạy được từng vòng riêng và cả hai; gộp kết quả hai vòng trong cùng một bảng tổng.
- Đối chiếu: `public/nen-giay/paper-remotion/p5.png` (mặc định hiện tại) và `public/nen-giay/paper-remotion/min-giua.png` (TQ11).

Trong báo cáo nêu rõ: tấm nào đạt/loại ở chỉ số nào, **và ngưỡng nào có vẻ sai** (ví dụ loại một tấm mà mắt thấy tốt, hoặc ngược lại). Chủ kênh sẽ xem thumbnail và quyết, bạn **không tự điều chỉnh ngưỡng**, chỉ ghi đề xuất.

## 4. Ràng buộc

1. `git diff --stat` chỉ ở `scripts/`, `qa-artifacts-ci/TQ15a-loc-tam/`, `tasks/REPORT-TF.md`. Không đụng `src/`, `server/`, `studio-ui/`, `data/`, `public/` (trừ nếu cần ghi ảnh nhỏ), không commit thêm tấm GPT nào ngoài thư mục `thu-vien-ung-vien/` đã có.
2. Không đụng các file đang sửa dở không thuộc task (skill sang-tac-tra-nguoi, docs/DE-XUAT.md, data/*, CloakedTraveler, geminiBundleBridge, airtableCupTracker, tasks/NS1).
3. Không cần `typecheck`/`qa:ci` nếu không sửa `src/`.
4. Không thêm luật chặn. Đây là công cụ chọn tấm, không phải cổng của engine.

## 5. Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ15a")

Ngắn: cách chạy một lệnh, đường dẫn bảng/ảnh, tóm tắt kết quả G1–G6 (tấm nào Đạt / Cần xem / Loại, vì sao), đề xuất chỉnh ngưỡng nếu có. Dòng **"Thay đổi hành vi: Không (công cụ thử)"**. Xong thì báo "done".
