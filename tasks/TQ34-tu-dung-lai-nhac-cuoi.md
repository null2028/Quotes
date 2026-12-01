# TQ34 — Tuỳ chọn "Tự dùng nhạc lần trước cho Chén mới" (thay việc bấm "Dùng lại" từng Chén)

## Vì sao
Chủ kênh (1/12): bấm "Dùng lại" ở mỗi Chén là phiền. Đây là đề xuất #14 trong `docs/DE-XUAT.md`, nay được chọn. Mở rộng TQ33, không dựng cơ chế mới.

## Làm gì (chỉ Studio UI, `StoryDirectorDesk.tsx` + khoá `localStorage`)
1. Thêm một ô tick trong khối "Nhạc nền tuỳ chọn": **"Tự dùng nhạc lần trước cho Chén mới"**. Lưu `localStorage` khoá `tn.bgm.autoReuse` (`"1"`/`"0"`), bọc `try/catch`. **Mặc định BẬT** (chủ kênh 1/12: "chạy ngầm không sao"): khi khoá chưa tồn tại coi như `"1"`; người dùng bỏ tick thì lưu `"0"` và giữ qua các lần mở Studio. Ô chỉ hiện khi có bản ghi nhớ `tn.bgm.lastChoice` (TQ33).
2. Khi ô đang bật, mở một Chén thoả **cả ba**: (a) chưa có `props.bgm.trackFile`; (b) chưa render xong (`status !== 'completed'`); (c) người dùng chưa bấm "Không dùng nhạc" trên Chén đó; và file đã nhớ còn trong `nhac-nen/` → tự áp đủ 4 trường như bấm "Dùng lại". Chén đã render, Chén đã có nhạc riêng, Chén đã gỡ nhạc: không đụng.
3. Ghi nhận "đã gỡ nhạc" bằng danh sách id Chén trong `localStorage` `tn.bgm.optOutCups` (không đổi schema Chén, không ghi vào `data/`); bấm "Không dùng nhạc" thêm id vào danh sách, chọn lại nhạc cho Chén đó thì bỏ id ra.
4. Khi tự áp, ô nhạc phải **hiện rõ** nhạc đang bật (đúng như chọn tay) kèm dòng nhỏ "tự áp từ lần trước · bấm 'Không dùng nhạc' để gỡ". Nút "Dùng lại" của TQ33 giữ cho lúc ô tự-dùng đang tắt.
   Vì mặc định bật, dòng "tự áp từ lần trước" và ô tick luôn nhìn thấy là cách duy nhất người dùng biết nhạc được áp ngầm; không được ẩn.
5. Không đổi: render, `BgmController`, thứ tự file, bản sạch TikTok. Chén được tự áp nhạc vẫn xuất bản sạch như thường **và** thêm `(nhac).mp4` đúng như khi chọn tay; bản sạch không bị đè.

## Bằng chứng (REPORT-TF.md)
- Chụp: (a) bỏ tick: mở Chén mới, không có nhạc; (b) mặc định (không đụng ô), mở Chén mới chưa render: nhạc tự hiện đủ 4 trường kèm dòng "tự áp"; (c) Chén đã render (`completed`): không tự áp; (d) bấm "Không dùng nhạc" rồi rời/quay lại Chén: không áp lại; (e) tải lại trang: ô vẫn bật; (f) file nhớ bị đổi tên: không áp, không lỗi.
- Xuất thử một Chén được tự áp: có cả bản sạch và `(nhac).mp4`; bản sạch không đổi so với khi không có nhạc (sha256 hoặc `diffPx`).
- `typecheck`, `ui:build`, `qa:ci` xanh. Thay đổi hành vi: thêm tự áp nhạc nhớ cho Chén mới chưa render (mặc định BẬT, bỏ tick để tắt), cập nhật BAN-DO dòng nhạc nền và đánh dấu DE-XUAT #14 "đã thành task TQ34".
