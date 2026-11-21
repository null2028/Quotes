# TQ6 — Chuyển nền giấy nhẹ thành MẶC ĐỊNH (chủ kênh đã chọn)

Agent A (Gemini) làm. Điều phối: Claude. 21/11.

## Quyết định của chủ kênh
Sau khi xem 5 bản Chén 21 trên TikTok (nền cũ / giấy nhẹ / giấy vừa / giấy đậm / giấy p1 vừa), chủ kênh CHỌN **giấy nhẹ** = tấm `paper-remotion/p5.png`, độ đậm `0.6` (`TN_NEN=giay`, `TN_NEN_STRENGTH=0.6`).

## Cảnh báo quan trọng về phạm vi
Chủ kênh chỉ xem Chén 21, chủ đề `MINIMAL_LIGHT` (sáng). KHÔNG có bằng chứng cho `MINIMAL_DARK` (nền #E4DDD3 xám nâu) và `WARM_NOIR` (nền tối). Vì vậy:
- Mặc định nền giấy CHỈ áp cho `MINIMAL_LIGHT`.
- `MINIMAL_DARK` và `WARM_NOIR` GIỮ NGUYÊN nền cũ như hiện tại (chưa có bằng chứng), cho đến khi chủ kênh duyệt ảnh bên dưới.

## Việc làm
1. `server/renderQueueService.ts` (hàm đọc `TN_NEN`): đổi mặc định khi KHÔNG đặt `TN_NEN` → nền giấy (`giay`) với `tam=p5`, `strength=0.6`, nhưng chỉ nếu palette là `MINIMAL_LIGHT`; các palette khác → nền cũ. Thêm giá trị `TN_NEN=cu` để ép về nền cũ mọi chủ đề; `TN_NEN=giay` vẫn ép giấy (kể cả chủ đề tối, dùng để thử). `TN_NEN_STRENGTH` / `TN_NEN_TAM` vẫn ghi đè như cũ. Không thêm biến môi trường nào khác.
2. Không đổi `MinimalistBackground.tsx` trừ khi chắc chắn cần (cơ chế giấy đã có từ TQ3). Không đổi tấm, độ đậm, ánh sáng, bóng.
3. Tạo ảnh để chủ kênh duyệt (không dựng video): với CÙNG một khung Chén (ví dụ Chén 21, giây 13) ở 3 chủ đề `MINIMAL_LIGHT`, `MINIMAL_DARK`, `WARM_NOIR`, mỗi chủ đề 2 ảnh: nền cũ và `TN_NEN=giay` `TN_NEN_STRENGTH=0.6` `p5`. Ghép thành `qa-artifacts-ci/TQ6-3-chu-de.png` (6 ô, ghi nhãn). Dùng `remotion still` hoặc đường dựng ảnh sẵn có; không render MP4.
4. Cập nhật `AGENTS.md` (dòng chuẩn xuất/nền) và `docs/BAN-DO-HE-THONG.md` (dòng #29 và dòng sơ đồ nền): mặc định mới, `TN_NEN=cu` để quay lại, và mục "Thay đổi hành vi 21/11: nền giấy nhẹ là mặc định cho `MINIMAL_LIGHT` vì chủ kênh chọn sau thử TikTok thật; hai chủ đề còn lại giữ nền cũ vì chưa có bằng chứng". Nêu rõ: video đã đăng không bị ảnh hưởng, chỉ các lần xuất sau.
5. Đo lại trên 1 Chén: kích thước file và bitrate khi xuất mặc định mới (đối chiếu: nền cũ ~2.5 MB; giấy nhẹ ~6.8 MB), độ rung chữ dọc theo cách TF4c (chỉ cần báo đạt ngưỡng), tương phản chữ. Không dựng lại Chén nào đã đăng.

## Ràng buộc
- Không dựng lại video nào ngoài nhu cầu đo (nếu cần xuất thử thì ghi vào `videos/thu-chat-luong/`, không ghi đè bản đã có).
- Không sửa `data/cups/*.json`.
- Không gom `data/`, `.agents/`, `docs/TON-DONG.md`, `_to_delete/` vào commit.
- `npm run typecheck`, `npm run qa:ci`.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TQ6": diff chính, bảng đo, đường dẫn ảnh 3 chủ đề, giới hạn. Commit chỉ file của task. Xong thì báo "done".
