/**
 * TQ22 — Kho cảnh: "Lưu trữ" thay vì xoá (script dọn đợt đầu + sinh tờ thumbnail cho mắt chủ kênh).
 *
 * Cách dùng:
 *   npx tsx scripts/kho-canh-luu-tru.mjs --cu-co-ban-moi [--dry-run | --apply]
 *   npx tsx scripts/kho-canh-luu-tru.mjs --id SCRIPT_A,SCRIPT_B [--dry-run | --apply]
 *   npx tsx scripts/kho-canh-luu-tru.mjs --file list.txt [--dry-run | --apply]
 *   npx tsx scripts/kho-canh-luu-tru.mjs --thumbnails
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Resvg } from '@resvg/resvg-js';
import {
  archiveStageScript,
  findReferencesForScenes,
  loadCustomPropsMap,
  loadRawStageScriptsFile,
} from '../server/sceneManagerService.ts';
import { evaluateMotionState } from '../src/engine/motionPhysics.ts';
import { computeTimelineSync } from '../src/engine/timelineSync.ts';
import { resolveVisualDNA } from '../src/engine/visualDnaResolver.ts';
import { DeclarativeStagePlayer } from '../src/stage/DeclarativeStagePlayer.tsx';
import { isLegacyStageScript } from '../src/stage/legacySceneIds.ts';
import { compileSemanticStageScript, isSemanticStageScript } from '../src/stage/semanticStage.ts';
import { StageScriptSchema } from '../src/stage/stageScriptSchema.ts';
import { validateStageScriptHard } from '../src/stage/stageValidator.ts';
import { LAYOUT_TOKENS, THEME_PALETTES } from '../src/theme/palettes.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ22-kho-canh');
const STAGE_SCRIPTS_PATH = path.resolve(ROOT, 'data/stage-scripts.json');
const STAGE_SCRIPTS_ARCHIVE_PATH = path.resolve(ROOT, 'data/stage-scripts-archive.json');

const CROSS_PLATFORM_SANS_FONT =
  "'Be Vietnam Pro', 'DejaVu Sans', 'Liberation Sans', 'Helvetica Neue', sans-serif";

function sha256Entry(entry) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(entry), 'utf8')
    .digest('hex');
}

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeSvgForResvg(svg, idPrefix = '') {
  let out = String(svg || '');
  out = out.replace(/#([0-9a-fA-F]{6})([0-9a-fA-F]{2})\b/g, '#$1');
  if (idPrefix) {
    out = out
      .replace(/\bid="([^"]+)"/g, `id="${idPrefix}$1"`)
      .replace(/url\(#([^)]+)\)/g, `url(#${idPrefix}$1)`)
      .replace(/clip-path="url\(#([^)]+)\)"/g, `clip-path="url(#${idPrefix}$1)"`);
  }
  return out;
}

function parseVersionGroup(sceneId) {
  const m = sceneId.match(/^(.+)_V(\d+)$/);
  if (!m) return { base: sceneId, ver: 1 };
  return { base: m[1], ver: Number(m[2]) };
}

function parseCliArgs(argv) {
  const apply = argv.includes('--apply');
  const dryRun = !apply;
  const cuCoBanMoi = argv.includes('--cu-co-ban-moi');
  const thumbnails = argv.includes('--thumbnails');
  let idList = [];
  let filePath = null;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--id' && argv[i + 1]) {
      idList.push(...argv[i + 1].split(',').map((s) => s.trim()).filter(Boolean));
      i++;
    } else if (a.startsWith('--id=')) {
      idList.push(...a.slice('--id='.length).split(',').map((s) => s.trim()).filter(Boolean));
    } else if (a === '--file' && argv[i + 1]) {
      filePath = path.resolve(argv[i + 1]);
      i++;
    } else if (a.startsWith('--file=')) {
      filePath = path.resolve(a.slice('--file='.length));
    }
  }

  if (filePath) {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Không tìm thấy file danh sách: ${filePath}`);
    }
    const lines = fs
      .readFileSync(filePath, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    idList.push(...lines);
  }
  idList = [...new Set(idList)];

  return { apply, dryRun, cuCoBanMoi, thumbnails, idList };
}

function runCuCoBanMoi(apply) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const mainMap = loadRawStageScriptsFile(STAGE_SCRIPTS_PATH);
  const allIds = Object.keys(mainMap);
  const refMap = findReferencesForScenes(allIds, ROOT);

  const groups = new Map();
  for (const id of allIds) {
    const { base, ver } = parseVersionGroup(id);
    if (!groups.has(base)) groups.set(base, []);
    groups.get(base).push({ id, ver });
  }

  const eligible = [];
  const blockedOld = [];

  for (const [base, items] of groups.entries()) {
    if (items.length <= 1) continue;
    items.sort((a, b) => a.ver - b.ver);
    const maxVer = items[items.length - 1].ver;
    for (const item of items) {
      if (item.ver >= maxVer) continue;
      const refs = (refMap.get(item.id) ?? []).map((r) => r.source);
      if (refs.length > 0) {
        blockedOld.push({ ...item, base, maxVer, refs });
      } else {
        eligible.push({
          ...item,
          base,
          maxVer,
          sha256: sha256Entry(mainMap[item.id]),
        });
      }
    }
  }

  console.log(`=== [--cu-co-ban-moi] (${apply ? 'APPLY' : 'DRY-RUN'}) ===`);
  console.log(`Nhóm nhiều phiên bản (>1): ${[...groups.values()].filter((g) => g.length > 1).length}`);
  console.log(`Đủ điều kiện lưu trữ (bản cũ hơn bản mới nhất & 0 tham chiếu): ${eligible.length}`);
  if (eligible.length !== 22) {
    console.log(
      `Lưu ý số lượng: tìm thấy ${eligible.length} bản (task dự kiến 22 do kiểm tra tiền TQ22 ghép chuỗi thô \`SCRIPT_MAI_NHO_CHOI_DO_MAY_MUA\` khớp nhầm với \`SCRIPT_MAI_NHO_CHOI_DO_MAY_MUA_V2\` ở Chén 34; tách ranh giới từ chính xác thì \`SCRIPT_MAI_NHO_CHOI_DO_MAY_MUA\` V1 thực chất không ai dùng).`
    );
  }
  for (const e of eligible) {
    console.log(`  + ${e.id} (cũ V${e.ver} < max V${e.maxVer}) sha=${e.sha256.slice(0, 12)}`);
  }
  console.log(`Bị chặn vì đang có tham chiếu (${blockedOld.length}):`);
  for (const b of blockedOld) {
    console.log(`  - ${b.id} (cũ V${b.ver} < max V${b.maxVer}) <- ${b.refs.join(', ')}`);
  }

  const mdLines = [
    `# TQ22 — Danh sách cảnh cũ có bản mới hơn (\`--cu-co-ban-moi\`)`,
    ``,
    `- Chế độ chạy: \`${apply ? '--apply' : '--dry-run'}\``,
    `- Tổng số nhóm nhiều phiên bản: \`${[...groups.values()].filter((g) => g.length > 1).length}\``,
    `- Đủ điều kiện lưu trữ (không ai tham chiếu): **\`${eligible.length}\`**`,
    `- Bị chốt chặn giữ lại ở kho chính: **\`${blockedOld.length}\`**`,
    ``,
    `> Ghi chú chênh so với ước tính ban đầu (\`22\` → \`${eligible.length}\`): khi rà với ranh giới từ chính xác \`(?<![A-Za-z0-9_])id(?![A-Za-z0-9_])\`, bản V1 \`SCRIPT_MAI_NHO_CHOI_DO_MAY_MUA\` không bị \`quote-034.json\` (dùng \`_V2\`) khớp nhầm theo tiền tố, nên được đưa vào danh sách đủ điều kiện lưu trữ.`,
    ``,
    `## Đủ điều kiện lưu trữ (${eligible.length})`,
    ``,
    `| # | \`sceneId\` | Nhóm gốc | Bản | Bản mới nhất | \`sha256\` gốc |`,
    `|---:|---|---|---:|---:|---|`,
    ...eligible.map(
      (e, idx) =>
        `| ${idx + 1} | \`${e.id}\` | \`${e.base}\` | V${e.ver} | V${e.maxVer} | \`${e.sha256}\` |`
    ),
    ``,
    `## Bản cũ giữ lại do đang có tham chiếu (${blockedOld.length})`,
    ``,
    ...blockedOld.map(
      (b) => `- \`${b.id}\` (V${b.ver} < V${b.maxVer}) — tham chiếu bởi: ${b.refs.map((r) => `\`${r}\``).join(', ')}`
    ),
    ``,
  ];
  const mdPath = path.resolve(OUT_DIR, 'danh-sach-cu.md');
  fs.writeFileSync(mdPath, mdLines.join('\n'), 'utf8');
  console.log(`Đã ghi danh sách: ${mdPath}`);

  if (apply) {
    for (const e of eligible) {
      archiveStageScript(e.id);
    }
    const afterMain = loadRawStageScriptsFile(STAGE_SCRIPTS_PATH);
    const afterArch = loadRawStageScriptsFile(STAGE_SCRIPTS_ARCHIVE_PATH);
    for (const e of eligible) {
      if (Object.prototype.hasOwnProperty.call(afterMain, e.id)) {
        throw new Error(`Lỗi: ${e.id} vẫn còn ở kho chính sau --apply`);
      }
      if (!Object.prototype.hasOwnProperty.call(afterArch, e.id)) {
        throw new Error(`Lỗi: ${e.id} không có trong kho lưu trữ sau --apply`);
      }
      if (sha256Entry(afterArch[e.id]) !== e.sha256) {
        throw new Error(`Lỗi: sha256 của ${e.id} bị thay đổi sau khi lưu trữ`);
      }
    }
    console.log(
      `--apply hoàn tất: kho chính còn ${Object.keys(afterMain).length} cảnh, kho lưu trữ có ${Object.keys(afterArch).length} cảnh.`
    );
  }
}

function runExplicitList(idList, apply) {
  const mainMap = loadRawStageScriptsFile(STAGE_SCRIPTS_PATH);
  const refMap = findReferencesForScenes(idList, ROOT);
  console.log(`=== [--id/--file] (${apply ? 'APPLY' : 'DRY-RUN'}) · ${idList.length} ID ===`);

  const allowed = [];
  for (const id of idList) {
    if (!Object.prototype.hasOwnProperty.call(mainMap, id)) {
      console.log(`  ! ${id}: không có trong data/stage-scripts.json (bỏ qua)`);
      continue;
    }
    const refs = (refMap.get(id) ?? []).map((r) => r.source);
    if (refs.length > 0) {
      console.log(`  x ${id}: TỪ CHỐI vì đang tham chiếu bởi ${refs.join(', ')}`);
    } else {
      console.log(`  + ${id}: đủ điều kiện lưu trữ`);
      allowed.push(id);
    }
  }

  if (apply) {
    for (const id of allowed) {
      archiveStageScript(id);
    }
    console.log(`Đã lưu trữ ${allowed.length} cảnh.`);
  }
}

function runThumbnails() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const mainMap = loadRawStageScriptsFile(STAGE_SCRIPTS_PATH);
  const allIds = Object.keys(mainMap);
  const refMap = findReferencesForScenes(allIds, ROOT);
  const customPropsMap = loadCustomPropsMap();

  const targetIds = allIds.filter((id) => (refMap.get(id) ?? []).length === 0);
  console.log(`=== [--thumbnails] Dựng ${targetIds.length} cảnh chưa tham chiếu còn lại trong kho chính ===`);

  const dummyProps = {
    id: 'quote-tq22-thumb',
    title: 'TQ22 Thumbnail',
    rawText: 'Câu mẫu một dòng\nCâu mẫu hai dòng.',
    segments: ['Câu mẫu một dòng', 'Câu mẫu hai dòng.'],
    pivotWord: 'hai dòng',
    themeId: 'MINIMAL_LIGHT',
    textFormat: 'POEM',
    durationMode: 'FIXED',
    motion: {
      archetype: 'BOULDER_TO_BENCH',
      pacingMode: 'CONTEMPLATIVE',
      stateA: { intensity: 0.78, spread: 0.22, tiltDeg: -12 },
      stateB: { intensity: 0.08, spread: 0.72, tiltDeg: 0 },
    },
  };
  const sync = computeTimelineSync(dummyProps, 60);
  const palette = THEME_PALETTES.MINIMAL_LIGHT;

  const cards = [];
  const renderErrors = [];

  for (const id of targetIds) {
    const raw = mainMap[id];
    const obj = raw && typeof raw === 'object' ? raw : {};
    const rawTags = Array.isArray(obj.tags) ? obj.tags.map(String) : [];
    const isTuDo = obj.che_do === 'tu_do' || rawTags.includes('tu_do');
    const isSemantic = isSemanticStageScript(raw) || rawTags.includes('semantic_v1');

    let typeBadge = 'cũ';
    if (isTuDo) typeBadge = 'tu_do';
    else if (isSemantic) typeBadge = 'ngữ nghĩa';
    else if (isLegacyStageScript(obj, id)) typeBadge = 'cũ (legacy)';

    try {
      let script;
      if (isSemanticStageScript(raw)) {
        script = compileSemanticStageScript(raw);
      } else {
        const parsed = StageScriptSchema.safeParse(raw);
        if (!parsed.success) {
          throw new Error(`Zod: ${parsed.error.issues.map((i) => i.message).slice(0, 2).join('; ')}`);
        }
        const isLegacy = isLegacyStageScript(parsed.data, id);
        script = {
          ...parsed.data,
          sceneId: parsed.data.sceneId || id,
          legacy: isLegacy,
          customPropsResolved: isLegacy
            ? { ...customPropsMap, ...(parsed.data.customPropsResolved ?? {}) }
            : parsed.data.customPropsResolved,
        };
      }

      const vdna = resolveVisualDNA(dummyProps, script);
      let warnLine = '';
      try {
        const vRes = validateStageScriptHard(script, sync, vdna);
        const wCount = vRes.warnings?.length ?? 0;
        const eCount = vRes.errors?.length ?? 0;
        if (eCount > 0) {
          warnLine = `${eCount} lỗi·${wCount} cb`;
        } else if (wCount > 0) {
          warnLine = `${wCount} cảnh báo`;
        }
      } catch (valErr) {
        warnLine = `val: ${valErr instanceof Error ? valErr.message.slice(0, 24) : 'err'}`;
      }

      const mState = evaluateMotionState(
        sync.pivotFrame,
        60,
        sync.pivotFrame,
        sync.allTextFinishedFrame,
        sync.durationInFrames,
        dummyProps.motion
      );
      const markup = renderToStaticMarkup(
        React.createElement(DeclarativeStagePlayer, {
          script,
          state: mState,
          palette,
          strokeWidth: LAYOUT_TOKENS.strokeWidth,
          frame: sync.pivotFrame,
          fps: 60,
          durationInFrames: sync.durationInFrames,
          timeline: sync,
          visualDNA: vdna,
          stageBox: {
            width: LAYOUT_TOKENS.swissGrid.stageWidth,
            height: LAYOUT_TOKENS.swissGrid.stageHeight,
          },
          showDebugBBoxes: false,
        })
      );
      cards.push({
        sceneId: id,
        typeBadge,
        warnLine,
        stageSvg: markup,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      renderErrors.push({ sceneId: id, error: msg });
      cards.push({
        sceneId: id,
        typeBadge,
        warnLine: 'LỖI DỰNG',
        stageSvg: null,
        errorMsg: msg.slice(0, 64),
      });
    }
  }

  const CARDS_PER_SHEET = 30;
  const COLS = 6;
  const CARD_W = 280;
  const STAGE_H = 248;
  const HEADER_H = 44;
  const GAP_X = 16;
  const GAP_Y = 18;
  const PAD_X = 24;
  const PAD_TOP = 20;
  const BANNER_H = 72;

  const totalSheets = Math.max(1, Math.ceil(cards.length / CARDS_PER_SHEET));
  for (let s = 0; s < totalSheets; s++) {
    const slice = cards.slice(s * CARDS_PER_SHEET, (s + 1) * CARDS_PER_SHEET);
    const rows = Math.max(1, Math.ceil(slice.length / COLS));
    const W = PAD_X * 2 + COLS * CARD_W + (COLS - 1) * GAP_X;
    const gridTop = PAD_TOP + BANNER_H + 16;
    const H = gridTop + rows * (HEADER_H + STAGE_H + GAP_Y) + 12;

    const parts = [];
    slice.forEach((card, idx) => {
      const c = idx % COLS;
      const r = Math.floor(idx / COLS);
      const x = PAD_X + c * (CARD_W + GAP_X);
      const y = gridTop + r * (HEADER_H + STAGE_H + GAP_Y);
      const hasErr = Boolean(card.errorMsg);
      const hasWarn = !hasErr && Boolean(card.warnLine);
      const borderCol = hasErr ? '#DC2626' : hasWarn ? '#D97706' : '#C8BEB0';
      const pillBg = hasErr ? '#FEE2E2' : hasWarn ? '#FEF3C7' : '#F4EFE6';
      const titleCol = hasErr ? '#991B1B' : hasWarn ? '#92400E' : '#1E1B18';

      const stageBody = card.stageSvg
        ? (() => {
            const inner = sanitizeSvgForResvg(card.stageSvg, `t${s}_${idx}_`)
              .replace(/^<\?xml[^>]*>\s*/i, '')
              .replace(/<svg\b[^>]*>/i, '')
              .replace(/<\/svg>\s*$/i, '');
            return `<svg x="${x}" y="${y + HEADER_H}" width="${CARD_W}" height="${STAGE_H}" viewBox="0 0 540 480">${inner}</svg>`;
          })()
        : `<text x="${x + 10}" y="${y + HEADER_H + 40}" font-family="${CROSS_PLATFORM_SANS_FONT}" font-size="11" fill="#991B1B">${escXml(card.errorMsg || 'Error')}</text>`;

      const subLine = `${card.typeBadge}${card.warnLine ? ` · ${card.warnLine}` : ''}`;
      const shortId = card.sceneId.length > 34 ? `${card.sceneId.slice(0, 32)}..` : card.sceneId;

      parts.push(`
        <g>
          <rect x="${x}" y="${y}" width="${CARD_W}" height="${HEADER_H}" rx="4" fill="${pillBg}" stroke="${borderCol}" stroke-width="1.3"/>
          <text x="${x + 8}" y="${y + 16}" font-family="${CROSS_PLATFORM_SANS_FONT}" font-size="10.5" font-weight="bold" fill="${titleCol}">${escXml(shortId)}</text>
          <text x="${x + 8}" y="${y + 33}" font-family="${CROSS_PLATFORM_SANS_FONT}" font-size="10" fill="${hasErr ? '#991B1B' : '#5C534A'}">${escXml(subLine)}</text>
          <rect x="${x}" y="${y + HEADER_H}" width="${CARD_W}" height="${STAGE_H}" fill="#EAE4D9" stroke="${borderCol}" stroke-width="1.3"/>
          ${stageBody}
        </g>
      `);
    });

    const masterSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <rect width="${W}" height="${H}" fill="#E6DED2"/>
      <rect x="${PAD_X}" y="${PAD_TOP}" width="${W - PAD_X * 2}" height="${BANNER_H}" rx="8" fill="#FAF6EF" stroke="#C8BEB0" stroke-width="1.4"/>
      <text x="${PAD_X + 18}" y="${PAD_TOP + 28}" font-family="${CROSS_PLATFORM_SANS_FONT}" font-size="20" font-weight="bold" fill="#1E1B18">TQ22 — Tờ thumbnail ${s + 1}/${totalSheets} · Cảnh chưa tham chiếu còn trong kho chính (${slice.length}/${targetIds.length})</text>
      <text x="${PAD_X + 18}" y="${PAD_TOP + 52}" font-family="${CROSS_PLATFORM_SANS_FONT}" font-size="13" fill="#4A423A">Khung tại pivot (resvg) · Lỗi dựng: ${renderErrors.length} · Dùng --id / --file --apply để lưu trữ đợt nháp sau khi duyệt mắt</text>
      ${parts.join('\n')}
    </svg>`;

    const outPath = path.resolve(OUT_DIR, `to-${s + 1}.png`);
    const resvg = new Resvg(masterSvg, {
      fitTo: { mode: 'width', value: W },
      font: { loadSystemFonts: true, defaultFontFamily: 'DejaVu Sans' },
    });
    fs.writeFileSync(outPath, resvg.render().asPng());
    console.log(`  -> ${outPath} (${slice.length} ô)`);
  }

  const errDoc = [
    `# TQ22 — Kết quả dựng tờ thumbnail cảnh chưa tham chiếu`,
    ``,
    `- Tổng số cảnh chưa tham chiếu trong kho chính: \`${targetIds.length}\``,
    `- Số tờ ảnh (~30 ô/tờ): \`${totalSheets}\``,
    `- Số cảnh dựng lỗi: \`${renderErrors.length}\``,
    ``,
    ...(renderErrors.length === 0
      ? ['- Không có cảnh nào dựng lỗi.']
      : renderErrors.map((e) => `- \`${e.sceneId}\`: ${e.error}`)),
    ``,
  ].join('\n');
  fs.writeFileSync(path.resolve(OUT_DIR, 'loi-dung-anh.md'), errDoc, 'utf8');
  console.log(`Hoàn tất ${totalSheets} tờ thumbnail (${renderErrors.length} lỗi).`);
}

function main() {
  const args = parseCliArgs(process.argv.slice(2));
  if (!args.cuCoBanMoi && args.idList.length === 0 && !args.thumbnails) {
    console.error(
      'Cách dùng:\n' +
        '  npx tsx scripts/kho-canh-luu-tru.mjs --cu-co-ban-moi [--dry-run | --apply]\n' +
        '  npx tsx scripts/kho-canh-luu-tru.mjs --id A,B [--dry-run | --apply]\n' +
        '  npx tsx scripts/kho-canh-luu-tru.mjs --file list.txt [--dry-run | --apply]\n' +
        '  npx tsx scripts/kho-canh-luu-tru.mjs --thumbnails'
    );
    process.exit(1);
  }
  if (args.cuCoBanMoi) {
    runCuCoBanMoi(args.apply);
  }
  if (args.idList.length > 0) {
    runExplicitList(args.idList, args.apply);
  }
  if (args.thumbnails) {
    runThumbnails();
  }
}

main();
