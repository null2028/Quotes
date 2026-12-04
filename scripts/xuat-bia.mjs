import 'dotenv/config';
import { renderCupCoverToFile } from '../server/renderQueueService';
import { QUOTE_FONT_VALUES } from '../src/theme/paperLibrary';

async function main() {
  const args = process.argv.slice(2);
  let cupId = '';
  let coverFrame;
  let coverStyle;
  let titleOverride;
  let quoteFontOverride;

  for (const arg of args) {
    if (arg.startsWith('--style=')) {
      const s = arg.slice('--style='.length);
      if (s !== 'nhan' && s !== 'lon' && s !== 'sach') {
        throw new Error(`--style không hợp lệ: ${s} (chấp nhận: nhan | sach | lon)`);
      }
      coverStyle = s;
    } else if (arg.startsWith('--frame=')) {
      const n = Number(arg.slice('--frame='.length));
      if (!Number.isFinite(n) || n < 0) {
        throw new Error(`--frame không hợp lệ: ${arg}`);
      }
      coverFrame = n;
    } else if (arg.startsWith('--title=')) {
      titleOverride = arg.slice('--title='.length);
    } else if (arg.startsWith('--font=')) {
      const f = arg.slice('--font='.length);
      if (!QUOTE_FONT_VALUES.includes(f)) {
        throw new Error(
          `--font không hợp lệ: ${f} (chấp nhận: ${QUOTE_FONT_VALUES.join(', ')})`
        );
      }
      quoteFontOverride = f;
    } else if (!arg.startsWith('-') && !cupId) {
      cupId = arg.trim();
    }
  }

  if (!cupId) {
    console.error(
      'Cách dùng: npm run bia -- <cupId> [--style=nhan|sach|lon] [--frame=<so>] [--title="..."] [--font=cu|bvp|may|dan|sach|bao]'
    );
    process.exit(1);
  }

  const res = await renderCupCoverToFile({
    cupId,
    ...(coverStyle !== undefined ? { coverStyle } : {}),
    ...(coverFrame !== undefined ? { coverFrame } : {}),
    ...(titleOverride !== undefined ? { titleOverride } : {}),
    ...(quoteFontOverride !== undefined ? { quoteFontOverride } : {}),
  });

  console.log(
    `[xuat-bia] Đã xuất ${res.coverFile} [style=${res.coverStyle}] (${res.coverFrame}f / pivot ${res.pivotFrame}f${typeof res.contrastRatio === 'number' ? `, contrast=${res.contrastRatio}:1` : ''}${typeof res.footScreenY === 'number' ? `, footY=${res.footScreenY}px` : ''})`
  );
  console.log(`  - output:     ${res.pngPath}`);
  console.log(`  - videos/bia: ${res.videosBiaPath}`);
  console.log(`  - metadata:   ${res.metadataPath}`);
  if (res.warnings.length > 0) {
    for (const w of res.warnings) {
      console.warn(`  [CẢNH BÁO] ${w}`);
    }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('[xuat-bia] Lỗi:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
