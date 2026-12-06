/**
 * agy-dao-dien — Giao Bước 3 (xuất JSON) của skill `dao-dien-tra-nguoi` cho Antigravity CLI (`agy`),
 * rồi tự chạy `check-goi`, gửi lỗi lại cho agy sửa trong cùng cuộc trò chuyện, tối đa N vòng.
 *
 * Cách dùng:
 *   node scripts/agy-dao-dien.mjs --cau "<câu đã chốt, giữ nguyên văn>" [tuỳ chọn]
 *
 * Tuỳ chọn:
 *   --phuong-an "<mô tả cú lật đã chốt ở Bước 2>"  (không có → agy tự chọn phương án mạnh nhất)
 *   --goi                 Xuất Gói Chén (`phien_ban_goi: 1`) thay vì Làn tự do mặc định
 *   --model <id>          Mặc định `gemini-4-neon-medium` (xem `agy models`)
 *   --vong <n>            Số vòng sửa lỗi tối đa sau lần đầu, mặc định 2
 *   --ten <slug>          Tên file ra, mặc định theo giờ chạy
 *   --preview             Qua check-goi thì dựng ảnh bằng `npm run preview`
 *
 * Kết quả: `output/agy/<ten>.json` (+ `<ten>.png` nếu --preview), log từng vòng ở `output/agy/<ten>.log`.
 * agy chạy ở `--mode plan` nên không sửa file nào trong repo; chỉ script này ghi vào `output/agy/`.
 * Biến môi trường: `AGY_BIN` (mặc định `~/.local/bin/agy`).
 * Thoát 0 khi qua check-goi, 1 khi hết vòng mà vẫn lỗi hoặc agy lỗi.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT_DIR = path.join(ROOT, 'output', 'agy');
const AGY = process.env.AGY_BIN || path.join(os.homedir(), '.local', 'bin', 'agy');

function parseArgs(argv) {
  const o = { goi: false, preview: false, model: 'gemini-4-neon-medium', vong: 2 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--cau') o.cau = next();
    else if (a === '--phuong-an') o.phuongAn = next();
    else if (a === '--goi') o.goi = true;
    else if (a === '--preview') o.preview = true;
    else if (a === '--model') o.model = next();
    else if (a === '--vong') o.vong = Number(next());
    else if (a === '--ten') o.ten = next();
    else {
      console.error(`Không hiểu tham số: ${a}`);
      process.exit(1);
    }
  }
  return o;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.cau) {
  console.error('Cách dùng: node scripts/agy-dao-dien.mjs --cau "<câu đã chốt>" [--phuong-an "..."] [--goi] [--model id] [--vong n] [--ten slug] [--preview]');
  process.exit(1);
}
if (!fs.existsSync(AGY)) {
  console.error(`Không thấy agy ở ${AGY}. Đặt AGY_BIN nếu agy nằm chỗ khác.`);
  process.exit(1);
}
if (!Number.isInteger(opts.vong) || opts.vong < 0) opts.vong = 2;

const ten = opts.ten || `chen-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`;
fs.mkdirSync(OUT_DIR, { recursive: true });
const jsonPath = path.join(OUT_DIR, `${ten}.json`);
const logPath = path.join(OUT_DIR, `${ten}.log`);
const log = (s) => {
  console.log(s);
  fs.appendFileSync(logPath, `${s}\n`);
};

function firstPrompt() {
  const lan = opts.goi
    ? 'Lối tắt GÓI CHÉN: bám references/goi-chen.md, references/thu-vien.md và mẫu references/q001.json.'
    : 'LÀN TỰ DO (mặc định): bám references/lan-tu-do.md và mẫu references/c19.json.';
  const phuongAn = opts.phuongAn
    ? `Phương án cú lật chủ kênh đã chốt ở Bước 2: ${opts.phuongAn}`
    : 'Chủ kênh để bạn tự chọn phương án cú lật mạnh nhất ở Bước 2.';
  return [
    'KHÔNG sửa hay tạo file nào trong repo.',
    'Đọc .agents/skills/dao-dien-tra-nguoi/SKILL.md và các file references nó chỉ định.',
    lan,
    `Câu đã chốt (giữ NGUYÊN VĂN, kể cả ký hiệu nhịp " / " và "+"): ${opts.cau}`,
    'Coi như Bước 1 đã chốt.',
    phuongAn,
    'Chỉ trả về đúng 1 khối JSON của Bước 3, không chữ nào khác, không markdown fence.',
  ].join('\n');
}

function callAgy(prompt, conversationId) {
  const args = ['-p', prompt, '--mode', 'plan', '--model', opts.model, '--output-format', 'json'];
  if (conversationId) args.unshift('--conversation', conversationId);
  const r = spawnSync(AGY, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`agy thoát mã ${r.status}: ${(r.stderr || '').slice(-800)}`);
  const d = JSON.parse(r.stdout);
  if (d.status !== 'SUCCESS') throw new Error(`agy trả trạng thái ${d.status}`);
  return d;
}

function extractJson(text) {
  const s = text.indexOf('{');
  const e = text.lastIndexOf('}');
  if (s < 0 || e <= s) throw new Error('Phản hồi không có khối JSON');
  const raw = text.slice(s, e + 1);
  return JSON.stringify(JSON.parse(raw), null, 2);
}

function checkGoi(file) {
  const r = spawnSync('npx', ['tsx', 'scripts/check-goi.mjs', file], { cwd: ROOT, encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`
    .split('\n')
    .filter((l) => !l.startsWith('npm notice'))
    .join('\n')
    .trim();
  return { ok: r.status === 0, out };
}

let conversationId;
let prompt = firstPrompt();
let ok = false;
const t0 = Date.now();

for (let vong = 0; vong <= opts.vong; vong++) {
  log(`\n── Vòng ${vong + 1}/${opts.vong + 1} · agy ${opts.model} ──`);
  let d;
  try {
    d = callAgy(prompt, conversationId);
  } catch (err) {
    log(`❌ ${err.message}`);
    break;
  }
  conversationId = d.conversation_id;
  log(`agy xong (${conversationId}) · ${d.usage?.total_tokens ?? '?'} token`);

  let json;
  try {
    json = extractJson(d.response || '');
  } catch (err) {
    log(`⚠️ JSON hỏng: ${err.message} · agy trả: ${(d.response || '').slice(0, 400)}`);
    prompt = `Phản hồi vừa rồi không phải JSON hợp lệ (${err.message}). Trả lại đúng 1 khối JSON đầy đủ, không chữ nào khác.`;
    continue;
  }
  fs.writeFileSync(jsonPath, `${json}\n`);

  const c = checkGoi(jsonPath);
  log(c.out);
  if (c.ok) {
    ok = true;
    break;
  }
  prompt = [
    'check-goi báo lỗi với JSON vừa rồi:',
    c.out,
    'Sửa đúng các lỗi trên, giữ nguyên phần còn lại và giữ nguyên văn câu. Chỉ trả về JSON đầy đủ, không chữ nào khác.',
  ].join('\n');
}

const giay = Math.round((Date.now() - t0) / 1000);
if (!ok) {
  log(`\n❌ Chưa qua check-goi sau ${giay}s. JSON cuối: ${jsonPath} · log: ${logPath}`);
  process.exit(1);
}

log(`\n✅ QUA check-goi sau ${giay}s → ${jsonPath}`);
if (opts.preview) {
  const png = path.join(OUT_DIR, `${ten}.png`);
  const r = spawnSync('node', ['scripts/run-preview.mjs', jsonPath, `--out=${png}`], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  log(r.status === 0 ? `🖼  Ảnh preview: ${png}` : `⚠️ Preview lỗi: ${(r.stderr || r.stdout || '').slice(-800)}`);
}
log(`Dán ${jsonPath} vào Studio (Dán Gói Chén) để xem lần cuối và xuất MP4.`);
