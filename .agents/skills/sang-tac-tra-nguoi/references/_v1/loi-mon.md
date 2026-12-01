# Lối Mòn — đo từ chính kho Trà Nguội

> **Ví dụ thất bại theo tầng, không phải danh sách cấm.** Chữ không mòn; cách dùng mới mòn. Cùng một chữ "mới hiểu" có thể giết câu này và cứu câu khác. Đọc §0 trước.

> Đếm trên 331 câu trong `data/airtable-cache.json` (Poetry Library, Wordplay Lab, Production Library — 2026-11-19).
> Lối mòn của kênh nằm ở **khuôn câu**, không nằm ở từ hoa mỹ. Cấm một từ thì mô hình sẽ đổi sang từ đồng nghĩa, vẫn trong khuôn cũ. Vì vậy mỗi mục dưới đây đều có **đường thay**.
> `scripts/kiem_cau.py` tự dò các mục có dấu ⚙.

## §0 — Đọc trước
Nguyên lý "quen ở lời, lạ ở ý", phân biệt sáo/quen và 3 phép thử nằm ở `nguyen-ly.md` §3. File này chỉ là **ví dụ thất bại ở tầng Chất liệu và Lời**, đo từ kho kênh, để hiểu vì sao hỏng — không để tra danh sách. Câu hỏng vì sai ý hoặc thiếu bản lề thì sửa ở tầng đó, đừng vá chữ ở đây.

## KHUÔN DỄ HỎNG — script báo VÀNG, biên tập xét bằng 3 phép thử
> Đ1–Đ6 hay hỏng nhất trong kho, nhưng **không loại tự động**. Riêng Đ7, Đ8 là lỗi cấu trúc → ĐỎ.
| # | Khuôn | Trong kho | Hỏng khi | Đường thay (khi hỏng) |
|---|---|---|---|---|
| Đ1 ⚙ | Mở câu bằng **"Có những…"** | 37 câu mở đầu (11%), 59 lần | Mở câu mà cú lật không đủ lạ để bẻ nó (được dùng làm mồi nếu dòng cuối bẻ mạnh, như Chén 17) | Mở giữa một việc đang xảy ra: "Cuối tháng tiền vơi…", "Mẹ anh bảo…", "Việc khó anh tính nhanh…" |
| Đ2 ⚙ | **"không phải… mà là…" / "chẳng phải… mà là…"** | 40 câu | Định nghĩa lại bằng phủ định, ai cũng viết được | Đặt hai vế cạnh nhau không nối; để dòng cuối tự lật |
| Đ3 ⚙ | **"Lớn lên/lớn rồi mới hiểu", "mới nhận ra", "mới biết", "hoá ra", "thì ra"** | 22+ câu | Theo sau là cả bài học, hoặc nằm ngay tại cú lật. Được dùng ở dòng đầu như giọng kể của người đã lớn | Cho vật/hành động tự lộ: thay "mới hiểu ông bà không còn" bằng "ghế của ông vẫn kê sát cửa" |
| Đ4 ⚙ | **"Sau tất cả", "Cuộc đời/cuộc sống là…", "Điều quan trọng nhất là…"** | ~40 câu | Giọng diễn giả, tổng kết | Bỏ hẳn; bắt đầu bằng chi tiết |
| Đ5 ⚙ | Dòng cuối là **lời khuyên**: "Đừng…", "Hãy…", "Bạn xứng đáng…", "Bạn không cần…" | "Đừng" 21 câu | Dòng cuối thành khẩu hiệu, mất cú lật. Lời khuyên ở dòng đầu thì được nếu cú lật nằm ở hình ảnh (Chén 04: "Đừng biến mình thành chiếc lốp dự phòng…" → "ném vào cốp xe") | Dòng cuối phải là một sự việc/kết quả, không phải mệnh lệnh |
| Đ6 ⚙ | Kết bằng **an ủi**: "cũng không sao", "rồi sẽ ổn", "cả hai đều ổn", "cũng đủ rồi", "vậy là đủ" | rải rác | Xả hết căng thẳng → mất dư vị | Kết ở chỗ còn căng, để người xem tự gỡ |
| Đ7 ⚙ | **Giải thích sau cú lật** ("vì…", "bởi…", "nên…", hoặc đuôi > 6 âm tiết sau cụm lật) | — | Giải thích giết cú lật. Đuôi ngắn làm cú lật sắc hơn thì được ("Vitamin Em… gây nhớ, gây thương") | Cắt phần giải thích |
| Đ8 | (Chế độ A) **Xoá vật cụ thể có trong gốc** | Đối chứng ① ② | Mất tài sản duy nhất vẽ được | Giữ vật, chỉ nén phần chữ quanh nó |

## VÀNG — chữ dễ thành sáo, tối đa 1 lần/câu và phải qua phép thử
| # | Khuôn / từ | Trong kho | Đường thay |
|---|---|---|---|
| V1 ⚙ | Hư từ nối mở dòng: **"Nhưng"**, **"Chỉ là"**, **"Đôi khi"** | nhưng 66 · chỉ là 27 · đôi khi 26 | Bỏ hư từ, xuống dòng là đủ chuyển ý; nếu cần nối thì dùng chữ đời thường ("Mà", "Vừa hay", "Ai ngờ") như kho vàng |
| V2 ⚙ | **"có lẽ"**, **"vẫn"** lặp ≥ 2 | có lẽ 17 · vẫn 71 | Nói chắc; ngập ngừng đã có "…" lo |
| V3 ⚙ | Trạng từ ru: **lặng lẽ, âm thầm, khẽ, chợt, thoáng, vội, nhẹ nhàng** | — | Thay bằng động từ mạnh có vật: "khẽ thở dài" → "đếm lại ví" |
| V4 ⚙ | Tính từ "bình yên": **bình yên, an yên, nhẹ lòng, nhẹ tênh, dịu dàng, mênh mang, thanh xuân, năm tháng** | bình yên 8 | Gọi tên cái cụ thể làm mình yên: "ấm trà nhạt", "chiều không phải vội" |
| V5 ⚙ | **tim / lòng / thương / nhớ** xuất hiện ≥ 2 lần | tim·lòng 15% câu | Một lần là đủ; ở mảng thả thính, nói bằng hành động ("tán lại gấp đôi") thay vì tim |
| V6 ⚙ | **Cụm lật là chữ trừu tượng**: kỳ diệu, hạnh phúc, cô đơn, thời gian, trưởng thành, đời, bản lĩnh… | Chén 19, 20 | **Được** khi các dòng trên đã dựng đủ hình ảnh cụ thể và dòng cuối là chỗ nâng tầm ("Môn Địa dạy nhìn ra biển lớn, / Riêng cô dạy cách… đứng giữa đời"). **Hỏng** khi câu trừu tượng từ đầu tới cuối (Chén 19 "điều kỳ diệu") — khi đó cụ thể hoá một dòng trên, hoặc chọn vật đời thường gánh chữ trừu tượng |
| V7 ⚙ | Bộ ba **"một X, một Y, một Z"** | — | Dùng được 1 lần nếu X/Y/Z là vật rất cụ thể; không dùng để liệt kê khái niệm |
| V8 ⚙ | **Dài quá dải hợp với giọng** — thả thính/hài/chơi chữ > 28 âm tiết; tự sáng tác > 42 (sát trần 48) | trung vị kho 29, 46 câu > 40 | Thả thính/hài: cắt về dải M. Suy ngẫm dài: kiểm từng chữ còn gánh việc không. **> 48 (tự sáng tác) hoặc > 58 (có tác giả) là ĐỎ** — vượt khung chữ |
| V9 ⚙ | **Ngôi "bạn"** dạy người xem | 7% câu | Kênh nói bằng "ta / tôi / anh / em" — kể chuyện mình, không dạy người |

## Ý mòn (không dò bằng script — vai biên tập tự soát)
Sống không hối tiếc · yêu bản thân trước · buông bỏ để nhẹ lòng · người đến rồi đi · thanh xuân qua nhanh · tiền không mua được hạnh phúc · trưởng thành là cô đơn · ai cũng có nỗi buồn riêng · hai nửa ghép thành một.
→ Không cấm chủ đề, nhưng **thu hẹp thành một tình huống có vật**: "tiền không mua được hạnh phúc" → "quyết tâm giữ ví… để sang mai".

## Ý mòn theo dịp (hình ảnh cả mạng xã hội cùng dùng trong ngày đó)
- **20/11**: bụi phấn rơi trên tóc thầy · tóc thầy bạc · người lái đò · bục giảng / bảng đen như biểu tượng hy sinh · "đường thầy mở thì dài".
  → Đi vào chuyện nhỏ của **trò**, giọng tự trào: sợ bút đỏ, trốn bàn đầu, nhắc bài, sổ liên lạc giấu đáy cặp.
- **Tết**: bánh chưng · về nhà · mẹ ngóng cửa. **Valentine / 8/3**: hoa hồng · socola · "một nửa".
  → Cùng cách: lấy một việc vặt, vụng, có thật trong ngày đó thay cho biểu tượng chung.

## Ba phép thay khuôn (dùng khi bí)
1. **Bắt đầu giữa việc** — dòng 1 là một hành động hoặc một câu ai đó nói, không phải một nhận định.
2. **Để vật nói** — mỗi chỗ định viết cảm xúc, viết vật đang ở trước mặt nhân vật.
3. **Nói như người thật** — đọc to: ngoài đời có ai nói câu này không? Không ai nói → viết lại bằng khẩu ngữ.
