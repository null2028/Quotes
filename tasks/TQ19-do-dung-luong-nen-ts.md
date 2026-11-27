# TQ19 — ĐO dung lượng file khi dùng nền thư viện `ts` (CHỈ ĐO, không đổi code mặc định)

Đọc trước: AGENTS.md, BAN-DO-HE-THONG (dòng 29: hồ sơ xuất `base` CRF 19/20, max 5M, buf 10M, `medium`).

## Vấn đề
Chén 32 cùng 12.5s: nền `p5` ≈ 5.4 MB; nền `ts` (`g5`) ≈ 7.5 MB (+40%), đã chạm trần `max 5M`. Chủ kênh thấy file tăng nhiều. Chưa rõ giảm bit thì chất lượng mất gì. ĐO trước, không sửa hồ sơ xuất, không thêm luật.

## Việc làm (một script đo, không sửa `server/` hay `src/`)
1. Lấy đúng 3 khung nguồn không nén (PNG hoặc render lossless) của Chén 32 + `ts:g5`, Chén 04 + `ts:h1`, Chén 08 (WARM_NOIR, tối) + `ts:g3` hoặc theo cách engine có thật; nếu chỉ lấy được từ MP4 `base` hiện có thì ghi rõ.
2. Mã hoá các cấu hình sau từ cùng nguồn, cùng độ dài, đo dung lượng + bitrate thực:
   - A: hiện tại `base` (CRF 19, max 5M, buf 10M, medium);
   - B: CRF 21, max 4M;
   - C: CRF 22, max 3.5M;
   - D: CRF 23, max 3M;
   - E: như A nhưng nguồn nền đã **làm mờ rất nhẹ hạt mịn tần số cao** (chỉ để thử: lọc thấp σ nhỏ vào phần `chi_tiet` của tấm, KHÔNG ghi đè tấm gốc, KHÔNG đưa vào repo), ghi dung lượng để biết thớ giấy chiếm bao nhiêu.
3. Với mỗi cấu hình: SSIM/PSNR so với nguồn lossless trên vùng chữ (`x116..848, y862..1538`) và vùng nền (toàn khung), **và** nén tiếp kiểu TikTok (`-b:v 2500k`) rồi đo lại SSIM/PSNR so với nguồn. Câu hỏi cốt lõi: **sau nén TikTok, A có tốt hơn C/D bao nhiêu?** (nếu gần như bằng nhau thì bit thừa của A vô ích).
4. Ghép ảnh phóng 3× cùng một vùng chữ ("Đừng", dấu thanh) và một vùng thớ giấy cho A / C / D **sau nén TikTok**, để mắt chủ kênh so.
5. Ghi bảng: cấu hình | MB | Mbps | SSIM chữ | SSIM nền | SSIM sau TikTok. Lưu `qa-artifacts-ci/TQ19-dung-luong/`.

## Kết luận cần có
Một câu: dung lượng nào là điểm cân bằng cho nền `ts` (nếu có), và nếu muốn dùng thì cần đổi gì ở hồ sơ xuất. KHÔNG tự đổi; chỉ ghi vào ĐỀ XUẤT (mặc định TẮT).

## ĐỀ XUẤT (không làm)
Hồ sơ xuất riêng cho `ts` (vd `maxrate` thấp hơn khi nền là thư viện); giảm chi tiết tần số cao của tấm lúc nạp.

## Không làm
Không sửa `server/renderQueueService.ts`, `src/`, hồ sơ `base`/`hq`, các tấm trong `public/nen-giay/`. Commit chỉ script đo + `qa-artifacts-ci/TQ19-dung-luong/` + 1 mục trong `tasks/REPORT-TF.md` (đừng đụng `.agents/`, `data/`, `docs/DE-XUAT.md`, `docs/NHAT-KY-QUYET-DINH.md`, `public/nen-giay/ghi-chu-thiet-ke.md`, `tam-giay-*.png`).
