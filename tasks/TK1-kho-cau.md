# TK1 — Tab "Kho câu": liệt kê câu đã chốt từ Airtable + nút "Dựng chén" + ghi liên kết

Agent: Antigravity (A). Đọc trước: AGENTS.md, docs/BAN-DO-HE-THONG.md, studio-ui/src/airtableCupTracker.ts.

## Mục tiêu
Studio có tab "Kho câu": chỉ hiện câu ở bảng Airtable "Câu đã chốt" mà chưa có chén. Bấm "Dựng chén" → tạo chén, nối với câu gốc, ghi liên kết sang Airtable. Không làm tay.

## Airtable (base app9rk1rYkbXuIi3e) — dùng FIELD ID, không dùng tên cột
Bảng Câu đã chốt `tblnaZW59xuEqI1Ph`:
- Tên bài fldmtq73BJdaDVHF8 · Câu (thơ, xuống dòng \n) fldhJlB3rmeJyBqFq · Cụm lật fldfwSlazztIAQvam
- Vật đỏ gợi ý fldh6Zj49H9dyAbDH · Loạt fldnd7uoNB9K4RCjU · Mảng fldsmE04pfPsponwp · Thứ tự đăng fldvye5VHBFbg22pg
- Chén (link 2 chiều → Tủ Chén) fldBmDizG8WuZlDOP · Tiến độ chén (rollup, CHỈ ĐỌC) fld5fN6IsxA2cC1ZK
- Trạng thái câu fldXS5oCeg43WPEmY (KHÔNG ghi trong TK1; để tay)
Bảng Tủ Chén `tblUvm81GfyOYZ4jH`: link ngược fldfxQCQlorNuBFHm; trạng thái chén fldcsu1h5pMqa0sNv.

## Làm
1. Đọc danh sách câu qua module Airtable HIỆN CÓ (`airtableCupTracker.ts`, proxy `/airtable-api`, PAT localStorage). KHÔNG tạo cơ chế đồng bộ thứ hai. Thêm hàm đọc/ghi vào chính module đó.
2. Tab "Kho câu": lọc câu có Chén rỗng, sắp theo Loạt rồi Thứ tự đăng. Mỗi thẻ hiện trọn bài (giữ xuống dòng), Cụm lật, Vật đỏ gợi ý, Loạt, Mảng. Chỉ đọc.
3. Nút "Dựng chén": tạo chén mới (cùng đường tạo chén hiện có), điền sẵn `cau[]` từ Câu (tách theo dòng) và `cu_lat` từ Cụm lật. Lưu mã bản ghi câu vào METADATA `data/cups/<id>.json` (vd `cauDaChot: { recordId, tenBai }`). TUYỆT ĐỐI KHÔNG thêm vào Gói Chén / StageScript, không đụng parser/validator.
4. Sau khi chén có bản ghi ở Tủ Chén (đường upsert hiện có), ghi liên kết Câu.Chén ↔ Tủ Chén. Idempotent: bấm lại không nhân đôi, đã có link thì bỏ qua; kiểm trước khi ghi.
5. Lỗi mạng/PAT thiếu: báo rõ trên UI, không làm hỏng chén đã tạo.
6. Câu đã gắn chén thì biến mất khỏi Kho câu (sau làm mới).

## KHÔNG làm (để TK2 hoặc sau)
Gắn câu cho chén cũ · kéo Caption/Hashtag/Bình luận mồi · đổi cột Trạng thái thành công thức · chuyển PAT lên server · kiểu mồi mới.

## Nghiệm thu
- `npm run build` + qa gate hiện có xanh.
- Chạy thật: có ít nhất 1 câu (vd "Câu dặn" hoặc "Phò mã") → Dựng chén → kiểm Airtable thấy link ở cả 2 bảng; bấm lại không trùng.
- `git diff` không chạm schema Gói Chén, parser, validator.
- BAN-DO-HE-THONG thêm 1 dòng; REPORT có mục "Thay đổi hành vi" + bằng chứng (ảnh/ID bản ghi).
- ĐỀ XUẤT (mặc định TẮT): PAT lên server.
