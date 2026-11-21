# Bảng Bối Cảnh Gợi Mở — Làn Tự Do (`dao-dien-tra-nguoi`)

> **GHI CHÚ GU, KHÔNG PHẢI LUẬT CHẶN.** Bảng này giúp đạo diễn thoát lối quen (đường phẳng + mặt trời nhỏ + Lữ khách đi ngang) bằng các địa hình, khí quyển và đạo cụ **engine đã hỗ trợ sẵn** trong `references/lan-tu-do.md` và `references/thu-vien.md`. Mọi vật/khí quyển phải nằm gọn trong khung sân khấu `y ∈ [126..376]`, giữ đúng 1 vật đỏ sau cú lật.

## Thoát lối quen (đọc trước khi chọn phương án Bước 2)
1. **Nhìn lại 3 Chén gần nhất**: nếu 3 Chén trước đều dùng đường phẳng ban ngày, nên đổi ít nhất **địa hình** HOẶC **khí quyển** HOẶC **thời điểm trong ngày** (sáng / chiều / đêm `WARM_NOIR`).
2. **Mặt trời nhỏ & gió là lựa chọn, không phải mặc định**: chỉ đặt `sun` / `wind` khi câu có nắng, chiều muộn hay gió; nhiều câu hợp trời trống, mưa (`rain`) hoặc trăng lưỡi liềm (`crescent`) hơn.
3. **Lữ khách không nhất thiết đi dọc đường**: có thể ngồi bàn/ghế (`sit_lean`), tựa khung cửa sổ, đứng chờ ở bến nước, leo bậc đá, hoặc đứng yên nhìn đối phương từ xa.
4. **Bối cảnh phục vụ nghĩa câu, không đổi chỉ để khác**: chỉ chọn bối cảnh giúp bản lề "tưởng A → lật B" sắc hơn; nếu nền trống (`flat`, không khí quyển) làm cú lật đắt nhất thì vẫn chọn nền trống.

---

## Bảng 12 bối cảnh gợi mở (chỉ dùng cơ chế engine đã có)

| # | Bối cảnh | `terrain.type` & gợi ý tham số | Khí quyển hợp | 1–3 vật nền (`thu-vien.md` hoặc `shapes[]`) | Chỗ đặt vật đỏ (tránh bị che) | Kiểu câu thơ hợp |
|---|---|---|---|---|---|---|
| 1 | **Bến đò / Bờ nước** *(đã thử preview)* | `water_shore` · `y: 352`, `startX: 88`, `endX: 452`, `shoreX: 270..300`, `waterSide: "right"` | `birds` (2–3 cánh xa) hoặc `ring_pulse` nhỏ trên nước | `small_boat` (lớp `mid` neo gần bờ), cọc gỗ buộc dây vẽ bằng `shapes[]` (lớp `far`) | Vật đỏ trên mặt nước thoáng bên phải (`x ≈ 340..400`, lớp `fore`) hoặc chiếc đèn/thuyền nhỏ tách khỏi Lữ khách | Nhớ nhung, chờ đợi, lực hút, chia xa, qua sông |
| 2 | **Trong nhà gần cửa sổ ngày mưa** *(đã thử preview)* | `flat` · `y: 356`, `startX: 84`, `endX: 456` | `rain` (đặt gọn bên ngoài khung cửa sổ hoặc rải nhẹ góc trời, `y ∈ [140..330]`) | `porch_window` (tường `far`, `y: -115`), `std_work_desk` + `std_chair` hoặc `ban_tra` + `low_wood_stool` | Đặt trên mặt bàn (`desk_laptop`, `chen_tra`, `phong_bi` lớp `fore`) tách khỏi lưng Lữ khách | Công sở, ở nhà một mình, thả thính nhẹ, lỗi công nghệ, tâm sự đêm mưa |
| 3 | **Đồi cao nhìn xa (đêm có trăng)** *(đã thử preview)* | `hill` · `y: 358`, `startX: 86`, `endX: 454`, `hillCenterX: 245`, `hillHeight: 40`, `hillWidth: 260` (hợp `WARM_NOIR`) | `crescent` (trăng góc cao `x: 375, y: 185`, `colorRole: "secondary"`) | `bare_tree` (lớp `far`, sườn đồi trái) hoặc mỏm đá thấp vẽ `shapes[]` | Vật đỏ ở khoảng trống sườn phải hoặc trên tay Lữ khách / giữa hai người (`fore`, không đè tán cây) | Chiêm nghiệm, ngắm trời, phương hướng, cô đơn thoáng đãng, duyên tình |
| 4 | **Hiên nhà ngày mưa** | `flat` · `y: 354`, `startX: 88`, `endX: 452` | `rain` (rơi ngoài mép hiên) + `steam` mảnh từ ấm trà | Mái hiên + cột mảnh vẽ `shapes[]` (`far`, giữ `y >= 136`), `low_tea_table`, `low_wood_stool`, `am_tra` | `chen_tra` đỏ hoặc chiếc ô (`umbrella`) đặt ở mép hiên (`fore`), tách khỏi cột hiên | Chờ người, chậm lại, uống trà nghe mưa, hoài niệm |
| 5 | **Ngã ba đường** | `fork` · `y: 352`, `startX: 90`, `endX: 450`, `forkAtX: 240`, `forkAngleDeg: -10` | Trống hoặc `wind` nhẹ | Cột chỉ đường vẽ `shapes[]` (`far` tại `x ≈ 240`), `bare_tree` xa | Vật đỏ đặt ở nhánh rẽ (`x ≈ 340..400`) hoặc 1 `terrain.segments[]` ngắn đổi đỏ ở nhánh chọn | Lựa chọn, rẽ lối, tình cờ gặp nhau, tự trào cuộc đời |
| 6 | **Cầu thang / Bậc đá lên cao** | `stairs` · `y: 360`, `startX: 92`, `endX: 448`, `stepCount: 3..4`, `stepRise: 12` *(cần thử preview nếu > 4 bậc dễ chạm trần `y=126`)* | Trống hoặc `lantern` treo cao | Lan can/tường bậc vẽ `shapes[]` (`far`), `warm_house` thu gọn góc trên | Vật đỏ ở bậc cao nhất hoặc đèn lồng (`lantern`) treo phía trên thoáng (`fore`) | Thử thách, gõ cửa nhà người thương, bước tiến mới |
| 7 | **Quán nhỏ ven phố** | `flat` · `y: 354`, `startX: 88`, `endX: 452` | `steam` từ tách cà phê/trà; nếu tối dùng `WARM_NOIR` | `ban_quan`, `std_chair` (2 ghế đối diện), `street_lamp` hoặc `porch_window` (`far`) | `ly_ca_phe`, `ly_ruou`, `hoa_don` hoặc `thiep` ở giữa mặt bàn (`fore`) | Hẹn hò, công sở tan tầm, ngồi một mình, đối thoại hai người |
| 8 | **Ga tàu chiều muộn** | `flat` · `y: 354`, `startX: 84`, `endX: 456` *(cần thử preview toa tàu `shapes[]` để không quá rộng/nặng)* | `hollow_sun` thấp góc xa hoặc `wind` | `bench` (`mid`), cột đồng hồ + bóng toa tàu nét mảnh `shapes[]` (`far`, độ đậm thấp) | Chiếc vali/vé tàu vẽ `shapes[]` hoặc `phong_bi` đặt cạnh ghế băng (`fore`) | Tiễn đưa, lỡ chuyến, chờ tin, trở về |
| 9 | **Cánh đồng / Triền đê thoáng** | `custom_path` · `points` uốn lượn nhẹ quanh `y: 342..358`, `startX: 84`, `endX: 456` | `birds` hoặc `wind` (tránh tự mặc định `sun`) | `kite` (cánh diều bay cao `sky`, `y ≈ 185`), vài nét cỏ mảnh `shapes[]` (`far`) | `kite` đỏ trên nền trời trống hoặc `paper_plane` bay chéo (`fore`) | Tuổi thơ, tự do, thả nhẹ lòng, nhớ quê |
| 10 | **Phố đêm dưới cột đèn** | `flat` · `y: 354`, `startX: 88`, `endX: 452` (hợp `WARM_NOIR`) | Trống hoặc `rain` thưa | `street_lamp` (`far`, `x ≈ 350`), `city_skyline` mờ thấp phía sau (`far`) | Vật đỏ ngay dưới quầng đèn (`umbrella`, `vi_tien`, `thiep` lớp `fore`) | Về muộn, tan ca, nhớ người cũ, đi qua phố quen |
| 11 | **Vách khe đá / Nhịp cầu nối** | `cliff_gap` · `y: 352`, `startX: 92`, `endX: 448`, `gapCenterX: 270`, `gapHalfWidth: 36..48` | Trống hoặc `cloud_wisp` xa | Đường núi nét mảnh `shapes[]` (`far`), nhịp cầu gỗ/mực `shapes[]` nối khe (`mid`) | Nhịp cầu bắc qua khe hoặc `sprout` mọc bên bờ đối diện (`fore`) | Vượt qua khoảng cách, vấp ngã, hiểu nhau, cú lật bất ngờ |
| 12 | **Sân nhà quê / Mâm cơm ấm** | `flat` · `y: 356`, `startX: 90`, `endX: 450` | `steam` mảnh bốc lên từ bát/ấm | `warm_house` (`far`), `mam_com` hoặc `low_tea_table`, `low_wood_stool` | `bat_com` / `am_tra` đặt giữa mâm (`fore`), thoáng phía trên | Gia đình, về nhà, câu dặn người thân, giản dị đời thường |

---

## Nhắc nhanh khi dựng bối cảnh mới
- **Kiểm khung cứng**: mọi hình (gồm cả `porch_window`, mái hiên, `crescent`, `kite`, `street_lamp`) phải giữ gọn trong `x ∈ [62..478]`, `y ∈ [126..376]`.
- **Tránh trùng lớp**: đặt tường/cửa sổ/cây/đèn nền ở `layer: "far"`, nhân vật ở `layer: "mid"`, vật đỏ ở `layer: "fore"` (hoặc `sky` nếu là vật trên trời) để không đè nhau.
- **Một vật đỏ duy nhất**: nếu dùng `atmosphere`, tuyệt đối không đặt `colorRole: "accent"` hay `leaves` sau cú lật khi đã có vật đỏ chính.
