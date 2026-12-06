import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import type { QuoteFontId } from '../src/theme/paperLibrary';
import {
  archiveStageScript,
  deleteCustomScene,
  deleteStageScript,
  getSceneCode,
  loadArchivedStageScriptsMeta,
  loadVaultMetaWithReferences,
  restoreStageScript,
  importDirectorBundle,
  getStageScriptById,
  upsertCustomSceneCode,
  upsertStageScript,
} from './sceneManagerService';
import {
  loadCups,
  saveCups,
  enqueueCupsForRender,
  invalidateRemotionBundleCache,
  renderCupCoverToFile,
  buildTraNguoiCaption,
  resolveRemotionFfmpegBinaries,
  isTextureInRenderQueue,
  CupRecord,
} from './renderQueueService';
import {
  listMusicTracks,
  MAX_MUSIC_UPLOAD_BYTES,
  resolveMusicTrackAbsolutePath,
  saveUploadedMusicTrack,
} from './nhacNenService';
import {
  getCustomPaperUsage,
  listCustomPapers,
  MAX_CUSTOM_PAPER_BYTES,
  removeCustomPaper,
  saveUploadedCustomPaper,
} from './customPaperService';
import { CUSTOM_PAPER_TEXTURE_PREFIX, isValidCustomPaperId } from '../src/theme/paperLibrary';
import { VideoInputSchema } from '../src/schemas/videoSchema';
import { heuristicFallbackMapper } from '../src/automation/semanticMapper';
import { ensureValidPivotSubstring } from '../src/automation/validator';
import {
  GEMINI_SKILL_NAME,
} from '../src/automation/geminiBundleBridge';
import {
  deleteTikTokIntelRecord,
  fetchTikTokMetadata,
  loadTikTokIntelStore,
  resolveYtDlpBinary,
  upsertTikTokIntelRecord,
} from './tiktokIntelService';
import { pushCupToTelegram } from './telegramService';

const PROJECT_ROOT = path.resolve(__dirname, '..');
const SKILL_DIR = path.resolve(PROJECT_ROOT, '.agents/skills/dao-dien-tra-nguoi');
const AUDIO_DIR = path.resolve(PROJECT_ROOT, 'public/audio');
const OUTPUT_DIR = path.resolve(PROJECT_ROOT, 'output');
const NEN_GIAY_DIR = path.resolve(PROJECT_ROOT, 'public/nen-giay');
const AUTO_TRIGGER_PATH = path.resolve(
  PROJECT_ROOT,
  'data/auto-render-trigger.json'
);

fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

export function createStudioApiApp() {
  const app = express();
  app.use(cors());
  app.use('/api', express.json({ limit: '5mb' }));

  // Phục vụ trực tiếp các video MP4 đã xuất, WAV Foley và kho ảnh nền giấy (gồm nen-rieng/)
  app.use('/output', express.static(OUTPUT_DIR));
  app.use('/audio', express.static(AUDIO_DIR));
  app.use('/nen-giay', express.static(NEN_GIAY_DIR));

  // 1. Health Check & Clean Shutdown (TF3 #3: kèm mã commit + giờ khởi động server)
  const serverStartedDate = new Date();
  const serverStartedAt = serverStartedDate.toISOString();
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const serverStartedAtLabel = `${pad2(serverStartedDate.getHours())}:${pad2(serverStartedDate.getMinutes())}:${pad2(serverStartedDate.getSeconds())} ${pad2(serverStartedDate.getDate())}/${pad2(serverStartedDate.getMonth() + 1)}`;
  let serverCommit = 'unknown';
  try {
    const { execSync } = require('child_process') as typeof import('child_process');
    serverCommit = execSync('git rev-parse --short HEAD', {
      cwd: PROJECT_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    serverCommit = 'unknown';
  }
  try {
    fs.writeFileSync(
      path.resolve(PROJECT_ROOT, 'data/studio-runtime.json'),
      JSON.stringify(
        {
          commit: serverCommit,
          startedAt: serverStartedAt,
          startedAtLabel: serverStartedAtLabel,
          pid: process.pid,
        },
        null,
        2
      ) + '\n',
      'utf8'
    );
  } catch {
    // ignore runtime file write errors
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      version: '8.3.1',
      commit: serverCommit,
      startedAt: serverStartedAt,
      startedAtLabel: serverStartedAtLabel,
      paperEnvNen: (process.env.TN_NEN ?? '').trim().toLowerCase(),
      mode: 'universal-stage-script-engine-9x16-foley-master',
    });
  });

  app.post('/api/system/shutdown', (_req, res) => {
    res.json({
      ok: true,
      message: 'Đã nhận lệnh dừng tiến trình ngầm Trà Nguội Studio.',
    });
    setTimeout(() => {
      process.exit(0);
    }, 200);
  });

  // 2. Kho Cảnh & Quản lý Code Cảnh .tsx (Scene Manager)
  app.get('/api/vault', (_req, res) => {
    res.json({
      scenes: loadVaultMetaWithReferences(),
      archivedScenes: loadArchivedStageScriptsMeta(),
    });
  });

  app.get('/api/scenes/:sceneId/code', (req, res) => {
    try {
      const data = getSceneCode(req.params.sceneId);
      res.json(data);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post('/api/scenes/upsert', (req, res) => {
    try {
      const result = upsertCustomSceneCode({
        sceneId: String(req.body?.sceneId || 'CUSTOM_SCENE'),
        name: req.body?.name,
        description: req.body?.description,
        act1: req.body?.act1,
        act2AtPivot: req.body?.act2AtPivot,
        act3Afterimage: req.body?.act3Afterimage,
        redProp: req.body?.redProp,
        tsxCode: String(req.body?.tsxCode || ''),
        cupId: req.body?.cupId,
        onInvalidateBundle: invalidateRemotionBundleCache,
      });
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.delete('/api/scenes/:sceneId', (req, res) => {
    try {
      if (req.params.sceneId.startsWith('SCRIPT_')) {
        const result = deleteStageScript(req.params.sceneId);
        invalidateRemotionBundleCache();
        res.json(result);
        return;
      }
      const result = deleteCustomScene(
        req.params.sceneId,
        invalidateRemotionBundleCache
      );
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // 3. Kho Kịch Bản Sân Khấu Khai Báo JSON (V7.0 StageScript)
  app.get('/api/stage-scripts/:sceneId', (req, res) => {
    try {
      const data = getStageScriptById(req.params.sceneId);
      res.json(data);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post('/api/stage-scripts/upsert', (req, res) => {
    try {
      const result = upsertStageScript({
        sceneId: req.body?.sceneId,
        name: req.body?.name,
        description: req.body?.description,
        rawScript: req.body?.script ?? req.body?.rawScript,
        cupId: req.body?.cupId,
      });
      invalidateRemotionBundleCache();
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.delete('/api/stage-scripts/:sceneId', (req, res) => {
    try {
      const result = deleteStageScript(req.params.sceneId);
      invalidateRemotionBundleCache();
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post('/api/stage-scripts/:sceneId/archive', (req, res) => {
    try {
      const result = archiveStageScript(req.params.sceneId);
      invalidateRemotionBundleCache();
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post('/api/stage-scripts/:sceneId/restore', (req, res) => {
    try {
      const result = restoreStageScript(req.params.sceneId);
      invalidateRemotionBundleCache();
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // 4. Nạp Gói Đạo Diễn & Xuất Gói Gemini Skill Chuẩn (SKILL.md / .zip)
  app.post('/api/bundles/import', (req, res) => {
    try {
      const result = importDirectorBundle(
        req.body,
        invalidateRemotionBundleCache
      );
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.get(`/api/skills/${GEMINI_SKILL_NAME}.zip`, (_req, res) => {
    const zipPath = path.join(SKILL_DIR, `${GEMINI_SKILL_NAME}.zip`);
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'Chạy npm run gen:skill trước.' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${GEMINI_SKILL_NAME}.zip"`
    );
    res.send(fs.readFileSync(zipPath));
  });

  app.get(`/api/skills/${GEMINI_SKILL_NAME}/SKILL.md`, (_req, res) => {
    const mdPath = path.join(SKILL_DIR, 'SKILL.md');
    if (!fs.existsSync(mdPath)) {
      res.status(404).json({ error: 'Chạy npm run gen:skill trước.' });
      return;
    }
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="SKILL.md"');
    res.send(fs.readFileSync(mdPath, 'utf8'));
  });

  // 5. Quản lý Danh sách Chén (Cups CRUD)
  function computeNextCupIdentity(
    existingCups: CupRecord[],
    preferredCupNumber?: number
  ): {
    id: string;
    cupNumber: string;
  } {
    if (
      typeof preferredCupNumber === 'number' &&
      Number.isInteger(preferredCupNumber) &&
      preferredCupNumber > 0
    ) {
      const padded2 = String(preferredCupNumber).padStart(2, '0');
      const padded3 = String(preferredCupNumber).padStart(3, '0');
      const wantedId = `quote-${padded3}`;
      const conflict = existingCups.some(
        (c) =>
          c.id === wantedId ||
          Number(c.cupNumber) === preferredCupNumber
      );
      if (!conflict) {
        return { id: wantedId, cupNumber: padded2 };
      }
    }
    let maxNum = 0;
    for (const c of existingCups) {
      const m = c.id.match(/\d+/) || c.cupNumber.match(/\d+/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[0], 10));
    }
    const next = maxNum + 1;
    const padded2 = String(next).padStart(2, '0');
    const padded3 = String(next).padStart(3, '0');
    return { id: `quote-${padded3}`, cupNumber: padded2 };
  }

  app.get('/api/cups', (_req, res) => {
    res.json({ cups: loadCups() });
  });

  app.post('/api/cups', (req, res) => {
    try {
      const cups = loadCups();
      const body = req.body || {};
      const preferredCupNumber =
        typeof body.preferredCupNumber === 'number' &&
        Number.isInteger(body.preferredCupNumber) &&
        body.preferredCupNumber > 0
          ? body.preferredCupNumber
          : undefined;
      const { id, cupNumber } = computeNextCupIdentity(
        cups,
        preferredCupNumber
      );
      let props;
      if (body.props) {
        props = VideoInputSchema.parse({
          stageTuning: { offsetX: 0, offsetY: 0, scale: 1, strokeScale: 1 },
          ...body.props,
          id,
        });
      } else {
        const rawText =
          typeof body.rawText === 'string' && body.rawText.trim()
            ? body.rawText.trim()
            : 'Ngồi xuống uống chén trà\nMọi chuyện rồi sẽ qua.';
        const mapped = heuristicFallbackMapper({
          id,
          rawText,
          title: body.title || 'Trà chiều',
          pivotWord: body.pivotWord,
          themeId: body.themeId || 'MINIMAL_LIGHT',
          brandText: 'TRÀ NGUỘI',
        });
        mapped.motion.sceneId = body.sceneId || mapped.motion.archetype;
        mapped.stageTuning = { offsetX: 0, offsetY: 0, scale: 1, strokeScale: 1 };
        props = mapped;
      }

      const rawCauMeta = body.cauDaChot;
      const cauDaChot =
        rawCauMeta &&
        typeof rawCauMeta === 'object' &&
        typeof rawCauMeta.recordId === 'string' &&
        rawCauMeta.recordId.trim().length > 0
          ? {
              recordId: rawCauMeta.recordId.trim(),
              tenBai: String(rawCauMeta.tenBai ?? props.title ?? '').trim(),
            }
          : undefined;

      const newCup: CupRecord = {
        id,
        cupNumber,
        status: 'draft',
        progress: 0,
        captionText: buildTraNguoiCaption(id, props),
        ...(cauDaChot ? { cauDaChot } : {}),
        props,
      };

      cups.push(newCup);
      saveCups(cups);
      res.json({ cup: newCup, cups });
    } catch (err: unknown) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.put('/api/cups/:id', (req, res) => {
    try {
      const cups = loadCups();
      const idx = cups.findIndex((c) => c.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Không tìm thấy Chén này.' });
        return;
      }

      const hasShelvedFlag = typeof req.body?.shelved === 'boolean';
      const shelvedPatch = hasShelvedFlag
        ? req.body.shelved
          ? { shelved: true as const, shelvedAt: new Date().toISOString() }
          : { shelved: undefined, shelvedAt: undefined }
        : {};

      // TQ37: Khi chỉ đổi cờ cất/bỏ cất (không kèm props), giữ nguyên hoàn toàn nội dung, status, progress, captionText
      if (hasShelvedFlag && !req.body?.props && !req.body?.resetToDraft && !req.body?.cauDaChot) {
        cups[idx] = {
          ...cups[idx],
          ...shelvedPatch,
        };
        saveCups(cups);
        res.json({ cup: cups[idx], cups });
        return;
      }

      const incomingProps = VideoInputSchema.parse({
        ...cups[idx].props,
        ...(req.body?.props || {}),
        id: cups[idx].id,
      });
      incomingProps.pivotWord = ensureValidPivotSubstring(
        incomingProps.segments,
        incomingProps.pivotWord
      );

      const activeSceneId =
        incomingProps.motion.sceneId || incomingProps.motion.archetype;
      if (activeSceneId.startsWith('SCRIPT_')) {
        if (
          !incomingProps.motion.stageScript ||
          incomingProps.motion.stageScript.sceneId !== activeSceneId
        ) {
          const scriptEntry = getStageScriptById(activeSceneId);
          if (scriptEntry.isScript) {
            incomingProps.motion.stageScript = scriptEntry.script;
          }
        }
      } else {
        incomingProps.motion.stageScript = undefined;
      }

      const resetToDraft = Boolean(req.body?.resetToDraft);
      const rawCauDaChot = req.body?.cauDaChot;
      const incomingCauDaChot =
        rawCauDaChot &&
        typeof rawCauDaChot === 'object' &&
        typeof rawCauDaChot.recordId === 'string' &&
        rawCauDaChot.recordId.trim().length > 0
          ? {
              recordId: String(rawCauDaChot.recordId).trim(),
              tenBai:
                typeof rawCauDaChot.tenBai === 'string'
                  ? rawCauDaChot.tenBai.trim()
                  : '',
            }
          : undefined;
      cups[idx] = {
        ...cups[idx],
        ...shelvedPatch,
        ...(incomingCauDaChot ? { cauDaChot: incomingCauDaChot } : {}),
        ...(resetToDraft
          ? {
              status: 'draft' as const,
              progress: 0,
              errorMessage: undefined,
            }
          : {}),
        props: incomingProps,
        captionText: buildTraNguoiCaption(cups[idx].id, incomingProps),
      };
      saveCups(cups);
      res.json({ cup: cups[idx], cups });
    } catch (err: unknown) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/cups/:id', (req, res) => {
    const cups = loadCups().filter((c) => c.id !== req.params.id);
    saveCups(cups);
    res.json({ cups });
  });

  // 5b. TQ25/TQ43: Xuất Ảnh Bìa riêng (CHÉN XX + title + hình cảnh) thành Chén XX - Title.png
  app.post('/api/cups/:id/cover', async (req, res) => {
    try {
      const rawFrame = req.body?.coverFrame;
      const coverFrame =
        typeof rawFrame === 'number' && Number.isFinite(rawFrame) && rawFrame >= 0
          ? rawFrame
          : undefined;
      const titleOverride =
        typeof req.body?.titleOverride === 'string'
          ? req.body.titleOverride
          : undefined;
      const quoteFontOverride =
        typeof req.body?.quoteFontOverride === 'string'
          ? req.body.quoteFontOverride
          : undefined;
      const coverStyle =
        req.body?.coverStyle === 'lon' ||
        req.body?.coverStyle === 'nhan' ||
        req.body?.coverStyle === 'sach'
          ? req.body.coverStyle
          : undefined;
      const result = await renderCupCoverToFile({
        cupId: req.params.id,
        ...(coverStyle !== undefined ? { coverStyle } : {}),
        ...(coverFrame !== undefined ? { coverFrame } : {}),
        ...(titleOverride !== undefined ? { titleOverride } : {}),
        ...(quoteFontOverride !== undefined
          ? { quoteFontOverride: quoteFontOverride as QuoteFontId }
          : {}),
        ...(req.body?.paperOverride
          ? { paperOverride: req.body.paperOverride }
          : {}),
      });
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      const statusCode =
        typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? ((err as { statusCode: number }).statusCode)
          : 500;
      res
        .status(statusCode)
        .json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 5c. Đẩy nguyên file MP4 gốc (không nén) + Caption + Bình luận mồi sang Telegram
  app.post('/api/cups/:id/push-telegram', (req, res) => {
    try {
      const captionOverride =
        typeof req.body?.captionOverride === 'string'
          ? req.body.captionOverride
          : undefined;
      const seedCommentOverride =
        typeof req.body?.seedCommentOverride === 'string'
          ? req.body.seedCommentOverride
          : undefined;
      const result = pushCupToTelegram({
        cupId: req.params.id,
        captionOverride,
        seedCommentOverride,
      });
      res.json({ ok: true, ...result, cups: loadCups() });
    } catch (err: unknown) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 6. Hàng đợi Xuất Video MP4 Hàng loạt
  app.post('/api/render/enqueue', (req, res) => {
    const cupIds: string[] = Array.isArray(req.body?.cupIds)
      ? req.body.cupIds
      : [];
    if (cupIds.length === 0) {
      res
        .status(400)
        .json({ error: 'Vui lòng chọn ít nhất 1 Chén để xuất video.' });
      return;
    }
    const enqueued = enqueueCupsForRender(cupIds, req.body?.paperOverride);
    res.json({ enqueued, cups: loadCups() });
  });

  app.get('/api/render/status', (_req, res) => {
    res.json({ cups: loadCups() });
  });

  // 6b. Kho Bản sao Airtable Cục bộ (đồng bộ 2 chiều với Tủ Chén & Lịch Đăng)
  const airtableCachePath = path.resolve(
    PROJECT_ROOT,
    'data/airtable-cache.json'
  );

  app.get('/api/airtable/cache', (_req, res) => {
    if (!fs.existsSync(airtableCachePath)) {
      res.json({ cache: null });
      return;
    }
    try {
      const cache = JSON.parse(fs.readFileSync(airtableCachePath, 'utf-8'));
      res.json({ cache });
    } catch {
      res.json({ cache: null });
    }
  });

  app.post('/api/airtable/cache', (req, res) => {
    try {
      const cache = req.body?.cache;
      if (!cache || typeof cache !== 'object') {
        res.status(400).json({ error: 'Dữ liệu cache Airtable không hợp lệ.' });
        return;
      }
      fs.mkdirSync(path.dirname(airtableCachePath), { recursive: true });
      fs.writeFileSync(
        airtableCachePath,
        JSON.stringify(cache, null, 2),
        'utf-8'
      );
      res.json({ ok: true, cache });
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // 6c. Thu thập & Phân tích Video TikTok (TikTok Intel — yt-dlp + fallback oEmbed)
  app.get('/api/tiktok/intel', (_req, res) => {
    const store = loadTikTokIntelStore();
    res.json({
      records: store.records,
      updatedAt: store.updatedAt,
      ytDlpAvailable: Boolean(resolveYtDlpBinary()),
    });
  });

  app.post('/api/tiktok/fetch', async (req, res) => {
    try {
      const url = String(req.body?.url || '').trim();
      if (!url) {
        res.status(400).json({ error: 'Vui lòng dán link video TikTok.' });
        return;
      }
      const preview = await fetchTikTokMetadata(url);
      res.json({ preview, ytDlpAvailable: Boolean(resolveYtDlpBinary()) });
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post('/api/tiktok/intel', (req, res) => {
    try {
      const payload = req.body?.record ?? req.body;
      if (!payload || typeof payload !== 'object' || !String(payload.url || '').trim()) {
        res.status(400).json({ error: 'Thiếu link video TikTok để lưu.' });
        return;
      }
      const result = upsertTikTokIntelRecord(payload);
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.delete('/api/tiktok/intel/:id', (req, res) => {
    const result = deleteTikTokIntelRecord(req.params.id);
    res.json(result);
  });

  // 7. Hộp thư Tự động Nạp & Xuất Video
  setInterval(() => {
    if (!fs.existsSync(AUTO_TRIGGER_PATH)) return;
    try {
      const raw = fs.readFileSync(AUTO_TRIGGER_PATH, 'utf-8');
      fs.unlinkSync(AUTO_TRIGGER_PATH);
      const payload = JSON.parse(raw);

      if (payload.upsertScript && payload.upsertScript.sceneId) {
        upsertStageScript({
          sceneId: payload.upsertScript.sceneId,
          name: payload.upsertScript.name,
          description: payload.upsertScript.description,
          rawScript: payload.upsertScript.script ?? payload.upsertScript,
          cupId: payload.upsertScript.cupId,
        });
        invalidateRemotionBundleCache();
      }

      const targetIds: string[] = [];
      if (payload.createCupProps) {
        const cups = loadCups();
        const { id, cupNumber } = computeNextCupIdentity(cups);
        const props = VideoInputSchema.parse({
          stageTuning: { offsetX: 0, offsetY: 0, scale: 1, strokeScale: 1 },
          ...payload.createCupProps,
          id,
        });
        props.pivotWord = ensureValidPivotSubstring(
          props.segments,
          props.pivotWord
        );
        const newCup: CupRecord = {
          id,
          cupNumber,
          status: 'draft',
          progress: 0,
          captionText: buildTraNguoiCaption(id, props),
          props,
        };
        cups.push(newCup);
        saveCups(cups);
        if (!payload.skipRender) targetIds.push(id);
      }

      if (payload.updateCup && payload.updateCup.id) {
        const cups = loadCups();
        const idx = cups.findIndex((c) => c.id === payload.updateCup.id);
        if (idx !== -1) {
          const incomingProps = VideoInputSchema.parse({
            ...cups[idx].props,
            ...payload.updateCup.props,
            id: cups[idx].id,
          });
          incomingProps.pivotWord = ensureValidPivotSubstring(
            incomingProps.segments,
            incomingProps.pivotWord
          );
          cups[idx] = {
            ...cups[idx],
            props: incomingProps,
            captionText: buildTraNguoiCaption(cups[idx].id, incomingProps),
          };
          saveCups(cups);
          if (!payload.skipRender) targetIds.push(cups[idx].id);
        }
      }

      if (Array.isArray(payload.cupIds) && !payload.skipRender) {
        for (const cid of payload.cupIds) {
          if (!targetIds.includes(cid)) targetIds.push(cid);
        }
      }

      if (targetIds.length > 0) {
        console.log(
          `🎬 [Auto-Render DropBox] Đang kết xuất tự động: ${targetIds.join(', ')}`
        );
        enqueueCupsForRender(targetIds);
      }
    } catch (err) {
      console.error('[Auto-Render DropBox] Lỗi xử lý file trigger:', err);
    }
  }, 1500);

  // Nhạc nền tuỳ chọn (TQ24 — thư mục nhac-nen/ tại gốc dự án, mặc định TẮT)
  app.get('/api/nhac-nen', (_req, res) => {
    try {
      const { ffprobeBin, env } = resolveRemotionFfmpegBinaries();
      res.json({ tracks: listMusicTracks(ffprobeBin, env) });
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post(
    '/api/nhac-nen',
    express.raw({ type: '*/*', limit: `${Math.ceil(MAX_MUSIC_UPLOAD_BYTES / (1024 * 1024)) + 2}mb` }),
    (req, res) => {
      try {
        const rawHeaderName = req.header('x-file-name');
        const rawQueryName =
          typeof req.query.filename === 'string' ? req.query.filename : '';
        const encodedName = rawQueryName || (rawHeaderName ? decodeURIComponent(rawHeaderName) : '');
        const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        const { ffprobeBin, env } = resolveRemotionFfmpegBinaries();
        const track = saveUploadedMusicTrack(encodedName, bodyBuf, ffprobeBin, env);
        const tracks = listMusicTracks(ffprobeBin, env);
        res.json({ track, tracks });
      } catch (err: unknown) {
        res.status(400).json({
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  );

  app.get('/api/nhac-nen/file/:fileName', (req, res) => {
    try {
      const { absPath } = resolveMusicTrackAbsolutePath(req.params.fileName);
      if (!fs.existsSync(absPath)) {
        res.status(404).json({ error: 'Không tìm thấy file nhạc nền.' });
        return;
      }
      res.sendFile(absPath);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  const isLocalApiRequest = (req: express.Request): boolean => {
    const ip = (req.ip || req.socket?.remoteAddress || '').replace(/^::ffff:/, '');
    return ip === '' || ip === '127.0.0.1' || ip === '::1' || ip === 'localhost';
  };

  // Kho nền riêng (TQ46 — public/nen-giay/nen-rieng/, chỉ kết nối local)
  app.get('/api/nen-rieng', (req, res) => {
    if (!isLocalApiRequest(req)) {
      res.status(403).json({ error: 'API nền riêng chỉ nhận kết nối nội bộ (localhost).' });
      return;
    }
    try {
      res.json({ items: listCustomPapers() });
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.post(
    '/api/nen-rieng',
    express.raw({
      type: '*/*',
      limit: `${Math.ceil(MAX_CUSTOM_PAPER_BYTES / (1024 * 1024)) + 2}mb`,
    }),
    (req, res) => {
      if (!isLocalApiRequest(req)) {
        res.status(403).json({ error: 'API nền riêng chỉ nhận kết nối nội bộ (localhost).' });
        return;
      }
      try {
        const rawHeaderName = req.header('x-file-name');
        const rawQueryName =
          typeof req.query.filename === 'string' ? req.query.filename : '';
        let decodedHeader = '';
        if (rawHeaderName) {
          try {
            decodedHeader = decodeURIComponent(rawHeaderName);
          } catch {
            decodedHeader = rawHeaderName;
          }
        }
        const rawFileName = rawQueryName || decodedHeader;
        const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        const item = saveUploadedCustomPaper(rawFileName, bodyBuf);
        invalidateRemotionBundleCache();
        const items = listCustomPapers();
        res.json({ item, items });
      } catch (err: unknown) {
        res.status(400).json({
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  );

  // Gỡ nền riêng: xem nền đang được dùng ở đâu trước khi xoá (chỉ kết nối local)
  app.get('/api/nen-rieng/:id/usage', (req, res) => {
    if (!isLocalApiRequest(req)) {
      res.status(403).json({ error: 'API nền riêng chỉ nhận kết nối nội bộ (localhost).' });
      return;
    }
    const id = String(req.params.id ?? '');
    if (!isValidCustomPaperId(id)) {
      res.status(400).json({ error: 'Mã nền riêng không hợp lệ.' });
      return;
    }
    try {
      const usage = getCustomPaperUsage(id, {
        inRenderQueue: isTextureInRenderQueue(`${CUSTOM_PAPER_TEXTURE_PREFIX}${id}`),
      });
      if (!usage.exists) {
        res.status(404).json({ error: `Không tìm thấy nền riêng "${id}".` });
        return;
      }
      res.json({ usage });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Gỡ nền riêng: chuyển file sang nen-rieng/da-go/ (không xoá thật).
  // Bắt buộc `?xacNhan=<id>` (UI chỉ gửi sau khi người dùng bấm xác nhận); nếu nền đang có cảnh báo
  // (Chén đã xuất bằng nó, TN_NEN_TAM ép nó, ảnh nguồn b1) thì cần thêm `force=1`. Đang xuất → luôn chặn.
  app.delete('/api/nen-rieng/:id', (req, res) => {
    if (!isLocalApiRequest(req)) {
      res.status(403).json({ error: 'API nền riêng chỉ nhận kết nối nội bộ (localhost).' });
      return;
    }
    const id = String(req.params.id ?? '');
    if (!isValidCustomPaperId(id)) {
      res.status(400).json({ error: 'Mã nền riêng không hợp lệ.' });
      return;
    }
    if (String(req.query.xacNhan ?? '') !== id) {
      res.status(400).json({ error: 'Thiếu xác nhận xoá (xacNhan phải trùng mã nền).' });
      return;
    }
    try {
      const usage = getCustomPaperUsage(id, {
        inRenderQueue: isTextureInRenderQueue(`${CUSTOM_PAPER_TEXTURE_PREFIX}${id}`),
      });
      if (!usage.exists) {
        res.status(404).json({ error: `Không tìm thấy nền riêng "${id}".` });
        return;
      }
      if (usage.inRenderQueue) {
        res.status(409).json({
          error: 'Nền này đang được dùng để xuất video. Đợi xuất xong rồi xoá.',
          usage,
        });
        return;
      }
      const force = req.query.force === '1' || req.query.force === 'true';
      if (usage.warnings.length > 0 && !force) {
        res.status(409).json({
          error: 'Nền này đang được dùng ở nơi khác, cần xác nhận lại (force=1).',
          usage,
        });
        return;
      }
      const result = removeCustomPaper(id);
      invalidateRemotionBundleCache();
      res.json({ result, usage, items: listCustomPapers() });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  return app;
}

if (require.main === module) {
  const app = createStudioApiApp();
  const PORT = Number(process.env.SERVER_PORT || 3689);
  app.listen(PORT, () => {
    console.log(
      `🍵 [Trà Nguội Workbench API V8.3 · 9:16 SafeZone + Foley Master] Đang chạy tại http://localhost:${PORT}`
    );
  });
}
