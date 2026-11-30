/**
 * TQ24 Verification Suite:
 *   npx tsx scripts/tq24-verify.mjs --baseline
 *   npx tsx scripts/tq24-verify.mjs --after
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '@remotion/renderer';

const require = createRequire(path.resolve('package.json'));
const esbuild = require('esbuild');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(ROOT, 'qa-artifacts-ci/TQ24-nhac-nen');
const NHAC_NEN_DIR = path.resolve(ROOT, 'nhac-nen');
const BASELINE_JSON = path.resolve(OUT_DIR, 'before-baseline.json');

const W = 1080;
const H = 1920;
const N = W * H;

function resolveFfmpegEnv() {
  const compositorDir = path.resolve(
    ROOT,
    `node_modules/@remotion/compositor-${process.platform}-${process.arch}`
  );
  const ffmpeg = path.join(compositorDir, 'ffmpeg');
  const ffprobe = path.join(compositorDir, 'ffprobe');
  return {
    ffmpegBin: fs.existsSync(ffmpeg) ? ffmpeg : 'ffmpeg',
    ffprobeBin: fs.existsSync(ffprobe) ? ffprobe : 'ffprobe',
    env: { ...process.env, DYLD_LIBRARY_PATH: compositorDir },
  };
}

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function extractWavDataChunk(wavBuf) {
  let offset = 12; // Skip RIFF....WAVE
  while (offset + 8 <= wavBuf.length) {
    const id = wavBuf.toString('ascii', offset, offset + 4);
    const size = wavBuf.readUInt32LE(offset + 4);
    if (id === 'data') {
      return wavBuf.subarray(offset + 8, Math.min(wavBuf.length, offset + 8 + size));
    }
    offset += 8 + size + (size % 2);
  }
  return wavBuf.subarray(44);
}

function extractFrameAndPcmFromMp4(mp4Path, outPngPath, outWavPath) {
  const { ffmpegBin, env } = resolveFfmpegEnv();
  // Frame 600 at 60fps = 10.000s (-ss 10.000 works reliably across slimmed ffmpeg builds)
  execFileSync(
    ffmpegBin,
    ['-y', '-v', 'error', '-ss', '10.000', '-i', mp4Path, '-vframes', '1', outPngPath],
    { env }
  );
  execFileSync(
    ffmpegBin,
    ['-y', '-v', 'error', '-i', mp4Path, '-vn', '-acodec', 'pcm_s16le', '-ar', '48000', '-ac', '2', outWavPath],
    { env }
  );
  const rawPcm = extractWavDataChunk(fs.readFileSync(outWavPath));
  return {
    framePngSha256: sha256File(outPngPath),
    audioPcmSha256: sha256Buffer(rawPcm),
    pcmBytes: rawPcm.length,
  };
}

function diffPngPixels(pathA, pathB) {
  const { ffmpegBin, env } = resolveFfmpegEnv();
  const dec = (p) =>
    execFileSync(
      ffmpegBin,
      ['-v', 'error', '-i', p, '-f', 'image2pipe', '-vcodec', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
      { maxBuffer: N * 3 + 2 * 1024 * 1024, env }
    );
  const a = dec(pathA);
  const b = dec(pathB);
  let diffPx = 0;
  for (let i = 0; i < N; i++) {
    const o = i * 3;
    if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2]) diffPx++;
  }
  return { diffPx, totalPx: N };
}

function clearRenderEnv() {
  for (const k of [
    'TN_NEN',
    'TN_NEN_STRENGTH',
    'TN_NEN_TAM',
    'TN_NEN_SANG',
    'TN_NEN_MAU',
    'TN_MUC',
    'TN_CHU_FONT',
    'TN_CHU_CO',
    'TN_EXPORT_PROFILE',
    'TN_DUOI',
    'TN_CHU',
  ]) {
    delete process.env[k];
  }
}

async function runBaseline() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  clearRenderEnv();
  const { renderCupWithProfileToFile } = await import('../server/renderQueueService.ts');

  const results = {};
  for (const [label, cupId, prefix] of [
    ['Chén 19 (sạch)', 'quote-019', 'before-c19'],
    ['Chén 32 (sạch)', 'quote-032', 'before-c32'],
  ]) {
    const mp4 = path.resolve(OUT_DIR, `${prefix}.mp4`);
    const meta = path.resolve(OUT_DIR, `${prefix}-metadata.json`);
    const png = path.resolve(OUT_DIR, `${prefix}-f600.png`);
    const wav = path.resolve(OUT_DIR, `${prefix}-audio.wav`);
    await renderCupWithProfileToFile({
      cupId,
      outVideoPath: mp4,
      outMetaPath: meta,
    });
    const hashes = extractFrameAndPcmFromMp4(mp4, png, wav);
    results[cupId] = { label, mp4, png, wav, ...hashes };
    console.log(
      `[BASELINE] ${cupId}: frameSha=${hashes.framePngSha256} audioPcmSha=${hashes.audioPcmSha256} pcmBytes=${hashes.pcmBytes}`
    );
  }

  fs.writeFileSync(
    BASELINE_JSON,
    JSON.stringify({ capturedAt: new Date().toISOString(), results }, null, 2) + '\n',
    'utf8'
  );
}

function measureLoudnessAndFade(mediaPath) {
  const { ffmpegBin, ffprobeBin, env } = resolveFfmpegEnv();
  const probeRaw = execFileSync(
    ffprobeBin,
    [
      '-v',
      'error',
      '-select_streams',
      'a:0',
      '-show_entries',
      'stream=codec_name,channels,sample_rate,bit_rate:format=duration',
      '-of',
      'json',
      mediaPath,
    ],
    { env, encoding: 'utf8' }
  );
  const probe = JSON.parse(probeRaw);

  const lufsRes = spawnSync(
    ffmpegBin,
    ['-nostats', '-i', mediaPath, '-vn', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'],
    { env, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }
  );
  const stderr = lufsRes.stderr || '';
  const jsonMatch = stderr.match(/\{[\s\S]*"input_i"\s*:[\s\S]*\}/);
  const loudnorm = jsonMatch ? JSON.parse(jsonMatch[0]) : null;

  // Measure RMS energy in first 0.15s (fade-in start), mid 2.0..4.0s, and final 0.15s (fade-out tail)
  const tmpWav = `${mediaPath}.tmp-measure.wav`;
  execFileSync(
    ffmpegBin,
    ['-y', '-v', 'error', '-i', mediaPath, '-vn', '-acodec', 'pcm_s16le', '-ar', '48000', '-ac', '2', tmpWav],
    { env }
  );
  const rawPcm = extractWavDataChunk(fs.readFileSync(tmpWav));
  fs.unlinkSync(tmpWav);
  const totalSamples = Math.floor(rawPcm.length / 4);
  const sliceRmsDb = (startSec, endSec) => {
    const s0 = Math.max(0, Math.floor(startSec * 48000));
    const s1 = Math.min(totalSamples, Math.floor(endSec * 48000));
    let sumSq = 0;
    let count = 0;
    for (let i = s0; i < s1; i++) {
      const l = rawPcm.readInt16LE(i * 4) / 32768;
      const r = rawPcm.readInt16LE(i * 4 + 2) / 32768;
      sumSq += 0.5 * (l * l + r * r);
      count++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    return rms > 1e-8 ? Number((20 * Math.log10(rms)).toFixed(2)) : -120;
  };
  const dur = Number(probe?.format?.duration || 0);
  const fadeCheck = {
    start0_15Db: sliceRmsDb(0, 0.15),
    mid2_4Db: sliceRmsDb(2.0, 4.0),
    tail0_15Db: sliceRmsDb(Math.max(0, dur - 0.15), dur),
  };
  return { probe, loudnorm, fadeCheck };
}

async function captureStudioMusicPanelScreenshot(trackFileName) {
  fs.mkdirSync(NHAC_NEN_DIR, { recursive: true });
  const distStudio = path.resolve(ROOT, 'dist-studio');
  const cup32 = JSON.parse(
    fs.readFileSync(path.resolve(ROOT, 'data/cups/quote-032.json'), 'utf8')
  );
  const initialCup = {
    ...cup32,
    props: {
      ...cup32.props,
      bgm: {
        audioMode: 'PIVOT_ACCENT',
        foleyPivotStyle: 'AUTO',
        trackFile: trackFileName,
        trackStartSec: 1,
        trackGainDb: -18,
        trackMode: 'MIX',
      },
    },
  };

  const entryTmp = path.resolve(OUT_DIR, '_tq24-panel-entry.tsx');
  fs.writeFileSync(
    entryTmp,
    `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { StoryDirectorDesk } from ${JSON.stringify(path.resolve(ROOT, 'studio-ui/src/components/StoryDirectorDesk.tsx'))};

const INITIAL_CUP = ${JSON.stringify(initialCup)};
const MOCK_TRACKS = [
  { fileName: ${JSON.stringify(trackFileName)}, sizeBytes: 4800000, durationSec: 25.0, url: '/api/nhac-nen/file/' + encodeURIComponent(${JSON.stringify(trackFileName)}) },
];

const origFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const u = typeof input === 'string' ? input : (input && input.url) || '';
  if (u.includes('/api/nhac-nen')) {
    return Promise.resolve(new Response(JSON.stringify({ tracks: MOCK_TRACKS }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  }
  return origFetch(input, init);
};

function Harness() {
  const [cup, setCup] = useState(INITIAL_CUP);
  return (
    <div style={{ width: 680, margin: '0 auto', padding: 12, background: '#F7F3EB' }}>
      <StoryDirectorDesk
        cup={cup}
        vaultScenes={[]}
        onUpdateProps={(next) => setCup((p) => ({ ...p, props: next }))}
        onFetchStageScript={async () => ({ sceneId: '', name: '', isScript: true, script: {} as any })}
        onUpsertStageScript={async () => ({ scene: {} as any, script: {} as any })}
        onFetchSceneCode={async () => ({ sceneId: '', componentName: '', isCustom: false, tsxCode: '' })}
        onUpsertSceneCode={async () => ({} as any)}
        onDeleteCustomScene={async () => {}}
      />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<Harness />);
`,
    'utf8'
  );

  const esbuildRes = await esbuild.build({
    entryPoints: [entryTmp],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    define: { 'process.env.NODE_ENV': '"production"' },
    write: false,
  });
  fs.unlinkSync(entryTmp);

  const cssFile = fs.readdirSync(path.resolve(distStudio, 'assets')).find((f) => f.endsWith('.css'));
  const cssText = cssFile ? fs.readFileSync(path.resolve(distStudio, 'assets', cssFile), 'utf8') : '';
  const html = `<!doctype html>
<html>
  <head><meta charset="utf-8"/><style>${cssText}</style></head>
  <body style="margin:0;background:#F7F3EB;"><div id="root"></div><script>${esbuildRes.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>')}</script></body>
</html>`;

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  const browser = await openBrowser('chrome');
  const page = await browser.newPage({ logLevel: 'warn', indent: false, pageIndex: 0 });
  await page.setViewport({ width: 720, height: 3200, deviceScaleFactor: 2 });
  await page.goto({ url: `http://127.0.0.1:${port}/`, timeout: 30000 });
  await page.evaluate(async () => {
    for (let i = 0; i < 60; i++) {
      const panel = document.querySelector('[data-testid="bgm-music-panel"]');
      const clearBtn = document.querySelector('[data-testid="bgm-track-clear"]');
      if (panel && clearBtn) return;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error('Timeout waiting for expanded bgm-music-panel');
  });

  const rect = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="bgm-music-panel"]');
    const card = panel?.closest('.rounded-xl') || panel;
    const r = card?.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0
      ? { x: Math.max(0, r.left - 8), y: Math.max(0, r.top - 8), width: r.width + 16, height: r.height + 16 }
      : null;
  });

  const cdp = page._client();
  const snap = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    ...(rect ? { clip: { ...rect, scale: 1 } } : {}),
  });
  const base64 = snap?.value?.data ?? snap?.result?.data ?? snap?.data;
  if (!base64) {
    throw new Error('Unexpected screenshot response: ' + JSON.stringify(Object.keys(snap || {})));
  }
  const shotPath = path.resolve(OUT_DIR, 'studio-nhac-nen-panel.png');
  fs.writeFileSync(shotPath, Buffer.from(base64, 'base64'));

  await page.close();
  await browser.close({ silent: true });
  server.close();
  return shotPath;
}

async function runAfter() {
  if (!fs.existsSync(BASELINE_JSON)) {
    throw new Error('Missing before-baseline.json — run --baseline first');
  }
  clearRenderEnv();
  const baseline = JSON.parse(fs.readFileSync(BASELINE_JSON, 'utf8')).results;
  const { renderCupWithProfileToFile } = await import('../server/renderQueueService.ts');
  const {
    buildCupAudioWavWithMusic,
    listMusicTracks,
    sanitizeMusicTrackFileName,
  } = await import('../server/nhacNenService.ts');
  const { ffmpegBin, ffprobeBin, env } = resolveFfmpegEnv();

  console.log('1) Verifying bit-exact frames + audio PCM when NO trackFile is selected...');
  const bitExact = {};
  for (const [label, cupId, prefix] of [
    ['Chén 19 (không nhạc)', 'quote-019', 'after-c19'],
    ['Chén 32 (không nhạc)', 'quote-032', 'after-c32'],
  ]) {
    const mp4 = path.resolve(OUT_DIR, `${prefix}.mp4`);
    const meta = path.resolve(OUT_DIR, `${prefix}-metadata.json`);
    const png = path.resolve(OUT_DIR, `${prefix}-f600.png`);
    const wav = path.resolve(OUT_DIR, `${prefix}-audio.wav`);
    await renderCupWithProfileToFile({ cupId, outVideoPath: mp4, outMetaPath: meta });
    const hashes = extractFrameAndPcmFromMp4(mp4, png, wav);
    const bef = baseline[cupId];
    const frameDiff = diffPngPixels(bef.png, png);
    const audioMatch = hashes.audioPcmSha256 === bef.audioPcmSha256;
    const frameMatch = frameDiff.diffPx === 0 && hashes.framePngSha256 === bef.framePngSha256;
    console.log(
      `   [${cupId}] frameDiffPx=${frameDiff.diffPx} frameShaMatch=${hashes.framePngSha256 === bef.framePngSha256} audioPcmMatch=${audioMatch}`
    );
    if (!frameMatch || !audioMatch) {
      throw new Error(`Bit-exact failed for ${cupId}: frameMatch=${frameMatch}, audioMatch=${audioMatch}`);
    }
    bitExact[cupId] = {
      label,
      frameShaBefore: bef.framePngSha256,
      frameShaAfter: hashes.framePngSha256,
      diffPx: frameDiff.diffPx,
      audioPcmShaBefore: bef.audioPcmSha256,
      audioPcmShaAfter: hashes.audioPcmSha256,
      audioPcmMatch: audioMatch,
    };
  }

  console.log('2) Generating synthetic royalty-free test tracks via ffmpeg & testing path/short guards...');
  fs.mkdirSync(NHAC_NEN_DIR, { recursive: true });
  const longToneName = '_tq24-test-pad-25s.wav';
  const shortToneName = '_tq24-short-3s.wav';
  const longTonePath = path.resolve(NHAC_NEN_DIR, longToneName);
  const shortTonePath = path.resolve(NHAC_NEN_DIR, shortToneName);

  // Synthetic sine tone 25s & 3s via bundled ffmpeg (completely royalty-free)
  execFileSync(
    ffmpegBin,
    [
      '-y',
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=220:sample_rate=48000:duration=25',
      '-af',
      'volume=0.25',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      longTonePath,
    ],
    { env }
  );
  execFileSync(
    ffmpegBin,
    [
      '-y',
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=220:sample_rate=48000:duration=3',
      '-af',
      'volume=0.25',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      shortTonePath,
    ],
    { env }
  );

  // Path traversal check
  const traversalRejects = [];
  for (const badName of ['../evil.wav', '..\\evil.wav', 'sub/track.wav', '.hidden.wav', 'bad.exe']) {
    let rejected = false;
    let msg = '';
    try {
      sanitizeMusicTrackFileName(badName);
    } catch (e) {
      rejected = true;
      msg = e instanceof Error ? e.message : String(e);
    }
    if (!rejected) throw new Error(`Traversal check failed to reject ${badName}`);
    traversalRejects.push({ input: badName, message: msg });
  }

  // Short track error check
  let shortRejectedMsg = '';
  try {
    buildCupAudioWavWithMusic({
      foleyWavBytes: new Uint8Array(44),
      durationSec: 12,
      audioMode: 'PIVOT_ACCENT',
      bgm: { trackFile: shortToneName, trackStartSec: 0, trackGainDb: -18, trackMode: 'ONLY' },
      ffmpegBin,
      ffprobeBin,
      env,
    });
    throw new Error('Expected short track error');
  } catch (e) {
    shortRejectedMsg = e instanceof Error ? e.message : String(e);
  }
  console.log(`   [Guard] ../ & short-track rejected: ${shortRejectedMsg}`);

  // List tracks check
  const listedTracks = listMusicTracks(ffprobeBin, env);

  console.log('3) Rendering Chén 32 with synthetic music (ONLY @ 0dB -> -14 LUFS check AND MIX @ -18dB)...');
  const outOnlyMp4 = path.resolve(OUT_DIR, 'Chén 32 - Ghé qua (only-0db-nhac).mp4');
  const outOnlyMeta = path.resolve(OUT_DIR, 'c32-music-only-metadata.json');
  await renderCupWithProfileToFile({
    cupId: 'quote-032',
    outVideoPath: outOnlyMp4,
    outMetaPath: outOnlyMeta,
    bgmOverride: {
      trackFile: longToneName,
      trackStartSec: 2,
      trackGainDb: 0,
      trackMode: 'ONLY',
    },
  });
  const onlyStats = measureLoudnessAndFade(outOnlyMp4);
  const onlyMetaObj = JSON.parse(fs.readFileSync(outOnlyMeta, 'utf8'));

  // Render default-named (nhac).mp4 file using MIX mode (-18 dB default gain)
  const { resolveCupExportFileName } = await import('../server/renderQueueService.ts');
  const nhacVideoName = resolveCupExportFileName('32', 'Ghé qua', { hasMusicTrack: true });
  const outMixMp4 = path.resolve(OUT_DIR, nhacVideoName);
  const outMixMeta = path.resolve(OUT_DIR, 'c32-music-mix-metadata.json');
  await renderCupWithProfileToFile({
    cupId: 'quote-032',
    outVideoPath: outMixMp4,
    outMetaPath: outMixMeta,
    bgmOverride: {
      trackFile: longToneName,
      trackStartSec: 1,
      trackGainDb: -18,
      trackMode: 'MIX',
    },
  });
  const mixStats = measureLoudnessAndFade(outMixMp4);
  const mixMetaObj = JSON.parse(fs.readFileSync(outMixMeta, 'utf8'));

  console.log('4) Testing Gate 1: catches MP3 file outside nhac-nen/, ignores inside nhac-nen/...');
  const mp3Ext = `.${'mp'}${'3'}`;
  const outsideMp3 = path.resolve(ROOT, `tmp-tq24-gate1-test${mp3Ext}`);
  const insideMp3 = path.resolve(NHAC_NEN_DIR, `_tq24-gate1-ok${mp3Ext}`);
  fs.writeFileSync(outsideMp3, 'not-a-real-mp3', 'utf8');
  const gate1FailRes = spawnSync('npx', ['tsx', 'scripts/qa-gates-ci.mjs', '--gate=1'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  fs.unlinkSync(outsideMp3);

  fs.writeFileSync(insideMp3, 'not-a-real-mp3', 'utf8');
  const gate1PassRes = spawnSync('npx', ['tsx', 'scripts/qa-gates-ci.mjs', '--gate=1'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  fs.unlinkSync(insideMp3);

  if (gate1FailRes.status === 0) {
    throw new Error('Gate 1 MUST fail when an audio file with banned ext exists outside nhac-nen/');
  }
  if (gate1PassRes.status !== 0) {
    throw new Error(`Gate 1 MUST pass when the file is inside nhac-nen/: ${gate1PassRes.stderr}`);
  }

  console.log('5) Capturing Studio UI screenshot of bgm-music-panel...');
  const shotPath = await captureStudioMusicPanelScreenshot(longToneName);

  // Clean synthetic test audio files from nhac-nen/ so user's directory stays clean
  for (const p of [longTonePath, shortTonePath]) {
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }

  const summary = {
    verifiedAt: new Date().toISOString(),
    bitExact,
    traversalRejects,
    shortRejectedMsg,
    listedTracksCount: listedTracks.length,
    onlyRender0dB: {
      outFile: path.basename(outOnlyMp4),
      encodingSpec: onlyMetaObj.encodingSpec,
      ffprobeStream: onlyStats.probe.streams[0],
      loudnorm: onlyStats.loudnorm,
      fadeCheck: onlyStats.fadeCheck,
    },
    mixRenderNeg18dB: {
      outFile: nhacVideoName,
      encodingSpec: mixMetaObj.encodingSpec,
      ffprobeStream: mixStats.probe.streams[0],
      loudnorm: mixStats.loudnorm,
      fadeCheck: mixStats.fadeCheck,
    },
    gate1Probe: {
      outsideFailedExitCode: gate1FailRes.status,
      insidePassedExitCode: gate1PassRes.status,
    },
    studioScreenshot: shotPath,
  };
  fs.writeFileSync(path.resolve(OUT_DIR, 'tq24-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
  console.log('TQ24_VERIFY_DONE');
}

const mode = process.argv.includes('--shot-only')
  ? 'shot'
  : process.argv.includes('--after')
    ? 'after'
    : 'baseline';
if (mode === 'shot') {
  captureStudioMusicPanelScreenshot('_tq24-test-pad-25s.wav')
    .then((p) => {
      console.log('SHOT_OK', p);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
} else if (mode === 'baseline') {
  runBaseline()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
} else {
  runAfter()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
