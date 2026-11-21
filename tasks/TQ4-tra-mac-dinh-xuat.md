# TQ4 — Trả chế độ xuất mặc định về `base` (chủ kênh quyết, có bằng chứng)

Agent A (Gemini) làm. Điều phối: Claude. 21/11.

## Bằng chứng
Chủ kênh tải riêng tư lên TikTok 3 bản Chén 21 (base ~1 Mbps, hq-grain1.0 ~4.1 Mbps, hq-grain1.6 ~5 Mbps) và xem trên điện thoại: KHÔNG phân biệt được bằng mắt. `hq` tốn file gấp ~4 lần mà không thấy lợi → quay về cấu hình cũ.

## Việc làm (nhỏ, không thêm cơ chế)
1. `server/renderQueueService.ts`: `resolveExportProfileConfig` — mặc định thành `base` (CRF 19/20, max 5M, buf 10M, preset medium). Đặt `TN_EXPORT_PROFILE=hq` mới dùng `hq` (giữ nguyên số hq hiện có). Giá trị lạ/không đặt → `base`. Sửa comment, tên log nếu có chữ "mặc định hq".
2. `TN_GRAIN_BOOST` giữ nguyên, mặc định `1` (= không thêm hạt). KHÔNG đổi `palettes.ts`, KHÔNG đổi `MinimalistBackground.tsx`.
3. Cập nhật đúng chỗ, không viết lại thêm: `AGENTS.md` dòng "Chuẩn xuất video" (mặc định `base`; `TN_EXPORT_PROFILE=hq` để thử chất lượng cao), `docs/BAN-DO-HE-THONG.md` dòng #29 (cột mặc định + "Thay đổi hành vi" ghi ngày 21/11 và lý do: thử TikTok thật không thấy khác).
4. Cập nhật test (nếu có test của `resolveExportProfileConfig`) cho đúng mặc định mới.
5. Chạy `tsc`/test hiện có. Không render video.

## Không làm
- Không xóa hồ sơ `hq`, không xóa env `TN_GRAIN_BOOST` (dùng thử sau).
- Không xóa video thử trong `videos/thu-chat-luong/`.
- Không đụng nền giấy (TQ3/TQ3b).

## Báo cáo
`tasks/REPORT-TQ4.md` ngắn: diff chính, kết quả tsc/test. Commit chỉ file của task. Xong thì báo "done".
