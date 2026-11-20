Bạn là Gemini trong Antigravity, project Trà Nguội. Làm ĐÚNG task này rồi dừng. Model: Neon.
CÁCH LÀM VIỆC (bắt buộc): đọc AGENTS.md. Chỉ đọc src/theme/palettes.ts (swissGrid), src/components/AdaptiveTypography.tsx, src/engine/visualDnaResolver.ts (phần typographyLeft/quoteBlockWidth), studio-ui/src/components/LivePhonePreview.tsx (thước safe zone). Hiểu cần sửa gì thì SỬA NGAY. Không thêm luật ngoài task. Cập nhật dòng Typography trong docs/BAN-DO-HE-THONG.md. Báo xong kèm bằng chứng thật.

TF4. Câu thơ không bị gãy dòng giữa câu
Vấn đề: câu "Văn dạy chấm phẩy đặt đâu cho tròn." (cỡ 42px) bị xuống dòng thành "...cho / tròn." vì khối chữ chỉ rộng 700px (x 132→832). Với thơ, mỗi dòng tác giả ngắt là một đơn vị nghĩa — gãy giữa câu làm hỏng nhịp đọc.
Ràng buộc safe zone: video 1080 rộng, trên màn 9:19.5 TikTok cắt ~97px mỗi bên (vùng thấy được x 97→983); cột nút bên phải bắt đầu khoảng x ≈ 850–870 trong toạ độ video. Không vượt qua giới hạn này.

1. Nới nhẹ khối chữ: lề trái 132 → 116, mép phải 832 → 848 (rộng 700 → 732). Cập nhật thước "Safe Đa Kênh" trong LivePhonePreview cho khớp. Vùng hình (stage) giữ nguyên.
2. Đo bằng font thật: thay ước lượng theo số ký tự (AdaptiveTypography dòng ~161 `clean.length / maxCharsPerLine`) bằng đo bề rộng thật của font đang dùng (canvas measureText hoặc tương đương, có fallback).
3. Thơ (textFormat POEM): KHÔNG xuống dòng giữa một dòng thơ. Nếu dòng dài nhất tràn khối → co ĐỀU cả khối chữ (mọi dòng cùng cỡ) xuống tối đa 0.88× (≈ 38px). Chỉ khi ở 38px vẫn tràn mới cho xuống dòng, và phần xuống dòng thụt vào ~1em để người đọc thấy là dòng nối.
4. Văn xuôi (PROSE): giữ cách ngắt hiện tại, chỉ hưởng bề rộng mới.
KIỂM TRA: typecheck 0 lỗi; render khung cuối (đủ 4 dòng) cho Chén có câu trên + q001 + 1 câu dài cố ý (dòng > 900px ở 42px) → qa-artifacts-ci/TF4.png, kèm lớp phủ khung safe zone (x 97/983 và đường x=848) để thấy không lấn.
Báo cáo tối đa 4 dòng vào tasks/REPORT-TF.md (thêm cuối). Không commit git.
