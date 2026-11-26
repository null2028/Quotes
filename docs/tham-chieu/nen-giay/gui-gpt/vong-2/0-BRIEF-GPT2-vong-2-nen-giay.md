# GPT2 — Vòng 2: nâng chất liệu giấy và ánh sáng từ bản D (dán nguyên văn cho GPT)

## Bối cảnh
Vòng 1 bạn làm 4 nền A/B/C/D. Chủ kênh chọn **D** là tốt nhất nhưng chưa chốt, muốn nâng thêm. Bố cục, kích thước 9:16, vị trí 3 dải sáng, vùng nội dung êm (14–80% chiều cao) và danh sách điều CẤM của vòng 1 (xem `../0-BRIEF-GPT1-nen-giay-anh-sang.md`) GIỮ NGUYÊN: không lá, không cành, không chữ, không đồ vật, không mép giấy, không nếp gấp, không sần/dập nổi/da/vữa.

## Ảnh đính kèm (cùng thư mục hoặc thư mục cha)
- `5-BAN-D-vong-1-lam-goc.png`: bản D vòng 1. LÀM GỐC: giữ bố cục, tông ấm, độ êm. Chỉnh theo các điểm dưới đây.
- `6-BAN-D-ghep-khung-video-that.png`: bản D ghép với khung video thật (minh hoạ nhỏ + chữ thơ). Để hiểu nền sẽ được dùng thế nào.
- `../1-THAM-CHIEU-giay-va-anh-sang.png`: ảnh tham chiếu chất liệu + ánh sáng (chỉ học cảm giác; không bắt chước nền tối, mép xé, chữ, cây).
- `../4-KHONG-LAM-NHU-THE-nen-san-co-bong-la.png`: ví dụ SAI (sần như da, bóng lá).

## D đã tốt ở đâu (giữ)
Bố cục 3 dải chéo, hành lang sáng ở giữa-trên, giấy phủ kín khung, bóng mềm không có lá, chữ đặt lên vẫn đọc rõ, tông kem ấm dễ chịu.

## 3 điểm cần nâng (so với ảnh tham chiếu)
1. **Chất liệu: D mịn quá, giống bìa/thạch cao mịn chứ chưa phải giấy bông.** Cần thấy SỢI BÔNG li ti: mảnh, ngẫu nhiên, không lặp, kèm loang đám mây rất nhẹ (mottling). Ánh sáng lướt chéo làm lộ "răng giấy" cực nhẹ ở vùng sáng. Mức cần: nhìn ra sợi khi xem ảnh 100% trên điện thoại; xem cả khung thì vẫn êm. Mức sợi khoảng một nửa so với ảnh tham chiếu (số 1). KHÔNG đổi thành sần/nổi/vỏ cam/da: nốt tròn đều, đường vân dập nổi đều là SAI.
2. **Ánh sáng: dải bóng của D là gradient mờ đều, hơi giống nếp vải; cần nắng thật.** Cụ thể:
   - Vùng sáng có độ rực ấm nhẹ (hơi sáng hơn nền chung vài %), như nắng chạm giấy.
   - Mép dải KHÔNG đều: mép gần nguồn sáng (phía trên-phải) rõ hơn (chuyển tiếp khoảng 50–70 px ở bề ngang 1080), mép xa nguồn (phía dưới-trái) mềm hơn (khoảng 150–200 px).
   - Dải hơi uốn lượn tự nhiên (±10 px), không thẳng tuyệt đối, như giấy đặt hơi không phẳng. KHÔNG có nếp gấp hay nhăn.
   - Dải đậm nhất tối hơn vùng sáng khoảng 24% theo mô tả (D hiện chỉ khoảng 15%; mình cần thực tế ra khoảng 20%). Vẫn mềm.
3. **Màu: D hơi cam đào.** Cần kem trắng ấm trung tính hơn: vùng sáng khoảng RGB (226, 211, 193) (D đang khoảng (240, 219, 194)). Bóng nâu-xám ấm khoảng (178, 164, 148), không ngả cam hay đào.

## Giữ nguyên từ vòng 1
Vị trí 3 dải (theo % ảnh 9:16): dải nhạt trên-trái; dải đậm nhất vào cạnh phải ~22% từ trên và ra cạnh dưới ~4% từ trái; dải vừa vào cạnh phải ~51% và ra cạnh dưới ~40% từ trái; hành lang sáng ở giữa-trên; vignette nhẹ 6–10%; vùng 14–80% chiều cao chỉ có gradient mềm + sợi giấy mịn.

## Yêu cầu vòng 2: tạo 5 ảnh, mỗi ảnh riêng, 9:16, độ phân giải cao nhất có thể
- **E1** = D + chỉ nâng CHẤT LIỆU (điểm 1). Ánh sáng và màu giữ như D.
- **E2** = D + chỉ nâng ÁNH SÁNG và MÀU (điểm 2 và 3). Chất liệu giữ như D.
- **E3** = D + nâng cả 3 điểm. Bản chính.
- **E4** = như E3 nhưng sợi giấy mịn hơn một nấc (bản an toàn).
- **F** = cùng chất liệu giấy như E3 nhưng ánh sáng PHẲNG ĐỀU (không dải sáng-tối, chỉ vignette nhẹ). Dùng làm lớp chất liệu riêng.
Mỗi ảnh lưu kèm prompt đã dùng. Lưu tất cả cùng thư mục như vòng 1, tên có tiền tố E1/E2/E3/E4/F.
