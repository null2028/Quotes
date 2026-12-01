# TQ33 — Nhớ lựa chọn nhạc nền cuối của người dùng (một task nhỏ, mặc định vẫn TẮT)

## Vì sao
Chủ kênh (1/12): ô "Nhạc nền tuỳ chọn" (TQ24) mỗi Chén một trạng thái riêng, chuyển Chén là phải chọn lại file, chế độ, thời điểm bắt đầu, âm lượng. Muốn **giữ lựa chọn cuối** để thử nhanh trên nhiều Chén.

## Mở rộng cơ chế sẵn có (BAN-DO #: nhạc nền TQ24), không dựng cơ chế mới
Chỉ sửa giao diện Studio (`studio-ui/src/components/StoryDirectorDesk.tsx`, khối "Nhạc nền tuỳ chọn", quanh các dòng đã đọc `props.bgm?.trackFile/trackStartSec/trackGainDb/trackMode`). **Không đổi** `BgmController`, schema, render, hay thứ tự xuất file.

1. **Ghi nhớ**: mỗi lần người dùng **chọn một file** hoặc **đổi** chế độ (MIX/ONLY), bắt đầu (s), âm lượng (dB) ở bất kỳ Chén nào, lưu `{trackFile, trackMode, trackStartSec, trackGainDb}` vào `localStorage` khoá `tn.bgm.lastChoice` (một bản dùng chung toàn Studio, bọc `try/catch`; đây là tiện ích riêng của người dùng, KHÔNG ghi vào `data/` hay repo). Bấm "Không dùng nhạc" chỉ gỡ nhạc khỏi Chén đó, **không xoá** bản ghi nhớ.
2. **Dùng lại (một cú bấm)**: ở Chén chưa có nhạc, ô hiện thêm nút nhỏ `Dùng lại: <file> · MIX · −18 dB` (chỉ hiện khi có bản ghi nhớ và file còn trong `nhac-nen/`). Bấm = áp đủ 4 trường vào `props.bgm` của Chén đó như khi người dùng tự chọn.
3. **Mặc định khi chọn file mới**: khi người dùng chọn một file ở Chén chưa có nhạc, chế độ/bắt đầu/âm lượng lấy từ bản ghi nhớ (nếu có) thay cho `MIX/0/−18`; không có bản ghi nhớ thì giữ `MIX/0/−18` như cũ.
4. **Mặc định TẮT giữ nguyên**: mở Studio hoặc mở một Chén mới KHÔNG tự bật nhạc. Việc có xuất bản `(nhac).mp4` vẫn chỉ phụ thuộc `props.bgm.trackFile` do người dùng đặt cho Chén đó (bản sạch cho TikTok, Gate 1, loudnorm, fade: không đổi).
5. File đã nhớ nhưng không còn trong `nhac-nen/`: không hiện nút, không báo lỗi; bản ghi nhớ vẫn giữ.

## Ghi vào ĐỀ XUẤT (mặc định tắt, không làm)
Tự động áp nhạc đã nhớ cho mọi Chén mới (không cần bấm "Dùng lại").

## Bằng chứng (REPORT-TF.md)
- Chụp màn hình các bước: (a) chọn file + MIX + start + gain ở Chén A; (b) chuyển Chén B chưa có nhạc: thấy nút "Dùng lại" đúng giá trị, bấm xong 4 trường khớp; (c) tải lại trang: vẫn còn nút; (d) "Không dùng nhạc" ở Chén A rồi sang B: nút vẫn còn; (e) đổi tên file trong `nhac-nen/`: nút biến mất, không lỗi.
- Chứng minh không bật ngầm: mở Chén mới chưa có nhạc, `props.bgm` rỗng, `/api/nhac-nen` không bị gọi để xuất; xuất Chén đó chỉ ra bản sạch.
- `typecheck`, `ui:build`, `qa:ci` xanh. Thay đổi hành vi: thêm nhớ lựa chọn nhạc cuối trong Studio (localStorage), cập nhật dòng nhạc nền trong BAN-DO.
