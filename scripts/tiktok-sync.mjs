#!/usr/bin/env node
/**
 * scripts/tiktok-sync.mjs
 * Đồng bộ chỉ số TikTok (link lẻ, quét toàn kênh @tranguoi.15s, hoặc gộp số TikTok Studio)
 * vào data/tiktok-intel.json và đẩy ngược trạng thái + TN-Score lên Airtable (Tủ Chén & Lịch Đăng).
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_BASE_ID = 'app9rk1rYkbXuIi3e';
const DEFAULT_TU_CHEN_TABLE_ID = 'tblUvm81GfyOYZ4jH';
const FALLBACK_ROOT = '/Volumes/Data/Quotes';
const TRA_NGUOI_IDS = new Set(['tranguoi.15s', 'tranguoi', '7706000972502270984']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const roundTo = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

function toNum(val) {
  if (val === undefined || val === null || val === '') return undefined;
  const n = typeof val === 'number' ? val : Number(String(val).replace(/,/g, '').trim());
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function resolveRoot(explicit) {
  if (explicit) return path.resolve(explicit);
  const parent = path.resolve(__dirname, '..');
  return fs.existsSync(path.join(parent, 'data/cups')) ? parent : FALLBACK_ROOT;
}

function resolveYtDlp() {
  for (const p of ['/opt/homebrew/bin/yt-dlp', '/usr/local/bin/yt-dlp']) {
    if (fs.existsSync(p)) return p;
  }
  return 'yt-dlp';
}

function normHandle(raw) {
  const c = String(raw || '').trim().replace(/^@+/, '');
  return c ? `@${c}` : '';
}

function extractVideoId(url) {
  const m = String(url || '').match(/\/(?:video|photo)\/(\d{8,25})/);
  return m ? m[1] : undefined;
}

function extractHashtags(caption) {
  const found = String(caption || '').match(/#[\p{L}\p{N}_]+/gu) || [];
  return Array.from(new Set(found.map((t) => t.trim())));
}

function detectSource(handle, url) {
  const h = String(handle || '').replace(/^@+/, '').toLowerCase();
  const u = String(url || '').toLowerCase();
  return TRA_NGUOI_IDS.has(h) || u.includes('tranguoi.15s') || u.includes('/@tranguoi')
    ? 'tra_nguoi'
    : 'reference';
}

function normText(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/#[\w]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadCups(cupsDir) {
  if (!fs.existsSync(cupsDir)) return [];
  return fs
    .readdirSync(cupsDir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      try {
        const d = JSON.parse(fs.readFileSync(path.join(cupsDir, f), 'utf-8'));
        const p = d.props || {};
        const segs = Array.isArray(p.segments) ? p.segments : [];
        return {
          id: d.id || f.replace(/\.json$/, ''),
          num: parseInt(String(d.cupNumber || ''), 10) || null,
          title: String(p.title || '').trim(),
          pivot: String(p.pivotWord || '').trim(),
          caption: String(p.customCaption || d.captionText || '').trim(),
          text: segs.filter((s) => typeof s === 'string').join(' '),
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function normCupArg(raw) {
  if (!raw) return undefined;
  const s = String(raw).trim().toLowerCase();
  if (/^quote-\d{3}$/.test(s)) return s;
  const m = s.match(/(\d{1,3})/);
  return m ? `quote-${String(parseInt(m[1], 10)).padStart(3, '0')}` : raw;
}

function autoMatchCup(caption, cups) {
  const raw = String(caption || '');
  if (!raw.trim()) return undefined;
  const explicit = raw.match(/ch[eé]n\s*0*(\d{1,3})\b/i);
  if (explicit) {
    const found = cups.find((c) => c.num === parseInt(explicit[1], 10));
    if (found) return found.id;
  }
  const capNorm = normText(raw);
  const tokens = new Set(capNorm.split(' ').filter((w) => w.length >= 2));
  if (!tokens.size) return undefined;
  let best = { id: undefined, score: 0 };
  for (const c of cups) {
    const tNorm = normText(c.title);
    const cTokens = new Set(normText(`${c.title} ${c.pivot} ${c.caption} ${c.text}`).split(' ').filter((w) => w.length >= 2));
    let hit = 0;
    for (const w of tokens) if (cTokens.has(w)) hit += 1;
    let score = hit / Math.max(4, tokens.size);
    if (tNorm.length >= 4 && capNorm.includes(tNorm)) score += 0.35;
    if (score > best.score) best = { id: c.id, score };
  }
  return best.score >= 0.45 ? best.id : undefined;
}

function computeTnScore(latest, durationSec) {
  const v = typeof latest.views === 'number' && latest.views > 0 ? latest.views : 0;
  const sh = v > 0 && typeof latest.shares === 'number' ? roundTo((latest.shares / v) * 100, 2) : 0;
  const sv = v > 0 && typeof latest.saves === 'number' ? roundTo((latest.saves / v) * 100, 2) : 0;
  const cm = v > 0 && typeof latest.comments === 'number' ? roundTo((latest.comments / v) * 100, 2) : 0;
  const wr = latest.avgWatchSec > 0 && durationSec > 0 ? roundTo(latest.avgWatchSec / durationSec, 2) : 0;
  const cr = latest.completionRate >= 0 ? roundTo(latest.completionRate, 1) : 0;
  if (!(cr > 0 || wr > 0 || sh > 0 || sv > 0 || cm > 0)) return null;
  const total = roundTo(
    Math.min(cr / 80, 1.25) * 30 +
      Math.min(wr / 1.1, 1.35) * 25 +
      Math.min(sh / 1.2, 1.5) * 20 +
      Math.min(sv / 2.5, 1.5) * 15 +
      Math.min(cm / 0.5, 1.5) * 10,
    1
  );
  const badge = total >= 110 ? '🚀 Bứt phá' : total >= 75 ? '🌿 Giữ nhịp' : total >= 50 ? '🌤️ Tối ưu' : '⚠️ Cảnh báo';
  return {
    totalScore: total,
    summaryLine: `${total.toFixed(1)}đ · ${badge} (C:${cr}% · W:${wr}x · Sh:${sh}% · Sv:${sv}% · Cm:${cm}%)`,
  };
}

function mergeDefined(baseObj, patchObj) {
  const out = { ...(baseObj || {}) };
  for (const [k, v] of Object.entries(patchObj || {})) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function upsertRecord(store, incoming, cups) {
  const now = new Date().toISOString();
  const cleanUrl = String(incoming.url || '').trim();
  const videoId = String(incoming.videoId || '').trim() || extractVideoId(cleanUrl);
  const idx = store.records.findIndex(
    (r) => (incoming.id && r.id === incoming.id) || (videoId && r.videoId === videoId) || (cleanUrl && r.url === cleanUrl)
  );
  const existing = idx >= 0 ? store.records[idx] : undefined;
  const incomingCap = incoming.caption !== undefined ? String(incoming.caption).trim() : '';
  const caption = incomingCap || (existing?.caption || '');
  const hashtags = incoming.hashtags?.length ? incoming.hashtags : (existing?.hashtags?.length ? existing.hashtags : extractHashtags(caption));
  const authorHandle = normHandle(incoming.authorHandle || existing?.authorHandle);
  const source = incoming.source || existing?.source || detectSource(authorHandle, cleanUrl || existing?.url);
  let linkedCupId = incoming.linkedCupId !== undefined ? (incoming.linkedCupId || undefined) : existing?.linkedCupId;
  if (!linkedCupId && source === 'tra_nguoi') linkedCupId = autoMatchCup(caption, cups);

  const prev = existing?.latest;
  const merged = mergeDefined(prev, { ...(incoming.latest || {}), capturedAt: incoming.latest?.capturedAt || now });
  const keys = ['views', 'likes', 'comments', 'shares', 'saves', 'completionRate', 'avgWatchSec', 'retainedAt2sPct', 'fypPct'];
  const changed = prev && keys.some((k) => prev[k] !== merged[k]);
  const history = [...(existing?.history || []), ...(changed ? [prev] : [])].slice(-20);

  const rec = {
    ...(existing || {}),
    id: existing?.id || incoming.id || (videoId ? `tiktok-${videoId}` : `tiktok-${Date.now()}`),
    url: cleanUrl || existing?.url || '',
    ...(videoId ? { videoId } : {}),
    source,
    ...(linkedCupId ? { linkedCupId } : {}),
    authorHandle,
    ...(incoming.authorName || existing?.authorName ? { authorName: incoming.authorName || existing?.authorName } : {}),
    caption,
    hashtags,
    ...(incoming.durationSec !== undefined ? { durationSec: incoming.durationSec } : {}),
    ...(incoming.publishedAt ? { publishedAt: incoming.publishedAt } : {}),
    ...(incoming.thumbnailUrl ? { thumbnailUrl: incoming.thumbnailUrl } : {}),
    ...(incoming.pillar ? { pillar: incoming.pillar } : {}),
    ...(incoming.hookType !== undefined ? { hookType: incoming.hookType } : {}),
    ...(incoming.notes !== undefined ? { notes: incoming.notes } : {}),
    latest: merged,
    history,
    fetchMethod: (incoming.fetchMethod === 'oembed' && existing?.fetchMethod === 'yt-dlp') ? 'yt-dlp' : (incoming.fetchMethod || existing?.fetchMethod || 'manual'),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (idx >= 0) store.records[idx] = rec;
  else store.records.unshift(rec);
  store.updatedAt = now;

  const delta = prev
    ? {
        views: (merged.views ?? 0) - (prev.views ?? 0),
        likes: (merged.likes ?? 0) - (prev.likes ?? 0),
        comments: (merged.comments ?? 0) - (prev.comments ?? 0),
        shares: (merged.shares ?? 0) - (prev.shares ?? 0),
        saves: (merged.saves ?? 0) - (prev.saves ?? 0),
      }
    : null;
  return { record: rec, isNew: !existing, delta };
}

async function fetchViaStudioApi(url, studioUrl) {
  const base = String(studioUrl || 'http://localhost:3688').replace(/\/+$/, '');
  const resp = await fetch(`${base}/api/tiktok/fetch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const data = await resp.json();
  if (!resp.ok || !data?.preview) {
    throw new Error(data?.error || `Studio API HTTP ${resp.status}`);
  }
  return data.preview;
}

async function fetchVideo(url, ytDlp, opts = {}) {
  const { viaStudio = false, studioUrl = 'http://localhost:3688', cookiesFile } = opts;
  if (viaStudio) {
    return fetchViaStudioApi(url, studioUrl);
  }
  try {
    const ytArgs = [
      ...(cookiesFile ? ['--cookies', cookiesFile] : []),
      '--dump-single-json', '--no-download', '--no-warnings', '--socket-timeout', '15', url,
    ];
    const { stdout } = await execFileAsync(
      ytDlp,
      ytArgs,
      { timeout: 25000, maxBuffer: 12 * 1024 * 1024 }
    );
    const p = JSON.parse(stdout);
    const canonical = String(p.webpage_url || p.url || url).trim();
    const uHandle = canonical.split('/@')[1]?.split(/[/?#]/)[0] || '';
    const rawUp = String(p.uploader || '').trim();
    const authorHandle = normHandle(uHandle || (rawUp && !/^\d+$/.test(rawUp) ? rawUp : '') || p.creator || p.uploader_id);
    const caption = String(p.description || p.title || '').trim();
    const ud = String(p.upload_date || '').trim();
    const publishedAt = /^\d{8}$/.test(ud) ? `${ud.slice(0, 4)}-${ud.slice(4, 6)}-${ud.slice(6, 8)}` : undefined;
    const saves = toNum(p.collect_count ?? p.bookmark_count);
    return {
      url: canonical,
      videoId: String(p.id || '').trim() || extractVideoId(canonical),
      source: detectSource(authorHandle, canonical),
      authorHandle,
      authorName: String(p.creator || p.uploader || '').trim() || undefined,
      caption,
      hashtags: extractHashtags(caption),
      durationSec: toNum(p.duration),
      publishedAt,
      thumbnailUrl: String(p.thumbnail || '').trim() || undefined,
      latest: mergeDefined({ capturedAt: new Date().toISOString() }, {
        views: toNum(p.view_count),
        likes: toNum(p.like_count),
        comments: toNum(p.comment_count),
        shares: toNum(p.repost_count),
        saves,
      }),
      fetchMethod: 'yt-dlp',
    };
  } catch (err) {
    try {
      return await fetchViaStudioApi(url, studioUrl);
    } catch {
      // fallback sang oEmbed
    }
    const resp = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`);
    if (!resp.ok) throw err;
    const d = await resp.json();
    const caption = String(d.title || '').trim();
    const authorHandle = normHandle(d.author_unique_id || url.split('/@')[1]?.split(/[/?#]/)[0]);
    return {
      url,
      videoId: String(d.embed_product_id || '').trim() || extractVideoId(url),
      source: detectSource(authorHandle, url),
      authorHandle,
      authorName: String(d.author_name || '').trim() || undefined,
      caption,
      hashtags: extractHashtags(caption),
      thumbnailUrl: String(d.thumbnail_url || '').trim() || undefined,
      latest: { capturedAt: new Date().toISOString() },
      fetchMethod: 'oembed',
      warning: `yt-dlp lỗi (${String(err?.stderr || err?.message || err).split('\n').filter(Boolean).slice(-1)[0]?.slice(0, 140) || 'unknown'}) -> fallback oEmbed`,
    };
  }
}

function parsePlaylistUrls(stdout) {
  return stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      try {
        const o = JSON.parse(l);
        return o.url || o.webpage_url || null;
      } catch {
        return null;
      }
    })
    .filter((u) => u && /^https?:\/\//i.test(u));
}

async function listChannelUrls(channel, limit, ytDlp, store, cookiesFile) {
  const c = String(channel || 'tranguoi.15s').trim();
  const handleLower = c.replace(/^https?:\/\/[^/]+\/@?/i, '').replace(/^@+/, '').split(/[/?#]/)[0].toLowerCase();
  const url = /^https?:\/\//i.test(c) ? c : `https://www.tiktok.com/@${handleLower}`;

  const runPlaylist = async (target) => {
    const ytArgs = [
      ...(cookiesFile ? ['--cookies', cookiesFile] : []),
      '--flat-playlist', '--dump-json', '--no-warnings', '--playlist-end', String(limit), '--socket-timeout', '15', target,
    ];
    const { stdout } = await execFileAsync(
      ytDlp,
      ytArgs,
      { timeout: 45000, maxBuffer: 16 * 1024 * 1024 }
    );
    return parsePlaylistUrls(stdout);
  };

  try {
    return { urls: await runPlaylist(url), mode: 'channel_url' };
  } catch (err) {
    // Fallback 1: lấy channel_id từ 1 video đã biết của kênh rồi quét qua tiktokuser:<channel_id>
    const known = (store?.records || []).filter((r) => {
      if (!r?.url) return false;
      if (TRA_NGUOI_IDS.has(handleLower)) return r.source === 'tra_nguoi';
      return String(r.authorHandle || '').toLowerCase().includes(handleLower) || r.url.toLowerCase().includes(`/@${handleLower}`);
    });
    for (const seed of known.slice(0, 2)) {
      try {
        const { stdout } = await execFileAsync(
          ytDlp,
          ['--dump-single-json', '--no-download', '--no-warnings', '--socket-timeout', '15', seed.url],
          { timeout: 25000, maxBuffer: 12 * 1024 * 1024 }
        );
        const meta = JSON.parse(stdout);
        const chId = String(meta.channel_id || '').trim();
        if (chId) {
          const urls = await runPlaylist(`tiktokuser:${chId}`);
          if (urls.length) return { urls, mode: 'tiktokuser_channel_id', channelId: chId };
        }
      } catch {
        // thử tiếp fallback sau
      }
    }
    // Fallback 2: làm mới toàn bộ video của kênh đã lưu trong data/tiktok-intel.json
    if (known.length) {
      return {
        urls: known.map((r) => r.url).slice(0, limit),
        mode: 'refresh_known_only',
        warning: `TikTok chặn liệt kê danh sách video của @${handleLower} (secondary user ID); đã tự chuyển sang làm mới ${Math.min(known.length, limit)} video đã lưu.`,
      };
    }
    throw err;
  }
}

function extractCupNum(label) {
  const m = String(label || '').match(/(?:ch[eé]n\s*|quote-)?0*(\d+)/i);
  return m ? parseInt(m[1], 10) : null;
}

const FLD_MA_CHEN = 'fldpFHRnH4PyHXVfZ';
const FLD_TRANG_THAI = 'fldcsu1h5pMqa0sNv';
const FLD_TN_SCORE = 'fldpD9raadJCQFiaK';

function resolveAirtableMcpBin() {
  const home = process.env.HOME || '';
  const cands = [
    home ? path.join(home, '.local/bin/airtable-mcp') : '',
    '/opt/homebrew/bin/airtable-mcp',
    '/usr/local/bin/airtable-mcp',
  ].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return c;
  return 'airtable-mcp';
}

function runAirtableMcp(bin, args, stdinJson) {
  return new Promise((resolve, reject) => {
    const home = process.env.HOME || '';
    const env = {
      ...process.env,
      PATH: `/usr/local/bin:${home ? path.join(home, '.local/bin') : ''}:/opt/homebrew/bin:${process.env.PATH || ''}`,
    };
    const child = spawn(bin, args, { env, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d.toString(); });
    child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(err.trim() || out.trim() || `airtable-mcp exit ${code}`));
      try {
        resolve(JSON.parse(out));
      } catch {
        resolve({ raw: out.trim() });
      }
    });
    if (stdinJson !== undefined) child.stdin.write(JSON.stringify(stdinJson));
    child.stdin.end();
  });
}

async function pushToAirtable(records, apiBase, token, dryRun, cachePath) {
  const cands = records.filter((r) => r.source === 'tra_nguoi' && r.linkedCupId);
  if (!cands.length) return { skipped: true, reason: 'Không có Chén Trà Nguội nào đã ghép linkedCupId.' };

  const useMcp = !token;
  const mcpBin = useMcp ? resolveAirtableMcpBin() : null;

  const req = async (sub, init = {}) => {
    const r = await fetch(`${apiBase}${sub}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    });
    const txt = await r.text();
    const data = txt ? JSON.parse(txt) : {};
    if (!r.ok) throw new Error(`Airtable (${r.status}): ${data?.error?.message || data?.error || r.status}`);
    return data;
  };

  const byNum = new Map();
  if (useMcp) {
    let cursor;
    do {
      const mcpArgs = [
        'list-records-for-table',
        '--baseId', DEFAULT_BASE_ID,
        '--tableId', DEFAULT_TU_CHEN_TABLE_ID,
        '--fieldIds', JSON.stringify([FLD_MA_CHEN, FLD_TRANG_THAI, FLD_TN_SCORE]),
        '--pageSize', '100',
        ...(cursor ? ['--cursor', cursor] : []),
      ];
      const page = await runAirtableMcp(mcpBin, mcpArgs);
      for (const r of page.records || []) {
        const maChen = String(r.cellValuesByFieldId?.[FLD_MA_CHEN] || '');
        const n = extractCupNum(maChen);
        if (n !== null && !byNum.has(n)) byNum.set(n, { id: r.id, maChen });
      }
      cursor = page.nextCursor;
    } while (cursor);
  } else {
    let offset;
    do {
      const qs = new URLSearchParams({ pageSize: '100', ...(offset ? { offset } : {}) });
      const page = await req(`/${DEFAULT_BASE_ID}/${DEFAULT_TU_CHEN_TABLE_ID}?${qs}`);
      for (const r of page.records || []) {
        const maChen = String(r.fields?.['Mã Chén'] || '');
        const n = extractCupNum(maChen);
        if (n !== null && !byNum.has(n)) byNum.set(n, { id: r.id, maChen });
      }
      offset = page.offset;
    } while (offset);
  }

  const patches = [];
  const unmatched = [];
  const seenIds = new Set();
  for (const rec of cands) {
    const target = byNum.get(extractCupNum(rec.linkedCupId));
    if (!target) {
      unmatched.push(rec.linkedCupId);
      continue;
    }
    if (seenIds.has(target.id)) continue;
    seenIds.add(target.id);
    const tn = computeTnScore(rec.latest, rec.durationSec);
    const vTag = typeof rec.latest.views === 'number' ? ` · ${rec.latest.views.toLocaleString('en-US')}v` : '';
    const tnVal = tn
      ? `${tn.summaryLine}${vTag}`
      : (typeof rec.latest.views === 'number'
        ? `Đã đo công khai: ${rec.latest.views.toLocaleString('en-US')}v · ${rec.latest.likes ?? 0}L · ${rec.latest.shares ?? 0}Sh`
        : undefined);
    const fieldsByName = { 'Trạng thái': '✅ Đã đăng TikTok', ...(tnVal ? { 'TN-Score (7 ngày)': tnVal } : {}) };
    const fieldsById = { [FLD_TRANG_THAI]: '✅ Đã đăng TikTok', ...(tnVal ? { [FLD_TN_SCORE]: tnVal } : {}) };
    patches.push({ id: target.id, cupId: rec.linkedCupId, maChen: target.maChen, fieldsByName, fieldsById });
  }

  if (dryRun) return { dryRun: true, method: useMcp ? 'airtable-mcp' : 'rest', wouldUpdate: patches.length, unmatched, patches };

  if (useMcp) {
    for (let i = 0; i < patches.length; i += 50) {
      const chunk = patches.slice(i, i + 50);
      await runAirtableMcp(mcpBin, ['update-records-for-table', '--input', '-'], {
        baseId: DEFAULT_BASE_ID,
        tableId: DEFAULT_TU_CHEN_TABLE_ID,
        typecast: true,
        records: chunk.map((p) => ({ id: p.id, fields: p.fieldsById })),
      });
    }
  } else {
    for (let i = 0; i < patches.length; i += 10) {
      await req(`/${DEFAULT_BASE_ID}/${DEFAULT_TU_CHEN_TABLE_ID}`, {
        method: 'PATCH',
        body: JSON.stringify({ records: patches.slice(i, i + 10).map((p) => ({ id: p.id, fields: p.fieldsByName })), typecast: true }),
      });
    }
  }

  if (patches.length && fs.existsSync(cachePath)) {
    try {
      const cache = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
      const tbl = (cache.tables || []).find((t) => t.id === DEFAULT_TU_CHEN_TABLE_ID);
      if (tbl?.records) {
        const map = new Map(patches.map((p) => [p.id, p.fieldsByName]));
        for (const r of tbl.records) if (map.has(r.id)) r.fields = { ...(r.fields || {}), ...map.get(r.id) };
        cache.syncedAt = new Date().toISOString();
        const tmp = `${cachePath}.tmp-${Date.now()}`;
        fs.writeFileSync(tmp, JSON.stringify(cache, null, 2) + '\n', 'utf-8');
        fs.renameSync(tmp, cachePath);
      }
    } catch {}
  }

  return { method: useMcp ? 'airtable-mcp' : 'rest', updatedCount: patches.length, unmatched, updated: patches.map((p) => ({ cupId: p.cupId, maChen: p.maChen, tnScore: p.fieldsByName['TN-Score (7 ngày)'] })) };
}

function parseArgs(argv) {
  const a = { urls: [], limit: 15, airtable: false, pushAll: false, dryRun: false, json: false, viaStudio: false, studioUrl: 'http://localhost:3688', apiBase: 'https://api.airtable.com/v0' };
  for (let i = 0; i < argv.length; i += 1) {
    const k = argv[i];
    const v = () => argv[++i];
    if (k === '--root') a.root = v();
    else if (k === '--url' || k === '-u') a.urls.push(v());
    else if (k === '--channel' || k === '-c') a.channel = v();
    else if (k === '--limit' || k === '-n') a.limit = Math.max(1, Math.min(50, parseInt(v(), 10) || 15));
    else if (k === '--patch' || k === '-p') a.patch = v();
    else if (k === '--cup') a.cup = v();
    else if (k === '--views') a.views = toNum(v());
    else if (k === '--likes') a.likes = toNum(v());
    else if (k === '--comments') a.comments = toNum(v());
    else if (k === '--shares') a.shares = toNum(v());
    else if (k === '--saves') a.saves = toNum(v());
    else if (k === '--completion') a.completionRate = toNum(v());
    else if (k === '--avg-watch') a.avgWatchSec = toNum(v());
    else if (k === '--retained-2s') a.retainedAt2sPct = toNum(v());
    else if (k === '--fyp') a.fypPct = toNum(v());
    else if (k === '--pillar') a.pillar = v();
    else if (k === '--hook') a.hookType = v();
    else if (k === '--notes') a.notes = v();
    else if (k === '--airtable') a.airtable = true;
    else if (k === '--push-all') { a.pushAll = true; a.airtable = true; }
    else if (k === '--token') a.token = v();
    else if (k === '--api-base') a.apiBase = v();
    else if (k === '--via-studio') a.viaStudio = true;
    else if (k === '--studio-url') a.studioUrl = v();
    else if (k === '--cookies') a.cookies = v();
    else if (k === '--dry-run') a.dryRun = true;
    else if (k === '--json') a.json = true;
    else if (/^https?:\/\//i.test(k)) a.urls.push(k);
  }
  return a;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.channel && !args.urls.length && !args.patch && !args.pushAll) {
    console.log('Dùng: node scripts/tiktok-sync.mjs [--url <url>] [--channel @tranguoi.15s --limit 15] [--patch quote-025 --saves 12 --completion 65] [--airtable --token <pat>] [--dry-run] [--json]');
    process.exit(1);
  }

  const root = resolveRoot(args.root);
  const intelPath = path.join(root, 'data/tiktok-intel.json');
  const cups = loadCups(path.join(root, 'data/cups'));
  const store = fs.existsSync(intelPath)
    ? JSON.parse(fs.readFileSync(intelPath, 'utf-8'))
    : { version: 1, updatedAt: new Date().toISOString(), records: [] };
  const ytDlp = resolveYtDlp();
  const defaultCookies = path.join(root, 'data/tiktok-cookies.txt');
  const cookiesFile = args.cookies ? path.resolve(args.cookies) : (fs.existsSync(defaultCookies) ? defaultCookies : undefined);
  const results = [];
  const errors = [];

  const overrides = {
    views: args.views, likes: args.likes, comments: args.comments, shares: args.shares,
    saves: args.saves, completionRate: args.completionRate, avgWatchSec: args.avgWatchSec,
    retainedAt2sPct: args.retainedAt2sPct, fypPct: args.fypPct,
  };

  if (args.patch) {
    const normCup = normCupArg(args.patch);
    const found = store.records.find((r) => r.id === args.patch || r.videoId === args.patch || r.linkedCupId === args.patch || r.linkedCupId === normCup);
    if (!found) throw new Error(`Không tìm thấy bản ghi khớp "${args.patch}".`);
    results.push(upsertRecord(store, {
      id: found.id, url: found.url, videoId: found.videoId,
      ...(args.cup ? { linkedCupId: normCupArg(args.cup) } : {}),
      ...(args.pillar ? { pillar: args.pillar } : {}),
      ...(args.hookType !== undefined ? { hookType: args.hookType } : {}),
      ...(args.notes !== undefined ? { notes: args.notes } : {}),
      latest: overrides,
    }, cups));
  }

  const urls = [...args.urls];
  let channelMeta = null;
  if (args.channel) {
    channelMeta = await listChannelUrls(args.channel, args.limit, ytDlp, store, cookiesFile);
    for (const u of channelMeta.urls) {
      if (!urls.includes(u)) urls.push(u);
    }
  }

  for (let i = 0; i < urls.length; i += 1) {
    try {
      const f = await fetchVideo(urls[i], ytDlp, { viaStudio: args.viaStudio, studioUrl: args.studioUrl, cookiesFile });
      const single = urls.length === 1;
      results.push({
        ...upsertRecord(store, {
          ...f,
          ...(single && args.cup ? { linkedCupId: normCupArg(args.cup) } : {}),
          ...(single && args.pillar ? { pillar: args.pillar } : {}),
          ...(single && args.hookType !== undefined ? { hookType: args.hookType } : {}),
          ...(single && args.notes !== undefined ? { notes: args.notes } : {}),
          latest: single ? mergeDefined(f.latest, overrides) : f.latest,
        }, cups),
        warning: f.warning,
      });
    } catch (e) {
      errors.push({ url: urls[i], error: e instanceof Error ? e.message : String(e) });
    }
    if (i < urls.length - 1) await sleep(700);
  }

  if (!args.dryRun && results.length) {
    const tmp = `${intelPath}.tmp-${Date.now()}`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2) + '\n', 'utf-8');
    fs.renameSync(tmp, intelPath);
  }

  let airtable = null;
  const airtableTargets = args.pushAll ? store.records : results.map((r) => r.record);
  if (args.airtable && airtableTargets.length) {
    try {
      airtable = await pushToAirtable(
        airtableTargets,
        args.apiBase,
        args.token || '',
        args.dryRun,
        path.join(root, 'data/airtable-cache.json')
      );
    } catch (e) {
      airtable = { error: e instanceof Error ? e.message : String(e) };
    }
  }

  const out = {
    dryRun: args.dryRun,
    ...(channelMeta ? { channelScan: { mode: channelMeta.mode, ...(channelMeta.warning ? { warning: channelMeta.warning } : {}) } } : {}),
    totalSynced: results.length,
    errors,
    records: results.map(({ record, isNew, delta, warning }) => ({
      id: record.id,
      linkedCupId: record.linkedCupId || null,
      publishedAt: record.publishedAt || null,
      views: record.latest.views ?? null,
      likes: record.latest.likes ?? null,
      comments: record.latest.comments ?? null,
      shares: record.latest.shares ?? null,
      saves: record.latest.saves ?? null,
      completionRate: record.latest.completionRate ?? null,
      avgWatchSec: record.latest.avgWatchSec ?? null,
      tnScore: computeTnScore(record.latest, record.durationSec)?.totalScore ?? null,
      isNew,
      delta,
      fetchMethod: record.fetchMethod,
      caption: (record.caption || '').slice(0, 80),
      ...(warning ? { warning } : {}),
    })),
    airtable,
  };

  if (args.json) console.log(JSON.stringify(out, null, 2));
  else {
    console.log(`Đã đồng bộ ${out.totalSynced} video${args.dryRun ? ' (DRY-RUN)' : ''}:`);
    for (const r of out.records) {
      const dv = r.delta?.views ? ` (+${r.delta.views})` : '';
      console.log(`- [${r.linkedCupId || 'chưa ghép'}] ${r.views ?? '-'}v${dv} · ${r.likes ?? '-'}L · ${r.shares ?? '-'}Sh · ${r.saves ?? '-'}Sv | ${r.caption}`);
    }
    if (airtable) console.log('Airtable:', JSON.stringify(airtable));
  }
}

main().catch((e) => {
  console.error('[tiktok-sync]', e instanceof Error ? e.message : String(e));
  process.exit(1);
});
