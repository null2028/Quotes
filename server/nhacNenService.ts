import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  FOLEY_SAMPLE_RATE,
  TRUE_PEAK_CEILING_LINEAR,
} from '../src/engine/foleyEngine';
import { AudioMode, MusicTrackMode } from '../src/schemas/videoSchema';

const PROJECT_ROOT = path.resolve(__dirname, '..');
export const NHAC_NEN_DIR = path.resolve(PROJECT_ROOT, 'nhac-nen');
export const ALLOWED_MUSIC_EXTENSIONS = new Set(['mp3', 'wav', 'm4a']);
export const MAX_MUSIC_UPLOAD_BYTES = 30 * 1024 * 1024;
export const MUSIC_FADE_IN_SEC = 0.4;
export const MUSIC_FADE_OUT_SEC = 1.2;

export interface MusicTrackMeta {
  fileName: string;
  sizeBytes: number;
  durationSec: number | null;
  url: string;
}

export function sanitizeMusicTrackFileName(rawName: string): string {
  const trimmed = String(rawName ?? '').trim();
  if (!trimmed) {
    throw new Error('Tên file nhạc trống.');
  }
  if (
    trimmed.includes('\0') ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..') ||
    trimmed.startsWith('.')
  ) {
    throw new Error(`Tên file nhạc không hợp lệ: "${trimmed}"`);
  }
  const safeBase = path.basename(trimmed);
  if (safeBase !== trimmed || safeBase.startsWith('.')) {
    throw new Error(`Tên file nhạc không hợp lệ: "${trimmed}"`);
  }
  const dotIdx = safeBase.lastIndexOf('.');
  if (dotIdx <= 0) {
    throw new Error(`File nhạc phải có phần mở rộng hợp lệ: "${trimmed}"`);
  }
  const extNoDot = safeBase.slice(dotIdx + 1).toLowerCase();
  if (!ALLOWED_MUSIC_EXTENSIONS.has(extNoDot)) {
    throw new Error(
      `Định dạng "${extNoDot}" không được hỗ trợ (chỉ hỗ trợ mp3, wav, m4a).`
    );
  }
  const resolved = path.resolve(NHAC_NEN_DIR, safeBase);
  if (!resolved.startsWith(NHAC_NEN_DIR + path.sep)) {
    throw new Error(`Đường dẫn file nhạc vượt ngoài thư mục cho phép.`);
  }
  return safeBase;
}

export function resolveMusicTrackAbsolutePath(rawName: string): {
  fileName: string;
  absPath: string;
} {
  const fileName = sanitizeMusicTrackFileName(rawName);
  const absPath = path.resolve(NHAC_NEN_DIR, fileName);
  return { fileName, absPath };
}

export function probeAudioDurationSec(
  filePath: string,
  ffprobeBin: string,
  env: NodeJS.ProcessEnv
): number | null {
  try {
    const out = execFileSync(
      ffprobeBin,
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { env, encoding: 'utf8' }
    ).trim();
    const num = Number.parseFloat(out);
    if (!Number.isFinite(num) || num <= 0) return null;
    return Number(num.toFixed(3));
  } catch {
    return null;
  }
}

export function listMusicTracks(
  ffprobeBin: string,
  env: NodeJS.ProcessEnv
): MusicTrackMeta[] {
  fs.mkdirSync(NHAC_NEN_DIR, { recursive: true });
  const entries = fs.readdirSync(NHAC_NEN_DIR, { withFileTypes: true });
  const tracks: MusicTrackMeta[] = [];
  for (const ent of entries) {
    if (!ent.isFile() || ent.name.startsWith('.')) continue;
    let safeName: string;
    try {
      safeName = sanitizeMusicTrackFileName(ent.name);
    } catch {
      continue;
    }
    const absPath = path.resolve(NHAC_NEN_DIR, safeName);
    const stat = fs.statSync(absPath);
    tracks.push({
      fileName: safeName,
      sizeBytes: stat.size,
      durationSec: probeAudioDurationSec(absPath, ffprobeBin, env),
      url: `/api/nhac-nen/file/${encodeURIComponent(safeName)}`,
    });
  }
  tracks.sort((a, b) => a.fileName.localeCompare(b.fileName, 'vi'));
  return tracks;
}

export function saveUploadedMusicTrack(
  rawName: string,
  buffer: Buffer,
  ffprobeBin: string,
  env: NodeJS.ProcessEnv
): MusicTrackMeta {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('File tải lên trống.');
  }
  if (buffer.length > MAX_MUSIC_UPLOAD_BYTES) {
    throw new Error(
      `File vượt giới hạn ${(MAX_MUSIC_UPLOAD_BYTES / (1024 * 1024)).toFixed(0)} MB.`
    );
  }
  const { fileName, absPath } = resolveMusicTrackAbsolutePath(rawName);
  fs.mkdirSync(NHAC_NEN_DIR, { recursive: true });
  const tmpPath = `${absPath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, absPath);

  const durationSec = probeAudioDurationSec(absPath, ffprobeBin, env);
  if (durationSec === null) {
    try {
      fs.unlinkSync(absPath);
    } catch {
      // ignore cleanup error
    }
    throw new Error(`File "${fileName}" không đọc được thời lượng audio hợp lệ.`);
  }
  return {
    fileName,
    sizeBytes: buffer.length,
    durationSec,
    url: `/api/nhac-nen/file/${encodeURIComponent(fileName)}`,
  };
}

function extractWavDataChunk(wavBuf: Buffer): Buffer {
  let offset = 12;
  while (offset + 8 <= wavBuf.length) {
    const chunkId = wavBuf.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuf.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      return wavBuf.subarray(
        offset + 8,
        Math.min(wavBuf.length, offset + 8 + chunkSize)
      );
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return wavBuf.subarray(Math.min(44, wavBuf.length));
}

function softLimitSample(v: number): number {
  const ceiling = TRUE_PEAK_CEILING_LINEAR;
  if (Math.abs(v) <= ceiling * 0.9) return v;
  return ceiling * Math.tanh(v / ceiling);
}

function encodeStereoFloatToWav16Buffer(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number
): Buffer {
  const totalSamples = left.length;
  const dataSize = totalSamples * 4;
  const buf = Buffer.allocUnsafe(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // Stereo
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);

  let pos = 44;
  for (let i = 0; i < totalSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l * 32767), pos);
    buf.writeInt16LE(Math.round(r * 32767), pos + 2);
    pos += 4;
  }
  return buf;
}

export function buildCupAudioWavWithMusic(params: {
  foleyWavBytes: Uint8Array;
  durationSec: number;
  audioMode: AudioMode;
  bgm: {
    trackFile: string;
    trackStartSec?: number;
    trackGainDb?: number;
    trackMode?: MusicTrackMode;
  };
  ffmpegBin: string;
  ffprobeBin: string;
  env: NodeJS.ProcessEnv;
}): Buffer {
  const { fileName, absPath } = resolveMusicTrackAbsolutePath(params.bgm.trackFile);
  if (!fs.existsSync(absPath)) {
    throw new Error(
      `Không tìm thấy file nhạc "${fileName}" trong thư mục nhac-nen/.`
    );
  }

  const startSec = Math.max(0, Number(params.bgm.trackStartSec ?? 0) || 0);
  const gainDb = Number.isFinite(params.bgm.trackGainDb)
    ? Number(params.bgm.trackGainDb)
    : -18;
  const trackMode: MusicTrackMode = params.bgm.trackMode ?? 'MIX';
  const durationSec = Math.max(1, params.durationSec);

  const trackDuration = probeAudioDurationSec(
    absPath,
    params.ffprobeBin,
    params.env
  );
  if (trackDuration === null) {
    throw new Error(`Không đọc được thời lượng file nhạc "${fileName}".`);
  }
  const availableSec = trackDuration - startSec;
  if (availableSec < durationSec - 0.05) {
    throw new Error(
      `File nhạc "${fileName}" từ mốc ${startSec.toFixed(1)}s chỉ còn ${Math.max(
        0,
        availableSec
      ).toFixed(2)}s, ngắn hơn độ dài video cần (${durationSec.toFixed(
        2
      )}s). Không tự lặp — hãy chọn đoạn sớm hơn hoặc file dài hơn.`
    );
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tn-nhac-'));
  try {
    // Bước 1: đo loudness của đoạn nhạc cần cắt (chuẩn -14 LUFS / -1.5 dBTP)
    const pass1 = spawnSync(
      params.ffmpegBin,
      [
        '-ss',
        startSec.toFixed(3),
        '-t',
        durationSec.toFixed(3),
        '-i',
        absPath,
        '-vn',
        '-af',
        'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json',
        '-f',
        'null',
        '-',
      ],
      { env: params.env, encoding: 'utf8' }
    );
    const stderr1 = pass1.stderr || '';
    const jsonMatch = stderr1.match(/\{[\s\S]*"input_i"\s*:[\s\S]*\}/);
    let normFilter = 'loudnorm=I=-14:TP=-1.5:LRA=11';
    if (jsonMatch) {
      try {
        const stats = JSON.parse(jsonMatch[0]) as Record<string, string>;
        if (stats.input_i && stats.input_tp && stats.input_lra && stats.input_thresh && stats.target_offset) {
          normFilter = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${stats.input_i}:measured_TP=${stats.input_tp}:measured_LRA=${stats.input_lra}:measured_thresh=${stats.input_thresh}:offset=${stats.target_offset}:linear=true`;
        }
      } catch {
        // fallback to 1-pass loudnorm
      }
    }

    // Bước 2: cắt + chuẩn hoá tuyến tính về 48kHz stereo PCM 16-bit WAV
    const normWavPath = path.join(tmpDir, 'norm.wav');
    execFileSync(
      params.ffmpegBin,
      [
        '-y',
        '-v',
        'error',
        '-ss',
        startSec.toFixed(3),
        '-t',
        durationSec.toFixed(3),
        '-i',
        absPath,
        '-vn',
        '-af',
        normFilter,
        '-ar',
        String(FOLEY_SAMPLE_RATE),
        '-ac',
        '2',
        '-acodec',
        'pcm_s16le',
        normWavPath,
      ],
      { env: params.env }
    );

    const musicRawPcm = extractWavDataChunk(fs.readFileSync(normWavPath));
    const sr = FOLEY_SAMPLE_RATE;
    const totalSamples = Math.round(durationSec * sr);
    const availMusicSamples = Math.floor(musicRawPcm.length / 4);

    const gainLinear = Math.pow(10, gainDb / 20);
    const fadeInSamples = Math.round(MUSIC_FADE_IN_SEC * sr);
    const fadeOutSamples = Math.round(MUSIC_FADE_OUT_SEC * sr);
    const fadeOutStart = Math.max(0, totalSamples - fadeOutSamples);

    const outLeft = new Float32Array(totalSamples);
    const outRight = new Float32Array(totalSamples);

    const foleyData =
      trackMode === 'MIX' && params.audioMode !== 'TIKTOK_SILENT'
        ? extractWavDataChunk(Buffer.from(params.foleyWavBytes))
        : null;
    const foleyTotalSamples = foleyData ? Math.floor(foleyData.length / 4) : 0;

    for (let i = 0; i < totalSamples; i++) {
      let mL = 0;
      let mR = 0;
      if (i < availMusicSamples) {
        mL = musicRawPcm.readInt16LE(i * 4) / 32768;
        mR = musicRawPcm.readInt16LE(i * 4 + 2) / 32768;
      }

      let fade = 1;
      if (fadeInSamples > 0 && i < fadeInSamples) {
        fade *= i / fadeInSamples;
      }
      if (fadeOutSamples > 0 && i >= fadeOutStart) {
        const rem = Math.max(0, totalSamples - 1 - i);
        fade *= rem / fadeOutSamples;
      }

      const scaledL = mL * gainLinear * fade;
      const scaledR = mR * gainLinear * fade;

      let fL = 0;
      let fR = 0;
      if (foleyData && i < foleyTotalSamples) {
        fL = foleyData.readInt16LE(i * 4) / 32768;
        fR = foleyData.readInt16LE(i * 4 + 2) / 32768;
      }

      outLeft[i] = softLimitSample(fL + scaledL);
      outRight[i] = softLimitSample(fR + scaledR);
    }

    return encodeStereoFloatToWav16Buffer(outLeft, outRight, sr);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
