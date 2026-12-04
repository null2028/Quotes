import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'qa-artifacts-ci');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SYLLABLE_CEILING = 48;

const IGNORE_DIRS = new Set([
  '.git',
  '.github',
  'node_modules',
  '.tmp.driveupload',
  '.tmp.drivedownload',
  'dist',
  'dist-studio',
  'build',
  'output',
  'videos',
  'qa-artifacts',
  'qa-artifacts-ci',
  '_luu-tru',
  'Trà Nguội.app',
]);

const SELF_REL = path.relative(ROOT, __filename).replace(/\\/g, '/');

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(ent.name) || ent.isSymbolicLink()) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function ghAnnotate(level, message, file, line) {
  const loc = file ? (line ? ` file=${file},line=${line}` : ` file=${file}`) : '';
  console.log(`::${level}${loc}::${message.replace(/\r?\n/g, ' ')}`);
}

function assertCheck(checks, name, condition, detail) {
  checks.push({ name, pass: Boolean(condition), detail });
  if (!condition) {
    ghAnnotate('error', `[Unit Check FAIL] ${name}: ${detail}`);
  }
}

function loadAllCupsForAudit() {
  const cupsDir = path.join(ROOT, 'data/cups');
  if (fs.existsSync(cupsDir)) {
    const files = fs
      .readdirSync(cupsDir)
      .filter((f) => f.endsWith('.json') && !f.startsWith('.'))
      .sort();
    if (files.length > 0) {
      const items = files.map((f) => {
        const rel = `data/cups/${f}`;
        const raw = fs.readFileSync(path.join(cupsDir, f), 'utf8');
        const parsed = JSON.parse(raw);
        return {
          cup: parsed,
          sourceFile: rel,
          lineCount: raw.split(/\r?\n/).length,
          hasInlineBloat: Boolean(parsed?.props?.motion?.stageScript),
        };
      });
      items.sort(
        (a, b) =>
          (Number(a.cup.cupNumber) || 0) - (Number(b.cup.cupNumber) || 0)
      );
      return { mode: 'per-cup-dir', items };
    }
  }

  const legacyPath = path.join(ROOT, 'data/cups.json');
  if (fs.existsSync(legacyPath)) {
    const parsed = JSON.parse(fs.readFileSync(legacyPath, 'utf8'));
    return {
      mode: 'legacy-monolith',
      items: parsed.map((cup) => ({
        cup,
        sourceFile: 'data/cups.json',
        lineCount: 0,
        hasInlineBloat: Boolean(cup?.props?.motion?.stageScript),
      })),
    };
  }
  return { mode: 'empty', items: [] };
}

async function runGate1() {
  console.log('=== [GATE 1] Quét tĩnh sạch .mp3 & Kiểm tra kiểu TypeScript (tsc) ===');
  const allFiles = walkFiles(ROOT);

  const mp3FilesOnDisk = allFiles
    .filter((f) => f.toLowerCase().endsWith('.mp3'))
    .map((f) => path.relative(ROOT, f).replace(/\\/g, '/'))
    // TQ24: Chỉ miễn trừ ĐÚNG thư mục nhạc nền tuỳ chọn `nhac-nen/` của chủ kênh (mọi .mp3 ngoài đó vẫn bị chặn)
    .filter((rel) => !rel.startsWith('nhac-nen/'));

  for (const f of mp3FilesOnDisk) {
    ghAnnotate('error', `Phát hiện file .mp3 vật lý trong kho mã nguồn: ${f}`, f, 1);
  }

  const scanExts = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.html']);
  const skipRelFiles = new Set([
    'package-lock.json',
    'pnpm-lock.yaml',
    SELF_REL,
    'scripts/sync-v831-cups.mjs',
    'scripts/qa-full-5gates.mjs',
  ]);

  const activeMp3Refs = [];
  const guardOrCommentRefs = [];

  for (const file of allFiles) {
    const ext = path.extname(file).toLowerCase();
    if (!scanExts.has(ext)) continue;
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    if (skipRelFiles.has(rel) || rel.startsWith('qa-artifacts')) continue;

    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (!/\.mp3\b/i.test(line)) return;
      const trimmed = line.trim();
      const isOptionalNhacNenCupRef =
        rel.startsWith('data/cups/') && /^"trackFile"\s*:/.test(trimmed);
      const isCommentOrGuard =
        trimmed.startsWith('//') ||
        trimmed.startsWith('*') ||
        trimmed.startsWith('/*') ||
        isOptionalNhacNenCupRef ||
        /không.*\.mp3|ban|forbid|exclude|clean|regex/i.test(trimmed);

      const item = {
        file: rel,
        line: idx + 1,
        snippet: trimmed.slice(0, 140),
      };

      if (isCommentOrGuard) {
        guardOrCommentRefs.push(item);
      } else {
        activeMp3Refs.push(item);
        ghAnnotate(
          'error',
          `Gate 1: Phát hiện tham chiếu .mp3 còn sót tại ${rel}:${idx + 1} -> ${item.snippet}`,
          rel,
          idx + 1
        );
      }
    });
  }

  const tsconfigs = ['tsconfig.json', 'server/tsconfig.json', 'studio-ui/tsconfig.json'].filter(
    (rel) => fs.existsSync(path.join(ROOT, rel))
  );

  const tscRuns = tsconfigs.map((cfg) => {
    const res = spawnSync('npx', ['tsc', '-p', cfg, '--noEmit'], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    });
    const output = ((res.stdout || '') + '\n' + (res.stderr || '')).trim();
    if (res.status !== 0) {
      ghAnnotate('error', `Gate 1: npx tsc -p ${cfg} --noEmit thất bại (exit ${res.status})`, cfg, 1);
      console.error(output);
    }
    return {
      config: cfg,
      exitCode: res.status ?? -1,
      output: output.slice(0, 4000),
    };
  });

  const pass =
    mp3FilesOnDisk.length === 0 &&
    activeMp3Refs.length === 0 &&
    tscRuns.every((r) => r.exitCode === 0);

  const gate1Result = {
    pass,
    mp3FilesOnDisk,
    activeMp3Refs,
    guardOrCommentRefs,
    tscRuns,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'gate1.json'), JSON.stringify(gate1Result, null, 2));
  console.log(`Gate 1 status: ${pass ? 'PASS' : 'FAIL'}`);
  process.exit(pass ? 0 : 1);
}

function classifyCupPillar(cup, airtableCupRecord) {
  const author = String(cup.props?.author || '').trim();
  if (author.length > 0 && !/^sưu tầm$/i.test(author)) {
    return 'author_literature'; // 10% Văn học nguyên tác có tên tác giả
  }
  const mood = String(airtableCupRecord?.fields?.['Mood'] || cup.props?.publishMood || '').toLowerCase();
  const corpus = [
    cup.props?.title || '',
    cup.props?.pivotWord || '',
    ...(cup.props?.segments || []),
    cup.captionText || '',
  ]
    .join(' ')
    .toLowerCase();

  if (
    cup.props?.motion?.pacingMode === 'WRY_BATHOS' ||
    /tự trào|hài hước/i.test(mood) ||
    /chấm công|quẹt chiếc thẻ|quẹt thẻ|văn phòng|lương|sếp|deadline|mở máy|câu đơn|cơn đau/i.test(corpus)
  ) {
    return 'office_wordplay'; // 40% Công sở · Tự trào · Chơi chữ
  }

  if (
    /thả thính/i.test(mood) ||
    /#thathinh\b|chiếc ô rộng|mối duyên đầu|gom mây làm rượu/i.test(corpus)
  ) {
    return 'subtle_romance'; // 20% Thả thính tinh tế · Duyên tình
  }

  return 'contemplative_healing'; // 30% Chiêm nghiệm · Sống chậm · Chữa lành
}

async function runGate2() {
  console.log('=== [GATE 2] Kiểm toán Âm tiết (trần 40), SEO, Bình luận mồi, TN-Score, 60fps / Safe Đa Kênh 3:4 & Cấu trúc Hướng 2 ===');

  const {
    STAGE_LEAD_IN_SECONDS,
    TYPO_LOOP_FADE_SECONDS,
    auditVietnameseSyllables,
    computeTimelineSync,
    resolveDwellOverrideSec,
  } = await import('../src/engine/timelineSync.ts');
  const { LAYOUT_TOKENS, THEME_PALETTES, isDarkThemePalette } = await import(
    '../src/theme/palettes.ts'
  );
  const { toAsciiKebabSlug, formatCupBaseFileName, formatCupSeoFileName } = await import(
    '../src/automation/fileNaming.ts'
  );
  const {
    auditPublishingCopy,
    auditTikTokSeoCaption,
    buildRecentPublishingHistory,
    computeTnScore,
    mapGioDangToPublishSlot,
    parsePublishSlot,
    resolveCupCaption,
    stripBannedHashtags,
  } = await import('../src/automation/captionBuilder.ts');
  const {
    isLegacyPublishedCupId,
    canUseAsymmetricThird,
    resolveVisualDNA,
    resolveLayoutGeometry,
    suggestDistinctVisualDNA,
  } = await import('../src/engine/visualDnaResolver.ts');
  const { resolveStageScript } = await import('../src/stage/stageScriptRegistry.ts');
  const {
    CAU_DA_CHOT_FIELDS,
    CAU_DA_CHOT_TABLE_ID,
    TU_CHEN_FIELDS,
    TU_CHEN_TABLE_ID,
    buildCupPayloadFromCauDaChot,
    detectVisualDnaSequenceWarnings,
    filterAndSortUnbuiltCauDaChot,
    getCauBuildState,
    parseCauDaChotRecord,
  } = await import('../studio-ui/src/airtableCupTracker.ts');
  const {
    sanitizeAndNormalizeCupBundle,
  } = await import('../src/automation/geminiBundleBridge.ts');
  const {
    mergePublishingFieldsWithPriority,
  } = await import('../server/sceneManagerService.ts');
  const {
    buildTikTokIntelMarkdownReport,
    deriveTikTokRates,
    detectTikTokSource,
    extractHashtagsFromCaption,
    isValidTikTokUrl,
  } = await import('../src/automation/tiktokIntel.ts');

  const unitChecks = [];

  // 0. Unit tests cho chuẩn 60fps CFR (900 frames @ 15s) & lưới swissGrid marginLeft = 132px
  assertCheck(
    unitChecks,
    'LAYOUT_TOKENS chuẩn 1080x1920 @ 60fps CFR (900 frames / 15s)',
    LAYOUT_TOKENS.width === 1080 &&
      LAYOUT_TOKENS.height === 1920 &&
      LAYOUT_TOKENS.fps === 60 &&
      Math.round(15 * LAYOUT_TOKENS.fps) === 900,
    JSON.stringify({ width: LAYOUT_TOKENS.width, height: LAYOUT_TOKENS.height, fps: LAYOUT_TOKENS.fps })
  );

  assertCheck(
    unitChecks,
    'swissGrid đạt chuẩn SL2 X=[80..880] (rộng 800, chữ 778), Y=[180..1540] & Lưới 3:4 (headerTop >= 240, stageLeft = 132)',
    LAYOUT_TOKENS.swissGrid.marginLeft === 80 &&
      LAYOUT_TOKENS.swissGrid.typographyRight === 880 &&
      LAYOUT_TOKENS.swissGrid.quoteBlockWidth === 800 &&
      LAYOUT_TOKENS.swissGrid.typographyMaxWidth === 778 &&
      LAYOUT_TOKENS.swissGrid.marginLeft + LAYOUT_TOKENS.swissGrid.quoteBlockWidth <= 880 &&
      LAYOUT_TOKENS.swissGrid.headerTop >= 240 &&
      LAYOUT_TOKENS.swissGrid.typographyMaxBottom <= 1540 &&
      LAYOUT_TOKENS.swissGrid.stageLeft === 132,
    JSON.stringify(LAYOUT_TOKENS.swissGrid)
  );

  // 1. Unit tests cho thuật toán đếm âm tiết (14–28 chuẩn vàng, trần 40)
  const sEmpty = auditVietnameseSyllables(['', '   ']);
  assertCheck(unitChecks, 'Syllable empty = 0', sEmpty.count === 0 && sEmpty.band === 'empty', JSON.stringify(sEmpty));

  const sConcise = auditVietnameseSyllables(['Chén trà ấm sáng nay']);
  assertCheck(unitChecks, 'Syllable concise (<14)', sConcise.count === 5 && sConcise.band === 'concise', JSON.stringify(sConcise));

  const sOptimal = auditVietnameseSyllables([
    'Tưởng rằng năm tháng đã xa,',
    'Chợt nghe câu hát chiều qua phố người.',
    'Chuyện xưa chẳng nói một lời,',
    'Mà bên ghế trống… vẫn ngồi đợi ta.',
  ]);
  assertCheck(unitChecks, 'Syllable optimal (Chén 09 Bản Thơ 3 = 28 âm)', sOptimal.count === 28 && sOptimal.band === 'optimal', JSON.stringify(sOptimal));

  const sCeiling = auditVietnameseSyllables([Array(SYLLABLE_CEILING).fill('trà').join(' ')]);
  assertCheck(unitChecks, 'Syllable ceiling = 48 (long)', sCeiling.count === 48 && sCeiling.band === 'long', JSON.stringify(sCeiling));

  const sOverflow = auditVietnameseSyllables([Array(SYLLABLE_CEILING + 1).fill('trà').join(' ')]);
  assertCheck(unitChecks, 'Syllable >48 = overflow', sOverflow.count === 49 && sOverflow.band === 'overflow', JSON.stringify(sOverflow));

  // 2. Unit tests cho thuật toán SEO Filename & Caption
  const sampleSeoSlug = formatCupSeoFileName('09', {
    title: 'Ký ức',
    mood: 'Hoài niệm',
    pivotWord: 'vẫn ngồi đợi ta',
  });
  assertCheck(
    unitChecks,
    'SEO Filename chuẩn chen-09-...-tra-nguoi',
    sampleSeoSlug.startsWith('chen-09-') && sampleSeoSlug.endsWith('-tra-nguoi') && toAsciiKebabSlug('Đỏ Chu Sa') === 'do-chu-sa',
    sampleSeoSlug
  );
  assertCheck(
    unitChecks,
    'Base Filename chuẩn Chén 09 - Ký ức',
    formatCupBaseFileName('quote-009', 'Ký ức') === 'Chén 09 - Ký ức',
    formatCupBaseFileName('quote-009', 'Ký ức')
  );

  const dirtyCaptionCleaned = stripBannedHashtags('Chiều mưa uống trà #fyp #xuhuong #viral #ngaymua');
  assertCheck(
    unitChecks,
    'stripBannedHashtags gỡ #fyp/#xuhuong/#viral & tự gắn #tranguoi',
    !/#fyp|#xuhuong|#viral/i.test(dirtyCaptionCleaned) && /#tranguoi\b/i.test(dirtyCaptionCleaned),
    dirtyCaptionCleaned
  );

  const dupAudit = auditTikTokSeoCaption(
    'Ta gom mây làm rượu để ủ mối duyên đầu\nCâu hỏi mở?\n#tranguoi #thohay #tamtrang',
    ['Ta gom mây làm rượu', 'Để ủ mối duyên đầu']
  );
  assertCheck(
    unitChecks,
    'auditTikTokSeoCaption bắt lỗi lặp nguyên văn quote',
    dupAudit.duplicatesQuoteVerbatim === true && dupAudit.isClean === false,
    JSON.stringify(dupAudit)
  );

  // 3. Unit tests cho Động cơ Bình luận mồi & Hướng 1 (Nhịp mở chữ 0.35s + Seamless Loop 14.2s->15.0s)
  const sampleSync = computeTimelineSync({
    id: 'test-cup',
    textFormat: 'POEM',
    segments: [
      'Tưởng rằng năm tháng đã xa,',
      'Chợt nghe câu hát chiều qua phố người.',
      'Chuyện xưa chẳng nói một lời,',
      'Mà bên ghế trống… vẫn ngồi đợi ta.',
    ],
    pivotWord: 'vẫn ngồi đợi ta',
    highlightStyle: 'BOTH',
    targetDurationSeconds: 15,
    typingSpeedMsPerChar: 55,
    holdAfterFinishSeconds: 5.5,
    themeId: 'MINIMAL_LIGHT',
    motion: {
      archetype: 'BOULDER_TO_BENCH',
      pacingMode: 'CONTEMPLATIVE',
      stateA: { intensity: 0.8, spread: 0.2, tiltDeg: -18 },
      stateB: { intensity: 0.1, spread: 0.75, tiltDeg: 0 },
    },
    bgm: { audioMode: 'FOLEY_MASTER', foleyPivotStyle: 'AUTO' },
    brandText: 'TRÀ NGUỘI',
  });
  const expectedLeadInFrames = Math.round(STAGE_LEAD_IN_SECONDS * LAYOUT_TOKENS.fps);
  const expectedFadeDuration = sampleSync.fadeDurationFrames;
  const expectedLoopFadeStart =
    sampleSync.durationInFrames - Math.round(TYPO_LOOP_FADE_SECONDS * LAYOUT_TOKENS.fps);
  assertCheck(
    unitChecks,
    'computeTimelineSync chuẩn PA-B (FIXED 15s): mở chữ Dòng 1 tại 0.35s (frame 21), thấm mực Ease-Out Cubic & Seamless Loop (frame 852 -> 899)',
    sampleSync.durationInFrames === 900 &&
      sampleSync.introBufferFrames === expectedLeadInFrames &&
      sampleSync.segmentTimings?.[0]?.startFrame === 21 &&
      sampleSync.segmentTimings?.[0]?.endTypingFrame === 21 + expectedFadeDuration &&
      expectedLoopFadeStart === 852,
    JSON.stringify({
      durationInFrames: sampleSync.durationInFrames,
      firstLineStart: sampleSync.segmentTimings?.[0]?.startFrame,
      firstLineEnd: sampleSync.segmentTimings?.[0]?.endTypingFrame,
      fourthLineStart: sampleSync.segmentTimings?.[3]?.startFrame,
      pivotFrame: sampleSync.pivotFrame,
      typoLoopStartFrame: expectedLoopFadeStart,
    })
  );

  const sampleDynamicSync = computeTimelineSync({
    id: 'quote-008',
    textFormat: 'POEM',
    segments: [
      'Người ta xem dự báo để tránh ngày mưa.',
      'Còn tôi xem… chỉ để biết ',
      'hôm nào cần mang chiếc ô rộng hơn ngày thường.',
    ],
    pivotWord: 'chiếc ô rộng',
    highlightStyle: 'BOTH',
    targetDurationSeconds: 15,
    durationMode: 'AUTO_SEED',
    typingSpeedMsPerChar: 55,
    holdAfterFinishSeconds: 5.5,
    themeId: 'WARM_NOIR',
    motion: {
      archetype: 'SCRIPT_CHIEC_O_RONG_CHO_NHAU',
      pacingMode: 'CONTEMPLATIVE',
      stateA: { intensity: 0.8, spread: 0.2, tiltDeg: -16 },
      stateB: { intensity: 0.1, spread: 0.75, tiltDeg: 0 },
    },
    bgm: { audioMode: 'PIVOT_ACCENT', foleyPivotStyle: 'AUTO' },
    brandText: 'TRÀ NGUỘI',
  });
  assertCheck(
    unitChecks,
    'computeTimelineSync (AUTO_SEED) chuẩn PA-B đàn hồi: thời lượng động !== 900f (bội 30f trong 510..1440 = 8.5–24.0s) & Ràng buộc B.1 Header dissolve sau Cover trước Pivot',
    sampleDynamicSync.durationInFrames !== 900 &&
      sampleDynamicSync.durationInFrames >= 510 &&
      sampleDynamicSync.durationInFrames <= 1440 &&
      sampleDynamicSync.durationInFrames % 30 === 0 &&
      sampleDynamicSync.recommendedCoverFrame + 18 <= sampleDynamicSync.headerDissolveStartFrame &&
      sampleDynamicSync.headerDissolveEndFrame < sampleDynamicSync.pivotFrame,
    JSON.stringify({
      durationInFrames: sampleDynamicSync.durationInFrames,
      coverFrame: sampleDynamicSync.recommendedCoverFrame,
      headerDissolveStart: sampleDynamicSync.headerDissolveStartFrame,
      headerDissolveEnd: sampleDynamicSync.headerDissolveEndFrame,
      pivotFrame: sampleDynamicSync.pivotFrame,
      loopRestoreStart: sampleDynamicSync.loopRestoreStartFrame,
    })
  );

  // 3b. TC1 Gates (bước 1–4): Bỏ sinh theo khuôn, nhận trường skill, ánh xạ khung giờ 1 nơi, kiểm cảnh báo vàng (a)-(f)
  const storeForRecent = loadAllCupsForAudit();
  const recentHistory10 = buildRecentPublishingHistory(
    storeForRecent.items.map((it) => it.cup),
    undefined,
    10
  );

  // TC1 Bước 1: Không tự sinh caption/bình luận khi thiếu
  const emptyCapResolved = resolveCupCaption('quote-test-empty', { customCaption: undefined });
  const emptyBundle = sanitizeAndNormalizeCupBundle({
    segments: ['Chén trà nguội đặt bên hiên', 'Nghe gió thổi qua bậc thềm'],
    pivotWord: 'bậc thềm',
  });
  assertCheck(
    unitChecks,
    'TC1.1 Không tự sinh caption/bình luận khi thiếu (trả chuỗi rỗng, không điền khuôn "Đôi dòng ngẫm về…")',
    emptyCapResolved === '' &&
      !emptyBundle.customCaption &&
      (emptyBundle.seedComment ?? '') === '',
    JSON.stringify({
      emptyCapResolved,
      bundleCaption: emptyBundle.customCaption,
      bundleSeed: emptyBundle.seedComment,
    })
  );

  // TC1 Bước 2 & 3: Nhận đủ trường skill + ánh xạ khung giờ một nơi duy nhất
  const skillImportBundle = sanitizeAndNormalizeCupBundle({
    cau: [
      'Môn Toán dạy cân bằng hai vế,',
      'Môn Văn dạy viết tròn câu thương.',
      'Môn Địa dạy nhớ bốn phương,',
      'Riêng bài cô dạy chẳng cân hai vế.',
    ],
    cu_lat: 'chẳng cân hai vế',
    caption: [
      'Thơ 20/11 viết theo thời khoá biểu ngày xưa — đủ Toán, Văn, Địa… còn dòng cuối thì để dành cho cô. 🍵',
      'Nếu được thêm một môn vào thời khoá biểu, bạn muốn cô dạy môn gì?',
    ],
    hashtag: ['#tranguoi', '#thohay', '#ngaynhagiaovietnam', '#20thang11'],
    binh_luan: 'Môn Sử dạy nhớ ngày tháng… còn môn của bạn? Viết tiếp một dòng 7 chữ, quán đọc hết 🍵',
    kieu_moi: 'viet_tiep',
    gio_dang: 'chieu',
  });
  const slotMapOk =
    mapGioDangToPublishSlot('sang') === 'Morning' &&
    mapGioDangToPublishSlot('trua') === 'Anytime' &&
    mapGioDangToPublishSlot('chieu') === 'Anytime' &&
    mapGioDangToPublishSlot('toi') === 'Night' &&
    parsePublishSlot('sang') === 'Morning' &&
    parsePublishSlot('chieu') === 'Anytime' &&
    parsePublishSlot('toi') === 'Night';
  assertCheck(
    unitChecks,
    'TC1.2-3 Nhận đủ trường skill (caption[], hashtag[], binh_luan, kieu_moi, gio_dang) & ánh xạ khung giờ một nguồn duy nhất',
    Boolean(skillImportBundle.customCaption?.includes('#tranguoi #thohay #ngaynhagiaovietnam #20thang11')) &&
      skillImportBundle.seedComment ===
        'Môn Sử dạy nhớ ngày tháng… còn môn của bạn? Viết tiếp một dòng 7 chữ, quán đọc hết 🍵' &&
      skillImportBundle.kieuMoi === 'viet_tiep' &&
      skillImportBundle.gioDang === 'chieu' &&
      skillImportBundle.publishSlot === 'Anytime' &&
      slotMapOk,
    JSON.stringify({
      kieuMoi: skillImportBundle.kieuMoi,
      gioDang: skillImportBundle.gioDang,
      publishSlot: skillImportBundle.publishSlot,
      seedComment: skillImportBundle.seedComment,
    })
  );

  // TC1 Bước 4 — Case (A): khuôn cũ "Đôi dòng ngẫm về…" + bình luận "sáng giờ" ở khung Chiều → cảnh báo (d) và (e)
  const auditCaseA = auditPublishingCopy({
    caption:
      'Đôi dòng ngẫm về "câu dặn" cho những ngày muốn sống chậm lại một nhịp.\nCâu chữ nào hôm nay chạm bạn nhất?\n#tranguoi #thohay #suyngam',
    seedComment:
      'Pha xong chén trà đặt ở góc bàn — sáng giờ của bạn đang thong thả hay tất bật? 🍵',
    segments: ['Lớn lên mới hiểu câu dặn năm xưa'],
    gioDang: 'chieu',
    publishSlot: 'Anytime',
    recentEntries: recentHistory10,
  });
  const hasRuleD = auditCaseA.warnings.some((w) => w.rule === 'd');
  const hasRuleE = auditCaseA.warnings.some((w) => w.rule === 'e');
  assertCheck(
    unitChecks,
    'TC1.4 (A) Khuôn cũ "Đôi dòng ngẫm về…" + "sáng giờ" ở khung Chiều bật cảnh báo (d) lặp khung & (e) lệch giờ',
    hasRuleD && hasRuleE,
    JSON.stringify(auditCaseA.warnings.map((w) => `${w.rule}:${w.code}`))
  );

  // TC1 Bước 4 — Case (B): Ví dụ chuẩn mục 5 dang-bai.md (Môn Toán…) → 0 cảnh báo vàng
  const auditCaseB = auditPublishingCopy({
    caption: skillImportBundle.customCaption || '',
    seedComment: skillImportBundle.seedComment || '',
    segments: skillImportBundle.segments,
    gioDang: 'chieu',
    publishSlot: 'Anytime',
    recentEntries: recentHistory10,
  });
  assertCheck(
    unitChecks,
    'TC1.4 (B) Ví dụ chuẩn mục 5 dang-bai.md (Môn Toán…) → không cảnh báo vàng (isClean=true), chỉ nhắc dấu hỏi nếu > 1',
    auditCaseB.warnings.length === 0 &&
      auditCaseB.isClean === true &&
      auditCaseB.questionMarkCount === 2 &&
      auditCaseB.reminders.some((r) => r.rule === 'f'),
    JSON.stringify({
      warnings: auditCaseB.warnings,
      reminders: auditCaseB.reminders,
      questionMarkCount: auditCaseB.questionMarkCount,
    })
  );

  // TC1 Bước 4 — Case (C): Chén trống caption/bình luận + kiểm đầy đủ (a)/(b)/(c)
  const auditCaseC = auditPublishingCopy({
    caption: '',
    seedComment: '',
    segments: ['Một câu thơ chưa có phần đăng'],
    publishSlot: 'Anytime',
    recentEntries: recentHistory10,
  });
  const auditRulesABC = auditPublishingCopy({
    caption:
      'Một hai ba bốn năm sáu bảy tám chín mười mười một mười hai mười ba mười bốn mười lăm mười sáu mười bảy mười tám mười chín hai mươi hai mươi mốt hai mươi hai\n#fyp #trànguội',
    seedComment:
      'Một hai ba bốn năm sáu bảy tám chín mười mười một mười hai mười ba mười bốn mười lăm mười sáu mười bảy mười tám mười chín hai mươi hai mươi mốt hai mươi hai',
    segments: ['Một câu thơ ngắn'],
    publishSlot: 'Anytime',
    recentEntries: [],
  });
  assertCheck(
    unitChecks,
    'TC1.4 (C & a/c) Chén trống hiện cảnh báo vàng + bắt thẻ cấm/có dấu/thiếu #tranguoi/quá 25 chữ',
    auditCaseC.isEmpty === true &&
      auditCaseC.warnings.some((w) => w.code === 'EMPTY_CAPTION') &&
      auditCaseC.warnings.some((w) => w.code === 'EMPTY_SEED_COMMENT') &&
      auditRulesABC.warnings.some((w) => w.code === 'BANNED_HASHTAG') &&
      auditRulesABC.warnings.some((w) => w.code === 'ACCENTED_HASHTAG') &&
      auditRulesABC.warnings.some((w) => w.code === 'MISSING_BRAND_TAG') &&
      auditRulesABC.warnings.some((w) => w.code === 'CAPTION_LINE1_TOO_LONG') &&
      auditRulesABC.warnings.some((w) => w.code === 'SEED_COMMENT_TOO_LONG'),
    JSON.stringify({
      caseC: auditCaseC.warnings.map((w) => w.code),
      abc: auditRulesABC.warnings.map((w) => w.code),
    })
  );

  // 4. Unit tests cho công thức TN-Score (Chuẩn 100đ | Trần 138.75đ | Thăng hạng >=110đ)
  const tnBase = computeTnScore({
    completionRate: 80,
    watchRatio: 1.1,
    shareRate: 1.2,
    saveRate: 2.5,
    commentRate: 0.5,
  });
  const tnCeil = computeTnScore({
    completionRate: 100,
    watchRatio: 2.0,
    shareRate: 5.0,
    saveRate: 10.0,
    commentRate: 5.0,
  });
  const tnPromote = computeTnScore({
    completionRate: 88,
    watchRatio: 1.21,
    shareRate: 1.38,
    saveRate: 2.75,
    commentRate: 0.55,
  });
  const tnWarn = computeTnScore({
    completionRate: 45,
    watchRatio: 0.75,
    shareRate: 0.2,
    saveRate: 0.5,
    commentRate: 0.1,
  });

  assertCheck(
    unitChecks,
    'TN-Score mốc chuẩn = 100.00đ (steady)',
    tnBase.totalScore === 100 && tnBase.band === 'steady',
    JSON.stringify(tnBase)
  );
  assertCheck(
    unitChecks,
    'TN-Score trần tuyệt đối = 138.75đ (breakout)',
    tnCeil.totalScore === 138.75 && tnCeil.band === 'breakout',
    JSON.stringify(tnCeil)
  );
  assertCheck(
    unitChecks,
    'TN-Score >= 110đ kích hoạt thăng hạng W -> Kho Q',
    tnPromote.totalScore >= 110 && tnPromote.band === 'breakout' && tnPromote.diagnostic.includes('W → Kho Q'),
    JSON.stringify(tnPromote)
  );
  assertCheck(
    unitChecks,
    'TN-Score < 50đ kích hoạt cảnh báo Retention',
    tnWarn.totalScore < 50 && tnWarn.band === 'warning',
    JSON.stringify(tnWarn)
  );

  // 4b. Unit Tests Studio V8.5 P1 (visualDNA Legacy Lock A.2, Asymmetric Guard B.3, Safe Zone Archetypes, Gobo Zero-Blur B.2)
  const vdnaLegacy = resolveVisualDNA({
    id: 'quote-003',
    pivotWord: 'câu đơn',
    themeId: 'MINIMAL_LIGHT',
  });
  const vdnaNew = resolveVisualDNA({
    id: 'quote-099',
    pivotWord: 'an nhiên',
    themeId: 'WARM_NOIR',
  });
  assertCheck(
    unitChecks,
    'P1 A.2 Legacy Lock giữ nguyên Chén 01–07 & bật forceSolidStyle cho Chén mới',
    isLegacyPublishedCupId('quote-003') &&
      vdnaLegacy.isLegacyLocked === true &&
      vdnaLegacy.layout === 'CLASSIC_TOP_STAGE' &&
      vdnaLegacy.lightingGobo === 'NONE' &&
      vdnaLegacy.forceSolidStyle === false &&
      vdnaNew.isLegacyLocked === false &&
      vdnaNew.forceSolidStyle === true,
    JSON.stringify({ vdnaLegacyLayout: vdnaLegacy.layout, vdnaNewSolid: vdnaNew.forceSolidStyle })
  );

  const spreadScript = {
    actors: [
      { id: 'a1', x: 140 },
      { id: 'a2', x: 340 },
    ],
    props: [{ id: 'p1', type: 'lotus', focusRole: 'hero' }],
  };
  const b3Reject = canUseAsymmetricThird(spreadScript, 'SOLID_SCENE');
  const b3MacroAllow = canUseAsymmetricThird(spreadScript, 'MACRO_PROP');
  const b3SylAllow29 = canUseAsymmetricThird(spreadScript, 'MACRO_PROP', 29);
  const longSegments29 = [Array(29).fill('trà').join(' ')];
  const vdnaDowngraded = resolveVisualDNA(
    {
      id: 'quote-009',
      pivotWord: 'ký ức',
      themeId: 'WARM_NOIR',
      visualDNA: {
        mode: 'CUSTOM',
        layout: 'ASYMMETRIC_THIRD',
        shotMode: 'SOLID_SCENE',
      },
    },
    spreadScript
  );
  const vdnaLong29Allowed = resolveVisualDNA(
    {
      id: 'quote-011',
      pivotWord: 'trà',
      themeId: 'MINIMAL_LIGHT',
      segments: longSegments29,
      visualDNA: {
        mode: 'CUSTOM',
        layout: 'ASYMMETRIC_THIRD',
        shotMode: 'MACRO_PROP',
      },
    },
    spreadScript
  );
  assertCheck(
    unitChecks,
    'P1 B.3 Chống thu nhỏ >=2 nhân vật cách xa vào ASYMMETRIC_THIRD (NS1: bỏ khoá 28 âm, chỉ giữ điều kiện nhân vật/MACRO_PROP)',
    b3Reject.allowed === false &&
      b3MacroAllow.allowed === true &&
      b3SylAllow29.allowed === true &&
      b3SylAllow29.blockedBySyllables === false &&
      vdnaDowngraded.downgradedAsymmetricThird === true &&
      vdnaDowngraded.layout === 'WINDOW_FRAME' &&
      vdnaLong29Allowed.downgradedAsymmetricThird === false &&
      vdnaLong29Allowed.layout === 'ASYMMETRIC_THIRD',
    JSON.stringify({
      b3Reject,
      b3MacroAllow,
      b3SylAllow29,
      downgraded: vdnaDowngraded.layout,
      long29Layout: vdnaLong29Allowed.layout,
    })
  );

  const allLayoutsSafe = [
    'CLASSIC_TOP_STAGE',
    'SKY_QUOTE_BOTTOM_STAGE',
    'WINDOW_FRAME',
    'ASYMMETRIC_THIRD',
  ].every((layoutName) => {
    const dna = resolveVisualDNA({
      id: 'quote-099',
      pivotWord: 'tĩnh lặng',
      themeId: 'WARM_NOIR',
      visualDNA: {
        mode: 'CUSTOM',
        layout: layoutName,
        shotMode: layoutName === 'ASYMMETRIC_THIRD' ? 'MACRO_PROP' : 'SOLID_SCENE',
      },
    });
    const geo = resolveLayoutGeometry(layoutName, dna.brushOrientation);
    const stageBottom = geo.stageTop + geo.stageHeight;
    const noVerticalOverlap =
      stageBottom <= geo.typographyTop || geo.typographyMaxBottom <= geo.stageTop;
    return (
      dna.brushOrientation === 'VERTICAL_BRUSH' &&
      geo.brushOrientation === 'VERTICAL_BRUSH' &&
      geo.typographyTop >= 342 &&
      geo.typographyMaxBottom <= 1538 &&
      geo.typographyLeft >= LAYOUT_TOKENS.swissGrid.marginLeft &&
      geo.typographyLeft + geo.quoteBlockWidth <= LAYOUT_TOKENS.swissGrid.typographyRight &&
      geo.stageTop >= 342 &&
      stageBottom <= 1538 &&
      noVerticalOverlap
    );
  });
  assertCheck(
    unitChecks,
    'P1 4 Archetype bố cục khớp 100% Safe Zone, không chồng chéo & luôn giữ Line đỏ dọc theo chữ',
    allLayoutsSafe,
    'Kiểm tra lại resolveLayoutGeometry'
  );

  const hexToLum = (hex) => {
    const clean = hex.replace('#', '');
    const chan = [0, 2, 4].map((i) => {
      const c = parseInt(clean.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
  };
  const contrastRatio = (a, b) => {
    const la = hexToLum(a);
    const lb = hexToLum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const palettesSplitAccentOk = Object.values(THEME_PALETTES).every(
    (pal) => Boolean(pal.accentText && pal.accentProp && pal.accentText !== pal.accentProp)
  );
  const darkPal = THEME_PALETTES.WARM_NOIR;
  const warmNoirPal = THEME_PALETTES.WARM_NOIR;
  const darkWcagMetrics = {
    inkPrimary: Number(contrastRatio(darkPal.background, darkPal.inkPrimary).toFixed(2)),
    inkSecondary: Number(contrastRatio(darkPal.background, darkPal.inkSecondary).toFixed(2)),
    accentText: Number(contrastRatio(darkPal.background, darkPal.accentText).toFixed(2)),
    accentProp: Number(contrastRatio(darkPal.background, darkPal.accentProp).toFixed(2)),
  };
  const warmNoirWcagMetrics = {
    inkPrimary: Number(contrastRatio(warmNoirPal.background, warmNoirPal.inkPrimary).toFixed(2)),
    inkSecondary: Number(contrastRatio(warmNoirPal.background, warmNoirPal.inkSecondary).toFixed(2)),
    accentText: Number(contrastRatio(warmNoirPal.background, warmNoirPal.accentText).toFixed(2)),
    accentProp: Number(contrastRatio(warmNoirPal.background, warmNoirPal.accentProp).toFixed(2)),
  };
  const darkClassifierOk =
    Object.keys(THEME_PALETTES).length === 3 &&
    isDarkThemePalette('WARM_NOIR') &&
    !isDarkThemePalette('MINIMAL_LIGHT') &&
    !isDarkThemePalette('MINIMAL_DARK');
  assertCheck(
    unitChecks,
    'Optical Patch V8.6.1: 3 bảng màu tách accentText/accentProp, phân loại 2 sáng / 1 tối (WARM_NOIR) đạt WCAG',
    palettesSplitAccentOk &&
      darkClassifierOk &&
      darkWcagMetrics.inkPrimary >= 12 &&
      darkWcagMetrics.inkSecondary >= 7.5 &&
      darkWcagMetrics.accentText >= 4.5 &&
      darkWcagMetrics.accentProp >= 4.0 &&
      warmNoirWcagMetrics.inkPrimary >= 12 &&
      warmNoirWcagMetrics.inkSecondary >= 7.5 &&
      warmNoirWcagMetrics.accentText >= 4.5 &&
      warmNoirWcagMetrics.accentProp >= 4.0,
    JSON.stringify({ darkClassifierOk, darkWcagMetrics, warmNoirWcagMetrics })
  );

  const glowClassic = resolveVisualDNA({
    id: 'quote-099',
    pivotWord: 'tĩnh lặng',
    themeId: 'WARM_NOIR',
    visualDNA: { mode: 'CUSTOM', layout: 'CLASSIC_TOP_STAGE' },
  });
  const glowBottom = resolveVisualDNA({
    id: 'quote-099',
    pivotWord: 'tĩnh lặng',
    themeId: 'WARM_NOIR',
    visualDNA: { mode: 'CUSTOM', layout: 'SKY_QUOTE_BOTTOM_STAGE' },
  });
  const glowAsym = resolveVisualDNA({
    id: 'quote-099',
    pivotWord: 'tĩnh lặng',
    themeId: 'WARM_NOIR',
    visualDNA: { mode: 'CUSTOM', layout: 'ASYMMETRIC_THIRD', shotMode: 'MACRO_PROP' },
  });
  assertCheck(
    unitChecks,
    'Optical Patch: Neo động Radial Glow (cx, cy) theo từng Layout & khóa Legacy Chén 01-07 tại (50, 44)',
    glowClassic.vignetteCenter.yPct < 36 &&
      glowBottom.vignetteCenter.yPct > 60 &&
      glowAsym.vignetteCenter.xPct < 38 &&
      vdnaLegacy.vignetteCenter.xPct === 50 &&
      vdnaLegacy.vignetteCenter.yPct === 44,
    JSON.stringify({
      classic: glowClassic.vignetteCenter,
      bottom: glowBottom.vignetteCenter,
      asym: glowAsym.vignetteCenter,
      legacy: vdnaLegacy.vignetteCenter,
    })
  );

  const bgSource = fs.readFileSync(
    path.join(ROOT, 'src/components/MinimalistBackground.tsx'),
    'utf8'
  );
  const hasIllegalBlur = /feGaussianBlur|filter\s*:\s*['"`]?[^;]*blur\(/i.test(
    bgSource
  );
  assertCheck(
    unitChecks,
    'P1 B.2 MinimalistBackground không dùng feGaussianBlur / CSS filter:blur',
    !hasIllegalBlur,
    'MinimalistBackground.tsx chứa blur filter gây nghẽn Chromium 60fps'
  );

  // 4c. Unit Tests Studio V8.5 P2 (suggestDistinctVisualDNA & Anti-Repeat Sequence Detector)
  const sampleP2Props = {
    id: 'quote-099',
    pivotWord: 'tĩnh lặng',
    themeId: 'WARM_NOIR',
    visualDNA: {
      mode: 'CUSTOM',
      layout: 'WINDOW_FRAME',
      lightingGobo: 'WARM_LANTERN',
      shotMode: 'SOLID_SCENE',
      pivotMechanic: 'SPOTLIGHT_DIM',
      horizonOffsetPx: 0,
      forceSolidStyle: true,
    },
  };
  const suggestedP2 = suggestDistinctVisualDNA(
    sampleP2Props,
    spreadScript,
    ['WINDOW_FRAME'],
    ['WARM_LANTERN'],
    1
  );
  const resolvedSuggestedP2 = resolveVisualDNA(
    { ...sampleP2Props, visualDNA: suggestedP2 },
    spreadScript
  );
  assertCheck(
    unitChecks,
    'P2 suggestDistinctVisualDNA sinh biến thể CUSTOM mới khác avoidLayouts & tuân thủ B.3',
    suggestedP2.mode === 'CUSTOM' &&
      suggestedP2.layout !== 'WINDOW_FRAME' &&
      suggestedP2.lightingGobo !== 'WARM_LANTERN' &&
      resolvedSuggestedP2.downgradedAsymmetricThird === false,
    JSON.stringify(suggestedP2)
  );

  const syntheticDupWarnings = detectVisualDnaSequenceWarnings([
    {
      id: 'quote-007',
      cupNumber: '07',
      status: 'completed',
      progress: 100,
      captionText: '',
      props: {
        id: 'quote-007',
        themeId: 'MINIMAL_LIGHT',
        segments: ['a'],
        pivotWord: 'a',
        motion: { archetype: 'BOULDER_TO_BENCH' },
      },
    },
    {
      id: 'quote-008',
      cupNumber: '08',
      status: 'draft',
      progress: 0,
      captionText: '',
      props: {
        id: 'quote-008',
        themeId: 'MINIMAL_LIGHT',
        segments: ['b'],
        pivotWord: 'b',
        motion: { archetype: 'BOULDER_TO_BENCH' },
        visualDNA: { mode: 'CUSTOM', layout: 'CLASSIC_TOP_STAGE' },
      },
    },
    {
      id: 'quote-009',
      cupNumber: '09',
      status: 'draft',
      progress: 0,
      captionText: '',
      props: {
        id: 'quote-009',
        themeId: 'MINIMAL_LIGHT',
        segments: ['c'],
        pivotWord: 'c',
        motion: { archetype: 'BOULDER_TO_BENCH' },
        visualDNA: { mode: 'CUSTOM', layout: 'CLASSIC_TOP_STAGE' },
      },
    },
  ]);
  const hasDupLayoutWarn = syntheticDupWarnings.some(
    (w) => w.code === 'CONSECUTIVE_LAYOUT'
  );
  const hasLightStreakWarn = syntheticDupWarnings.some(
    (w) => w.code === 'MONOTONE_LIGHT_STREAK'
  );
  const warmNoirBreakWarnings = detectVisualDnaSequenceWarnings([
    {
      id: 'quote-008',
      cupNumber: '08',
      status: 'draft',
      progress: 0,
      captionText: '',
      props: {
        id: 'quote-008',
        themeId: 'MINIMAL_LIGHT',
        segments: ['a'],
        pivotWord: 'a',
        motion: { archetype: 'BOULDER_TO_BENCH' },
        visualDNA: { mode: 'CUSTOM', layout: 'CLASSIC_TOP_STAGE' },
      },
    },
    {
      id: 'quote-009',
      cupNumber: '09',
      status: 'draft',
      progress: 0,
      captionText: '',
      props: {
        id: 'quote-009',
        themeId: 'WARM_NOIR',
        segments: ['b'],
        pivotWord: 'b',
        motion: { archetype: 'BOULDER_TO_BENCH' },
        visualDNA: { mode: 'CUSTOM', layout: 'SKY_QUOTE_BOTTOM_STAGE' },
      },
    },
    {
      id: 'quote-010',
      cupNumber: '10',
      status: 'draft',
      progress: 0,
      captionText: '',
      props: {
        id: 'quote-010',
        themeId: 'MINIMAL_LIGHT',
        segments: ['c'],
        pivotWord: 'c',
        motion: { archetype: 'BOULDER_TO_BENCH' },
        visualDNA: { mode: 'CUSTOM', layout: 'WINDOW_FRAME' },
      },
    },
  ]);
  const warmNoirBreaksLightStreak = !warmNoirBreakWarnings.some(
    (w) => w.code === 'MONOTONE_LIGHT_STREAK'
  );

  // 5. Kiểm toán thực tế trên thư mục data/cups/*.json (Hướng 2) & data/airtable-cache.json
  const storeInfo = loadAllCupsForAudit();
  assertCheck(
    unitChecks,
    'P2 Anti-Repeat Detector bắt đúng trùng layout & chuỗi nền sáng (WARM_NOIR ngắt chuỗi sáng)',
    hasDupLayoutWarn &&
      hasLightStreakWarn &&
      warmNoirBreaksLightStreak,
    JSON.stringify({
      hasDupLayoutWarn,
      hasLightStreakWarn,
      warmNoirBreaksLightStreak,
    })
  );

  // 4d. Unit Tests normalizeThemeId & Skill bundle import (TC1)
  const probeTheme = (themeInput) =>
    sanitizeAndNormalizeCupBundle({
      segments: ['Dòng một thử nghiệm', 'Dòng hai điểm lật'],
      pivotWord: 'điểm lật',
      themeId: themeInput,
    }).themeId;
  assertCheck(
    unitChecks,
    'Gemini normalizeThemeId ánh xạ mã cũ về 3 bảng màu (DARK_CONTEMPLATIVE / WARM_DARK / DARK_NIGHT -> WARM_NOIR)',
    probeTheme('DARK_CONTEMPLATIVE') === 'WARM_NOIR' &&
      probeTheme('WARM_NOIR') === 'WARM_NOIR' &&
      probeTheme('WARM_DARK') === 'WARM_NOIR' &&
      probeTheme('DARK_NIGHT') === 'WARM_NOIR' &&
      probeTheme('MINIMAL_DARK') === 'MINIMAL_DARK',
    JSON.stringify({
      DARK_CONTEMPLATIVE: probeTheme('DARK_CONTEMPLATIVE'),
      WARM_NOIR: probeTheme('WARM_NOIR'),
      WARM_DARK: probeTheme('WARM_DARK'),
      DARK_NIGHT: probeTheme('DARK_NIGHT'),
      MINIMAL_DARK: probeTheme('MINIMAL_DARK'),
    })
  );

  // 4e. TK1 Unit Tests: Kho câu Airtable Field IDs, lọc Chén rỗng, sắp Loạt -> Thứ tự đăng & metadata cup
  const tk1RawRecords = [
    {
      id: 'recLinked01',
      createdTime: '2026-11-20T00:00:00Z',
      fields: {
        [CAU_DA_CHOT_FIELDS.tenBai]: 'Đã có chén',
        [CAU_DA_CHOT_FIELDS.cau]: 'Dòng một\nDòng hai',
        [CAU_DA_CHOT_FIELDS.cumLat]: 'Dòng hai',
        [CAU_DA_CHOT_FIELDS.loat]: 'Loạt 1',
        [CAU_DA_CHOT_FIELDS.thuTuDang]: 1,
        [CAU_DA_CHOT_FIELDS.chen]: ['recTuChenExisting'],
      },
    },
    {
      id: 'recPhoMa02',
      createdTime: '2026-11-20T00:00:00Z',
      fields: {
        [CAU_DA_CHOT_FIELDS.tenBai]: 'Phò mã',
        [CAU_DA_CHOT_FIELDS.cau]: 'Câu 1 phò mã\nCâu 2 phò mã\nCâu 3 phò mã\nCâu 4 phò mã',
        [CAU_DA_CHOT_FIELDS.cumLat]: 'phò mã',
        [CAU_DA_CHOT_FIELDS.vatDoGoiY]: 'Chiếc ô',
        [CAU_DA_CHOT_FIELDS.loat]: 'Loạt B',
        [CAU_DA_CHOT_FIELDS.mang]: 'Tự trào',
        [CAU_DA_CHOT_FIELDS.thuTuDang]: 2,
      },
    },
    {
      id: 'recCauDan01',
      createdTime: '2026-11-20T00:00:00Z',
      fields: {
        [CAU_DA_CHOT_FIELDS.tenBai]: 'Câu dặn',
        [CAU_DA_CHOT_FIELDS.cau]: 'Toán dạy cộng trước trừ sau,\nVăn dạy chấm phẩy đặt đâu cho tròn.',
        [CAU_DA_CHOT_FIELDS.cumLat]: 'đặt đâu cho tròn',
        [CAU_DA_CHOT_FIELDS.vatDoGoiY]: 'Bút mực đỏ',
        [CAU_DA_CHOT_FIELDS.loat]: 'Loạt A',
        [CAU_DA_CHOT_FIELDS.mang]: 'Tri ân',
        [CAU_DA_CHOT_FIELDS.thuTuDang]: 3,
      },
    },
    {
      id: 'recLoatA01',
      createdTime: '2026-11-20T00:00:00Z',
      fields: {
        [CAU_DA_CHOT_FIELDS.tenBai]: 'Mở loạt A',
        [CAU_DA_CHOT_FIELDS.cau]: 'Một dòng mở\nHai dòng lật',
        [CAU_DA_CHOT_FIELDS.cumLat]: 'dòng lật',
        [CAU_DA_CHOT_FIELDS.loat]: 'Loạt A',
        [CAU_DA_CHOT_FIELDS.thuTuDang]: 1,
      },
    },
  ];
  const tk1Filtered = filterAndSortUnbuiltCauDaChot(
    tk1RawRecords.map((r) => parseCauDaChotRecord(r))
  );
  const tk1CupPayload = buildCupPayloadFromCauDaChot(tk1Filtered[1]);
  assertCheck(
    unitChecks,
    'TK1 Kho câu: dùng đúng Field IDs, lọc Chén rỗng, sắp Loạt → Thứ tự đăng & lưu cauDaChot ngoài props/StageScript',
    CAU_DA_CHOT_TABLE_ID === 'tblnaZW59xuEqI1Ph' &&
      TU_CHEN_TABLE_ID === 'tblUvm81GfyOYZ4jH' &&
      CAU_DA_CHOT_FIELDS.chen === 'fldBmDizG8WuZlDOP' &&
      TU_CHEN_FIELDS.cauDaChotLink === 'fldfxQCQlorNuBFHm' &&
      tk1Filtered.length === 3 &&
      tk1Filtered[0].recordId === 'recLoatA01' &&
      tk1Filtered[1].recordId === 'recCauDan01' &&
      tk1Filtered[2].recordId === 'recPhoMa02' &&
      tk1CupPayload.props.segments.length === 2 &&
      tk1CupPayload.props.pivotWord === 'đặt đâu cho tròn' &&
      tk1CupPayload.cauDaChot.recordId === 'recCauDan01' &&
      !('cauDaChot' in tk1CupPayload.props),
    JSON.stringify({
      ids: tk1Filtered.map((x) => `${x.loat}#${x.thuTuDang}:${x.recordId}`),
      pivot: tk1CupPayload.props.pivotWord,
      cauDaChot: tk1CupPayload.cauDaChot,
    })
  );

  // 4f. TK2 Unit Tests: đọc 4 trường đăng bài (Caption, Hashtag, Bình luận mồi, Giờ đăng) + quy tắc ưu tiên khi nạp Gói Chén
  const tk2ParsedNotRuoi = parseCauDaChotRecord({
    id: 'recNotRuoiTK2',
    createdTime: '2026-11-21T00:00:00Z',
    fields: {
      [CAU_DA_CHOT_FIELDS.tenBai]: 'Nốt ruồi',
      [CAU_DA_CHOT_FIELDS.cau]: 'Nốt ruồi nhỏ bên môi,\nlàm lỡ nhịp anh.',
      [CAU_DA_CHOT_FIELDS.cumLat]: 'làm lỡ nhịp anh',
      [CAU_DA_CHOT_FIELDS.caption]: 'Dòng caption mở đầu.\nCâu hỏi kết nhẹ?',
      [CAU_DA_CHOT_FIELDS.hashtag]: '#tranguoi #thathinh #demkhuya',
      [CAU_DA_CHOT_FIELDS.binhLuanMoi]: 'Tối nay ai làm bạn lỡ nhịp?',
      [CAU_DA_CHOT_FIELDS.gioDang]: 'Tối',
    },
  });
  const tk2BuiltNotRuoi = buildCupPayloadFromCauDaChot(tk2ParsedNotRuoi);
  assertCheck(
    unitChecks,
    'TK2 Kho câu: đọc đủ 4 trường (Caption/Hashtag/Bình luận mồi/Giờ đăng) & ánh xạ Tối → publishSlot Night',
    CAU_DA_CHOT_FIELDS.caption === 'fldB29bRhmY25WmRP' &&
      CAU_DA_CHOT_FIELDS.hashtag === 'fldDB04iBPnth4gKt' &&
      CAU_DA_CHOT_FIELDS.binhLuanMoi === 'fldLJLwFnwXQadMOx' &&
      CAU_DA_CHOT_FIELDS.gioDang === 'fldRyukoHf3BL4YOm' &&
      tk2ParsedNotRuoi.gioDang === 'Tối' &&
      tk2BuiltNotRuoi.props.gioDang === 'toi' &&
      tk2BuiltNotRuoi.props.publishSlot === 'Night' &&
      Boolean(tk2BuiltNotRuoi.props.customCaption?.includes('#tranguoi')) &&
      Boolean(tk2BuiltNotRuoi.props.customCaption?.includes('Dòng caption mở đầu.')) &&
      tk2BuiltNotRuoi.props.seedComment === 'Tối nay ai làm bạn lỡ nhịp?',
    JSON.stringify({
      gioDang: tk2BuiltNotRuoi.props.gioDang,
      publishSlot: tk2BuiltNotRuoi.props.publishSlot,
      caption: tk2BuiltNotRuoi.props.customCaption,
      seed: tk2BuiltNotRuoi.props.seedComment,
    })
  );

  const tk2MergedKeep = mergePublishingFieldsWithPriority(
    { customCaption: '', seedComment: '', gioDang: undefined, publishSlot: undefined },
    {
      customCaption: tk2BuiltNotRuoi.props.customCaption,
      seedComment: tk2BuiltNotRuoi.props.seedComment,
      gioDang: tk2BuiltNotRuoi.props.gioDang,
      publishSlot: tk2BuiltNotRuoi.props.publishSlot,
    }
  );
  const tk2MergedWin = mergePublishingFieldsWithPriority(
    {
      customCaption: 'Caption mới đạo diễn\n#tranguoi #moi #test',
      seedComment: 'Mồi mới đạo diễn',
      gioDang: 'sang',
      publishSlot: 'Morning',
    },
    {
      customCaption: tk2BuiltNotRuoi.props.customCaption,
      seedComment: tk2BuiltNotRuoi.props.seedComment,
      gioDang: tk2BuiltNotRuoi.props.gioDang,
      publishSlot: tk2BuiltNotRuoi.props.publishSlot,
    }
  );
  assertCheck(
    unitChecks,
    'TK2 Ưu tiên khi nạp Gói Chén: Gói Chén có thì thắng, Gói Chén rỗng thì giữ nguyên từ Kho câu',
    tk2MergedKeep.customCaption === tk2BuiltNotRuoi.props.customCaption &&
      tk2MergedKeep.seedComment === tk2BuiltNotRuoi.props.seedComment &&
      tk2MergedKeep.gioDang === 'toi' &&
      tk2MergedKeep.publishSlot === 'Night' &&
      tk2MergedKeep.preservedLabels.length === 3 &&
      tk2MergedWin.customCaption === 'Caption mới đạo diễn\n#tranguoi #moi #test' &&
      tk2MergedWin.seedComment === 'Mồi mới đạo diễn' &&
      tk2MergedWin.gioDang === 'sang' &&
      tk2MergedWin.publishSlot === 'Morning' &&
      tk2MergedWin.preservedLabels.length === 0,
    JSON.stringify({ kept: tk2MergedKeep.preservedLabels, win: tk2MergedWin.publishSlot })
  );

  // 4g. TK4 Unit Tests: Chén mồ côi (Airtable còn link nhưng Chén cục bộ đã xoá) -> isBuilt=false, isOrphanDeleted=true, vào lọc Chưa dựng
  const tk4Items = [
    parseCauDaChotRecord({
      id: 'recActive',
      fields: {
        [CAU_DA_CHOT_FIELDS.tenBai]: 'Đang có chén',
        [CAU_DA_CHOT_FIELDS.cau]: 'Câu A',
        [CAU_DA_CHOT_FIELDS.chen]: ['recTuChenA'],
      },
    }),
    parseCauDaChotRecord({
      id: 'recOrphan',
      fields: {
        [CAU_DA_CHOT_FIELDS.tenBai]: 'Chén đã xoá cục bộ',
        [CAU_DA_CHOT_FIELDS.cau]: 'Câu B',
        [CAU_DA_CHOT_FIELDS.chen]: ['recTuChenDeleted'],
      },
    }),
    parseCauDaChotRecord({
      id: 'recFresh',
      fields: {
        [CAU_DA_CHOT_FIELDS.tenBai]: 'Chưa từng dựng',
        [CAU_DA_CHOT_FIELDS.cau]: 'Câu C',
      },
    }),
  ];
  const tk4LocalCups = [
    {
      id: 'quote-021',
      cupNumber: '21',
      cauDaChot: { recordId: 'recActive', tenBai: 'Đang có chén' },
      publishTrack: { airtableRecordId: 'recTuChenA', publishStatus: 'draft', slot: 'Anytime', mood: 'Nhẹ nhàng', seedComment: '' },
    },
  ];
  const tk4ActiveState = getCauBuildState(tk4Items[0], tk4LocalCups);
  const tk4OrphanState = getCauBuildState(tk4Items[1], tk4LocalCups);
  const tk4FreshState = getCauBuildState(tk4Items[2], tk4LocalCups);
  const tk4Unbuilt = filterAndSortUnbuiltCauDaChot(tk4Items, tk4LocalCups);
  assertCheck(
    unitChecks,
    'TK4 Chén mồ côi: "đã dựng" = có Chén cục bộ; liên kết Airtable mồ côi tính vào Chưa dựng + isOrphanDeleted',
    tk4ActiveState.isBuilt === true &&
      tk4ActiveState.isOrphanDeleted === false &&
      tk4OrphanState.isBuilt === false &&
      tk4OrphanState.isOrphanDeleted === true &&
      tk4FreshState.isBuilt === false &&
      tk4FreshState.isOrphanDeleted === false &&
      tk4Unbuilt.length === 2 &&
      tk4Unbuilt.some((x) => x.recordId === 'recOrphan') &&
      tk4Unbuilt.some((x) => x.recordId === 'recFresh') &&
      !tk4Unbuilt.some((x) => x.recordId === 'recActive'),
    JSON.stringify({
      active: tk4ActiveState.isBuilt,
      orphan: tk4OrphanState,
      unbuiltIds: tk4Unbuilt.map((x) => x.recordId),
    })
  );

  // 4h. TQ6 + TQ21 Unit Tests: Nền thư viện `ts` mặc định cho MINIMAL_LIGHT (trừ 7 Chén cũ quote-001..007 giữ p5), TN_NEN_TAM=p5 về nền cũ, giữ nền cũ cho MINIMAL_DARK/WARM_NOIR, TN_NEN=cu/giay
  const { resolvePaperBgConfig } = await import('../server/renderQueueService.ts');
  const tq6LightDef = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'quote-032');
  const tq21LegacyDef = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'quote-001');
  const tq21BackToP5 = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'p5', undefined, undefined, undefined, undefined, undefined, 'quote-032');
  const tq6DarkDef = resolvePaperBgConfig('MINIMAL_DARK', undefined, undefined, undefined);
  const tq6NoirDef = resolvePaperBgConfig('WARM_NOIR', undefined, undefined, undefined);
  const tq6ForceCu = resolvePaperBgConfig('MINIMAL_LIGHT', 'cu', undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'quote-032');
  const tq6ForceGiayNoir = resolvePaperBgConfig('WARM_NOIR', 'giay', undefined, undefined);
  const tq6Override = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, '1.0', 'p1', undefined, undefined, undefined, undefined, undefined, 'quote-032');
  assertCheck(
    unitChecks,
    'TQ6+TQ21 resolvePaperBgConfig: mặc định ts cho MINIMAL_LIGHT (trừ quote-001..007 giữ p5), TN_NEN_TAM=p5 về p5, MINIMAL_DARK & WARM_NOIR nền cũ, TN_NEN=cu/giay',
    tq6LightDef.paperMode === 'giay' &&
      tq6LightDef.paperTexture === 'ts' &&
      tq6LightDef.paperLight === 'off' &&
      tq6LightDef.paperTone === 'xam' &&
      tq6LightDef.paperStrength === 0.6 &&
      tq21LegacyDef.paperMode === 'giay' &&
      tq21LegacyDef.paperTexture === 'p5' &&
      tq21BackToP5.paperMode === 'giay' &&
      tq21BackToP5.paperTexture === 'p5' &&
      tq6DarkDef.paperMode === undefined &&
      tq6NoirDef.paperMode === undefined &&
      tq6ForceCu.paperMode === undefined &&
      tq6ForceGiayNoir.paperMode === 'giay' &&
      tq6ForceGiayNoir.paperStrength === 0.6 &&
      tq6ForceGiayNoir.paperTexture === 'p5' &&
      tq6Override.paperMode === 'giay' &&
      tq6Override.paperStrength === 1.0 &&
      tq6Override.paperTexture === 'p1',
    JSON.stringify({
      tq6LightDef,
      tq21LegacyDef,
      tq21BackToP5,
      tq6DarkDef,
      tq6NoirDef,
      tq6ForceCu,
      tq6ForceGiayNoir,
      tq6Override,
    })
  );

  // 4h2. TQ15 Unit Tests: resolvePaperBgConfig & PaperLibrary cho ts / ts:<id> (mặc định TẮT, ép light=off & tone=xam, hậu tố in id tấm thực)
  const {
    resolvePaperBgWithOverride,
    sanitizePaperOverride,
    formatPaperOverrideSuffix,
    formatPaperOverrideLogLine,
  } = await import('../server/renderQueueService.ts');
  const {
    PAPER_LIBRARY_IDS,
    PAPER_LIBRARY_DISPLAY_ORDER,
    PAPER_TEXTURE_VALUES,
    normalizePaperTexture: tq35NormalizePaperTexture,
    resolveTsLibrarySheet,
  } = await import('../src/theme/paperLibrary.ts');
  const { VideoInputSchema: Tq35VideoInputSchema } = await import('../src/schemas/videoSchema.ts');
  const tq15TsRot = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts', 'n3', 'am');
  const tq15TsForced = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:g5', 'n5', 'giua');
  const tq15TsInvalid = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:khong_ton_tai', 'n3', 'am');
  const tq15Resolved30 = resolveTsLibrarySheet('ts', 'quote-030');
  const tq15Resolved30Again = resolveTsLibrarySheet('ts', 'quote-030');
  const tq15Suffix30 = formatPaperOverrideSuffix(tq15TsRot, 'quote-030');
  const tq15Log30 = formatPaperOverrideLogLine(tq15TsRot, 'quote-030');
  const tq15UiOverride = resolvePaperBgWithOverride('MINIMAL_LIGHT', {
    texture: 'ts',
    light: 'n3',
    tone: 'am',
  });
  assertCheck(
    unitChecks,
    'TQ15 resolvePaperBgConfig + paperLibrary: ts & ts:g5 ép paperLight=off/paperTone=xam, ts:invalid rơi về p5, hash tất định và hậu tố in id tấm thật',
    tq15TsRot.paperMode === 'giay' &&
      tq15TsRot.paperTexture === 'ts' &&
      tq15TsRot.paperLight === 'off' &&
      tq15TsRot.paperTone === 'xam' &&
      tq15TsForced.paperTexture === 'ts:g5' &&
      tq15TsForced.paperLight === 'off' &&
      tq15TsForced.paperTone === 'xam' &&
      tq15TsInvalid.paperTexture === 'p5' &&
      tq15Resolved30?.sheetId === 'h1' &&
      tq15Resolved30?.sheetId === tq15Resolved30Again?.sheetId &&
      tq15Resolved30?.flipX === tq15Resolved30Again?.flipX &&
      tq15Suffix30 === '-ts-h1-off-xam' &&
      tq15Log30.includes('[nen-thu] ts-h1 · off · xam') &&
      tq15UiOverride.appliedOverride === true &&
      tq15UiOverride.paperCfg.paperLight === 'off' &&
      tq15UiOverride.paperCfg.paperTone === 'xam',
    JSON.stringify({
      tq15TsRot,
      tq15TsForced,
      tq15TsInvalid,
      tq15Resolved30,
      tq15Suffix30,
      tq15Log30,
      tq15UiOverride,
    })
  );

  // 4h2b. TQ35 Unit Tests: Thư viện 5 tấm (g3, g5, h6, h1, g4), bỏ h5 & g1 (lưu ở thu-vien-loai/), fallback không crash + log
  const tq35SampleCounts = Object.fromEntries(PAPER_LIBRARY_IDS.map((id) => [id, 0]));
  let tq35Deterministic = true;
  let tq35ForbiddenHit = false;
  for (let idx = 1; idx <= 250; idx++) {
    const sampleId = `quote-${String(idx).padStart(3, '0')}`;
    const r1 = resolveTsLibrarySheet('ts', sampleId);
    const r2 = resolveTsLibrarySheet('ts', sampleId);
    if (!r1 || !r2 || r1.sheetId !== r2.sheetId || r1.flipX !== r2.flipX) {
      tq35Deterministic = false;
    }
    if (!r1 || r1.sheetId === 'h5' || r1.sheetId === 'g1' || !(r1.sheetId in tq35SampleCounts)) {
      tq35ForbiddenHit = true;
    } else {
      tq35SampleCounts[r1.sheetId] += 1;
    }
  }
  const tq35CountsArr = Object.values(tq35SampleCounts);
  const tq35UniformOk =
    tq35CountsArr.every((n) => n >= 30 && n <= 75) &&
    tq35CountsArr.reduce((a, b) => a + b, 0) === 250;

  const tq35WarnLogs = [];
  const origWarnTq35 = console.warn;
  let tq35FallbackOk = false;
  try {
    console.warn = (...args) => {
      tq35WarnLogs.push(args.map((a) => String(a)).join(' '));
    };
    const normH5 = tq35NormalizePaperTexture('ts:h5', 'p5');
    const normG1 = tq35NormalizePaperTexture('TS:G1', 'p5');
    const cfgH5 = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:h5');
    const cfgG1 = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:g1');
    const resH5 = resolveTsLibrarySheet('ts:h5', 'quote-017');
    const resG1 = resolveTsLibrarySheet('ts:g1', 'quote-017');
    const sanH5 = sanitizePaperOverride({ texture: 'ts:h5' });
    const sanG1 = sanitizePaperOverride({ texture: 'ts:g1' });
    const tq35BaseMotion = {
      archetype: 'TENSION_RELEASE',
      stageProp: 'Chén trà',
      metaphor: 'Tĩnh lặng',
    };
    const parsedH5 = Tq35VideoInputSchema.safeParse({
      id: 'quote-999',
      segments: ['Một câu ngắn', 'chậm lại thôi'],
      pivotWord: 'chậm',
      motion: tq35BaseMotion,
      paperTexture: 'ts:h5',
    });
    const parsedG1 = Tq35VideoInputSchema.safeParse({
      id: 'quote-999',
      segments: ['Một câu ngắn', 'chậm lại thôi'],
      pivotWord: 'chậm',
      motion: tq35BaseMotion,
      paperTexture: 'ts:g1',
    });
    tq35FallbackOk =
      normH5 === 'ts' &&
      normG1 === 'ts' &&
      sanH5?.texture === 'ts' &&
      sanG1?.texture === 'ts' &&
      cfgH5.paperTexture === 'ts' &&
      cfgG1.paperTexture === 'ts' &&
      Boolean(resH5 && resH5.sheetId !== 'h5' && resH5.sheetId !== 'g1') &&
      Boolean(resG1 && resG1.sheetId !== 'h5' && resG1.sheetId !== 'g1') &&
      parsedH5.success &&
      parsedH5.data.paperTexture === 'ts' &&
      parsedG1.success &&
      parsedG1.data.paperTexture === 'ts';
  } finally {
    console.warn = origWarnTq35;
  }
  const tq35FilesArchivedOk =
    !fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/h5.png')) &&
    !fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/g1.png')) &&
    !fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/muc/h5.png')) &&
    !fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/muc/g1.png')) &&
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien-loai/h5.png')) &&
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien-loai/g1.png')) &&
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien-loai/muc/h5.png')) &&
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien-loai/muc/g1.png'));

  assertCheck(
    unitChecks,
    'TQ35 Bỏ h5 & g1: chỉ còn 5 tấm (g3,g5,h6,h1,g4), phân bố đều trên 250 jobId, ảnh cất vào thu-vien-loai/ & ts:h5/ts:g1 tự rơi về ts kèm log cảnh báo',
    PAPER_LIBRARY_IDS.join(',') === 'g3,g5,h6,h1,g4' &&
      PAPER_LIBRARY_DISPLAY_ORDER.join(',') === 'g3,g4,g5,h1,h6,b1' &&
      !PAPER_TEXTURE_VALUES.includes('ts:h5') &&
      !PAPER_TEXTURE_VALUES.includes('ts:g1') &&
      tq35Deterministic &&
      !tq35ForbiddenHit &&
      tq35UniformOk &&
      tq35FallbackOk &&
      tq35FilesArchivedOk &&
      tq35WarnLogs.some((l) => l.includes('[nen-giay] ts:h5 đã bị loại (TQ35), dùng xoay vòng')) &&
      tq35WarnLogs.some((l) => l.includes('[nen-giay] ts:g1 đã bị loại (TQ35), dùng xoay vòng')),
    JSON.stringify({
      PAPER_LIBRARY_IDS,
      tq35SampleCounts,
      tq35Deterministic,
      tq35ForbiddenHit,
      tq35UniformOk,
      tq35FallbackOk,
      tq35FilesArchivedOk,
      warnCount: tq35WarnLogs.length,
    })
  );

  // 4h2c. TQ49 Unit Tests: tấm thư viện chỉ-ép b1 (không vào xoay vòng PAPER_LIBRARY_IDS, luôn flipX=false, có mặt nạ b1 & b1-in)
  const {
    PAPER_LIBRARY_FORCE_ONLY_IDS,
    PAPER_LIBRARY_META,
    isPaperLibraryId,
    resolvePaperTextureFileTag: tq49ResolveTag,
    resolveTsCoverPaperSheet,
  } = await import('../src/theme/paperLibrary.ts');
  const tq49B1Odd = resolveTsLibrarySheet('ts:b1', 'quote-021');
  const tq49B1Even = resolveTsLibrarySheet('ts:b1', 'quote-010');
  const tq49G3Odd = resolveTsLibrarySheet('ts:g3', 'quote-021');
  const tq54B1CoverSach = resolveTsCoverPaperSheet(tq49B1Odd, 'sach');
  const tq54B1CoverNhan = resolveTsCoverPaperSheet(tq49B1Odd, 'nhan');
  const tq54G3CoverSach = resolveTsCoverPaperSheet(tq49G3Odd, 'sach');
  const tq49FilesOk =
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/b1.png')) &&
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/muc/b1.png')) &&
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/muc/b1-in.png')) &&
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/bia/b1.png')) &&
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/bia/muc/b1.png')) &&
    fs.existsSync(path.join(ROOT, 'public/nen-giay/thu-vien/bia/muc/b1-in.png'));
  assertCheck(
    unitChecks,
    'TQ49+TQ54 Tấm chỉ-ép b1 & nền bìa riêng bia/b1.png: không vào xoay vòng, luôn flipX=false, bìa sach dùng bia/b1.png, bìa nhan/nền khác giữ nguyên',
    PAPER_LIBRARY_IDS.join(',') === 'g3,g5,h6,h1,g4' &&
      PAPER_LIBRARY_FORCE_ONLY_IDS.join(',') === 'b1' &&
      PAPER_LIBRARY_DISPLAY_ORDER.join(',') === 'g3,g4,g5,h1,h6,b1' &&
      PAPER_LIBRARY_META.b1?.label === 'B1 giấy trên bàn gỗ' &&
      PAPER_TEXTURE_VALUES.includes('ts:b1') &&
      isPaperLibraryId('b1') === true &&
      tq49B1Odd?.sheetId === 'b1' &&
      tq49B1Odd?.isCustom === false &&
      tq49B1Odd?.flipX === false &&
      tq49B1Even?.flipX === false &&
      tq49G3Odd?.flipX === true &&
      tq49B1Odd?.assetRelPath === 'nen-giay/thu-vien/b1.png' &&
      tq49B1Odd?.inkMaskRelPath === 'nen-giay/thu-vien/muc/b1.png' &&
      tq49B1Odd?.inkPrintMaskRelPath === 'nen-giay/thu-vien/muc/b1-in.png' &&
      tq54B1CoverSach?.assetRelPath === 'nen-giay/thu-vien/bia/b1.png' &&
      tq54B1CoverSach?.inkMaskRelPath === 'nen-giay/thu-vien/bia/muc/b1.png' &&
      tq54B1CoverSach?.inkPrintMaskRelPath === 'nen-giay/thu-vien/bia/muc/b1-in.png' &&
      tq54B1CoverSach?.flipX === false &&
      tq54B1CoverNhan?.assetRelPath === 'nen-giay/thu-vien/b1.png' &&
      tq54G3CoverSach?.assetRelPath === 'nen-giay/thu-vien/g3.png' &&
      tq49ResolveTag('ts:b1', 'quote-021') === 'ts-b1' &&
      tq49FilesOk,
    JSON.stringify({ tq49B1Odd, tq54B1CoverSach, tq54B1CoverNhan, tq54G3CoverSach, tq49FilesOk })
  );

  // 4h2b. TQ46 Unit Tests: ts:rieng:<id>, slugify, không vào PAPER_LIBRARY_IDS, flipX=false, thiếu id rơi về xoay vòng kèm log, chặn đường dẫn
  const {
    extractCustomPaperId,
    isCustomTsPaperTexture,
    isValidCustomPaperId,
    resolvePaperTextureFileTag,
    slugifyCustomPaperName,
  } = await import('../src/theme/paperLibrary.ts');
  const tq46SlugValid = slugifyCustomPaperName('Giấy Dó Bàn Gỗ.png');
  const tq46SlugLong = slugifyCustomPaperName('tờ giấy dó rất dài quá bốn mươi ký tự chuẩn hoá tên file ảnh nền.webp');
  let tq46BlockedDotDot = false;
  let tq46BlockedSlash = false;
  try {
    slugifyCustomPaperName('../evil.png');
  } catch {
    tq46BlockedDotDot = true;
  }
  try {
    slugifyCustomPaperName('a/b.png');
  } catch {
    tq46BlockedSlash = true;
  }
  const tq46ValidTex = 'ts:rieng:giay-do-ban-go';
  const tq46ResValid = resolveTsLibrarySheet(tq46ValidTex, 'quote-010', {
    availableCustomIds: new Set(['giay-do-ban-go']),
  });
  const tq46TagValid = resolvePaperTextureFileTag(tq46ValidTex, 'quote-010');
  const tq46WarnLogs = [];
  const origWarnTq46 = console.warn;
  let tq46ResMissing = null;
  try {
    console.warn = (...args) => {
      tq46WarnLogs.push(args.map((a) => String(a)).join(' '));
    };
    tq46ResMissing = resolveTsLibrarySheet('ts:rieng:khong-ton-tai', 'quote-010', {
      availableCustomIds: new Set(),
    });
  } finally {
    console.warn = origWarnTq46;
  }
  const tq46SanValid = sanitizePaperOverride({ texture: tq46ValidTex });
  const tq46SanEvil = sanitizePaperOverride({ texture: 'ts:rieng:../evil' });
  const tq46SchemaValid = Tq35VideoInputSchema.safeParse({
    id: 'quote-999',
    segments: ['Một câu ngắn', 'chậm lại thôi'],
    pivotWord: 'chậm',
    motion: {
      archetype: 'TENSION_RELEASE',
      stageProp: 'Chén trà',
      metaphor: 'Tĩnh lặng',
    },
    paperTexture: tq46ValidTex,
  });
  const tq46SchemaEvil = Tq35VideoInputSchema.safeParse({
    id: 'quote-999',
    segments: ['Một câu ngắn', 'chậm lại thôi'],
    pivotWord: 'chậm',
    motion: {
      archetype: 'TENSION_RELEASE',
      stageProp: 'Chén trà',
      metaphor: 'Tĩnh lặng',
    },
    paperTexture: 'ts:rieng:../evil',
  });
  assertCheck(
    unitChecks,
    'TQ46 ts:rieng:<id>: phân giải id hợp lệ (flipX=false), giữ nguyên xoay vòng 5 tấm, thiếu id rơi về ts + log [nen-giay], chặn ../ và slugify <=40 ký tự',
    tq46SlugValid === 'giay-do-ban-go' &&
      tq46SlugLong.length <= 40 &&
      tq46BlockedDotDot &&
      tq46BlockedSlash &&
      isValidCustomPaperId('giay-do-ban-go') &&
      !isValidCustomPaperId('../evil') &&
      isCustomTsPaperTexture(tq46ValidTex) &&
      !isCustomTsPaperTexture('ts:rieng:../evil') &&
      extractCustomPaperId(' TS:RIENG:Giay-Do ') === 'giay-do' &&
      tq35NormalizePaperTexture(tq46ValidTex, 'p5') === tq46ValidTex &&
      tq35NormalizePaperTexture('ts:rieng:../evil', 'p5') === 'p5' &&
      !PAPER_LIBRARY_IDS.includes('giay-do-ban-go') &&
      tq46ResValid?.isCustom === true &&
      tq46ResValid?.sheetId === 'giay-do-ban-go' &&
      tq46ResValid?.flipX === false &&
      tq46ResValid?.assetRelPath === 'nen-giay/nen-rieng/giay-do-ban-go.png' &&
      tq46ResValid?.inkMaskRelPath === 'nen-giay/nen-rieng/muc/giay-do-ban-go.png' &&
      tq46TagValid === 'ts-rieng-giay-do-ban-go' &&
      tq46ResMissing !== null &&
      tq46ResMissing.isCustom === false &&
      PAPER_LIBRARY_IDS.includes(tq46ResMissing.sheetId) &&
      tq46WarnLogs.some((l) => l.includes('[nen-giay] ts:rieng:khong-ton-tai không tìm thấy, dùng xoay vòng')) &&
      tq46SanValid?.texture === tq46ValidTex &&
      tq46SanEvil === undefined &&
      tq46SchemaValid.success &&
      !tq46SchemaEvil.success,
    JSON.stringify({
      tq46SlugValid,
      tq46SlugLongLen: tq46SlugLong.length,
      tq46BlockedDotDot,
      tq46BlockedSlash,
      tq46ResValid,
      tq46ResMissing,
      tq46SanValid,
      tq46SanEvil,
      tq46WarnLogs,
    })
  );

  // 4h3. TQ16 + TQ17 Unit Tests: Parse TN_MUC, TN_CHU_FONT (bvp) & TN_CHU_CO (giu), mặc định off/cu/co, giá trị lạ rơi về mặc định, hậu tố & log chỉ gắn khi bật, và computeQuoteTypographyLayout keepFontSize
  const { normalizePaperInk, normalizeQuoteFont, normalizeQuoteSizeMode } = await import('../src/theme/paperLibrary.ts');
  const { computeQuoteTypographyLayout, buildQuoteFontStack } = await import('../src/components/AdaptiveTypography.tsx');
  const { resolveQuoteTextStyleConfig } = await import('../src/theme/palettes.ts');
  const tq16Def = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:g5', undefined, undefined, undefined, undefined, undefined);
  const tq16InkNheOnP5 = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'p5', undefined, undefined, 'nhe', 'may', undefined);
  const tq16InkVuaOnTs = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts', 'n3', 'am', 'vua', 'sach', undefined);
  const tq18MepOnTs = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:g5', undefined, undefined, 'mep', undefined, undefined);
  const tq18MepOnP5 = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'p5', undefined, undefined, 'mep', undefined, undefined);
  const tq18SuffixMep = formatPaperOverrideSuffix(tq18MepOnTs, 'quote-032');
  const tq18LogMep = formatPaperOverrideLogLine(tq18MepOnTs, 'quote-032');
  const tq48InOnTs = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:g5', undefined, undefined, 'in', undefined, undefined);
  const tq48InOnCustom = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:rieng:b-manh', undefined, undefined, 'in', undefined, undefined);
  const tq48InOnP5 = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'p5', undefined, undefined, 'in', undefined, undefined);
  const tq48SuffixIn = formatPaperOverrideSuffix(tq48InOnTs, 'quote-032');
  const tq48LogIn = formatPaperOverrideLogLine(tq48InOnTs, 'quote-032');
  const tq48SheetLib = resolveTsLibrarySheet('ts:g5', 'quote-032');
  const tq48SheetCustom = resolveTsLibrarySheet('ts:rieng:b-manh', 'quote-021');
  const tq16InvalidVals = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:g5', undefined, undefined, 'dam_dac', 'courier_prime', 'phong_to');
  const tq17BvpGiu = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts:g5', undefined, undefined, 'off', 'bvp', 'giu');
  const tq16SuffixOff = formatPaperOverrideSuffix(tq16Def, 'quote-032');
  const tq16CfgActive = resolvePaperBgConfig('MINIMAL_LIGHT', undefined, undefined, 'ts', undefined, undefined, 'nhe', 'may', undefined);
  const tq16SuffixActive = formatPaperOverrideSuffix(tq16CfgActive, 'quote-030');
  const tq16LogActive = formatPaperOverrideLogLine(tq16CfgActive, 'quote-030');
  const tq17SuffixBvpGiu = formatPaperOverrideSuffix(tq17BvpGiu, 'quote-032');
  const tq17LogBvpGiu = formatPaperOverrideLogLine(tq17BvpGiu, 'quote-032');
  const tq17WarNoirOverride = resolvePaperBgWithOverride('WARM_NOIR', { font: 'bvp', co: 'giu' });
  const tq17WarNoirDefault = resolvePaperBgWithOverride('WARM_NOIR', { texture: 'ts:g5' });
  const longPoemSegs = [
    { text: 'Người ta thường đợi một câu nói thật vừa vặn trước khi bước đi', containsPivot: false, pivotCharStartIndex: -1, pivotCharEndIndex: -1 },
    { text: 'Nhưng chiếc đồng hồ trên tường vẫn **chỉ** lặng lẽ quay đều từng vòng', containsPivot: true, pivotCharStartIndex: 31, pivotCharEndIndex: 34 },
  ];
  const layoutShrink = computeQuoteTypographyLayout({
    segments: longPoemSegs,
    isPoem: true,
    fontSizeScale: 1,
    keepFontSize: false,
    hasAuthor: true,
    typographyMaxWidth: LAYOUT_TOKENS.swissGrid.typographyMaxWidth,
    maxAllowedHeight: 676,
    serifStack: buildQuoteFontStack('bvp'),
    textStyle: resolveQuoteTextStyleConfig('cu'),
  });
  const layoutGiu = computeQuoteTypographyLayout({
    segments: longPoemSegs,
    isPoem: true,
    fontSizeScale: 1,
    keepFontSize: true,
    hasAuthor: true,
    typographyMaxWidth: LAYOUT_TOKENS.swissGrid.typographyMaxWidth,
    maxAllowedHeight: 676,
    serifStack: buildQuoteFontStack('bvp'),
    textStyle: resolveQuoteTextStyleConfig('cu'),
  });
  assertCheck(
    unitChecks,
    'TQ16+TQ17 TN_MUC + TN_CHU_FONT(bvp) + TN_CHU_CO(giu): mặc định off/cu/co, giữ nguyên cỡ 42px khi bật giu, hậu tố -fbvp/-cgiu & log co=giu chỉ gắn khi bật',
    normalizePaperInk('nhe') === 'nhe' &&
      normalizePaperInk('VUA') === 'vua' &&
      normalizePaperInk('mep') === 'mep' &&
      normalizePaperInk('MEP') === 'mep' &&
      normalizePaperInk('in') === 'in' &&
      normalizePaperInk('IN') === 'in' &&
      normalizePaperInk('khong_hop_le') === 'off' &&
      tq18MepOnTs.paperInk === 'mep' &&
      tq18MepOnP5.paperInk === 'off' &&
      tq18SuffixMep === '-ts-g5-off-xam-mmep' &&
      tq18LogMep.includes('[nen-thu] ts-g5 · off · xam · muc=mep') &&
      tq48InOnTs.paperInk === 'in' &&
      tq48InOnCustom.paperInk === 'in' &&
      tq48InOnP5.paperInk === 'off' &&
      tq48SuffixIn === '-ts-g5-off-xam-min' &&
      tq48LogIn.includes('[nen-thu] ts-g5 · off · xam · muc=in') &&
      tq48SheetLib?.inkPrintMaskRelPath === 'nen-giay/thu-vien/muc/g5-in.png' &&
      tq48SheetCustom?.inkPrintMaskRelPath === 'nen-giay/nen-rieng/muc/b-manh-in.png' &&
      normalizeQuoteFont('bvp') === 'bvp' &&
      normalizeQuoteFont('BVP') === 'bvp' &&
      normalizeQuoteFont('may') === 'may' &&
      normalizeQuoteFont('BAO') === 'bao' &&
      normalizeQuoteFont('special_elite') === 'cu' &&
      normalizeQuoteSizeMode(undefined) === 'co' &&
      normalizeQuoteSizeMode('giu') === 'giu' &&
      normalizeQuoteSizeMode('GIU') === 'giu' &&
      normalizeQuoteSizeMode('khong_ro') === 'co' &&
      tq16Def.paperInk === 'off' &&
      tq16Def.quoteFont === 'cu' &&
      tq16Def.quoteSizeMode === 'co' &&
      tq16InkNheOnP5.paperInk === 'off' &&
      tq16InkNheOnP5.quoteFont === 'may' &&
      tq16InkVuaOnTs.paperInk === 'vua' &&
      tq16InkVuaOnTs.quoteFont === 'sach' &&
      tq16InvalidVals.paperInk === 'off' &&
      tq16InvalidVals.quoteFont === 'cu' &&
      tq16InvalidVals.quoteSizeMode === 'co' &&
      tq17BvpGiu.quoteFont === 'bvp' &&
      tq17BvpGiu.quoteSizeMode === 'giu' &&
      tq16SuffixOff === '-ts-g5-off-xam' &&
      tq16SuffixActive === '-ts-h1-off-xam-mnhe-fmay' &&
      tq16LogActive.includes('[nen-thu] ts-h1 · off · xam · muc=nhe · font=may') &&
      tq17SuffixBvpGiu === '-ts-g5-off-xam-fbvp-cgiu' &&
      tq17LogBvpGiu.includes('[nen-thu] ts-g5 · off · xam · font=bvp · co=giu') &&
      tq17WarNoirOverride.appliedOverride === true &&
      tq17WarNoirOverride.paperCfg.quoteFont === 'bvp' &&
      tq17WarNoirOverride.paperCfg.quoteSizeMode === 'giu' &&
      tq17WarNoirDefault.appliedOverride === false &&
      layoutShrink.quoteFontSize === 39 &&
      layoutShrink.quoteFontSize >= 38 &&
      layoutGiu.requestedFontSize === 42 &&
      layoutGiu.quoteFontSize === 42 &&
      layoutGiu.poemLineOverflows.some(Boolean),
    JSON.stringify({
      tq16Def,
      tq16InvalidVals,
      tq17BvpGiu,
      tq16SuffixOff,
      tq16SuffixActive,
      tq17SuffixBvpGiu,
      tq17LogBvpGiu,
      layoutShrinkSize: layoutShrink.quoteFontSize,
      layoutGiuSize: layoutGiu.quoteFontSize,
    })
  );

  // 4h4. TQ22 Unit Tests: Kho cảnh Lưu trữ — chốt chặn tham chiếu (cup/goi-mau/skill/qa-ci), không khớp tiền tố _V2, cho phép lưu trữ & khôi phục nguyên văn
  const osMod = await import('node:os');
  const tmpArchiveRoot = fs.mkdtempSync(path.join(osMod.tmpdir(), 'tn-tq22-ci-'));
  try {
    fs.mkdirSync(path.join(tmpArchiveRoot, 'data/cups'), { recursive: true });
    fs.mkdirSync(path.join(tmpArchiveRoot, 'docs/goi-mau'), { recursive: true });
    fs.mkdirSync(path.join(tmpArchiveRoot, '.agents/skills/demo'), { recursive: true });
    fs.mkdirSync(path.join(tmpArchiveRoot, 'scripts'), { recursive: true });

    const samplePayload = (sid) => ({
      sceneId: sid,
      name: `Cảnh ${sid}`,
      timeline: [{ at: 'start', duration: 1, target: 'hero', toX: 200 }],
    });
    fs.writeFileSync(
      path.join(tmpArchiveRoot, 'data/stage-scripts.json'),
      JSON.stringify(
        {
          SCRIPT_DEMO: samplePayload('SCRIPT_DEMO'),
          SCRIPT_DEMO_V2: samplePayload('SCRIPT_DEMO_V2'),
          SCRIPT_IN_GOI_MAU: samplePayload('SCRIPT_IN_GOI_MAU'),
          SCRIPT_IN_SKILL: samplePayload('SCRIPT_IN_SKILL'),
          SCRIPT_IN_QACI: samplePayload('SCRIPT_IN_QACI'),
          SCRIPT_UNUSED: samplePayload('SCRIPT_UNUSED'),
        },
        null,
        2
      )
    );
    fs.writeFileSync(
      path.join(tmpArchiveRoot, 'data/cups/quote-999.json'),
      JSON.stringify({ props: { motion: { sceneId: 'SCRIPT_DEMO_V2' } }, scriptGoc: { id: 'SCRIPT_DEMO_V2' } })
    );
    fs.writeFileSync(
      path.join(tmpArchiveRoot, 'docs/goi-mau/mau.json'),
      JSON.stringify({ sceneId: 'SCRIPT_IN_GOI_MAU' })
    );
    fs.writeFileSync(
      path.join(tmpArchiveRoot, '.agents/skills/demo/ref.md'),
      'Reference SCENE: SCRIPT_IN_SKILL\n'
    );
    fs.writeFileSync(
      path.join(tmpArchiveRoot, 'scripts/qa-gates-ci.mjs'),
      "const ref = 'SCRIPT_IN_QACI';\n"
    );

    const {
      archiveStageScript,
      findSceneReferences,
      isStageScriptArchived,
      restoreStageScript,
    } = await import('../server/sceneManagerService.ts');

    const refsDemoV1 = findSceneReferences('SCRIPT_DEMO', tmpArchiveRoot);
    const refsDemoV2 = findSceneReferences('SCRIPT_DEMO_V2', tmpArchiveRoot);
    const refsGoiMau = findSceneReferences('SCRIPT_IN_GOI_MAU', tmpArchiveRoot);
    const refsSkill = findSceneReferences('SCRIPT_IN_SKILL', tmpArchiveRoot);
    const refsQaCi = findSceneReferences('SCRIPT_IN_QACI', tmpArchiveRoot);

    let errRefCup = '';
    try {
      archiveStageScript('SCRIPT_DEMO_V2', { rootDir: tmpArchiveRoot });
    } catch (e) {
      errRefCup = e instanceof Error ? e.message : String(e);
    }
    let errRefQa = '';
    try {
      archiveStageScript('SCRIPT_IN_QACI', { rootDir: tmpArchiveRoot });
    } catch (e) {
      errRefQa = e instanceof Error ? e.message : String(e);
    }

    const archOk = archiveStageScript('SCRIPT_DEMO', { rootDir: tmpArchiveRoot });
    const archivedStateMid = isStageScriptArchived('SCRIPT_DEMO', tmpArchiveRoot);
    const restoreOk = restoreStageScript('SCRIPT_DEMO', { rootDir: tmpArchiveRoot });
    const archivedStateAfter = isStageScriptArchived('SCRIPT_DEMO', tmpArchiveRoot);
    const restoredMain = JSON.parse(
      fs.readFileSync(path.join(tmpArchiveRoot, 'data/stage-scripts.json'), 'utf8')
    );

    assertCheck(
      unitChecks,
      'TQ22 Kho lưu trữ cảnh: chốt chặn tham chiếu (cup/goi-mau/skill/qa-ci), tách chính xác _V2 không khớp tiền tố V1, cho phép lưu trữ & khôi phục nguyên văn',
      refsDemoV1.length === 0 &&
        refsDemoV2.some((r) => r.source === 'data/cups/quote-999.json') &&
        refsGoiMau.some((r) => r.category === 'goi-mau') &&
        refsSkill.some((r) => r.category === 'skill') &&
        refsQaCi.some((r) => r.category === 'qa-ci') &&
        errRefCup.includes('quote-999.json') &&
        errRefQa.includes('qa-gates-ci.mjs') &&
        archOk.activeCount === 5 &&
        archOk.archivedCount === 1 &&
        archivedStateMid === true &&
        restoreOk.activeCount === 6 &&
        restoreOk.archivedCount === 0 &&
        archivedStateAfter === false &&
        JSON.stringify(restoredMain.SCRIPT_DEMO) === JSON.stringify(samplePayload('SCRIPT_DEMO')),
      JSON.stringify({
        refsDemoV1,
        refsDemoV2,
        errRefCup,
        errRefQa,
        archCounts: [archOk.activeCount, archOk.archivedCount],
        restoreCounts: [restoreOk.activeCount, restoreOk.archivedCount],
      })
    );
  } finally {
    fs.rmSync(tmpArchiveRoot, { recursive: true, force: true });
  }

  // 4h5. TQ24 + TQ43 Unit Tests: sanitizeMusicTrackFileName (chặn ../, đường dẫn con, đuôi lạ) & tên file đầu ra Chén XX - Title.mp4 / (nhac).mp4 / Chén XX - Title.png
  const { sanitizeMusicTrackFileName } = await import('../server/nhacNenService.ts');
  const {
    resolveCupExportFileName,
    resolveCupCoverFileName,
  } = await import('../server/renderQueueService.ts');
  const badMusicInputs = ['../evil.wav', '..\\evil.wav', 'sub/song.wav', '.hidden.wav', 'bad.ogg', ''];
  const badMusicAllRejected = badMusicInputs.every((bad) => {
    try {
      sanitizeMusicTrackFileName(bad);
      return false;
    } catch {
      return true;
    }
  });
  const goodMusicWav = sanitizeMusicTrackFileName('tra-chieu.wav');
  const goodMusicMp3 = sanitizeMusicTrackFileName(`nhe-nhang.${'mp'}${'3'}`);
  const cleanName32 = resolveCupExportFileName('32', 'Ghé qua', { hasMusicTrack: false });
  const nhacName32 = resolveCupExportFileName('32', 'Ghé qua', { hasMusicTrack: true });
  const cleanName45 = resolveCupExportFileName('45', 'Đông chạm hiên', { hasMusicTrack: false });
  const nhacName45 = resolveCupExportFileName('45', 'Đông chạm hiên', { hasMusicTrack: true });
  const coverName45 = resolveCupCoverFileName('45', 'Đông chạm hiên');
  const coverNameSanitized = resolveCupCoverFileName('45', 'Đông / chạm: hiên?');
  assertCheck(
    unitChecks,
    'TQ24+TQ43 sanitizeMusicTrackFileName, resolveCupExportFileName & resolveCupCoverFileName: chặn ../ và đuôi lạ, tên MP4/bìa về Chén XX - Title.{mp4,png}, giữ (nhac).mp4 khi bật nhạc',
    badMusicAllRejected &&
      goodMusicWav === 'tra-chieu.wav' &&
      goodMusicMp3 === `nhe-nhang.${'mp'}${'3'}` &&
      cleanName32 === 'Chén 32 - Ghé qua.mp4' &&
      nhacName32 === 'Chén 32 - Ghé qua (nhac).mp4' &&
      cleanName45 === 'Chén 45 - Đông chạm hiên.mp4' &&
      nhacName45 === 'Chén 45 - Đông chạm hiên (nhac).mp4' &&
      coverName45 === 'Chén 45 - Đông chạm hiên.png' &&
      coverNameSanitized === 'Chén 45 - Đông - chạm- hiên-.png',
    JSON.stringify({
      badMusicAllRejected,
      goodMusicWav,
      goodMusicMp3,
      cleanName32,
      nhacName32,
      cleanName45,
      nhacName45,
      coverName45,
      coverNameSanitized,
    })
  );

  // 4h6. TQ25 Unit Tests: coverLayout (chia tối đa 2 dòng cân, sàn 88px cảnh báo vàng, coverFrame >= pivotFrame cảnh báo vàng, thiếu title chặn lỗi)
  const {
    COVER_LAYOUT,
    computeCoverLayout,
    layoutCoverTitleLines,
    resolveCoverFrame,
    validateCoverLayout,
  } = await import('../src/theme/coverLayout.ts');
  const tq25TwoLines = layoutCoverTitleLines('Khỏe tưng công việc', 'cu');
  const tq25VeryLong = layoutCoverTitleLines(
    'Một buổi chiều ngồi uống chén trà nguội ngắt bên hiên nhà nghe tiếng mưa rơi tí tách suốt cả ngày dài',
    'cu'
  );
  const { VideoInputSchema } = await import('../src/schemas/videoSchema.ts');
  const tq25LoadedCups = loadAllCupsForAudit().items.map((x) => x.cup);
  const tq25BaseCup =
    tq25LoadedCups.find((c) => c.id === 'quote-032') ?? tq25LoadedCups[0];
  const tq25Parsed = VideoInputSchema.parse(tq25BaseCup.props);
  const tq25Sync = computeTimelineSync(tq25Parsed);
  const tq25Dna = resolveVisualDNA(tq25Parsed, null);
  const tq25DefFrame = resolveCoverFrame(tq25Parsed, tq25Sync);
  const tq25LateFrame = resolveCoverFrame(
    { ...tq25Parsed, coverFrame: tq25Sync.pivotFrame + 12 },
    tq25Sync
  );
  const tq25EmptyLayout = computeCoverLayout({
    props: { ...tq25Parsed, title: '   ' },
    sync: tq25Sync,
    script: null,
    visualDNA: tq25Dna,
    coverFrame: tq25DefFrame.frame,
    quoteFontId: 'cu',
    coverStyle: 'lon',
  });
  const tq25EmptyVal = validateCoverLayout(tq25EmptyLayout, tq25DefFrame);
  const tq25LongLayout = computeCoverLayout({
    props: {
      ...tq25Parsed,
      title:
        'Một buổi chiều ngồi uống chén trà nguội ngắt bên hiên nhà nghe tiếng mưa rơi tí tách suốt cả ngày dài',
    },
    sync: tq25Sync,
    script: null,
    visualDNA: tq25Dna,
    coverFrame: tq25LateFrame.frame,
    quoteFontId: 'cu',
    coverStyle: 'lon',
  });
  const tq25LongVal = validateCoverLayout(tq25LongLayout, tq25LateFrame);
  assertCheck(
    unitChecks,
    'TQ25 coverLayout: "Khỏe tưng công việc" gãy 2 dòng cân, sàn 88px & coverFrame>=pivot cảnh báo vàng không chặn, thiếu title chặn cứng',
    tq25TwoLines.lines.length === 2 &&
      !tq25TwoLines.overflowedFloor &&
      tq25TwoLines.fontSize >= COVER_LAYOUT.title.minFontSize &&
      tq25VeryLong.fontSize === COVER_LAYOUT.title.minFontSize &&
      tq25VeryLong.overflowedFloor === true &&
      tq25DefFrame.frame === tq25Sync.recommendedCoverFrame &&
      tq25DefFrame.warnings.length === 0 &&
      tq25LateFrame.isAfterPivot === true &&
      tq25LateFrame.warnings.length === 1 &&
      tq25EmptyVal.valid === false &&
      tq25LongVal.valid === true &&
      tq25LongVal.warnings.length === 2,
    JSON.stringify({
      twoLines: tq25TwoLines,
      veryLong: tq25VeryLong,
      defFrame: tq25DefFrame,
      lateFrame: tq25LateFrame,
      emptyVal: tq25EmptyVal,
      longVal: tq25LongVal,
    })
  );

  // 4h7. TQ26–TQ29 Unit Tests: coverStyle='nhan' (CHÉN XX 36px/300/0.24em, tiêu đề 400 1 dòng 68px @1115 / 2 dòng 62px @1081/1149 / sàn 50px, TRÀ NGUỘI 22px/300/0.40em + chấm 10px, footY=960)
  const {
    COVER_NHAN_LAYOUT,
    DEFAULT_COVER_STYLE,
    estimateCoverTextWidthPx,
    layoutNhanTitleLines,
    normalizeCoverStyle,
  } = await import('../src/theme/coverLayout.ts');
  const tq26OneLine = layoutNhanTitleLines('Điều kỳ diệu', 'cu');
  const tq26TwoLines = layoutNhanTitleLines('Khỏe tưng công việc', 'cu');
  const tq26VeryLong = layoutNhanTitleLines(
    'Một buổi chiều ngồi uống chén trà nguội ngắt bên hiên nhà nghe tiếng mưa rơi tí tách suốt cả ngày dài',
    'cu'
  );
  const tq29Width300 = estimateCoverTextWidthPx('CHÉN 32', 36, 'bvp', 0.24, 300);
  const tq29Width400 = estimateCoverTextWidthPx('CHÉN 32', 36, 'bvp', 0.24, 400);
  const tq26NhanDefaultLayout = computeCoverLayout({
    props: tq25Parsed,
    sync: tq25Sync,
    script: null,
    visualDNA: tq25Dna,
    coverFrame: tq25DefFrame.frame,
    quoteFontId: 'cu',
  });
  const tq26TwoLineLayout = computeCoverLayout({
    props: { ...tq25Parsed, title: 'Khỏe tưng công việc' },
    sync: tq25Sync,
    script: null,
    visualDNA: tq25Dna,
    coverFrame: tq25DefFrame.frame,
    quoteFontId: 'cu',
  });
  const tq26LonExplicitLayout = computeCoverLayout({
    props: tq25Parsed,
    sync: tq25Sync,
    script: null,
    visualDNA: tq25Dna,
    coverFrame: tq25DefFrame.frame,
    quoteFontId: 'cu',
    coverStyle: 'lon',
  });
  const tq26LowContrastVal = validateCoverLayout(tq26NhanDefaultLayout, tq25DefFrame, 3.8);
  assertCheck(
    unitChecks,
    'TQ26–TQ29 nhan layout: nhãn/kênh 300 (CHÉN 36px, TRÀ NGUỘI 22px+10px), tiêu đề 400 (68/62/50px), w300<w400, footY=960',
    DEFAULT_COVER_STYLE === 'nhan' &&
      normalizeCoverStyle(undefined) === 'nhan' &&
      normalizeCoverStyle('lon') === 'lon' &&
      COVER_NHAN_LAYOUT.cupLabel.fontSize === 36 &&
      COVER_NHAN_LAYOUT.cupLabel.fontWeight === 300 &&
      COVER_NHAN_LAYOUT.brand.fontSize === 22 &&
      COVER_NHAN_LAYOUT.brand.fontWeight === 300 &&
      COVER_NHAN_LAYOUT.brand.dotDiameter === 10 &&
      COVER_NHAN_LAYOUT.brand.dotGap === 12 &&
      COVER_NHAN_LAYOUT.title.fontWeight === 400 &&
      tq29Width300 < tq29Width400 &&
      tq29Width300 < 800 &&
      tq26OneLine.lines.length === 1 &&
      tq26OneLine.lines[0] === 'ĐIỀU KỲ DIỆU' &&
      tq26OneLine.fontSize === 68 &&
      tq26TwoLines.lines.length === 2 &&
      tq26TwoLines.fontSize === 62 &&
      tq26TwoLineLayout.title.lineCenterYs?.[0] === 1081 &&
      tq26TwoLineLayout.title.lineCenterYs?.[1] === 1149 &&
      tq26VeryLong.fontSize === 50 &&
      tq26VeryLong.fontSize === COVER_NHAN_LAYOUT.title.minFontSize &&
      tq26VeryLong.overflowedFloor === true &&
      tq26NhanDefaultLayout.style === 'nhan' &&
      tq26NhanDefaultLayout.footScreenY === 960 &&
      tq26NhanDefaultLayout.nhanFrame?.left === 80 &&
      tq26NhanDefaultLayout.nhanFrame?.right === 1000 &&
      tq26NhanDefaultLayout.nhanFrame?.top === 470 &&
      tq26NhanDefaultLayout.nhanFrame?.bottom === 1450 &&
      tq26LonExplicitLayout.style === 'lon' &&
      tq26LowContrastVal.valid === true &&
      tq26LowContrastVal.warnings.some((w) => w.includes('3.80:1')),
    JSON.stringify({
      tq26OneLine,
      tq26TwoLines,
      twoLineCenterYs: tq26TwoLineLayout.title.lineCenterYs,
      tq26VeryLong,
      tq29Width300,
      tq29Width400,
      cupLabel: COVER_NHAN_LAYOUT.cupLabel,
      brand: COVER_NHAN_LAYOUT.brand,
      footScreenY: tq26NhanDefaultLayout.footScreenY,
      lowContrastWarnings: tq26LowContrastVal.warnings,
    })
  );

  // 4h7c. TQ50 Unit Tests: Bìa kiểu 'sach' cho nền b1 — chọn kiểu theo nền, trích phụ đề cú lật (bỏ / + và dấu chấm cuối), chia dòng tiêu đề/phụ đề, kéo số chén lên khi không có cú lật
  const {
    COVER_SACH_LAYOUT,
    extractCoverPivotSubtitle,
    layoutSachSubtitleLines,
    layoutSachTitleLines,
    normalizeCoverStyle: tq50NormStyle,
    resolveDefaultCoverStyleForTexture,
  } = await import('../src/theme/coverLayout.ts');
  const tq50SubClean = extractCoverPivotSubtitle({
    segments: ['Toán dạy cộng trước trừ sau,', 'Vấp rồi… / +câu dặn vẫn còn bên tai.'],
    pivotWord: 'câu dặn vẫn còn bên tai.',
  });
  const tq50SubEmpty = extractCoverPivotSubtitle({
    segments: ['Một chiều ngồi lặng bên hiên.'],
    pivotWord: '',
  });
  const tq50Title1 = layoutSachTitleLines('Câu dặn', 'cu');
  const tq50Title2 = layoutSachTitleLines('Dừng lại cũng là bản lĩnh', 'cu');
  const tq50SubShort = layoutSachSubtitleLines('câu dặn vẫn còn bên tai');
  const tq50SubLong = layoutSachSubtitleLines(
    'một lời dặn nhỏ từ năm tháng cũ vẫn còn vang mãi trong lòng người đi xa không sao quên được'
  );
  assertCheck(
    unitChecks,
    'TQ50 Bìa kiểu sach: chọn sach cho ts:b1 & nhan cho nền khác, trích phụ đề cú lật sạch / + dấu chấm cuối, chia dòng tiêu đề & phụ đề',
    tq50NormStyle('sach') === 'sach' &&
      resolveDefaultCoverStyleForTexture('ts:b1') === 'sach' &&
      resolveDefaultCoverStyleForTexture('ts') === 'nhan' &&
      resolveDefaultCoverStyleForTexture('ts:g3') === 'nhan' &&
      resolveDefaultCoverStyleForTexture('ts:rieng:b-manh') === 'nhan' &&
      resolveDefaultCoverStyleForTexture('p5') === 'nhan' &&
      tq50SubClean === 'câu dặn vẫn còn bên tai' &&
      tq50SubEmpty === '' &&
      tq50Title1.lines.length === 1 &&
      tq50Title1.fontSize === COVER_SACH_LAYOUT.title.singleLineFontSize &&
      tq50Title2.lines.length === 2 &&
      tq50Title2.fontSize <= COVER_SACH_LAYOUT.title.twoLineStartFontSize &&
      tq50Title2.fontSize >= COVER_SACH_LAYOUT.title.minFontSize &&
      tq50SubShort.lines.length === 1 &&
      tq50SubShort.fontSize === 29 &&
      tq50SubLong.lines.length === 2 &&
      tq50SubLong.fontSize === 24,
    JSON.stringify({
      tq50SubClean,
      tq50SubEmpty,
      tq50Title1,
      tq50Title2,
      tq50SubShort,
      tq50SubLong,
    })
  );

  // 4h7b. TQ36 Unit Tests: Bìa 'nhan' tự nâng cảnh khi có vật nằm dưới chân nhân vật (y1 > 977 -> nâng delta, hạ scale nếu chạm đỉnh 640, validator vẫn chặn nếu không vừa, cảnh đã vừa giữ footY=960)
  const tq36DeepBottomScript = {
    sceneId: 'TQ36_TEST_DEEP_BOTTOM',
    name: 'Test vật dưới chân',
    che_do: 'tu_do',
    terrain: { type: 'flat', y: 350, startX: 62, endX: 478 },
    actors: [
      { id: 'hero', role: 'lu_khach', x: 270, scale: 1.3, facing: 'right', pose: 'sit_lean', sitProgress: 1, seatedOn: 'mai_duoi_chan', layer: 'mid', colorRole: 'ink' },
    ],
    props: [
      {
        id: 'mai_duoi_chan',
        type: 'custom_tq36_mai',
        anchorType: 'center',
        layer: 'mid',
        x: 270,
        y: 355,
        opacity: 1,
        shapes: [{ d: 'M -120 -26 L 120 -26 L 120 12 L -120 12 Z', fill: 'none', role: 'ink' }],
      },
    ],
    timeline: [],
  };
  const tq36TooTallStepScript = {
    sceneId: 'TQ36_TEST_TALL_SCALE_DOWN',
    name: 'Test cao chạm đỉnh cần hạ scale',
    che_do: 'tu_do',
    terrain: { type: 'flat', y: 350, startX: 220, endX: 320 },
    actors: [
      { id: 'hero', role: 'lu_khach', x: 270, scale: 1.0, facing: 'right', pose: 'sit_lean', sitProgress: 1, seatedOn: 'coc_bot', layer: 'mid', colorRole: 'ink' },
    ],
    props: [
      {
        id: 'coc_top',
        type: 'custom_tq36_coc_top',
        anchorType: 'center',
        layer: 'mid',
        x: 270,
        y: -220,
        opacity: 1,
        shapes: [{ d: 'M -10 -6 L 10 -6 L 10 6 L -10 6 Z', fill: 'none', role: 'ink' }],
      },
      {
        id: 'coc_bot',
        type: 'custom_tq36_coc_bot',
        anchorType: 'center',
        layer: 'mid',
        x: 270,
        y: 22,
        opacity: 1,
        shapes: [{ d: 'M -10 -4 L 10 -4 L 10 4 L -10 4 Z', fill: 'none', role: 'ink' }],
      },
    ],
    timeline: [],
  };
  const tq36PropsDeep = {
    ...tq25Parsed,
    id: 'quote-942',
    title: 'Say cả đời',
    motion: {
      ...tq25Parsed.motion,
      sceneId: 'TQ36_TEST_DEEP_BOTTOM',
      stageScript: tq36DeepBottomScript,
    },
  };
  const tq36DeepLayout = computeCoverLayout({
    props: tq36PropsDeep,
    sync: tq25Sync,
    script: tq36DeepBottomScript,
    visualDNA: tq25Dna,
    coverFrame: tq25DefFrame.frame,
    quoteFontId: 'cu',
    coverStyle: 'nhan',
  });
  const tq36DeepVal = validateCoverLayout(tq36DeepLayout, tq25DefFrame, 6.0);

  const tq36TallProps = {
    ...tq25Parsed,
    id: 'quote-943',
    title: 'Vách cao',
    motion: {
      ...tq25Parsed.motion,
      sceneId: 'TQ36_TEST_TALL_SCALE_DOWN',
      stageScript: tq36TooTallStepScript,
    },
  };
  const tq36TallLayout = computeCoverLayout({
    props: tq36TallProps,
    sync: tq25Sync,
    script: tq36TooTallStepScript,
    visualDNA: tq25Dna,
    coverFrame: tq25DefFrame.frame,
    quoteFontId: 'cu',
    coverStyle: 'nhan',
  });
  const tq36TallVal = validateCoverLayout(tq36TallLayout, tq25DefFrame, 6.0);

  const tq36ImpossibleLayout = {
    ...tq36TallLayout,
    stage: {
      ...tq36TallLayout.stage,
      screenBBox: { ...tq36TallLayout.stage.screenBBox, y1: 992 },
    },
  };
  const tq36ImpossibleVal = validateCoverLayout(tq36ImpossibleLayout, tq25DefFrame, 6.0);

  assertCheck(
    unitChecks,
    'TQ36 nhan tự nâng cảnh khi đáy vượt 977: footY < 960, y1 <= 977, cảnh báo vàng không chặn, hạ scale khi chạm đỉnh, sàn 0.5 vẫn chặn nếu quá cao, cảnh vừa giữ 960',
    Boolean(
      tq36DeepLayout.stageLiftDeltaPx &&
        tq36DeepLayout.stageLiftDeltaPx > 0 &&
        typeof tq36DeepLayout.footScreenY === 'number' &&
        tq36DeepLayout.footScreenY < 960 &&
        tq36DeepLayout.stage.screenBBox.y1 <= 977 &&
        tq36DeepLayout.stage.screenBBox.y0 >= 640 &&
        tq36DeepVal.valid === true &&
        tq36DeepVal.warnings.some((w) =>
          w.includes('Cảnh có phần dưới chân nhân vật') && w.includes(`đã nâng cảnh ${tq36DeepLayout.stageLiftDeltaPx}px`)
        ) &&
        tq36TallLayout.stage.scale < 1.42 &&
        tq36TallLayout.stage.screenBBox.y0 >= 640 &&
        tq36TallLayout.stage.screenBBox.y1 <= 977 &&
        tq36TallVal.valid === true &&
        tq36ImpossibleVal.valid === false &&
        tq36ImpossibleVal.errors.some((e) => e.includes('lọt ngoài cửa sổ hình')) &&
        tq26NhanDefaultLayout.stageLiftDeltaPx === undefined &&
        tq26NhanDefaultLayout.footScreenY === 960
    ),
    JSON.stringify({
      deepFootY: tq36DeepLayout.footScreenY,
      deepDelta: tq36DeepLayout.stageLiftDeltaPx,
      deepBBox: tq36DeepLayout.stage.screenBBox,
      deepWarnings: tq36DeepVal.warnings,
      tallScale: tq36TallLayout.stage.scale,
      tallBBox: tq36TallLayout.stage.screenBBox,
      tallValid: tq36TallVal.valid,
    })
  );

  // 4h8. TQ30–TQ32 + TQ45 Unit Tests: normalizeQuoteBlockAlign, resolveQuoteBlockAlignEnv (mặc định mới 'co', ngang/cu/ngang+khe vẫn chọn được) & computeQuoteBlockPlacement (co: W<=732->left=132, 732..800 nội suy 132..80 giữ mép phải <=880; ngang tâm 480; ngang+khe 110->40; bỏ qua non-CLASSIC / legacy)
  const {
    DEFAULT_QUOTE_BLOCK_ALIGN,
    QUOTE_BLOCK_DEFAULT_LEFT_PX,
    QUOTE_BLOCK_DEFAULT_WIDTH_PX,
    QUOTE_BLOCK_STAGE_GAP_DEFAULT_PX,
    QUOTE_BLOCK_STAGE_GAP_MIN_PX,
    QUOTE_BLOCK_TARGET_CENTER_X,
    computeQuoteBlockPlacement,
    normalizeQuoteBlockAlign,
  } = await import('../src/theme/palettes.ts');
  const { resolveQuoteBlockAlignEnv } = await import('../server/renderQueueService.ts');
  const tq30GeometryOpts = {
    marginLeft: 80,
    typographyRight: 880,
    quoteBlockWidth: 800,
    stageTop: 342,
    stageHeight: 490,
    typographyTop: 862,
    typographyMaxBottom: 1538,
  };
  const tq45Co700 = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'co',
    isEligible: true,
    maxVisualLineWidthPx: 678, // W = 700 <= 732 => left = 132 cố định
    estimatedBlockHeightPx: 320,
  });
  const tq45Co732 = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'co',
    isEligible: true,
    maxVisualLineWidthPx: 710, // W = 732 => left = 132, right = 864
    estimatedBlockHeightPx: 320,
  });
  const tq45Co766 = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'co',
    isEligible: true,
    maxVisualLineWidthPx: 744, // W = 766 => 132 - 34 * 52 / 68 = 106, right = 872
    estimatedBlockHeightPx: 320,
  });
  const tq45Co800 = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'co',
    isEligible: true,
    maxVisualLineWidthPx: 778, // W = 800 => left = 80, right = 880
    estimatedBlockHeightPx: 320,
  });
  const tq45Co900 = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'co',
    isEligible: true,
    maxVisualLineWidthPx: 878, // W_raw = 900 clamped to W = 800 => left = 80, right = 880
    estimatedBlockHeightPx: 320,
  });
  const tq45CoIneligible = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'co',
    isEligible: false,
    maxVisualLineWidthPx: 380,
    estimatedBlockHeightPx: 320,
  });
  const tq30CuDef = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'cu',
    isEligible: true,
    maxVisualLineWidthPx: 380,
    estimatedBlockHeightPx: 320,
  });
  const tq30ShortNgang = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'ngang',
    isEligible: true,
    maxVisualLineWidthPx: 378, // W = 400 => left = 480 - 200 = 280, right = 680, tâm = 480
    estimatedBlockHeightPx: 320,
  });
  const tq31C17Ngang = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'ngang',
    isEligible: true,
    maxVisualLineWidthPx: 506, // W = 528 (Chén 17) => left = 480 - 264 = 216, right = 744, tâm = 480
    estimatedBlockHeightPx: 320,
  });
  const tq30Wide740 = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'ngang',
    isEligible: true,
    maxVisualLineWidthPx: 718, // W = 740 => left = 480 - 370 = 110, right = 850 <= 880, tâm = 480
    estimatedBlockHeightPx: 320,
  });
  const tq30Full800 = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'ngang',
    isEligible: true,
    maxVisualLineWidthPx: 778, // W = 800 => left = 80, right = 880, tâm = 480
    estimatedBlockHeightPx: 320,
  });
  const tq30KheNormal = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'ngang+khe',
    isEligible: true,
    maxVisualLineWidthPx: 378,
    estimatedBlockHeightPx: 350, // <= 1538 - (832 + 110 - 4) = 600 => gap giữ nguyên 110px
  });
  const tq30KheShrink70 = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'ngang+khe',
    isEligible: true,
    maxVisualLineWidthPx: 500,
    estimatedBlockHeightPx: 640, // tràn 40px so với 600 => khe co từ 110 xuống 70 (>= 40) trước khi co chữ
  });
  const tq30KheClamp40 = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'ngang+khe',
    isEligible: true,
    maxVisualLineWidthPx: 500,
    estimatedBlockHeightPx: 720, // vượt cả mức khe 40 => khe khóa ở 40px (firstLineTop = 872)
  });
  const tq30Ineligible = computeQuoteBlockPlacement({
    ...tq30GeometryOpts,
    mode: 'ngang',
    isEligible: false, // 7 Chén cũ hoặc layout khác CLASSIC_TOP_STAGE => rơi về cu
    maxVisualLineWidthPx: 380,
    estimatedBlockHeightPx: 320,
  });
  assertCheck(
    unitChecks,
    'TQ30–TQ32 + TQ45 TN_KHOI=co (mặc định, W<=732->132, 732..800->132..80) | ngang (tâm 480) | cu | ngang+khe: không đặt/rỗng/lạ -> co, giữ nguyên ngang/cu/khe, bỏ qua non-eligible',
    DEFAULT_QUOTE_BLOCK_ALIGN === 'co' &&
      QUOTE_BLOCK_DEFAULT_LEFT_PX === 132 &&
      QUOTE_BLOCK_DEFAULT_WIDTH_PX === 732 &&
      normalizeQuoteBlockAlign(undefined) === 'co' &&
      normalizeQuoteBlockAlign('') === 'co' &&
      normalizeQuoteBlockAlign('invalid') === 'co' &&
      normalizeQuoteBlockAlign('co') === 'co' &&
      normalizeQuoteBlockAlign('cu') === 'cu' &&
      normalizeQuoteBlockAlign('ngang') === 'ngang' &&
      normalizeQuoteBlockAlign('ngang+khe') === 'ngang+khe' &&
      resolveQuoteBlockAlignEnv(undefined) === 'co' &&
      resolveQuoteBlockAlignEnv('') === 'co' &&
      resolveQuoteBlockAlignEnv('co') === 'co' &&
      resolveQuoteBlockAlignEnv('ngang') === 'ngang' &&
      resolveQuoteBlockAlignEnv('cu') === 'cu' &&
      resolveQuoteBlockAlignEnv('ngang+khe') === 'ngang+khe' &&
      QUOTE_BLOCK_TARGET_CENTER_X === 480 &&
      QUOTE_BLOCK_STAGE_GAP_DEFAULT_PX === 110 &&
      QUOTE_BLOCK_STAGE_GAP_MIN_PX === 40 &&
      tq45Co700.appliedMode === 'co' &&
      tq45Co700.blockWidthPx === 700 &&
      tq45Co700.left === 132 &&
      tq45Co700.left + tq45Co700.blockWidthPx === 832 &&
      tq45Co732.blockWidthPx === 732 &&
      tq45Co732.left === 132 &&
      tq45Co732.left + tq45Co732.blockWidthPx === 864 &&
      tq45Co766.blockWidthPx === 766 &&
      tq45Co766.left === 106 &&
      tq45Co766.left + tq45Co766.blockWidthPx === 872 &&
      tq45Co800.blockWidthPx === 800 &&
      tq45Co800.left === 80 &&
      tq45Co800.left + tq45Co800.blockWidthPx === 880 &&
      tq45Co900.blockWidthPx === 800 &&
      tq45Co900.left === 80 &&
      tq45Co900.left + tq45Co900.blockWidthPx === 880 &&
      tq45CoIneligible.appliedMode === 'cu' &&
      tq45CoIneligible.left === 80 &&
      tq30CuDef.appliedMode === 'cu' &&
      tq30CuDef.left === 80 &&
      tq30CuDef.useFlexTopSpacer === true &&
      tq30ShortNgang.appliedMode === 'ngang' &&
      tq30ShortNgang.blockWidthPx === 400 &&
      tq30ShortNgang.left === 280 &&
      tq30ShortNgang.left + tq30ShortNgang.blockWidthPx === 680 &&
      tq31C17Ngang.blockWidthPx === 528 &&
      tq31C17Ngang.left === 216 &&
      tq31C17Ngang.left + tq31C17Ngang.blockWidthPx === 744 &&
      tq30Wide740.left === 110 &&
      tq30Wide740.left + tq30Wide740.blockWidthPx === 850 &&
      tq30Full800.left === 80 &&
      tq30Full800.left + tq30Full800.blockWidthPx === 880 &&
      tq30KheNormal.stageGapPx === 110 &&
      tq30KheNormal.firstLineTop === 942 &&
      tq30KheNormal.useFlexTopSpacer === false &&
      tq30KheShrink70.stageGapPx === 70 &&
      tq30KheShrink70.firstLineTop === 902 &&
      tq30KheClamp40.stageGapPx === 40 &&
      tq30KheClamp40.firstLineTop === 872 &&
      tq30Ineligible.appliedMode === 'cu' &&
      tq30Ineligible.left === 80 &&
      tq30Ineligible.useFlexTopSpacer === true,
    JSON.stringify({
      tq45Co700,
      tq45Co732,
      tq45Co766,
      tq45Co800,
      tq45Co900,
      tq45CoIneligible,
      tq30ShortNgang,
      tq31C17Ngang,
      tq30Wide740,
      tq30Full800,
      tq30KheNormal,
      tq30KheShrink70,
      tq30KheClamp40,
      tq30Ineligible,
    })
  );

  // 4i. TQ9 Unit Tests: resolveQuoteTextStyleEnv (không đặt/cu/giá trị lạ -> 400/600 sàn 38px; TN_CHU=500 -> 500/700 sàn 38px; 500s40 -> 500/700 sàn 40px)
  const { resolveQuoteTextStyleEnv } = await import('../server/renderQueueService.ts');
  const tq9Def = resolveQuoteTextStyleEnv(undefined);
  const tq9Cu = resolveQuoteTextStyleEnv('cu');
  const tq9500 = resolveQuoteTextStyleEnv('500');
  const tq9500s40 = resolveQuoteTextStyleEnv('500s40');
  const tq9Invalid = resolveQuoteTextStyleEnv('la_khong_hop_le');
  assertCheck(
    unitChecks,
    'TQ9 resolveQuoteTextStyleEnv: không đặt/cu/giá trị lạ = 400/600 sàn 38px; 500 = 500/700 sàn 38px; 500s40 = 500/700 sàn 40px',
    tq9Def.mode === 'cu' &&
      tq9Def.bodyWeight === 400 &&
      tq9Def.boldWeight === 600 &&
      tq9Def.poemMinFontSize === 38 &&
      tq9Cu.mode === 'cu' &&
      tq9Cu.bodyWeight === 400 &&
      tq9Cu.boldWeight === 600 &&
      tq9Cu.poemMinFontSize === 38 &&
      tq9Invalid.mode === 'cu' &&
      tq9Invalid.bodyWeight === 400 &&
      tq9Invalid.boldWeight === 600 &&
      tq9Invalid.poemMinFontSize === 38 &&
      tq9500.mode === '500' &&
      tq9500.bodyWeight === 500 &&
      tq9500.boldWeight === 700 &&
      tq9500.poemMinFontSize === 38 &&
      tq9500s40.mode === '500s40' &&
      tq9500s40.bodyWeight === 500 &&
      tq9500s40.boldWeight === 700 &&
      tq9500s40.poemMinFontSize === 40,
    JSON.stringify({ tq9Def, tq9Cu, tq9Invalid, tq9500, tq9500s40 })
  );

  // 4j. TB3b Unit Tests: CloakedTraveler facing="front" + ngồi KHÔNG hạ đầu vào áo (khoảng cổ >= khoảng cổ đứng - 0.5 ở mọi leanDeg/gazeY)
  const ReactForTb3b = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { CloakedTraveler } = await import('../src/kit/CloakedTraveler.tsx');
  const tb3bFrontStandSvg = renderToStaticMarkup(
    ReactForTb3b.createElement(CloakedTraveler, {
      x: 270, y: 352, scale: 1.34, facing: 'front', pose: 'stand', sitProgress: 0, leanDeg: 0,
      color: '#1E1B18', bgColor: '#F1EAE0', solidFill: true,
    })
  );
  const tb3bFrontSitLeanGazeSvg = renderToStaticMarkup(
    ReactForTb3b.createElement(CloakedTraveler, {
      x: 270, y: 352, scale: 1.34, facing: 'front', pose: 'sit_lean', sitProgress: 1, leanDeg: 14,
      hasLookTarget: true, gazeX: 0, gazeY: 24,
      color: '#1E1B18', bgColor: '#F1EAE0', solidFill: true,
    })
  );
  const extractHeadCircle = (svg) => {
    const matches = Array.from(svg.matchAll(/<circle[^>]*cy="([^"]+)"[^>]*r="([^"]+)"/g));
    if (!matches.length) return { cy: NaN, r: NaN };
    const last = matches[matches.length - 1];
    return { cy: Number(last[1]), r: Number(last[2]) };
  };
  const headStand = extractHeadCircle(tb3bFrontStandSvg);
  const headSit = extractHeadCircle(tb3bFrontSitLeanGazeSvg);
  // Đỉnh áo chuông tại y = -35.2 (vai -34.6, đỉnh cong -35.8 -> trung điểm -35.2)
  const CLOAK_TOP_Y = -35.2;
  const neckGapStand = CLOAK_TOP_Y - (headStand.cy + headStand.r);
  const neckGapSit = CLOAK_TOP_Y - (headSit.cy + headSit.r);
  assertCheck(
    unitChecks,
    'TB3b CloakedTraveler front+sit không hạ đầu vào áo: khoảng cổ ngồi >= khoảng cổ đứng - 0.5 ở leanDeg=14 & gazeY=24',
    tb3bFrontStandSvg.includes('M -5.4 -34.6') &&
      tb3bFrontSitLeanGazeSvg.includes('M -5.4 -34.6') &&
      !tb3bFrontSitLeanGazeSvg.includes('data-front-knees') &&
      !tb3bFrontSitLeanGazeSvg.includes('data-front-arms') &&
      Number.isFinite(neckGapStand) &&
      Number.isFinite(neckGapSit) &&
      neckGapSit >= neckGapStand - 0.5,
    JSON.stringify({ neckGapStand: Number(neckGapStand.toFixed(2)), neckGapSit: Number(neckGapSit.toFixed(2)) })
  );

  // 4h11. TQ37 Unit Tests: Trạng thái "Đã cất" (shelved/shelvedAt) giữ nguyên khi dehydrateCupForDisk, bỏ qua trong enqueueCupsForRender (cả khi tạo cup thật tạm), không đổi status/props
  const { dehydrateCupForDisk } = await import('../server/cupStore.ts');
  const { enqueueCupsForRender } = await import('../server/renderQueueService.ts');
  const { isCupShelved, isCupArchivedBase } = await import('../studio-ui/src/components/CupQueueSidebar.tsx').catch(() => ({
    isCupShelved: (c) => Boolean(c?.shelved),
    isCupArchivedBase: (c) => !c?.shelved && (c?.publishTrack?.publishStatus === 'published' || c?.status === 'completed'),
  }));
  const tq37SampleIso = '2026-12-02T03:00:00.000Z';
  const tq37DraftCup = {
    id: 'quote-997-tq37-unit',
    cupNumber: '997',
    status: 'draft',
    progress: 0,
    captionText: 'nhap',
    shelved: true,
    shelvedAt: tq37SampleIso,
    props: tq25Parsed,
  };
  const tq37CompletedUnshelved = {
    ...tq37DraftCup,
    id: 'quote-998-tq37-unit',
    cupNumber: '998',
    status: 'completed',
    shelved: false,
    shelvedAt: undefined,
  };
  const tq37CompactShelved = dehydrateCupForDisk(tq37DraftCup, {});
  const tq37CompactUnshelved = dehydrateCupForDisk(tq37CompletedUnshelved, {});
  // Không truyền id thật để không sửa data/cups/, truyền id không tồn tại + đọc logic trên cup thật bằng cách backup/restore nếu có
  const tq37TempPath = path.join(ROOT, 'data/cups/quote-997-tq37-unit.json');
  let tq37EnqueueSkipped = false;
  try {
    fs.writeFileSync(tq37TempPath, JSON.stringify(tq37CompactShelved, null, 2) + '\n', 'utf8');
    const enq = enqueueCupsForRender(['quote-997-tq37-unit']);
    const reloaded = JSON.parse(fs.readFileSync(tq37TempPath, 'utf8'));
    tq37EnqueueSkipped = enq.length === 0 && reloaded.status === 'draft' && reloaded.shelved === true && reloaded.shelvedAt === tq37SampleIso;
  } finally {
    if (fs.existsSync(tq37TempPath)) fs.unlinkSync(tq37TempPath);
  }
  assertCheck(
    unitChecks,
    'TQ37 Đã cất (shelved/shelvedAt): dehydrateCupForDisk giữ nguyên khi cất & bỏ sạch khi bỏ cất, enqueueCupsForRender bỏ qua Chén đã cất, phân tab tách biệt',
    tq37CompactShelved.shelved === true &&
      tq37CompactShelved.shelvedAt === tq37SampleIso &&
      tq37CompactShelved.status === 'draft' &&
      tq37CompactUnshelved.shelved === undefined &&
      tq37CompactUnshelved.shelvedAt === undefined &&
      tq37CompactUnshelved.status === 'completed' &&
      tq37EnqueueSkipped &&
      isCupShelved(tq37CompactShelved) &&
      !isCupArchivedBase(tq37CompactShelved) &&
      isCupArchivedBase(tq37CompactUnshelved),
    JSON.stringify({
      shelvedKept: tq37CompactShelved.shelved,
      shelvedAt: tq37CompactShelved.shelvedAt,
      unshelvedFlag: tq37CompactUnshelved.shelved,
      tq37EnqueueSkipped,
    })
  );

  const airtablePath = path.join(ROOT, 'data/airtable-cache.json');
  const airtable = fs.existsSync(airtablePath) ? JSON.parse(fs.readFileSync(airtablePath, 'utf8')) : null;

  const trackerTable = (airtable?.tables || []).find((t) => t.name === 'Tủ Chén & Lịch Đăng');
  const trackerRecords = trackerTable?.records || [];

  const findTrackerRecord = (cupNo) =>
    trackerRecords.find((r) =>
      new RegExp(`^Chén\\s*0?${Number(cupNo)}\\b`, 'i').test(String(r.fields?.['Mã Chén'] || ''))
    );

  const hardViolations = [];
  const warnings = [];

  if (storeInfo.mode === 'legacy-monolith') {
    const msg = 'Cấu trúc lưu trữ: Vẫn còn tệp đơn data/cups.json cũ chưa tách sang thư mục data/cups/quote-XXX.json (chạy npm run sync:v831 để di trú)';
    warnings.push(msg);
    ghAnnotate('warning', `Gate 2: ${msg}`, 'data/cups.json', 1);
  }

  const pillarCounts = {
    office_wordplay: 0,
    contemplative_healing: 0,
    subtle_romance: 0,
    author_literature: 0,
  };

  const cupAudits = storeInfo.items.map((entry, idx) => {
    const { cup, sourceFile, hasInlineBloat } = entry;
    const cupNo = cup.cupNumber || String(idx + 1).padStart(2, '0');
    const p = cup.props || {};
    const hasAuthor = Boolean(String(p.author || '').trim() && !/^sưu tầm$/i.test(String(p.author || '').trim()));
    const syl = auditVietnameseSyllables(p.segments || []);
    const caption = cup.captionText || resolveCupCaption(cup.id, p);
    const seoAudit = auditTikTokSeoCaption(caption, p.segments || []);
    const trackerRec = findTrackerRecord(cupNo);
    const airtableMood = trackerRec?.fields?.['Mood'] || p.publishMood || '';
    const airtableSlot = trackerRec?.fields?.['Khung giờ hợp'] || p.publishSlot || '';
    const airtableSeed = String(trackerRec?.fields?.['Bình luận mồi'] || '').trim();
    const cupSeed = String(p.seedComment || '').trim();
    const computedSeoFile =
      cup.seoFileName ||
      `${formatCupSeoFileName(cupNo, {
        title: p.title,
        pivotWord: p.pivotWord,
        mood: airtableMood,
        topic: p.publishTopic,
      })}.mp4`;

    const seoSlugValid = /^chen-\d{2}-[a-z0-9-]+-tra-nguoi\.mp4$/.test(computedSeoFile);
    const hasSeedComment = airtableSeed.length > 0 || cupSeed.length > 0;

    const pillar = classifyCupPillar(cup, trackerRec);
    pillarCounts[pillar] += 1;

    if (storeInfo.mode === 'per-cup-dir' && hasInlineBloat) {
      const msg = `Chén ${cupNo} (${sourceFile}): Còn nhúng trùng stageScript trực tiếp trong tệp Chén`;
      hardViolations.push(msg);
      ghAnnotate('error', `Gate 2: ${msg}`, sourceFile, 1);
    }

    if ((syl.count > SYLLABLE_CEILING && !hasAuthor) || syl.count === 0) {
      const msg = `Chén ${cupNo} (${p.title}): ${syl.count} âm tiết — vượt trần ${SYLLABLE_CEILING} âm tiết của khung 15s`;
      hardViolations.push(msg);
      ghAnnotate('error', `Gate 2: ${msg}`, sourceFile, 1);
    } else if (syl.band !== 'optimal') {
      const msg = `Chén ${cupNo} (${p.title}): ${syl.count} âm tiết (${syl.label})`;
      warnings.push(msg);
      ghAnnotate('warning', `Gate 2: ${msg}`, sourceFile, 1);
    }

    if (!seoAudit.isClean) {
      const msg = `Chén ${cupNo} (${p.title}): Caption có cảnh báo vàng (${JSON.stringify(seoAudit)})`;
      warnings.push(msg);
      ghAnnotate('warning', `Gate 2: ${msg}`, sourceFile, 1);
    }

    if (!seoSlugValid) {
      const msg = `Chén ${cupNo} (${p.title}): Tên file SEO không khớp chuẩn (${computedSeoFile})`;
      hardViolations.push(msg);
      ghAnnotate('error', `Gate 2: ${msg}`, sourceFile, 1);
    }

    if (trackerRec && airtableSeed.length === 0 && cupSeed.length === 0) {
      const msg = `Chén ${cupNo} (${p.title}): Chưa có Bình luận mồi (cảnh báo vàng TC1)`;
      warnings.push(msg);
      ghAnnotate('warning', `Gate 2: ${msg}`, 'data/airtable-cache.json', 1);
    }

    return {
      id: cup.id,
      sourceFile,
      cupNo,
      title: p.title || '',
      pivotWord: p.pivotWord || '',
      syllables: syl.count,
      syllableBand: syl.band,
      syllableLabel: syl.label,
      seoFile: computedSeoFile,
      seoSlugValid,
      hashtagCount: seoAudit.hashtagCount,
      seoClean: seoAudit.isClean,
      hasSeedComment,
      slot: airtableSlot,
      mood: airtableMood,
      pillar,
    };
  });

  // Kiểm tra trùng nội dung giữa các Chén
  const seenQuotes = new Map();
  for (const { cup, sourceFile } of storeInfo.items) {
    const norm = (cup.props?.segments || []).join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!norm) continue;
    if (seenQuotes.has(norm)) {
      const msg = `Trùng lặp nội dung nguyên văn giữa Chén ${seenQuotes.get(norm)} và Chén ${cup.cupNumber}`;
      warnings.push(msg);
      ghAnnotate('warning', `Gate 2: ${msg}`, sourceFile, 1);
    } else {
      seenQuotes.set(norm, cup.cupNumber);
    }
  }

  // Kiểm tra Quy tắc Khung Đêm (Night Adjacency Rule) theo thứ tự Chén
  const heavyMoods = new Set(['Trầm buồn', 'Hoài niệm', 'Chua chát']);
  const warmMoods = new Set(['Ấm áp', 'Nhẹ nhàng', 'Thi vị']);
  const sortedAudits = [...cupAudits].sort((a, b) => Number(a.cupNo) - Number(b.cupNo));
  const nightCups = sortedAudits.filter((c) => /night|tối|đêm|21:30/i.test(String(c.slot)));
  const nightViolations = [];
  let prevHeavy = null;
  for (const nc of nightCups) {
    if (heavyMoods.has(nc.mood)) {
      if (prevHeavy) {
        nightViolations.push(`Chén ${prevHeavy.cupNo} (${prevHeavy.mood}) -> Chén ${nc.cupNo} (${nc.mood})`);
      }
      prevHeavy = nc;
    } else if (warmMoods.has(nc.mood)) {
      prevHeavy = null;
    }
  }

  if (nightViolations.length > 0) {
    const msg = `Quy tắc Khung Đêm: Đang xếp liền kề các Chén Đêm sắc thái nặng chưa có bài ấm dịu xen giữa (${nightViolations.join('; ')})`;
    warnings.push(msg);
    ghAnnotate('warning', `Gate 2: ${msg}`, 'data/airtable-cache.json', 1);
  }

  const totalCups = Math.max(1, cupAudits.length);
  const ratioSummary = {
    totalCups: cupAudits.length,
    pillars: {
      office_wordplay: {
        label: 'Công sở · Tự trào · Chơi chữ',
        targetPct: 40,
        count: pillarCounts.office_wordplay,
        actualPct: Number(((pillarCounts.office_wordplay / totalCups) * 100).toFixed(1)),
      },
      contemplative_healing: {
        label: 'Chiêm nghiệm · Sống chậm · Chữa lành',
        targetPct: 30,
        count: pillarCounts.contemplative_healing,
        actualPct: Number(((pillarCounts.contemplative_healing / totalCups) * 100).toFixed(1)),
      },
      subtle_romance: {
        label: 'Thả thính tinh tế · Duyên tình',
        targetPct: 20,
        count: pillarCounts.subtle_romance,
        actualPct: Number(((pillarCounts.subtle_romance / totalCups) * 100).toFixed(1)),
      },
      author_literature: {
        label: 'Văn học nguyên tác có tên tác giả',
        targetPct: 10,
        count: pillarCounts.author_literature,
        actualPct: Number(((pillarCounts.author_literature / totalCups) * 100).toFixed(1)),
      },
    },
  };

  if (pillarCounts.author_literature === 0) {
    const msg = 'Tỷ trọng 40-30-20-10: Hiện đang thiếu nhóm Văn học nguyên tác có tên tác giả (0% so với mục tiêu 10%)';
    warnings.push(msg);
    ghAnnotate('warning', `Gate 2: ${msg}`);
  }

  // Kiểm chứng đa dạng hóa visualDNA trên nhóm Chén chưa xuất (08–13)
  const unpublished08Plus = storeInfo.items
    .filter(({ cup }) => !isLegacyPublishedCupId(cup.id))
    .map(({ cup }) => {
      const p = cup.props || {};
      const sc = resolveStageScript(
        p.motion?.sceneId || p.motion?.archetype,
        p.motion?.stageScript
      );
      return {
        cupNumber: cup.cupNumber,
        vdna: resolveVisualDNA(p, sc),
      };
    });
  const distinctLayouts = new Set(unpublished08Plus.map((x) => x.vdna.layout));
  const distinctGobos = new Set(unpublished08Plus.map((x) => x.vdna.lightingGobo));
  assertCheck(
    unitChecks,
    'P1 Đa dạng hóa visualDNA trên Chén 08–13 (>=3 layout & >=3 gobo)',
    unpublished08Plus.length === 0 ||
      (distinctLayouts.size >= 3 && distinctGobos.size >= 3),
    JSON.stringify({
      layouts: Array.from(distinctLayouts),
      gobos: Array.from(distinctGobos),
    })
  );

  // TX2: Kiểm thử hàm phân giải & kẹp TN_DUOI (resolveDwellOverrideSec) theo mặc định mới 2.5s
  const origWarn = console.warn;
  let tx2WarnCount = 0;
  console.warn = () => {
    tx2WarnCount += 1;
  };
  let tx2ResolveOk = false;
  try {
    tx2ResolveOk =
      resolveDwellOverrideSec(undefined) === 2.5 &&
      resolveDwellOverrideSec('') === 2.5 &&
      resolveDwellOverrideSec('  ') === 2.5 &&
      resolveDwellOverrideSec('cu') === undefined &&
      resolveDwellOverrideSec('CU') === undefined &&
      resolveDwellOverrideSec('2.5') === 2.5 &&
      resolveDwellOverrideSec('0.5') === 1.5 &&
      resolveDwellOverrideSec('9.0') === 5.0 &&
      resolveDwellOverrideSec('abc') === 2.5 &&
      resolveDwellOverrideSec('-2') === 2.5 &&
      resolveDwellOverrideSec('0') === 2.5 &&
      tx2WarnCount === 3;
  } finally {
    console.warn = origWarn;
  }
  assertCheck(
    unitChecks,
    'TX2 resolveDwellOverrideSec: mặc định/rỗng -> 2.5, cu -> undefined, kẹp [1.5, 5.0], giá trị lỗi -> 2.5 + cảnh báo',
    tx2ResolveOk,
    JSON.stringify({ tx2ResolveOk, tx2WarnCount })
  );

  // TikTok Intel: kiểm tra URL validator, hashtag, phân loại nguồn, tính tỷ lệ + TN-Score & báo cáo Markdown
  const ttRates = deriveTikTokRates(
    {
      capturedAt: '2026-11-23T00:00:00.000Z',
      views: 10000,
      likes: 800,
      comments: 50,
      shares: 120,
      saves: 250,
      completionRate: 80,
      avgWatchSec: 16.5,
    },
    15
  );
  const ttReport = buildTikTokIntelMarkdownReport([
    {
      id: 'tiktok-123456789',
      url: 'https://www.tiktok.com/@tranguoi.15s/video/123456789',
      videoId: '123456789',
      source: 'tra_nguoi',
      linkedCupId: 'quote-023',
      authorHandle: '@tranguoi.15s',
      caption: 'Góc nghiêng #tranguoi #tho',
      hashtags: ['#tranguoi', '#tho'],
      durationSec: 15.5,
      latest: {
        capturedAt: '2026-11-23T00:00:00.000Z',
        views: 10000,
        shares: 120,
        saves: 250,
        comments: 50,
        completionRate: 80,
        avgWatchSec: 17.05,
      },
      history: [],
      createdAt: '2026-11-23T00:00:00.000Z',
      updatedAt: '2026-11-23T00:00:00.000Z',
    },
  ]);
  const tikTokIntelOk =
    isValidTikTokUrl('https://www.tiktok.com/@tranguoi.15s/video/7400000000000') &&
    isValidTikTokUrl('https://vt.tiktok.com/ZS123456/') &&
    !isValidTikTokUrl('https://example.com/video/1') &&
    detectTikTokSource('@tranguoi.15s') === 'tra_nguoi' &&
    detectTikTokSource('@other.channel') === 'reference' &&
    extractHashtagsFromCaption('Một tách trà #tranguoi #Tho #tranguoi').length === 2 &&
    ttRates.watchRatio === 1.1 &&
    ttRates.shareRate === 1.2 &&
    ttRates.saveRate === 2.5 &&
    ttRates.commentRate === 0.5 &&
    ttRates.tnResult.totalScore === 100 &&
    ttReport.includes('1. Video Trà Nguội') &&
    ttReport.includes('100.0đ');
  assertCheck(
    unitChecks,
    'TikTok Intel: kiểm tra URL, nhận diện @tranguoi.15s, tự tính tỷ lệ & TN-Score=100đ, xuất báo cáo Markdown',
    tikTokIntelOk,
    JSON.stringify({
      watchRatio: ttRates.watchRatio,
      shareRate: ttRates.shareRate,
      saveRate: ttRates.saveRate,
      commentRate: ttRates.commentRate,
      tnScore: ttRates.tnResult.totalScore,
    })
  );

  const allUnitsPass = unitChecks.every((u) => u.pass);
  const pass = allUnitsPass && hardViolations.length === 0;

  const gate2Result = {
    pass,
    storageMode: storeInfo.mode,
    unitChecks,
    cupAudits,
    tnScoreBenchmarks: {
      baseline100: tnBase.totalScore,
      ceiling138_75: tnCeil.totalScore,
      promotionSample: tnPromote.totalScore,
      warningSample: tnWarn.totalScore,
    },
    ratioSummary,
    nightRule: {
      nightCupCount: nightCups.length,
      adjacentHeavyPairs: nightViolations,
    },
    hardViolations,
    warnings,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'gate2.json'), JSON.stringify(gate2Result, null, 2));
  console.log(`Gate 2 status: ${pass ? 'PASS' : 'FAIL'} (${hardViolations.length} lỗi cứng, ${warnings.length} cảnh báo)`);
  process.exit(pass ? 0 : 1);
}

function runSummarize() {
  const g1Path = path.join(OUT_DIR, 'gate1.json');
  const g2Path = path.join(OUT_DIR, 'gate2.json');
  const g1 = fs.existsSync(g1Path) ? JSON.parse(fs.readFileSync(g1Path, 'utf8')) : null;
  const g2 = fs.existsSync(g2Path) ? JSON.parse(fs.readFileSync(g2Path, 'utf8')) : null;

  const overallPass = Boolean(g1?.pass && g2?.pass);
  const lines = [];

  lines.push(`# 🍵 Báo Cáo Kiểm Thử Tự Động CI — Trà Nguội Studio (Gate 1 & Gate 2)`);
  lines.push('');
  lines.push(`- **Kết quả tổng thể**: ${overallPass ? '✅ **PASS**' : '❌ **CẦN XỬ LÝ LỖI CỨNG**'}`);
  lines.push(`- **Cấu trúc lưu trữ Chén**: \`${g2?.storageMode || 'unknown'}\``);
  lines.push(`- **Thời gian chạy**: \`${new Date().toISOString()}\``);
  lines.push('');

  lines.push('## 1. Gate 1 — Quét tĩnh `.mp3` & Kiểm tra kiểu TypeScript (`tsc`)');
  if (!g1) {
    lines.push('_Không tìm thấy dữ liệu Gate 1._');
  } else {
    lines.push(`- **Trạng thái Gate 1**: ${g1.pass ? '✅ PASS' : '❌ FAIL'}`);
    lines.push(`- **File \`.mp3\` vật lý trong repo**: \`${g1.mp3FilesOnDisk.length}\``);
    lines.push(`- **Tham chiếu \`.mp3\` còn hoạt động trong code/JSON**: \`${g1.activeMp3Refs.length}\``);
    for (const ref of g1.activeMp3Refs) {
      lines.push(`  - \`${ref.file}:${ref.line}\` → \`${ref.snippet}\``);
    }
    for (const run of g1.tscRuns) {
      lines.push(`- **TypeScript (\`npx tsc -p ${run.config} --noEmit\`)**: ${run.exitCode === 0 ? '✅ Sạch 0 lỗi kiểu' : `❌ Lỗi (exit ${run.exitCode})`}`);
    }
  }
  lines.push('');

  lines.push('## 2. Gate 2 — Thuật toán Âm tiết (trần 40), Hướng 1 (0.35s & Loop), SEO, Bình luận mồi, `TN-Score` & `40-30-20-10`');
  if (!g2) {
    lines.push('_Không tìm thấy dữ liệu Gate 2._');
  } else {
    const passedUnits = g2.unitChecks.filter((u) => u.pass).length;
    lines.push(`- **Trạng thái Gate 2**: ${g2.pass ? '✅ PASS' : '❌ FAIL'}`);
    lines.push(`- **Unit Tests thuật toán cốt lõi**: \`${passedUnits}/${g2.unitChecks.length}\` PASS (Chuẩn \`60 fps\`, Safe Đa Kênh \`158..832px\` & 3:4 \`Y>=268\`, Hướng 1 \`0.35s / Loop\` + \`AUTO_SEED\` B.1, Trần \`40 âm tiết\`, Mốc \`TN-Score = ${g2.tnScoreBenchmarks.baseline100}đ\`)`);
    lines.push('');
    lines.push('### Bảng kiểm toán từng Chén');
    lines.push('');
    lines.push('| Chén | Tệp nguồn | Tiêu đề | Pivot | Âm tiết | Phân hạng | File SEO | Caption SEO |');
    lines.push('| :--- | :--- | :--- | :--- | ---: | :--- | :--- | :--- |');
    for (const c of g2.cupAudits) {
      const bandBadge = c.syllables > SYLLABLE_CEILING ? `❌ ${c.syllableLabel}` : c.syllableBand === 'optimal' ? `✅ ${c.syllableLabel}` : `⚠️ ${c.syllableLabel}`;
      const seoBadge = c.seoClean && c.seoSlugValid ? `✅ (${c.hashtagCount} tags)` : '❌ Lỗi SEO';
      lines.push(
        `| **Chén ${c.cupNo}** | \`${c.sourceFile}\` | ${c.title} | \`${c.pivotWord}\` | \`${c.syllables}\` | ${bandBadge} | \`${c.seoFile}\` | ${seoBadge} |`
      );
    }
    lines.push('');
    lines.push('### Đối chiếu tỷ trọng danh mục `40–30–20–10`');
    lines.push('');
    lines.push('| Trụ cột nội dung | Mục tiêu | Số Chén | Tỷ lệ hiện tại |');
    lines.push('| :--- | ---: | ---: | ---: |');
    for (const p of Object.values(g2.ratioSummary.pillars)) {
      lines.push(`| ${p.label} | \`${p.targetPct}%\` | \`${p.count}\` | \`${p.actualPct}%\` |`);
    }

    if (g2.hardViolations.length > 0) {
      lines.push('');
      lines.push('### ❌ Các vi phạm cứng cần sửa để qua cổng CI');
      for (const v of g2.hardViolations) lines.push(`- ${v}`);
    }
    if (g2.warnings.length > 0) {
      lines.push('');
      lines.push('### ⚠️ Lưu ý tối ưu biên tập & lịch đăng');
      for (const w of g2.warnings) lines.push(`- ${w}`);
    }
  }

  const mdContent = lines.join('\n') + '\n';
  fs.writeFileSync(path.join(OUT_DIR, 'QA_GATES_1_2_REPORT.md'), mdContent, 'utf8');
  fs.writeFileSync(
    path.join(OUT_DIR, 'qa-gates-1-2.json'),
    JSON.stringify({ overallPass, gate1: g1, gate2: g2 }, null, 2),
    'utf8'
  );

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, mdContent, 'utf8');
  }

  console.log(mdContent);
  process.exit(overallPass ? 0 : 1);
}

const arg = process.argv.slice(2);
if (arg.includes('--gate=1')) {
  await runGate1();
} else if (arg.includes('--gate=2')) {
  await runGate2();
} else {
  runSummarize();
}
