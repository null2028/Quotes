# TQ14 — Nắng sinh từ vật chắn thật + Thớ giấy KHÔNG đều (LAB, Chén 32)

Ngày 27/11. Vai: Gemini (Agent A). LAB thử, **chưa đụng `src/`, `server/`, `studio-ui/`, chưa đổi mặc định** (Luật 2). Dùng lại phòng thử TQ13 (`--suite=tq14`, `scripts/tq10-variants.ts`, `tq10-paper-lab.tsx`, `tq10b-run-lab.mjs`). Nền gốc `min-giua.png`, thớ nguồn `tq13-tho-2b-f.png`. Tra `docs/BAN-DO-HE-THONG.md` dòng 29 trước.

## 0. Vì sao có task này (đọc kỹ, đây là lõi)

Chủ kênh xem TQ13 và chốt: "nắng không đều" đúng, **nhưng phải mô tả làm sao để tái tạo được; code vẽ thế này nhìn đâu phải nắng; thớ giấy thật cũng không đều ở mọi điểm**.

Lỗi của TQ13: nó dùng 3 dải song song, bề rộng gần bằng nhau, mép mờ MỘT mức đều (18/40/80px) rồi thêm nhiễu. Nhìn ra "giấy sọc" hoặc "rèm lá sách". Nắng thật **không phải dải vẽ ra**, mà là **bóng của một vật chắn**. Không đều là hệ quả của vật lý, không phải thứ rắc thêm vào. Vì vậy TQ14 **mô phỏng vật chắn → bóng**, rồi **đo từ ảnh tham chiếu để lấy thông số**, không đoán.

Mắt chủ kênh quyết (so cạnh `IMG_7028.png`). Số đo chỉ ghi, **không là gate**. Không bóng lá, không sần/relief, không chuyển động, không dùng ảnh GPT làm nền.

## 1. Việc 0 — ĐO từ `IMG_7028.png` trước khi làm (bắt buộc, ghi vào báo cáo)

Chỉ cần vùng giấy có bóng rõ. Với **ít nhất 6 mép bóng** khác nhau (chọn cả mép sắc và mép nhoè, bỏ vùng lá/cành mạnh), đo:

1. **Độ rộng mép** (khoảng cách sáng→tối từ 10% đến 90% mức chuyển) tại từng mép.
2. **Mép đó xa hay gần vật chắn**: ước lượng theo vị trí trong ảnh dọc theo hướng sáng (mép gần góc/nguồn thường gọn, mép xa thường nhoè). Dựng bảng `độ rộng mép ~ khoảng cách` và khớp một đường thẳng `w = w0 + k·D` (ghi `w0`, `k`). Nếu dữ liệu không đủ, nói rõ và dùng `w0 ≈ 6px`, `k ≈ 0.08` làm giá trị khởi đầu.
3. **Độ sâu bóng** tại vùng bóng phẳng và vùng bóng sát mép: bóng sát mép có tối hơn lõi bóng không? Ghi chênh lệch.
4. **Thớ**: đo biên độ thớ (độ lệch chuẩn sau lọc thông cao 4px) ở vùng sáng và vùng bóng, **trên nhiều ô nhỏ rải khắp tờ giấy** (≥12 ô 80×80px). Báo `min / median / max` và nhận xét mức đổi theo vị trí. Đây là dữ liệu cho "thớ không đều" ở mục 3.

Chỉ dùng số đo để **hiệu chỉnh thông số**, không chép nội dung ảnh (không dùng ảnh tham chiếu làm bản đồ sáng trong sản phẩm).

## 2. Nắng từ vật chắn (trục L)

### 2.1 Mô hình

Ánh sáng song song theo hướng giữ nguyên của TQ10c (`t = 0.82x + 0.57y`, dải sáng chạy từ phải-trên xuống trái-dưới ~55°). Một **vật chắn** nằm trên mặt phẳng cách tờ giấy một khoảng, ném bóng xuống giấy.

Làm như sau, nướng thành **một ảnh bản đồ sáng tĩnh** `1080×1920` (nhân lên giấy + chữ; tải vào một lần, không tính từng khung):

1. **Vẽ vật chắn** (mặt nạ nhị phân, 1 = chắn): một cửa sổ có khung, **không đối xứng**:
   - khung ngoài + **2 thanh đứng và 1 thanh ngang** với bề rộng **khác nhau** (ví dụ 46 / 38 / 52 px đã chiếu), không bằng nhau, không đều khoảng cách;
   - một mảng nhỏ che thêm (mép rèm/cánh cửa hé) làm một cạnh bóng thứ hai, bề rộng và góc khác thanh khung;
   - mép kính **hơi gợn**: đẩy mặt nạ bằng nhiễu tần thấp (bước sóng ~300–600px, biên độ 3–8px, **tăng theo khoảng cách D**).
2. **Chiếu** mặt nạ theo hướng sáng lên mặt giấy (xê dịch + hơi co giãn theo khoảng cách để các thanh không còn song song hoàn hảo; góc lệch giữa các thanh ≤3°).
3. **Mép mờ biến thiên theo khoảng cách**: tính bản đồ `D(x,y)` = khoảng cách từ điểm đó đến vật chắn dọc tia sáng. Mờ tại mỗi điểm với `σ(x,y) = σ0 + k·D`, dùng `w0, k` đo ở mục 1. Triển khai: làm mờ mặt nạ ở vài mức σ (ví dụ 4, 10, 22, 48, 100px) rồi **trộn theo `D`** (nội suy giữa hai mức gần nhất), để mép gần vật chắn gọn, mép xa nhoè **trên cùng một bóng**.
4. **Truyền qua một phần** (không chắn tuyệt đối): bóng không đen đặc mà truyền một phần sáng ~`0.78–0.80` (đúng tỉ lệ đo được trước: sáng `(230,213,191)` → bóng `(186,169,150)`), kênh nhân `R×0.795, G×0.781, B×0.771`. Thêm **rèm mỏng**: ở một đoạn bóng, độ truyền thay đổi nhẹ ±3% theo nhiễu tần thấp có nếp (bước sóng 200–400px) để bóng không phẳng một màu.
5. **Vùng sáng không phẳng**: suy giảm khuếch tán mềm ±3% trên cả tờ (vùng gần "cửa" sáng hơn một chút, phai dần), không đối xứng.
6. **Ánh sáng gián tiếp**: bóng sát mép sáng hơn lõi bóng một chút (phản xạ từ vùng sáng bên cạnh), mức theo số đo ở mục 1 (ý 3); nếu số đo không rõ thì chênh ~1–2%.

### 2.2 Biến thể L

- `L0`: BEST1 TQ13 (`E1+F2+I1+S1`), đối chứng.
- `L1`: vật chắn mô phỏng (bước 1–3) + truyền một phần (bước 4, không rèm) + vùng sáng không phẳng.
- `L2`: `L1` + rèm mỏng (nếp ±3%) + ánh sáng gián tiếp.
- `L3`: một phương án thứ hai **khác hình học vật chắn** (ví dụ chỉ một cánh cửa hé + một thanh ngang), cùng cách làm, để chủ kênh có hai "hình" nắng khác nhau để chọn.

Giữ hành lang sáng cho sân khấu `t ∈ [470,990]` hoặc sắp đặt vật chắn sao cho **sân khấu nằm trong vùng sáng** và chữ quote nằm trong khoảng bóng/sáng tự nhiên; ghi rõ bố cục đã chọn và vì sao. Giữ `S1` (sân khấu nhận 35% bóng).

## 3. Thớ giấy không đều (trục G)

Thớ thật: dày mỏng khác nhau theo vùng, có sợi lẻ, có đốm. Từ thớ nguồn `tq13-tho-2b-f.png` (đã tách màu/ánh sáng), làm:

1. **Biên độ thớ đổi theo vị trí**: nhân thớ với bản đồ `A(x,y)` = nhiễu tần rất thấp (bước sóng 250–450px) ánh xạ vào khoảng `0.55 … 1.45`, **trung bình ≈ 1**. Có chỗ thớ dày rõ, có chỗ gần phẳng, đúng như dữ liệu đo ở mục 1 (ý 4). Hiệu chỉnh khoảng biến thiên theo `min/median/max` đo được.
2. **Mây mật độ giấy**: thêm lệch sáng tối cực nhẹ ±1% ở tần thấp (bột giấy dày mỏng), nhìn ra như không phẳng tuyệt đối nhưng không thành dải/gradient.
3. **Sợi lẻ**: ~30–50 sợi ngắn (4–14px, dày 1px, hơi cong), mật độ không đều (cụm ở vài vùng), góc ngẫu nhiên nhưng nghiêng theo hướng thớ chính, độ đậm 5–10%, một nửa sáng một nửa tối (nhân/overlay). Vài **đốm nhỏ** (1–2px) thưa hơn nữa. Tất cả theo `hashPaperSeed` (nghĩa là mỗi Chén một tờ khác nhau, nhưng **cố định trong một Chén**, không nhấp nháy giữa các khung).
4. **Thớ nổi rõ hơn ở sát mép bóng** (ánh sáng xiên làm nổi thớ): nhân biên độ thớ thêm khoảng `+30–40%` trong dải ~`40px` sát mép bóng.
5. Vẫn đặt thớ **sau** bước nhân bóng (lộ cả ở vùng bóng). Tránh: giun, vỏ cam, hạt tròn to, lặp ô nhìn thấy, đường kẻ.

### Biến thể G

- `G0`: thớ đều `F2` của TQ13 (đối chứng).
- `G1`: bước 1 + 2 (không đều theo vùng, có mây mật độ).
- `G2`: `G1` + bước 3 + 4 (sợi lẻ, đốm, nổi sát mép).

## 4. Biến thể cần ra (Chén 32, một tấm so sánh)

| Hàng | Ô | Đổi |
| :--- | :--- | :--- |
| Đối chứng | `A` (mặc định), `BEST1` (TQ13) | — |
| Nắng | `L1`, `L2`, `L3` (cùng `G0`) | L |
| Thớ | `G0`, `G1`, `G2` (cùng `L2`) | G |
| Tổ hợp | `L2+G2` (**TQ14-A**), `L3+G2` (**TQ14-B**) | cả hai |

Chữ: giữ **kiểu chữ hiện tại và cơ chế `I1` của TQ13**, không đổi trong task này (chủ kênh sẽ quyết kiểu chữ riêng). Nhưng nếu thớ `G2` làm mực ăn khác đi tự nhiên thì ghi nhận.

## 5. Ảnh bắt buộc

1. `qa-artifacts-ci/TQ14-tam-so-sanh.png`: các ô trên, nhãn rõ.
2. **Ảnh cạnh tham chiếu** `TQ14-canh-tham-chieu.png`: `IMG_7028` + `TQ14-A` + `TQ14-B`, cùng tỉ lệ, cùng cỡ hiển thị.
3. **Bản đồ sáng tĩnh** (xám, trước khi nhân lên giấy) của `L2` và `L3`, và bản đồ `D(x,y)` / `A(x,y)`: để chủ kênh thấy "nắng không đều" đến từ đâu. Lưu `qa-artifacts-ci/TQ14-ban-do/`.
4. **Soi 100% và 3×** (vùng chữ, mép bóng, vùng lõi bóng, vùng sáng) cho `TQ14-A`, `TQ14-B`. Lưu `qa-artifacts-ci/TQ14-cat-phong/`.
5. **H.264** `base` CRF 19: soi 3× vùng mép bóng + vùng sợi lẻ, xác nhận không thành nhiễu khối/sọc bậc; ghi mức luma / flat%.
6. **Clip 6 giây** MP4 cho `TQ14-A` và một cho `TQ14-B` (Chén 32), để chủ kênh xem trên điện thoại.
7. Đối chứng **Chén 23** `f=810` với `TQ14-A`: chữ đỏ có bị ngả bẩn không (ghi RGB, ΔE vật đỏ).

## 6. Ràng buộc

1. LAB: `git diff --stat` chỉ nằm ở `scripts/`, `qa-artifacts-ci/`, `tasks/REPORT-TF.md`, (nếu cần) ảnh nền/mẫu thớ trong `public/nen-giay/` ghi rõ nguồn. **Không** sửa `src/`, `server/`, `studio-ui/`.
2. SHA-256 khung `f=810` Chén 23 khi mặc định: `448cbb9abc41d1b0856dee4d172aa46d753e2e9f705833e3edf3b117f38b8fcf` (ghi trước/sau).
3. Không đụng file đang sửa dở không thuộc task (skill sang-tac-tra-nguoi, docs/DE-XUAT.md, data/*, CloakedTraveler, geminiBundleBridge, airtableCupTracker, tasks/NS1).
4. `npm run typecheck`, `npm run qa:ci` PASS như hiện tại.
5. Không thêm luật chặn. Không bóng lá. Không sần.

## 7. Báo cáo (cuối `tasks/REPORT-TF.md`, mục "TQ14")

- **Mục 1 số đo từ tham chiếu**: bảng mép (`w`, `D` ước lượng), `w0`, `k` khớp được (hoặc nói rõ phải dùng giá trị khởi đầu), biên độ thớ `min/median/max` trên các ô.
- Mô tả vật chắn đã dựng (kích thước các thanh, góc, vị trí mảng che thêm) và thông số mờ `σ0, k`, nếp rèm, mức truyền: **đủ để người khác dựng lại**.
- Bảng ô: công thức tóm tắt + số đo ghi nhận (sáng/bóng, `std` thớ min/median/max theo ô, `CR` chữ, ΔE đỏ). **Chỉ ghi, không phán.**
- Nhận xét bằng mắt **trung thực**: ô nào còn giống "sọc/rèm", "gradient", "nhăn/giun", "thớ đều như rắc".
- Dòng **"Thay đổi hành vi: Không (LAB)"**.
- ĐỀ XUẤT (mặc định TẮT): tích hợp tổ hợp chủ kênh chọn vào `TN_NEN_*` + ô "Thử nền giấy"; phương án để GPT dựng các tấm bản đồ sáng (chỉ ánh sáng, không giấy) rồi code chỉ chuyển thành bản đồ nhân, nếu mô phỏng vẫn không giống nắng; kiểu chữ in cho chữ quote. **Không tự làm.**

## 8. Ngoài phạm vi

Đổi mặc định, ánh sáng chuyển động, kiểu chữ/typewriter, bóng lá, nền tối quanh tờ giấy, preview resvg.
