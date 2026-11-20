Bạn là Gemini trong Antigravity, project Trà Nguội. Làm ĐÚNG task này rồi dừng. Model: Neon.
CÁCH LÀM VIỆC (bắt buộc): đọc AGENTS.md. Chỉ đọc src/components/MinimalistBackground.tsx, src/engine/visualDnaResolver.ts, scripts/qa-gates-ci.mjs. Hiểu cần sửa gì thì SỬA NGAY. Không làm hệ thống ánh sáng mới. Báo xong kèm bằng chứng thật.

TF5. Ánh sáng gobo: kiểm chứng rồi tắt mặc định (+ 1 việc nhỏ)
1. Xuất cùng 1 cảnh (q001, 4 giây quanh khung cuối) với 5 kiểu: NONE, FOLIAGE_DAPPLE, WINDOW_SLATS, WARM_LANTERN, sương hiên. Nén lại kiểu TikTok bằng ffmpeg (H.264 ~2.5 Mbps, 1080×1920) rồi ghép 1 video 5 ô có nhãn → qa-artifacts-ci/TF5-gobo.mp4.
2. Mọi Chén MỚI (Gói Chén và che_do tu_do) mặc định lightingGobo = 'NONE', seed không được tự chọn gobo. Chén cũ đã đăng (isLegacyPublishedCupId) giữ nguyên.
3. Cập nhật Trục 2 trong docs/BAN-DO-HE-THONG.md (mặc định tắt) + 1 dòng docs/NHAT-KY-QUYET-DINH.md.
4. Nhỏ: scripts/qa-gates-ci.mjs (dòng ~290, ~656) còn kiểm mốc khối chữ cũ 132..832 → đổi sang 116..848 theo TF4.
Báo cáo tối đa 3 dòng vào tasks/REPORT-TF.md (thêm cuối). Không commit git.
