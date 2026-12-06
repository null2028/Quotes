import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { CupRecord, loadCups, updateCupInStore } from './cupStore';

const PROJECT_ROOT = path.resolve(__dirname, '..');

function loadEnvFromProjectRoot(): void {
  const envPath = path.join(PROJECT_ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatSlot(raw?: string): string {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'sang' || s === 'morning') return 'Sáng';
  if (s === 'trua') return 'Trưa';
  if (s === 'chieu' || s === 'anytime') return 'Chiều';
  if (s === 'toi' || s === 'night') return 'Tối';
  return raw || 'Chưa đặt';
}

function resolveCupVideoFilePath(cup: CupRecord): string | null {
  const videoUrl = cup.videoUrl || '';
  if (videoUrl) {
    const cleanRel = decodeURIComponent(videoUrl.split('?')[0]).replace(/^\/+/, '');
    const candidate = path.join(PROJECT_ROOT, cleanRel);
    if (fs.existsSync(candidate)) return candidate;
  }
  const outDir = path.join(PROJECT_ROOT, 'output', cup.id);
  if (fs.existsSync(outDir)) {
    const mp4s = fs
      .readdirSync(outDir)
      .filter((f) => f.toLowerCase().endsWith('.mp4'));
    const preferred = mp4s.find((f) => f.includes('(nhac)')) || mp4s[0];
    if (preferred) return path.join(outDir, preferred);
  }
  return null;
}

function resolveCupCoverFilePath(cup: CupRecord): string | null {
  const outDir = path.join(PROJECT_ROOT, 'output', cup.id);
  if (cup.coverMeta?.coverFile) {
    const candidate = path.join(outDir, cup.coverMeta.coverFile);
    if (fs.existsSync(candidate)) return candidate;
  }
  if (fs.existsSync(outDir)) {
    const pngs = fs
      .readdirSync(outDir)
      .filter((f) => f.toLowerCase().endsWith('.png'));
    if (pngs[0]) return path.join(outDir, pngs[0]);
  }
  return null;
}

function telegramCurl(token: string, method: string, curlArgs: string[]): unknown {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const raw = execFileSync('curl', ['-sS', '-X', 'POST', url, ...curlArgs], {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  let json: { ok?: boolean; description?: string; result?: unknown };
  try {
    json = JSON.parse(raw) as { ok?: boolean; description?: string; result?: unknown };
  } catch {
    throw new Error(`Telegram ${method} trả về không phải JSON: ${raw.slice(0, 200)}`);
  }
  if (!json.ok) {
    throw new Error(`Telegram ${method} lỗi: ${json.description || raw}`);
  }
  return json.result;
}

export interface PushCupToTelegramResult {
  cup: CupRecord;
  telegramSentAt: string;
  fileName: string;
  sizeBytes: number;
  coverFileName?: string;
}

/**
 * Đẩy trọn gói 1 Chén sang Telegram:
 * 1) Luôn gửi nguyên file MP4 gốc không nén bằng sendDocument
 * 2) Nếu có ảnh bìa PNG, gửi luôn nguyên file PNG gốc không nén bằng sendDocument
 * 3) Gửi tin nhắn khối <code> chạm 1 phát là copy Caption & Bình luận mồi
 */
export function pushCupToTelegram(params: {
  cupId: string;
  captionOverride?: string;
  seedCommentOverride?: string;
}): PushCupToTelegramResult {
  loadEnvFromProjectRoot();

  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) {
    throw new Error(
      'Chưa cấu hình TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID trong file .env.'
    );
  }

  const cup = loadCups().find((c) => c.id === params.cupId);
  if (!cup) {
    throw new Error(`Không tìm thấy Chén ${params.cupId}.`);
  }

  const videoPath = resolveCupVideoFilePath(cup);
  if (!videoPath) {
    throw new Error(
      `Chén ${cup.cupNumber} chưa có file MP4 đã xuất. Hãy bấm Xuất MP4 trước.`
    );
  }

  const coverPath = resolveCupCoverFilePath(cup);

  const scriptGoc = (cup.scriptGoc || {}) as Record<string, unknown>;
  const cupNum = cup.cupNumber || cup.id.replace('quote-', '');
  const title =
    cup.props.title ||
    (typeof scriptGoc.title === 'string' ? scriptGoc.title : '') ||
    cup.id;
  const slot = formatSlot(
    cup.props.gioDang ||
      (typeof scriptGoc.gioDang === 'string' ? scriptGoc.gioDang : '') ||
      cup.props.publishSlot
  );

  const caption = (
    params.captionOverride ??
    cup.props.customCaption ??
    (typeof scriptGoc.customCaption === 'string' ? scriptGoc.customCaption : '') ??
    cup.captionText ??
    ''
  ).trim();

  const seedComment = (
    params.seedCommentOverride ??
    cup.props.seedComment ??
    (typeof scriptGoc.seedComment === 'string' ? scriptGoc.seedComment : '') ??
    ''
  ).trim();

  const missing: string[] = [];
  if (!caption) missing.push('Caption TikTok');
  if (!seedComment) missing.push('Bình luận mồi');
  if (missing.length > 0) {
    throw new Error(
      `Chén ${cupNum} còn thiếu ${missing.join(' và ')}. Hãy điền đủ rồi gửi Telegram.`
    );
  }

  const stat = fs.statSync(videoPath);
  const fileName = path.basename(videoPath);
  const safeVideoPath = videoPath.replace(/"/g, '\\"');

  // 1) Luôn gửi nguyên file MP4 gốc không nén bằng sendDocument
  telegramCurl(token, 'sendDocument', [
    '-F', `chat_id=${chatId}`,
    '-F', `caption=🍵 Chén ${cupNum} — ${title} | Khung: ${slot}`,
    '-F', `document=@"${safeVideoPath}"`,
  ]);

  // 2) Nếu có ảnh bìa PNG, gửi luôn nguyên file PNG gốc không nén bằng sendDocument
  let coverFileName: string | undefined;
  if (coverPath) {
    coverFileName = path.basename(coverPath);
    const safeCoverPath = coverPath.replace(/"/g, '\\"');
    telegramCurl(token, 'sendDocument', [
      '-F', `chat_id=${chatId}`,
      '-F', `caption=🖼 Ảnh bìa Chén ${cupNum} — ${title}`,
      '-F', `document=@"${safeCoverPath}"`,
    ]);
  }

  // 3) Tin riêng chỉ chứa Caption + Hashtag (chạm hoặc Copy tin là ra nguyên văn sạch)
  telegramCurl(token, 'sendMessage', [
    '-H', 'Content-Type: application/json',
    '-d', JSON.stringify({
      chat_id: chatId,
      text: `<code>${escapeHtml(caption)}</code>`,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  ]);

  // 4) Tin riêng chỉ chứa Bình luận mồi (chạm hoặc Copy tin là ra nguyên văn sạch)
  telegramCurl(token, 'sendMessage', [
    '-H', 'Content-Type: application/json',
    '-d', JSON.stringify({
      chat_id: chatId,
      text: `<code>${escapeHtml(seedComment)}</code>`,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  ]);

  const telegramSentAt = new Date().toISOString();
  const updatedCup =
    updateCupInStore(cup.id, (prev) => ({
      ...prev,
      telegramSentAt,
    })) ?? { ...cup, telegramSentAt };

  return {
    cup: updatedCup,
    telegramSentAt,
    fileName,
    sizeBytes: stat.size,
    ...(coverFileName ? { coverFileName } : {}),
  };
}
