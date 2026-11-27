# TQ14 — Nắng sinh từ vật chắn + thớ giấy không đều (LAB, chỉ ra ẢNH)

Ngày 27/11. Vai: Gemini. LAB: **không sửa `src/`, `server/`, `studio-ui/`, không đổi mặc định.** Dùng lại phòng thử TQ13 (`--suite=tq14`, `scripts/tq10-variants.ts`, `tq10-paper-lab.tsx`, `tq10b-run-lab.mjs`). Nền `min-giua.png`, thớ nguồn `tq13-tho-2b-f.png`. Chén 32.

**Chỉ cần ảnh tĩnh.** Không làm: clip MP4, H.264, Chén 23, soi 3×, bảng số đo dài, `qa:ci`/`typecheck` (task không sửa `src/`). Xong ảnh thì báo "done", không làm thêm.

## 0. Vì sao

Chủ kênh xem TQ13: dải nắng quá đều, nhìn như giấy sọc, không phải nắng; thớ giấy cũng không thể đều ở mọi điểm. Nắng thật không phải dải vẽ ra, mà là **bóng của một vật chắn**; sự không đều là hệ quả của vật lý. Thớ thật cũng dày mỏng khác nhau, có sợi lẻ. Mắt chủ kênh quyết, số chỉ để ghi.

Giữ nguyên: hướng sáng `t = 0.82x + 0.57y` (dải chạy phải-trên → trái-dưới ~55°), bóng nhân kênh `R×0.795, G×0.781, B×0.771` (sáng ≈ `(230,213,191)`, bóng ≈ `(186,169,150)`), sân khấu nhận 35% bóng (`S1`), chữ giữ kiểu hiện tại + `I1` của TQ13. Không bóng lá, không sần/relief, không chuyển động.

## 1. Đo từ `IMG_7028.png` (ngắn, ghi 1 bảng nhỏ)

Trên ≥6 mép bóng khác nhau (có mép sắc, có mép nhoè, bỏ vùng lá/cành mạnh) đo độ rộng mép (10%→90%), ước lượng mép đó xa hay gần vật chắn, khớp `w = w0 + k·D` (nếu không đủ dữ liệu: `w0≈6px`, `k≈0.08`). Đo biên độ thớ (std sau lọc thông cao 4px) trên ≥12 ô 80×80px rải khắp tờ: ghi `min / median / max`. Chỉ lấy thông số, **không** dùng ảnh tham chiếu làm bản đồ sáng.

## 2. Nắng từ vật chắn (L)

Nướng thành **một bản đồ sáng tĩnh** 1080×1920, nhân lên giấy + chữ:

1. **Vật chắn** (mặt nạ nhị phân): cửa sổ **không đối xứng**, khung ngoài + 2 thanh đứng + 1 thanh ngang, bề rộng **khác nhau** (ví dụ 46/38/52px), một mảng che thêm (mép rèm/cánh cửa hé) cho cạnh bóng thứ hai; mép kính hơi gợn (nhiễu tần thấp, bước sóng 300–600px, biên độ 3–8px, tăng theo khoảng cách).
2. **Chiếu** theo hướng sáng lên giấy, các thanh lệch nhau ≤3° (không song song hoàn hảo).
3. **Mép mờ theo khoảng cách**: bản đồ `D(x,y)` = khoảng cách từ vật chắn dọc tia sáng; mờ với `σ = σ0 + k·D` (làm mờ mặt nạ ở vài mức σ ~4/10/22/48/100px rồi trộn theo `D`): mép gần gọn, mép xa nhoè trên cùng một bóng.
4. **Truyền một phần**: bóng không đen đặc (tỉ lệ bóng/sáng ≈ 0.80); `L2` thêm **rèm mỏng** làm độ truyền đổi ±3% theo nếp (bước sóng 200–400px) và **sáng gián tiếp** làm bóng sát mép sáng hơn lõi 1–2%.
5. **Vùng sáng không phẳng**: suy giảm khuếch tán ±3%, không đối xứng.

Giữ sân khấu trong vùng sáng (`t ∈ [470,990]`) hoặc sắp bố cục tương đương, chữ quote nằm trong khoảng bóng/sáng tự nhiên. Ghi bố cục đã chọn.

Biến thể: `L1` (vật chắn + truyền một phần + vùng sáng không phẳng), `L2` (`L1` + rèm + sáng gián tiếp), `L3` (hình vật chắn **khác hẳn**: ví dụ một cánh cửa hé + một thanh ngang, cùng cách làm).

## 3. Thớ giấy không đều (G)

Từ thớ `tq13-tho-2b-f.png`, thớ đặt **sau** bước nhân bóng:

1. **Biên độ đổi theo vùng**: nhân với bản đồ `A(x,y)` (nhiễu rất thấp, bước sóng 250–450px) ánh xạ `0.55 … 1.45`, trung bình ≈ 1; hiệu chỉnh theo `min/median/max` đo ở mục 1.
2. **Mây mật độ giấy**: lệch sáng tối ±1% tần thấp (không thành dải).
3. **Sợi lẻ**: ~30–50 sợi ngắn (4–14px, 1px, hơi cong), mật độ không đều (cụm vài vùng), nghiêng theo hướng thớ chính, đậm 5–10%, nửa sáng nửa tối; thêm vài đốm 1–2px thưa. Theo `hashPaperSeed` (mỗi Chén một tờ, cố định trong Chén, không nhấp nháy giữa các khung).
4. **Nổi rõ hơn sát mép bóng**: biên độ thớ +30–40% trong ~40px quanh mép.

Tránh: giun, vỏ cam, hạt tròn to, lặp ô thấy được, đường kẻ.

Biến thể: `G0` (đều, `F2` của TQ13), `G1` (bước 1+2), `G2` (`G1` + bước 3+4).

## 4. Ảnh cần nộp (3 thứ, theo thứ tự)

1. `qa-artifacts-ci/TQ14-tam-so-sanh.png`: `A` (mặc định), `BEST1` (TQ13), `L1`, `L2`, `L3` (cùng `G0`), `G0`, `G1`, `G2` (cùng `L2`), `TQ14-A` = `L2+G2`, `TQ14-B` = `L3+G2`. Nhãn rõ.
2. `qa-artifacts-ci/TQ14-canh-tham-chieu.png`: `IMG_7028` + `TQ14-A` + `TQ14-B`, cùng tỉ lệ, cùng cỡ hiển thị.
3. `qa-artifacts-ci/TQ14-ban-do/`: bản đồ sáng xám của `L2` và `L3` (trước khi nhân lên giấy), bản đồ `D(x,y)` và `A(x,y)`.

## 5. Báo cáo ngắn (cuối `tasks/REPORT-TF.md`, mục "TQ14")

- Bảng nhỏ đo từ tham chiếu (`w0`, `k`, thớ `min/median/max`) hoặc nói rõ phải dùng giá trị khởi đầu.
- Mô tả vật chắn đủ để người khác dựng lại: kích thước các thanh, góc, vị trí mảng che, `σ0`, `k`, nếp rèm, mức truyền.
- Nhận xét mắt **trung thực**: ô nào còn giống "sọc/rèm", "gradient", "nhăn/giun", "thớ rắc đều".
- Dòng **"Thay đổi hành vi: Không (LAB)"**. ĐỀ XUẤT (mặc định TẮT, không tự làm): nếu mô phỏng vẫn không giống nắng, nhờ GPT vẽ bản đồ sáng thuần (chỉ ánh sáng, không giấy) rồi code chỉ chuyển thành bản đồ nhân; tích hợp tổ hợp được chọn vào `TN_NEN_*`.

## 6. Ràng buộc

`git diff --stat` chỉ ở `scripts/`, `qa-artifacts-ci/`, `tasks/REPORT-TF.md`, (nếu cần) ảnh mẫu trong `public/nen-giay/` ghi rõ nguồn. Không đụng file đang sửa dở không thuộc task (skill sang-tac-tra-nguoi, docs/DE-XUAT.md, data/*, CloakedTraveler, geminiBundleBridge, airtableCupTracker, tasks/NS1). Chỉ commit file của task. Không thêm luật chặn.
