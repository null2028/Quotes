# Thông số 6 tấm giấy nướng từ `@remotion/effects/paper` (TQ3b)

- **Composition thử riêng**: `scripts/tq3b-paper-lab.tsx` (`PaperTest`, `1080×1920`, `<Solid color={solidColor} effects={[paper(paperParams)]} />`) — hoàn toàn tách khỏi luồng xuất video thật.
- **Môi trường nướng**: Remotion `4.0.542`, lệnh `npx remotion still scripts/tq3b-paper-lab.tsx PaperTest <out.png> --gl=swangle --props='<json>'`.
- **Nguyên tắc cân màu**: vì shader `paper()` làm tối nhẹ nguồn (`texturedRgb = displacedRgb * (0.72 + 0.42 * res)`), mỗi tấm đã được hiệu chỉnh màu nền `<Solid>` lên tông kem sáng hơn (`#F9F3EA`–`#FCF6EC`) để ảnh PNG đầu ra đạt trung bình RGB sát `(240, 233, 223)` (mọi kênh lệch `≤ 1.19`, chặt hơn yêu cầu `≤ 3`), **không hậu xử lý ảnh**.

## Bảng tham số từng tấm

| Tấm | Nhóm / Kiểu | `solidColor` | `amount` | `colorFront` | `colorBack` | `contrast` | `roughness` | `fiber` | `fiberSize` | `crumples` | `crumpleSize` | `folds` | `foldCount` | `drops` | `fade` | `scale` | `seed` |
| :--- | :--- | :---: | ---: | :---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **p1.png** | Nhẹ — Sợi mịn (giấy dó) | `#FAF4EB` | `0.24` | `#EFE6D8` | `#FFFDF9` | `0.20` | `0.06` | `0.48` | `0.11` | `0.12` | `0.55` | `0.20` | `1` | `0.14` | `0.65` | `0.85` | `17` |
| **p2.png** | Nhẹ — Loang cụm (formation) | `#FAF4EB` | `0.25` | `#EFE6D8` | `#FFFDF9` | `0.18` | `0.07` | `0.36` | `0.16` | `0.22` | `0.75` | `0.22` | `1` | `0.26` | `0.72` | `1.15` | `42` |
| **p3.png** | Nhẹ — Nếp gấp mờ | `#F9F3EA` | `0.26` | `#EEE5D6` | `#FFFDF9` | `0.22` | `0.05` | `0.38` | `0.13` | `0.14` | `0.60` | `0.45` | `2` | `0.12` | `0.48` | `0.90` | `389` |
| **p4.png** | Mạnh hơn — Sợi thủ công | `#FCF5EC` | `0.30` | `#F2E9DB` | `#FFFFFF` | `0.27` | `0.09` | `0.58` | `0.10` | `0.16` | `0.50` | `0.26` | `2` | `0.20` | `0.55` | `0.78` | `137` |
| **p5.png** | Mạnh hơn — Loang & gợn giấy dày | `#FCF6EC` | `0.32` | `#F3EBDE` | `#FFFFFF` | `0.28` | `0.11` | `0.44` | `0.14` | `0.25` | `0.68` | `0.30` | `2` | `0.28` | `0.60` | `1.05` | `251` |
| **p6.png** | Mạnh hơn — Nếp gấp rõ + sợi mịn | `#FCF6EC` | `0.31` | `#F2E9DB` | `#FFFFFF` | `0.32` | `0.07` | `0.46` | `0.12` | `0.18` | `0.55` | `0.50` | `3` | `0.16` | `0.44` | `0.85` | `512` |

## Lệnh tái tạo mẫu (ví dụ `p3.png`)

```bash
npx remotion still scripts/tq3b-paper-lab.tsx PaperTest public/nen-giay/paper-remotion/p3.png \
  --gl=swangle \
  --props='{"solidColor":"#F9F3EA","paperParams":{"amount":0.26,"colorFront":"#EEE5D6","colorBack":"#FFFDF9","contrast":0.22,"roughness":0.05,"fiber":0.38,"fiberSize":0.13,"crumples":0.14,"crumpleSize":0.6,"folds":0.45,"foldCount":2,"drops":0.12,"fade":0.48,"seed":389,"scale":0.9}}'
```
