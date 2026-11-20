CÁCH LÀM VIỆC (bắt buộc): đọc AGENTS.md. Báo xong kèm output lệnh thật.
CHỈ LÀM KHI chủ kênh báo "skill sáng tác đã chốt" (thread sáng tác sửa xong `.agents/skills/sang-tac-tra-nguoi/`, gồm `references/dang-bai.md`). Chưa có lời báo đó thì dừng và hỏi.

TC2. Đóng gói lại skill sáng tác sau khi thêm phần đăng bài
Bối cảnh: `scripts/gen-stage-skill.mjs` và `tasks/TS1.md` đang có thay đổi chưa commit: bước đóng zip sáng tác đã đổi từ danh sách 5 file cố định sang "SKILL.md + toàn bộ `references/*.md` + `scripts/kiem_cau.py`" để zip có `dang-bai.md`, `do-dai.md`, `nguyen-ly.md`, `nhat-ky.md`.
Việc làm:
1. Đọc `git diff scripts/gen-stage-skill.mjs tasks/TS1.md`, xác nhận đúng ý trên và không có thay đổi lạ.
2. Chạy `npm run gen:skill`. Kiểm zip `sang-tac-tra-nguoi.zip` bằng `unzip -l`: phải có SKILL.md, đủ 7 file `references/*.md`, `scripts/kiem_cau.py`; không có `__pycache__` hay file khác; in kích thước.
3. Kiểm zip đạo diễn `dao-dien-tra-nguoi.zip` vẫn được sinh bình thường (không đổi nội dung ngoài phần cố ý).
4. Không sửa nội dung bất kỳ file trong `.agents/skills/sang-tac-tra-nguoi/` (ngoài việc sinh zip).
Nghiệm thu: output `unzip -l` cả hai zip, `npm run typecheck` sạch. Commit riêng: `scripts/gen-stage-skill.mjs`, `tasks/TS1.md` (hai file zip nằm trong `.gitignore` nên không commit); KHÔNG commit `data/*`, `docs/TON-DONG.md` hay file skill của thread khác (nếu thread sáng tác chưa commit skill thì báo lại để họ commit trước).
