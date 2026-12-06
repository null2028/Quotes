#!/usr/bin/env node
/**
 * Đẩy trọn gói 1 Chén Trà Nguội (MP4 + Caption + Bình luận mồi) sang Telegram.
 *
 * Cách dùng:
 *   node scripts/push-telegram.mjs 48
 *   node scripts/push-telegram.mjs quote-048 --force
 *   node scripts/push-telegram.mjs 48 --doc        # gửi dạng file gốc (không nén)
 *   node scripts/push-telegram.mjs 48 --dry-run    # xem trước, không gửi thật
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!(key in process.env) || !process.env[key]) {
      process.env[key] = val;
    }
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeCupId(arg) {
  if (!arg) return null;
  if (/^quote-\d+$/i.test(arg)) return arg.toLowerCase();
  if (/^\d+$/.test(arg)) return `quote-${arg.padStart(3, '0')}`;
  return arg;
}

function formatSlot(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'sang' || s === 'morning') return 'Sáng';
  if (s === 'trua') return 'Trưa';
  if (s === 'chieu' || s === 'anytime') return 'Chiều';
  if (s === 'toi' || s === 'night') return 'Tối';
  return raw || 'Chưa đặt';
}

function resolveVideoPath(cupId, cupData) {
  const videoUrl = cupData.videoUrl || '';
  if (videoUrl) {
    const cleanRel = decodeURIComponent(videoUrl.split('?')[0]).replace(/^\/+/, '');
    const candidate = path.join(ROOT_DIR, cleanRel);
    if (fs.existsSync(candidate)) return candidate;
  }
  const outDir = path.join(ROOT_DIR, 'output', cupId);
  if (fs.existsSync(outDir)) {
    const mp4s = fs.readdirSync(outDir).filter((f) => f.toLowerCase().endsWith('.mp4'));
    const preferred = mp4s.find((f) => f.includes('(nhac)')) || mp4s[0];
    if (preferred) return path.join(outDir, preferred);
  }
  return null;
}

function resolveCoverPath(cupId) {
  const outDir = path.join(ROOT_DIR, 'output', cupId);
  if (!fs.existsSync(outDir)) return null;
  const pngs = fs.readdirSync(outDir).filter((f) => f.toLowerCase().endsWith('.png'));
  return pngs[0] ? path.join(outDir, pngs[0]) : null;
}

function telegramCurl(token, method, curlArgs) {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const raw = execFileSync('curl', ['-sS', '-X', 'POST', url, ...curlArgs], {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error(`Telegram ${method} trả về không phải JSON: ${raw.slice(0, 200)}`);
  }
  if (!json.ok) {
    throw new Error(`Telegram ${method} lỗi: ${json.description || raw}`);
  }
  return json.result;
}

async function main() {
  loadEnv(path.join(ROOT_DIR, '.env'));

  const args = process.argv.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith('--')));
  const cupArg = args.find((a) => !a.startsWith('--'));
  const cupId = normalizeCupId(cupArg);

  if (!cupId) {
    console.error('Cách dùng: node scripts/push-telegram.mjs <số_chén> [--force] [--doc] [--dry-run]');
    process.exit(1);
  }

  const cupPath = path.join(ROOT_DIR, 'data', 'cups', `${cupId}.json`);
  if (!fs.existsSync(cupPath)) {
    console.error(`Không tìm thấy file Chén: ${cupPath}`);
    process.exit(1);
  }

  const cup = JSON.parse(fs.readFileSync(cupPath, 'utf8'));
  const props = cup.props || {};
  const scriptGoc = cup.scriptGoc || {};

  const cupNum = cup.cupNumber || cupId.replace('quote-', '');
  const title = props.title || scriptGoc.title || cupId;
  const slot = formatSlot(props.gioDang || scriptGoc.gioDang || props.publishSlot);
  const caption = (props.customCaption || scriptGoc.customCaption || cup.captionText || '').trim();
  const seedComment = (props.seedComment || scriptGoc.seedComment || '').trim();
  const videoPath = resolveVideoPath(cupId, cup);
  const coverPath = resolveCoverPath(cupId);

  if (cup.telegramSentAt && !flags.has('--force') && !flags.has('--dry-run')) {
    console.log(`Chén ${cupNum} đã đẩy Telegram lúc ${cup.telegramSentAt}. Thêm --force nếu muốn gửi lại.`);
    process.exit(0);
  }

  if (!flags.has('--allow-incomplete')) {
    const missing = [];
    if (!videoPath) missing.push('video MP4');
    if (!caption) missing.push('caption');
    if (!seedComment) missing.push('bình luận mồi');
    if (missing.length > 0) {
      console.error(`Chén ${cupNum} còn thiếu: ${missing.join(', ')}. (Thêm --allow-incomplete nếu vẫn muốn gửi)`);
      process.exit(1);
    }
  }

  const headerLine = `🍵 <b>Chén ${escapeHtml(cupNum)} — ${escapeHtml(title)}</b> | Khung: ${escapeHtml(slot)}`;
  const copyBlocks = [
    headerLine,
    '',
    '📝 <b>Caption (chạm để copy):</b>',
    `<code>${escapeHtml(caption || '(trống)')}</code>`,
    '',
    '💬 <b>Bình luận mồi (chạm để copy):</b>',
    `<code>${escapeHtml(seedComment || '(trống)')}</code>`,
  ].join('\n');

  if (flags.has('--dry-run')) {
    console.log('=== DRY RUN ===');
    console.log('Video:', videoPath || '(không có)');
    console.log('\n--- Tin nhắn copy ---\n');
    console.log(copyBlocks);
    process.exit(0);
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error('Thiếu TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID trong .env');
    process.exit(1);
  }

  if (videoPath) {
    const stat = fs.statSync(videoPath);
    const sizeMb = (stat.size / (1024 * 1024)).toFixed(2);
    const filename = path.basename(videoPath);
    const asVideo = flags.has('--video');
    console.log(`Đang gửi ${asVideo ? 'video nén' : 'file gốc không nén'} (${sizeMb} MB): ${filename}...`);

    const field = asVideo ? 'video' : 'document';
    const safePath = videoPath.replace(/"/g, '\\"');
    const curlArgs = [
      '-F', `chat_id=${chatId}`,
      '-F', `caption=🍵 Chén ${cupNum} — ${title} | Khung: ${slot}`,
      '-F', `${field}=@"${safePath}"`,
    ];
    if (asVideo) curlArgs.push('-F', 'supports_streaming=true');

    telegramCurl(token, asVideo ? 'sendVideo' : 'sendDocument', curlArgs);
  }

  if (coverPath) {
    const coverStat = fs.statSync(coverPath);
    const coverMb = (coverStat.size / (1024 * 1024)).toFixed(2);
    const coverName = path.basename(coverPath);
    console.log(`Đang gửi ảnh bìa gốc (${coverMb} MB): ${coverName}...`);
    const safeCover = coverPath.replace(/"/g, '\\"');
    telegramCurl(token, 'sendDocument', [
      '-F', `chat_id=${chatId}`,
      '-F', `caption=🖼 Ảnh bìa Chén ${cupNum} — ${title}`,
      '-F', `document=@"${safeCover}"`,
    ]);
  }

  if (caption) {
    telegramCurl(token, 'sendMessage', [
      '-H', 'Content-Type: application/json',
      '-d', JSON.stringify({
        chat_id: chatId,
        text: `<code>${escapeHtml(caption)}</code>`,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    ]);
  }

  if (seedComment) {
    telegramCurl(token, 'sendMessage', [
      '-H', 'Content-Type: application/json',
      '-d', JSON.stringify({
        chat_id: chatId,
        text: `<code>${escapeHtml(seedComment)}</code>`,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    ]);
  }

  cup.telegramSentAt = new Date().toISOString();
  fs.writeFileSync(cupPath, JSON.stringify(cup, null, 2) + '\n', 'utf8');
  console.log(`✅ Đã đẩy Chén ${cupNum} sang Telegram và lưu telegramSentAt vào ${cupId}.json`);
}

main().catch((err) => {
  console.error('❌', err.message);
  process.exit(1);
});
