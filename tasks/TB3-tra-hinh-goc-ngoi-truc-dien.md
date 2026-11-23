# TB3 — Trả dáng ngồi trực diện về HÌNH GỐC, chỉ chỉnh tư thế (không thêm giải phẫu)

Agent A (Gemini) làm. Điều phối: Claude. 23/11. Thay cho TD3b/ý định "thiết kế lại".

## Quyết định của chủ kênh
Chủ kênh: nét vẽ TB2 thô, kỳ cục; chỉ cần **GIỮ HÌNH GỐC của nhân vật (bóng mực tối giản) và điều chỉnh cho phù hợp với tư thế**. Không vẽ thêm bộ phận.
TB2 đã thêm cho nhánh `facing: "front"` ngồi: mấu đầu gối, khe sáng `bgColor`, nếp áo, cẳng tay, bàn chân, áo choàng nở ngang (`lapW`). Chính chúng làm nhân vật thô. TB3 BỎ HẾT các phần đó.

## Hình gốc cần khôi phục (nhánh `isFront` trong `src/kit/CloakedTraveler.tsx`, trước TB2)
Phần này chưa từng được commit riêng (nằm trong working tree trước 77a8b29), nên tự dựng lại cho khớp:
- Áo choàng hình chuông: `frontCloakD = M -5.4 -34.6 C -8.6 -27.2 -10.2 -17.5 -9.4 -10.4 Q 0 -9.0 9.4 -10.4 C 10.2 -17.5 8.6 -27.2 5.4 -34.6 Q 0 -35.8 -5.4 -34.6 Z`.
- Đầu tròn `frontHeadY = -42.3 + effectiveSit*0.6 - breathLiftY*0.18`; đuôi ngựa (nếu `ponytail`) như cũ.
- Hai chân: `M -3.6 hipY L -3.9 -4.8 L -4.1 0` và `M 3.6 hipY L 3.9 -4.8 L 4.1 0`.
- Nghiêng: `rotate(frontTiltDeg)` với `frontTiltDeg = clamp(leanDeg,-10,10)*0.45`, hạ hông `sitDrop`.
Đối chiếu hình bằng `qa-artifacts-ci/TB2-danh-xung-truoc.png` (đó là hình gốc) và tìm bản code gốc nếu còn (grep `frontCloakD` trong `reflog`, thư mục build/dist/cache; nếu không tìm được thì dựng từ mô tả trên). Hình gốc nhìn ở khung video: bóng mực nhỏ ngồi trên ghế, đúng chất kênh.

## Chỉ CHỈNH TƯ THẾ, bằng tham số có sẵn, không vẽ thêm bộ phận
1. **Chồm ra trước** (`leanDeg` dương, nhánh front + ngồi): chỉ HẠ ĐẦU và dịch nhẹ ra trước tối đa ~2.5 đơn vị (đã có ở TB2, giữ), có thể nén nhẹ đỉnh áo. KHÔNG thêm đường/khối nào.
2. **Cúi đọc** (`lookAtTarget` hướng xuống, `gazeY > 4`): đầu hạ thêm ≤ 1.4 đơn vị (đã có, giữ). KHÔNG thêm pose enum mới.
3. **Ngồi trên ghế**: hông đặt đúng mặt ghế; hai chân là hai nét ngắn thò dưới mép ghế như hình gốc. Nếu cần chỉnh cho đúng "ngồi" thì chỉ chỉnh độ dài/vị trí hai nét chân và độ hạ `sitDrop`, không thêm nét mới.
4. **Cầm vật (sách, hoa): KHÔNG vẽ tay.** Làm như chén trà cầm tay của rig nhìn ngang: vật đặt đúng vị trí trước ngực/bên tay, nhân vật không có cánh tay vẽ ra. Xoá `frontHandTarget` và nhánh vẽ cẳng tay ở `DeclarativeStagePlayer.tsx`/`CloakedTraveler.tsx` nếu chỉ phục vụ việc vẽ tay.
5. **Vật cầm phải rõ:** `cuon_sach_em` mở dựng nghiêng, nền sáng (`fill: "bg"`), viền mực rõ, đủ lớn để thấy ở khung nhỏ, đặt trước ngực em (KHÔNG là ô xám đè lên thân). Hoa hồng nhỏ vừa tầm tay, đặt giữa hai người, không che đầu em.

## Việc cần làm
1. `git`: lấy `77a8b29` làm mốc; phần chung của TB2 mà nhánh khác phụ thuộc (schema/trackCompiler cho `facing: "front"`, commit `d0de04f`) GIỮ NGUYÊN. Chỉ gỡ phần VẼ thô trong `CloakedTraveler.tsx` / `DeclarativeStagePlayer.tsx` và unit test tương ứng trong `scripts/qa-gates-ci.mjs`.
2. Cập nhật `qa-artifacts-ci/TB2-danh-xung-v2.json` → bản mới `qa-artifacts-ci/TB3-danh-xung.json` (không ghi vào `data/`): giữ ý (em đọc sách, anh nhích gần, tới cú lật anh chìa hoa, em hạ sách nhìn hoa), dùng vật cầm rõ như mục 5. Hết cảnh báo vàng, đúng 1 vật đỏ ≥ ngưỡng diện tích.
3. Xuất `qa-artifacts-ci/TB3-danh-xung-sau.png`. Chủ kênh sẽ duyệt bằng mắt: phải thấy hai bóng mực ngồi trên ghế (giống hình gốc, KHÔNG thô hơn), em cúi đọc sách rõ, anh chồm nhẹ.
4. Cập nhật `docs/BAN-DO-HE-THONG.md` (dòng rig nhân vật: nhánh front ngồi = hình gốc + chỉnh đầu theo `leanDeg`/`lookAtTarget`, vật cầm không vẽ tay), `docs/NHAT-KY-QUYET-DINH.md` (1 dòng 23/11: giữ hình gốc, không thêm bộ phận), chạy `npm run gen:skill`, giữ mục trỏ TB1.

## Ràng buộc
- KHÔNG thêm bộ phận/nét mới cho nhân vật; không thêm pose enum; không thêm tham số mới nếu không bắt buộc.
- Không đổi hành vi Chén nào đang có: bit-exact (khung front ĐỨNG; ngồi nghiêng `TB1b-trong-nha-mua.json`, 14 khung; Chén 23 và Chén 22 3 khung).
- Không sửa `data/cups/*.json` (kể cả `quote-027`), không nhập vào Chén.
- Không gom `data/`, `.agents/skills/sang-tac-tra-nguoi/`, `docs/TON-DONG.md`, `docs/DE-XUAT.md`, `docs/thiet-ke/` (trừ khi task nói), `_tmp_review/`, `_to_delete/` vào commit.
- `npm run typecheck`, `npm run ui:build`, `npm run qa:ci` xanh.

## Tiêu chí ĐẠT
- [ ] Trong `CloakedTraveler.tsx` nhánh front ngồi chỉ còn: áo chuông, đầu, 2 chân (như hình gốc), không còn mấu gối/khe sáng/nếp áo/cẳng tay/bàn chân thêm.
- [ ] `TB3-danh-xung-sau.png`: nhìn ở khung nhỏ vẫn ra "ngồi trên ghế", em đang đọc sách, anh chồm nhẹ; nét KHÔNG thô hơn hình gốc.
- [ ] 0 cảnh báo vàng, 1 vật đỏ ≥ `MIN_RED_AREA_PX2`.
- [ ] Bit-exact các khung nêu trên; `qa:ci` xanh; `gen:skill` giữ mục trỏ TB1.

## Báo cáo
Cuối `tasks/REPORT-TF.md` mục "TB3": diff phần gỡ, ảnh trước/sau (so `TB2-danh-xung-truoc.png`, `TB2-danh-xung-sau.png`, `TB3-danh-xung-sau.png`), bảng bit-exact, dòng "Thay đổi hành vi". Commit CHỈ file của task. Xong thì báo "done" kèm đường dẫn file thật.
