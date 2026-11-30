import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import {
  VideoInputProps,
  VideoInputSchema,
} from '../src/schemas/videoSchema';
import {
  validateAndNormalizeVideoProps,
} from '../src/automation/validator';
import { formatCupSeoFileName } from '../src/automation/fileNaming';
import {
  applyAutoHeadroomFix,
  auditStageVisualLayout,
  sanitizeAndNormalizeCupBundle,
  sanitizeGeneratedTsxSceneCode,
  sanitizeStageScriptObject,
  StageLayoutWarning,
} from '../src/automation/geminiBundleBridge';
import {
  buildTraNguoiCaption,
  CupRecord,
  loadCups,
  saveCups,
} from './renderQueueService';
import {
  CustomPropDefinition,
  formatStageScriptZodError,
  StageScript,
  StageScriptSchema,
} from '../src/stage/stageScriptSchema';

const PROJECT_ROOT = path.resolve(__dirname, '..');
const VAULT_META_PATH = path.resolve(PROJECT_ROOT, 'data/vault-meta.json');
const STAGE_SCRIPTS_PATH = path.resolve(PROJECT_ROOT, 'data/stage-scripts.json');
const STAGE_SCRIPTS_ARCHIVE_PATH = path.resolve(
  PROJECT_ROOT,
  'data/stage-scripts-archive.json'
);
const CUSTOM_PROPS_PATH = path.resolve(PROJECT_ROOT, 'data/custom-props.json');
const VAULT_INDEX_PATH = path.resolve(PROJECT_ROOT, 'src/scenes/vaultIndex.ts');
const CUSTOM_SCENES_DIR = path.resolve(PROJECT_ROOT, 'src/scenes/custom');

export interface SceneReferenceMatch {
  source: string;
  category: 'cup' | 'goi-mau' | 'skill' | 'qa-ci' | 'script';
}

export interface VaultSceneMeta {
  sceneId: string;
  name: string;
  category: 'TRAVELER' | 'OBJECT';
  origin: 'built-in' | 'custom' | 'script';
  act1: string;
  act2AtPivot: string;
  act3Afterimage: string;
  redProp: string;
  tags: string[];
  usageCount: number;
  archived?: boolean;
  referencedBy?: string[];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function writeJsonFileAtomic(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  fs.writeFileSync(tmpPath, content, 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function loadRawStageScriptsFile(
  filePath: string
): Record<string, unknown> {
  if (!fs.existsSync(filePath)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveRawStageScriptsFileAtomic(
  filePath: string,
  map: Record<string, unknown>
): void {
  writeJsonFileAtomic(filePath, JSON.stringify(map, null, 2) + '\n');
}

function resolveDataPaths(rootDir: string = PROJECT_ROOT) {
  return {
    rootDir,
    vaultMetaPath: path.resolve(rootDir, 'data/vault-meta.json'),
    stageScriptsPath: path.resolve(rootDir, 'data/stage-scripts.json'),
    stageScriptsArchivePath: path.resolve(
      rootDir,
      'data/stage-scripts-archive.json'
    ),
    cupsDir: path.resolve(rootDir, 'data/cups'),
    goiMauDir: path.resolve(rootDir, 'docs/goi-mau'),
    skillsDir: path.resolve(rootDir, '.agents/skills'),
    qaGatesPath: path.resolve(rootDir, 'scripts/qa-gates-ci.mjs'),
    scriptsDir: path.resolve(rootDir, 'scripts'),
  };
}

function collectTextFilesRecursive(dirPath: string, extRe: RegExp): string[] {
  if (!fs.existsSync(dirPath)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '__pycache__') {
        continue;
      }
      results.push(...collectTextFilesRecursive(full, extRe));
    } else if (extRe.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

interface ScannedReferenceFile {
  relPath: string;
  category: SceneReferenceMatch['category'];
  content: string;
}

function loadReferenceCorpus(rootDir: string = PROJECT_ROOT): ScannedReferenceFile[] {
  const paths = resolveDataPaths(rootDir);
  const corpus: ScannedReferenceFile[] = [];
  const addFile = (
    absPath: string,
    category: SceneReferenceMatch['category']
  ) => {
    try {
      const content = fs.readFileSync(absPath, 'utf-8');
      corpus.push({
        relPath: path.relative(rootDir, absPath).split(path.sep).join('/'),
        category,
        content,
      });
    } catch {
      // ignore unreadable file
    }
  };

  for (const f of collectTextFilesRecursive(paths.cupsDir, /\.json$/i)) {
    addFile(f, 'cup');
  }
  for (const f of collectTextFilesRecursive(paths.goiMauDir, /\.json$/i)) {
    addFile(f, 'goi-mau');
  }
  for (const f of collectTextFilesRecursive(
    paths.skillsDir,
    /\.(json|md|txt|py|mjs|ts|tsx|js)$/i
  )) {
    addFile(f, 'skill');
  }
  if (fs.existsSync(paths.qaGatesPath)) {
    addFile(paths.qaGatesPath, 'qa-ci');
  }
  for (const f of collectTextFilesRecursive(
    paths.scriptsDir,
    /\.(mjs|ts|tsx|js|py|json|md|txt)$/i
  )) {
    const base = path.basename(f);
    if (
      base === 'qa-gates-ci.mjs' ||
      base === 'kho-canh-luu-tru.mjs' ||
      base === 'tq22-verify.mjs'
    ) {
      continue;
    }
    addFile(f, 'script');
  }
  return corpus;
}

function matchSceneReferencesInCorpus(
  sceneId: string,
  corpus: ScannedReferenceFile[]
): SceneReferenceMatch[] {
  const tokenRe = new RegExp(
    `(?<![A-Za-z0-9_])${escapeRegExp(sceneId)}(?![A-Za-z0-9_])`
  );
  const matches: SceneReferenceMatch[] = [];
  for (const file of corpus) {
    if (tokenRe.test(file.content)) {
      matches.push({ source: file.relPath, category: file.category });
    }
  }
  return matches;
}

export function findSceneReferences(
  sceneId: string,
  rootDir: string = PROJECT_ROOT
): SceneReferenceMatch[] {
  if (!sceneId) return [];
  const corpus = loadReferenceCorpus(rootDir);
  return matchSceneReferencesInCorpus(sceneId, corpus);
}

export function findReferencesForScenes(
  sceneIds: string[],
  rootDir: string = PROJECT_ROOT
): Map<string, SceneReferenceMatch[]> {
  const corpus = loadReferenceCorpus(rootDir);
  const out = new Map<string, SceneReferenceMatch[]>();
  for (const sceneId of sceneIds) {
    out.set(sceneId, matchSceneReferencesInCorpus(sceneId, corpus));
  }
  return out;
}

export function isStageScriptArchived(
  sceneId: string,
  rootDir: string = PROJECT_ROOT
): boolean {
  const { stageScriptsPath, stageScriptsArchivePath } = resolveDataPaths(rootDir);
  const mainMap = loadRawStageScriptsFile(stageScriptsPath);
  if (Object.prototype.hasOwnProperty.call(mainMap, sceneId)) return false;
  const archiveMap = loadRawStageScriptsFile(stageScriptsArchivePath);
  return Object.prototype.hasOwnProperty.call(archiveMap, sceneId);
}

export function loadStageScriptsMap(): Record<string, StageScript> {
  if (!fs.existsSync(STAGE_SCRIPTS_PATH)) return {};
  try {
    return JSON.parse(
      fs.readFileSync(STAGE_SCRIPTS_PATH, 'utf-8')
    ) as Record<string, StageScript>;
  } catch {
    return {};
  }
}

export function saveStageScriptsMap(map: Record<string, StageScript>): void {
  const cleaned: Record<string, StageScript> = {};
  for (const [key, val] of Object.entries(map)) {
    const { customPropsResolved: _omit, ...rest } = val;
    cleaned[key] = rest;
  }
  fs.mkdirSync(path.dirname(STAGE_SCRIPTS_PATH), { recursive: true });
  fs.writeFileSync(
    STAGE_SCRIPTS_PATH,
    JSON.stringify(cleaned, null, 2) + '\n',
    'utf-8'
  );
}

export function loadCustomPropsMap(): Record<string, CustomPropDefinition> {
  if (!fs.existsSync(CUSTOM_PROPS_PATH)) return {};
  try {
    return JSON.parse(
      fs.readFileSync(CUSTOM_PROPS_PATH, 'utf-8')
    ) as Record<string, CustomPropDefinition>;
  } catch {
    return {};
  }
}

export function saveCustomPropsMap(
  map: Record<string, CustomPropDefinition>
): void {
  fs.mkdirSync(path.dirname(CUSTOM_PROPS_PATH), { recursive: true });
  fs.writeFileSync(
    CUSTOM_PROPS_PATH,
    JSON.stringify(map, null, 2) + '\n',
    'utf-8'
  );
}

function buildScriptSceneMeta(
  sid: string,
  rawScript: unknown,
  opts?: { archived?: boolean; referencedBy?: string[] }
): VaultSceneMeta {
  const s =
    rawScript && typeof rawScript === 'object'
      ? (rawScript as Record<string, unknown>)
      : {};
  const str = (key: string): string | undefined =>
    typeof s[key] === 'string' && String(s[key]).trim()
      ? String(s[key]).trim()
      : undefined;
  const tags = Array.isArray(s.tags)
    ? (s.tags as unknown[]).filter((x): x is string => typeof x === 'string')
    : Array.isArray(s.tag)
      ? (s.tag as unknown[]).filter((x): x is string => typeof x === 'string')
      : ['script', 'v7'];

  return {
    sceneId: sid,
    name: str('name') || sid,
    category: 'TRAVELER',
    origin: 'script',
    act1:
      str('act1') ||
      str('description') ||
      'Kịch bản sân khấu khai báo JSON (V7.0 StageScript)',
    act2AtPivot:
      str('act2AtPivot') || 'Chuyển hóa mượt tại điểm bẻ lái pivotWord',
    act3Afterimage:
      str('act3Afterimage') || 'Dư âm tĩnh lặng đến cuối video',
    redProp: str('redProp') || 'Đạo cụ điểm nhấn Đỏ Gạch (#CE472E)',
    tags,
    usageCount: 1,
    ...(opts?.archived ? { archived: true } : {}),
    ...(opts?.referencedBy ? { referencedBy: opts.referencedBy } : {}),
  };
}

export function loadVaultMeta(rootDir: string = PROJECT_ROOT): VaultSceneMeta[] {
  const { vaultMetaPath, stageScriptsPath } = resolveDataPaths(rootDir);
  const scriptsMap = loadRawStageScriptsFile(stageScriptsPath);
  const rawBaseScenes: VaultSceneMeta[] = fs.existsSync(vaultMetaPath)
    ? (JSON.parse(fs.readFileSync(vaultMetaPath, 'utf-8')) as VaultSceneMeta[])
    : [];

  // Chỉ giữ entry SCRIPT_* trong vault-meta khi cảnh còn đang nằm ở file stage-scripts chính
  const baseScenes = rawBaseScenes.filter((s) => {
    if (s.origin === 'script' || s.sceneId.startsWith('SCRIPT_')) {
      return Object.prototype.hasOwnProperty.call(scriptsMap, s.sceneId);
    }
    return true;
  });

  const existingIds = new Set(baseScenes.map((s) => s.sceneId));
  const scriptMetas: VaultSceneMeta[] = [];

  for (const [key, rawEntry] of Object.entries(scriptsMap)) {
    const rawObj =
      rawEntry && typeof rawEntry === 'object'
        ? (rawEntry as Record<string, unknown>)
        : {};
    const sid =
      typeof rawObj.sceneId === 'string' && rawObj.sceneId.trim()
        ? rawObj.sceneId.trim()
        : key;
    if (existingIds.has(sid)) continue;
    scriptMetas.push(buildScriptSceneMeta(sid, rawEntry));
  }

  return [...scriptMetas, ...baseScenes];
}

export function loadVaultMetaWithReferences(
  rootDir: string = PROJECT_ROOT
): VaultSceneMeta[] {
  const scenes = loadVaultMeta(rootDir);
  const scriptIds = scenes
    .filter((s) => s.origin === 'script' || s.sceneId.startsWith('SCRIPT_'))
    .map((s) => s.sceneId);
  const refMap = findReferencesForScenes(scriptIds, rootDir);
  return scenes.map((s) => {
    if (s.origin === 'script' || s.sceneId.startsWith('SCRIPT_')) {
      return {
        ...s,
        referencedBy: (refMap.get(s.sceneId) ?? []).map((r) => r.source),
      };
    }
    return s;
  });
}

export function loadArchivedStageScriptsMeta(
  rootDir: string = PROJECT_ROOT
): VaultSceneMeta[] {
  const { stageScriptsArchivePath } = resolveDataPaths(rootDir);
  const archiveMap = loadRawStageScriptsFile(stageScriptsArchivePath);
  const ids = Object.keys(archiveMap);
  const refMap = findReferencesForScenes(ids, rootDir);
  return ids.map((sid) =>
    buildScriptSceneMeta(sid, archiveMap[sid], {
      archived: true,
      referencedBy: (refMap.get(sid) ?? []).map((r) => r.source),
    })
  );
}

export function saveVaultMeta(
  scenes: VaultSceneMeta[],
  rootDir: string = PROJECT_ROOT
): void {
  const targetPath =
    rootDir === PROJECT_ROOT
      ? VAULT_META_PATH
      : resolveDataPaths(rootDir).vaultMetaPath;
  writeJsonFileAtomic(targetPath, JSON.stringify(scenes, null, 2));
}

export function incrementSceneUsage(sceneId: string): void {
  const scenes = loadVaultMeta();
  const target = scenes.find((s) => s.sceneId === sceneId);
  if (target) {
    target.usageCount = (target.usageCount || 0) + 1;
    saveVaultMeta(scenes);
  }
}

export interface ArchiveStageScriptResult {
  sceneId: string;
  activeCount: number;
  archivedCount: number;
  scenes: VaultSceneMeta[];
  archivedScenes: VaultSceneMeta[];
  cups: CupRecord[];
}

export function archiveStageScript(
  sceneId: string,
  options?: { rootDir?: string }
): ArchiveStageScriptResult {
  const rootDir = options?.rootDir ?? PROJECT_ROOT;
  const {
    vaultMetaPath,
    stageScriptsPath,
    stageScriptsArchivePath,
  } = resolveDataPaths(rootDir);

  const mainMap = loadRawStageScriptsFile(stageScriptsPath);
  if (!Object.prototype.hasOwnProperty.call(mainMap, sceneId)) {
    const archiveMapCheck = loadRawStageScriptsFile(stageScriptsArchivePath);
    if (Object.prototype.hasOwnProperty.call(archiveMapCheck, sceneId)) {
      throw new Error(`Cảnh "${sceneId}" đã nằm trong Kho lưu trữ.`);
    }
    throw new Error(`Không tìm thấy cảnh "${sceneId}" trong kho chính.`);
  }

  const refs = findSceneReferences(sceneId, rootDir);
  if (refs.length > 0) {
    const refList = refs.map((r) => r.source).join(', ');
    throw new Error(
      `Không thể lưu trữ cảnh "${sceneId}" vì đang được tham chiếu bởi: ${refList}`
    );
  }

  const archiveMap = loadRawStageScriptsFile(stageScriptsArchivePath);
  const nextArchive: Record<string, unknown> = {
    ...archiveMap,
    [sceneId]: mainMap[sceneId],
  };
  const nextMain: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(mainMap)) {
    if (k !== sceneId) nextMain[k] = v;
  }

  // Ghi kho lưu trữ trước, rồi mới ghi file chính (đổi tên nguyên tử — không mất dữ liệu nếu ngắt giữa chừng)
  saveRawStageScriptsFileAtomic(stageScriptsArchivePath, nextArchive);
  saveRawStageScriptsFileAtomic(stageScriptsPath, nextMain);

  if (fs.existsSync(vaultMetaPath)) {
    const rawMeta = JSON.parse(
      fs.readFileSync(vaultMetaPath, 'utf-8')
    ) as VaultSceneMeta[];
    const filteredMeta = rawMeta.filter((s) => s.sceneId !== sceneId);
    if (filteredMeta.length !== rawMeta.length) {
      saveVaultMeta(filteredMeta, rootDir);
    }
  }

  return {
    sceneId,
    activeCount: Object.keys(nextMain).length,
    archivedCount: Object.keys(nextArchive).length,
    scenes: loadVaultMetaWithReferences(rootDir),
    archivedScenes: loadArchivedStageScriptsMeta(rootDir),
    cups: rootDir === PROJECT_ROOT ? loadCups() : [],
  };
}

export function restoreStageScript(
  sceneId: string,
  options?: { rootDir?: string }
): ArchiveStageScriptResult {
  const rootDir = options?.rootDir ?? PROJECT_ROOT;
  const {
    vaultMetaPath,
    stageScriptsPath,
    stageScriptsArchivePath,
  } = resolveDataPaths(rootDir);

  const archiveMap = loadRawStageScriptsFile(stageScriptsArchivePath);
  if (!Object.prototype.hasOwnProperty.call(archiveMap, sceneId)) {
    throw new Error(
      `Không tìm thấy cảnh "${sceneId}" trong Kho lưu trữ (${path.basename(STAGE_SCRIPTS_ARCHIVE_PATH)}).`
    );
  }

  const mainMap = loadRawStageScriptsFile(stageScriptsPath);
  const rawEntry = archiveMap[sceneId];
  const nextMain: Record<string, unknown> = {
    ...mainMap,
    [sceneId]: rawEntry,
  };
  const nextArchive: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(archiveMap)) {
    if (k !== sceneId) nextArchive[k] = v;
  }

  // Ghi file chính trước, rồi mới rút khỏi kho lưu trữ (đổi tên nguyên tử)
  saveRawStageScriptsFileAtomic(stageScriptsPath, nextMain);
  saveRawStageScriptsFileAtomic(stageScriptsArchivePath, nextArchive);

  if (fs.existsSync(vaultMetaPath)) {
    const rawMeta = JSON.parse(
      fs.readFileSync(vaultMetaPath, 'utf-8')
    ) as VaultSceneMeta[];
    if (!rawMeta.some((s) => s.sceneId === sceneId)) {
      rawMeta.unshift(buildScriptSceneMeta(sceneId, rawEntry));
      saveVaultMeta(rawMeta, rootDir);
    }
  }

  return {
    sceneId,
    activeCount: Object.keys(nextMain).length,
    archivedCount: Object.keys(nextArchive).length,
    scenes: loadVaultMetaWithReferences(rootDir),
    archivedScenes: loadArchivedStageScriptsMeta(rootDir),
    cups: rootDir === PROJECT_ROOT ? loadCups() : [],
  };
}

export function normalizeCustomSceneId(rawId: string): string {
  const clean = rawId
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
    .replace(/^CUSTOM_+/, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/, '');
  return `CUSTOM_${clean || 'SCENE'}`;
}

export function toSceneComponentName(sceneId: string): string {
  const words = sceneId
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  const base = words.join('');
  return base.endsWith('Scene') ? base : `${base}Scene`;
}

function extractExportedComponentName(tsxCode: string): string | null {
  const match = tsxCode.match(
    /export\s+const\s+([A-Za-z0-9_]+)\s*(?::|\s*=)/
  );
  return match ? match[1] : null;
}

function runTscValidation(): { ok: boolean; errorOutput: string } {
  try {
    const tscBin = path.resolve(PROJECT_ROOT, 'node_modules/.bin/tsc');
    execFileSync(tscBin, ['--noEmit'], {
      cwd: PROJECT_ROOT,
      stdio: 'pipe',
      encoding: 'utf-8',
    });
    return { ok: true, errorOutput: '' };
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    const rawOut = `${e.stdout || ''}\n${e.stderr || ''}`.trim();
    return {
      ok: false,
      errorOutput: rawOut || e.message || 'Lỗi biên dịch TypeScript',
    };
  }
}

function registerCustomSceneInVaultIndex(
  sceneId: string,
  componentName: string
): void {
  let code = fs.readFileSync(VAULT_INDEX_PATH, 'utf-8');
  const importStmt = `import { ${componentName} } from './custom/${componentName}';`;
  const entryStmt = `  ${sceneId}: ${componentName},`;

  const lines = code.split('\n').filter((line) => {
    if (line.includes(`from './custom/${componentName}'`)) return false;
    if (new RegExp(`^\\s*${sceneId}\\s*:`).test(line)) return false;
    return true;
  });
  code = lines.join('\n');

  code = code.replace(
    '// [AUTO-CUSTOM-IMPORTS]',
    `${importStmt}\n// [AUTO-CUSTOM-IMPORTS]`
  );
  code = code.replace(
    '  // [AUTO-CUSTOM-ENTRIES]',
    `${entryStmt}\n  // [AUTO-CUSTOM-ENTRIES]`
  );

  fs.writeFileSync(VAULT_INDEX_PATH, code, 'utf-8');
}

function removeCustomSceneFromVaultIndex(
  sceneId: string,
  componentName: string
): void {
  if (!fs.existsSync(VAULT_INDEX_PATH)) return;
  const code = fs.readFileSync(VAULT_INDEX_PATH, 'utf-8');
  const filtered = code
    .split('\n')
    .filter((line) => {
      if (line.includes(`from './custom/${componentName}'`)) return false;
      if (new RegExp(`^\\s*${sceneId}\\s*:`).test(line)) return false;
      return true;
    })
    .join('\n');
  fs.writeFileSync(VAULT_INDEX_PATH, filtered, 'utf-8');
}

export function getSceneCode(sceneId: string): {
  sceneId: string;
  componentName: string;
  isCustom: boolean;
  tsxCode: string;
} {
  const allMeta = loadVaultMeta();
  const meta = allMeta.find((s) => s.sceneId === sceneId);
  const isCustom = meta ? meta.origin === 'custom' : sceneId.startsWith('CUSTOM_');

  if (isCustom) {
    const vaultIndexContent = fs.existsSync(VAULT_INDEX_PATH)
      ? fs.readFileSync(VAULT_INDEX_PATH, 'utf-8')
      : '';
    const matchEntry = vaultIndexContent.match(
      new RegExp(`\\b${sceneId}\\s*:\\s*([A-Za-z0-9_]+)`)
    );
    const componentName = matchEntry
      ? matchEntry[1]
      : toSceneComponentName(sceneId);
    const customPath = path.resolve(CUSTOM_SCENES_DIR, `${componentName}.tsx`);
    if (fs.existsSync(customPath)) {
      return {
        sceneId,
        componentName,
        isCustom: true,
        tsxCode: fs.readFileSync(customPath, 'utf-8'),
      };
    }
  }

  const starterId = sceneId.startsWith('CUSTOM_')
    ? sceneId
    : `CUSTOM_${sceneId}`;
  const starterComponent = toSceneComponentName(starterId);

  const template = `import React from 'react';
import { interpolate } from 'remotion';
import { ArchetypeComponentProps } from '../../components/archetypes/types';
import { CloakedTraveler } from '../../kit/CloakedTraveler';
import { FlatHorizon } from '../../kit/WorldStage';
import { RisingSteam, CelestialBody, WindBreeze } from '../../kit/Atmosphere';
import {
  computeCoupledWalk,
  slowEmergence,
} from '../../kit/SlowMotionVerbs';

export const ${starterComponent}: React.FC<ArchetypeComponentProps> = ({
  state,
  palette,
  strokeWidth,
}) => {
  const walk = computeCoupledWalk(140, 225, state.act1Progress, state.continuousPhase);
  const sitT = state.beat2SettleGlow;
  const propEmergence = slowEmergence(sitT);

  return (
    <svg viewBox="0 0 540 480" style={{ width: 600, height: 520, overflow: 'visible' }}>
      <WindBreeze frame={state.frame} opacity={0.35 * state.drawProgress} color={palette.inkSecondary} />
      <CelestialBody
        type="crescent"
        x={410}
        y={125 - state.beat3LingeringWalk * 12}
        radius={20}
        color={palette.inkSecondary}
        opacity={state.drawProgress}
      />

      <FlatHorizon
        y={352}
        startX={65}
        endX={475}
        drawProgress={state.drawProgress}
        stroke={palette.inkPrimary}
        strokeWidth={strokeWidth}
      >
        <CloakedTraveler
          x={walk.currentX}
          y={0}
          scale={1.2}
          facing="right"
          pose={walk.isMoving ? 'walk' : 'stand'}
          leanDeg={interpolate(sitT, [0, 1], [10, -8])}
          sitProgress={sitT}
          walkPhase={state.continuousPhase * 1.8}
          walkActivity={walk.isMoving ? 1 : 0}
          color={palette.inkPrimary}
          strokeWidth={strokeWidth}
          opacity={state.drawProgress}
        />

        {propEmergence.opacity > 0.02 && (
          <g
            transform={\`translate(\${(walk.currentX + 34).toFixed(1)}, \${propEmergence.translateY.toFixed(1)})\`}
            opacity={propEmergence.opacity}
          >
            <path
              d="M -12 -14 C -11 -2, 11 -2, 12 -14 Z"
              fill={palette.accent}
              stroke={palette.accent}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            <RisingSteam
              x={0}
              y={-16}
              frame={state.frame}
              color={palette.accent}
              opacity={propEmergence.opacity}
              height={34}
            />
          </g>
        )}
      </FlatHorizon>
    </svg>
  );
};
`;

  return {
    sceneId: starterId,
    componentName: starterComponent,
    isCustom: false,
    tsxCode: template,
  };
}

export function upsertCustomSceneCode(params: {
  sceneId: string;
  name?: string;
  description?: string;
  act1?: string;
  act2AtPivot?: string;
  act3Afterimage?: string;
  redProp?: string;
  tsxCode: string;
  cupId?: string;
  onInvalidateBundle?: () => void;
}): { scene: VaultSceneMeta; scenes: VaultSceneMeta[]; cups: CupRecord[] } {
  const safeSceneId = normalizeCustomSceneId(params.sceneId);
  const rawInputCode = params.tsxCode.trim();
  if (!rawInputCode) {
    throw new Error('Nội dung mã nguồn tsxCode không được để trống.');
  }

  const healed = sanitizeGeneratedTsxSceneCode(
    rawInputCode,
    safeSceneId,
    [],
    params.name
  );
  const rawCode = healed.tsxCode;

  const detectedName = extractExportedComponentName(rawCode);
  const componentName = detectedName || toSceneComponentName(safeSceneId);

  fs.mkdirSync(CUSTOM_SCENES_DIR, { recursive: true });
  const filePath = path.resolve(CUSTOM_SCENES_DIR, `${componentName}.tsx`);

  const existedBefore = fs.existsSync(filePath);
  const prevFileContent = existedBefore
    ? fs.readFileSync(filePath, 'utf-8')
    : null;
  const prevVaultIndexContent = fs.readFileSync(VAULT_INDEX_PATH, 'utf-8');

  if (!detectedName) {
    throw new Error(
      `Không tìm thấy khai báo "export const <ComponentName>" trong tsxCode. Vui lòng xuất component dạng: export const ${componentName}: React.FC<ArchetypeComponentProps> = ...`
    );
  }

  fs.writeFileSync(filePath, rawCode + '\n', 'utf-8');
  registerCustomSceneInVaultIndex(safeSceneId, componentName);

  const tscRes = runTscValidation();
  if (!tscRes.ok) {
    if (existedBefore && prevFileContent !== null) {
      fs.writeFileSync(filePath, prevFileContent, 'utf-8');
    } else if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    fs.writeFileSync(VAULT_INDEX_PATH, prevVaultIndexContent, 'utf-8');
    throw new Error(`Lỗi biên dịch TypeScript (đã rollback an toàn):\n${tscRes.errorOutput}`);
  }

  params.onInvalidateBundle?.();

  const scenes = loadVaultMeta();
  const existingIdx = scenes.findIndex((s) => s.sceneId === safeSceneId);
  const desc =
    params.description?.trim() ||
    'Cảnh ký họa tùy chỉnh được nạp trực tiếp qua Trà Nguội Workbench.';

  const sceneMeta: VaultSceneMeta = {
    sceneId: safeSceneId,
    name:
      params.name?.trim() ||
      (existingIdx !== -1 ? scenes[existingIdx].name : safeSceneId),
    category: 'TRAVELER',
    origin: 'custom',
    act1:
      params.act1?.trim() ||
      (existingIdx !== -1 ? scenes[existingIdx].act1 : desc),
    act2AtPivot:
      params.act2AtPivot?.trim() ||
      (existingIdx !== -1
        ? scenes[existingIdx].act2AtPivot
        : 'Chuyển hóa nhịp chậm tại từ khóa pivotWord.'),
    act3Afterimage:
      params.act3Afterimage?.trim() ||
      (existingIdx !== -1
        ? scenes[existingIdx].act3Afterimage
        : 'Dư âm tĩnh lặng đến giây 15.'),
    redProp:
      params.redProp?.trim() ||
      (existingIdx !== -1
        ? scenes[existingIdx].redProp
        : 'Điểm nhấn Đỏ Gạch (#CE472E)'),
    tags: ['custom', 'workbench'],
    usageCount: existingIdx !== -1 ? scenes[existingIdx].usageCount : 1,
  };

  if (existingIdx !== -1) {
    scenes[existingIdx] = sceneMeta;
  } else {
    scenes.unshift(sceneMeta);
  }
  saveVaultMeta(scenes);

  const cups = loadCups();
  if (params.cupId) {
    const cupIdx = cups.findIndex((c) => c.id === params.cupId);
    if (cupIdx !== -1) {
      cups[cupIdx].props.motion = {
        ...cups[cupIdx].props.motion,
        sceneId: safeSceneId,
        archetype: safeSceneId,
      };
      saveCups(cups);
    }
  }

  return { scene: sceneMeta, scenes, cups: loadCups() };
}

export function deleteCustomScene(
  sceneId: string,
  onInvalidateBundle?: () => void
): { scenes: VaultSceneMeta[]; cups: CupRecord[] } {
  const scenes = loadVaultMeta();
  const target = scenes.find((s) => s.sceneId === sceneId);

  if (!sceneId.startsWith('CUSTOM_') && target?.origin === 'built-in') {
    throw new Error('Không được phép xóa 12 cảnh chuẩn gốc của hệ thống.');
  }

  const vaultIndexContent = fs.existsSync(VAULT_INDEX_PATH)
    ? fs.readFileSync(VAULT_INDEX_PATH, 'utf-8')
    : '';
  const matchEntry = vaultIndexContent.match(
    new RegExp(`\\b${sceneId}\\s*:\\s*([A-Za-z0-9_]+)`)
  );
  const componentName = matchEntry
    ? matchEntry[1]
    : toSceneComponentName(sceneId);

  removeCustomSceneFromVaultIndex(sceneId, componentName);

  const filePath = path.resolve(CUSTOM_SCENES_DIR, `${componentName}.tsx`);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  const nextScenes = scenes.filter((s) => s.sceneId !== sceneId);
  saveVaultMeta(nextScenes);

  const cups = loadCups();
  let cupsChanged = false;
  for (const cup of cups) {
    const activeId = cup.props.motion.sceneId || cup.props.motion.archetype;
    if (activeId === sceneId) {
      cup.props.motion.sceneId = 'BOULDER_TO_BENCH';
      cup.props.motion.archetype = 'BOULDER_TO_BENCH';
      cup.props.motion.stageScript = undefined;
      cupsChanged = true;
    }
  }
  if (cupsChanged) {
    saveCups(cups);
  }

  onInvalidateBundle?.();
  return { scenes: nextScenes, cups: loadCups() };
}

/**
 * TK2 (21/11): Quy tắc ưu tiên phần đăng bài khi nạp Gói Chén lên Chén đang có sẵn dữ liệu từ Kho câu:
 * - Gói Chén CÓ giá trị (không rỗng) → giá trị của Gói Chén thắng (mới nhất, do đạo diễn viết).
 * - Gói Chén KHÔNG có / rỗng → GIỮ nguyên giá trị đã điền sẵn trên Chén (không xoá), và ghi tên trường giữ lại.
 */
export function mergePublishingFieldsWithPriority(
  incoming: {
    customCaption?: string;
    seedComment?: string;
    kieuMoi?: VideoInputProps['kieuMoi'];
    gioDang?: VideoInputProps['gioDang'];
    publishSlot?: VideoInputProps['publishSlot'];
  },
  prev?: {
    customCaption?: string;
    seedComment?: string;
    kieuMoi?: VideoInputProps['kieuMoi'];
    gioDang?: VideoInputProps['gioDang'];
    publishSlot?: VideoInputProps['publishSlot'];
  }
): {
  customCaption?: string;
  seedComment?: string;
  kieuMoi?: VideoInputProps['kieuMoi'];
  gioDang?: VideoInputProps['gioDang'];
  publishSlot?: VideoInputProps['publishSlot'];
  preservedLabels: string[];
} {
  const preservedLabels: string[] = [];

  const incCap = (incoming.customCaption ?? '').trim();
  const prevCap = (prev?.customCaption ?? '').trim();
  let customCaption: string | undefined;
  if (incCap) {
    customCaption = incoming.customCaption;
  } else if (prevCap) {
    customCaption = prev?.customCaption;
    preservedLabels.push('caption');
  } else {
    customCaption = incoming.customCaption ?? prev?.customCaption;
  }

  const incSeed = (incoming.seedComment ?? '').trim();
  const prevSeed = (prev?.seedComment ?? '').trim();
  let seedComment: string | undefined;
  if (incSeed) {
    seedComment = incoming.seedComment;
  } else if (prevSeed) {
    seedComment = prev?.seedComment;
    preservedLabels.push('bình luận mồi');
  } else {
    seedComment = incoming.seedComment ?? prev?.seedComment;
  }

  const kieuMoi = incoming.kieuMoi ?? prev?.kieuMoi;

  let gioDang = incoming.gioDang;
  let publishSlot = incoming.publishSlot;
  if (!gioDang && prev?.gioDang) {
    gioDang = prev.gioDang;
    if (!publishSlot && prev?.publishSlot) {
      publishSlot = prev.publishSlot;
    }
    preservedLabels.push('giờ đăng');
  } else if (!publishSlot && prev?.publishSlot) {
    publishSlot = prev.publishSlot;
    if (!incoming.gioDang) {
      preservedLabels.push('giờ đăng');
    }
  }

  return {
    customCaption,
    seedComment,
    kieuMoi,
    gioDang,
    publishSlot,
    preservedLabels,
  };
}

export function importDirectorBundle(
  rawPayload: unknown,
  onInvalidateBundle?: () => void
): {
  cup: CupRecord;
  cups: CupRecord[];
  scenes: VaultSceneMeta[];
  seedComment?: string;
  kieuMoi?: VideoInputProps['kieuMoi'];
  gioDang?: VideoInputProps['gioDang'];
  layoutWarnings: StageLayoutWarning[];
  autoFixesApplied: string[];
  preservedPublishingFields: string[];
} {
  const existingCups = loadCups();
  const wrapper =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? (rawPayload as Record<string, unknown>)
      : {};

  const requestedMode: 'create_new' | 'overwrite_cup' =
    wrapper.mode === 'overwrite_cup' ? 'overwrite_cup' : 'create_new';
  const requestedTargetId =
    typeof wrapper.targetCupId === 'string' && wrapper.targetCupId.trim()
      ? wrapper.targetCupId.trim()
      : undefined;
  const autoFixHeadroom = Boolean(wrapper.autoFixHeadroom);

  const fallbackTargetCup = requestedTargetId
    ? existingCups.find((c) => c.id === requestedTargetId)
    : undefined;

  const actualSource =
    typeof wrapper.rawText === 'string' && wrapper.rawText.trim()
      ? wrapper.rawText
      : wrapper.bundle !== undefined
        ? wrapper.bundle
        : rawPayload;

  const bundle = sanitizeAndNormalizeCupBundle(actualSource, {
    defaultMode: requestedMode,
    targetCupId: requestedTargetId,
    fallbackCupProps: fallbackTargetCup
      ? {
          title: fallbackTargetCup.props.title,
          segments: fallbackTargetCup.props.segments,
          pivotWord: fallbackTargetCup.props.pivotWord,
          textFormat: fallbackTargetCup.props.textFormat,
        }
      : undefined,
  });

  // 1. Lưu các customProps mới vào data/custom-props.json trước khi nạp StageScript
  const customPropEntries = Object.entries(bundle.customProps);
  if (customPropEntries.length > 0) {
    const customMap = loadCustomPropsMap();
    for (const [propName, propDef] of customPropEntries) {
      customMap[propName] = propDef;
    }
    saveCustomPropsMap(customMap);
  }

  // 2. Xử lý Cảnh sân khấu (Hỗ trợ song song Lớp 1 StageScript Khớp Động JSON & Lớp 2 Tự Biên Dịch .tsx + Fallback an toàn)
  let targetSceneId = bundle.sceneId || 'BOULDER_TO_BENCH';
  let finalLayoutWarnings = bundle.layoutWarnings;
  const finalAutoFixes = [...bundle.autoFixesApplied];
  let installedTsxOk = false;

  if (bundle.tsxCode && bundle.tsxMeta) {
    try {
      const upsertedTsx = upsertCustomSceneCode({
        sceneId: bundle.tsxMeta.sceneId,
        name: bundle.tsxMeta.name || bundle.title || 'Cảnh Mới',
        description: bundle.tsxMeta.description,
        act1: bundle.tsxMeta.act1 || bundle.tsxMeta.description,
        act2AtPivot: bundle.tsxMeta.act2AtPivot,
        act3Afterimage: bundle.tsxMeta.act3Afterimage,
        redProp: bundle.tsxMeta.redProp,
        tsxCode: bundle.tsxCode,
        onInvalidateBundle,
      });
      targetSceneId = upsertedTsx.scene.sceneId;
      installedTsxOk = true;
      finalAutoFixes.push(
        `Đã tự biên dịch & nạp nóng mô-đun cảnh "${targetSceneId}" vào Kho Sân Khấu qua Vite HMR`
      );
    } catch (tsxErr: unknown) {
      if (!bundle.stageScript) {
        throw tsxErr;
      }
      finalAutoFixes.push(
        'Mô-đun .tsx có lỗi cú pháp -> Đã tự rollback an toàn và chuyển mượt sang bản StageScript JSON dự phòng'
      );
    }
  }

  if (bundle.stageScript && !installedTsxOk) {
    let scriptToSave = bundle.stageScript;
    if (autoFixHeadroom && finalLayoutWarnings.length > 0) {
      scriptToSave = applyAutoHeadroomFix(scriptToSave, finalLayoutWarnings);
      finalLayoutWarnings = auditStageVisualLayout(
        scriptToSave,
        loadCustomPropsMap()
      );
      finalAutoFixes.push(
        'Đã tự động nâng cao độ đạo cụ vòm/mái để thoáng đỉnh đầu nhân vật'
      );
    }

    const upsertedScript = upsertStageScript({
      sceneId:
        scriptToSave.sceneId ||
        bundle.sceneId ||
        `SCRIPT_${bundle.title || 'MOI'}`,
      name: scriptToSave.name || `Kịch Bản — ${bundle.title}`,
      description: scriptToSave.description,
      rawScript: scriptToSave,
    });
    targetSceneId = upsertedScript.scene.sceneId;
    onInvalidateBundle?.();
  }

  // 3. Xác định Chén đích (Tạo Chén tiếp theo hoặc Ghi đè Chén đang mở)
  const cups = loadCups();
  let existingIdx = -1;
  if (bundle.mode === 'overwrite_cup' && bundle.targetCupId) {
    existingIdx = cups.findIndex((c) => c.id === bundle.targetCupId);
  } else if (bundle.cupId) {
    existingIdx = cups.findIndex((c) => c.id === bundle.cupId);
  }

  let maxNum = 0;
  for (const c of cups) {
    const m = c.id.match(/\d+/) || c.cupNumber.match(/\d+/);
    if (m) maxNum = Math.max(maxNum, parseInt(m[0], 10));
  }

  const resolvedNum =
    existingIdx !== -1
      ? Number(cups[existingIdx].cupNumber) || existingIdx + 1
      : maxNum + 1;
  const cupNumber = String(resolvedNum).padStart(2, '0');
  const cupId =
    existingIdx !== -1
      ? cups[existingIdx].id
      : bundle.cupId || `quote-${String(resolvedNum).padStart(3, '0')}`;

  const prevCup = existingIdx !== -1 ? cups[existingIdx] : null;
  const mergedPublishing = mergePublishingFieldsWithPriority(
    {
      customCaption: bundle.customCaption,
      seedComment: bundle.seedComment,
      kieuMoi: bundle.kieuMoi,
      gioDang: bundle.gioDang,
      publishSlot: bundle.publishSlot,
    },
    prevCup?.props
  );

  const fullProps: VideoInputProps = validateAndNormalizeVideoProps(
    VideoInputSchema.parse({
      id: cupId,
      textFormat: bundle.textFormat,
      title: bundle.title || prevCup?.props.title || 'Trà Sớm',
      author: bundle.author || prevCup?.props.author || '',
      customCaption: mergedPublishing.customCaption,
      seedComment: mergedPublishing.seedComment,
      kieuMoi: mergedPublishing.kieuMoi,
      gioDang: mergedPublishing.gioDang,
      publishSlot: mergedPublishing.publishSlot,
      publishMood: bundle.publishMood || prevCup?.props.publishMood,
      publishTopic: bundle.publishTopic || prevCup?.props.publishTopic,
      sourceRecordId: bundle.sourceRecordId ?? prevCup?.props.sourceRecordId,
      fontSizeScale: bundle.fontSizeScale,
      segments: bundle.segments,
      pivotWord: bundle.pivotWord,
      highlightStyle: 'BOTH',
      durationMode: bundle.durationMode,
      targetDurationSeconds: bundle.targetDurationSeconds,
      typingSpeedMsPerChar: 55,
      holdAfterFinishSeconds: 5.5,
      themeId: bundle.themeId,
      stageTuning: bundle.stageTuning,
      ...(bundle.visualDNA ? { visualDNA: bundle.visualDNA } : {}),
      motion: {
        sceneId: targetSceneId,
        archetype: targetSceneId,
        pacingMode: bundle.pacingMode,
        stateA:
          bundle.pacingMode === 'WRY_BATHOS'
            ? { intensity: 0.78, spread: 0.22, tiltDeg: -12 }
            : { intensity: 0.85, spread: 0.25, tiltDeg: -14 },
        stateB: { intensity: 0.08, spread: 0.72, tiltDeg: 0 },
      },
      bgm: {
        audioMode: bundle.audioMode ?? 'PIVOT_ACCENT',
        foleyPivotStyle: bundle.foleyPivotStyle,
      },
      brandText: 'TRÀ NGUỘI',
    })
  );

  const seoFileName = `${formatCupSeoFileName(cupNumber, {
    title: fullProps.title,
    pivotWord: fullProps.pivotWord,
    mood: fullProps.publishMood,
    topic: fullProps.publishTopic,
  })}.mp4`;

  const cupRecord: CupRecord = {
    id: cupId,
    cupNumber,
    status: 'draft',
    progress: 0,
    seoFileName,
    captionText: buildTraNguoiCaption(cupId, fullProps),
    ...(bundle.goiChenGoc
      ? { goiChenGoc: bundle.goiChenGoc }
      : prevCup?.goiChenGoc
        ? { goiChenGoc: prevCup.goiChenGoc }
        : {}),
    ...(bundle.scriptGoc
      ? { scriptGoc: bundle.scriptGoc }
      : prevCup?.scriptGoc
        ? { scriptGoc: prevCup.scriptGoc }
        : {}),
    ...(prevCup?.cauDaChot ? { cauDaChot: prevCup.cauDaChot } : {}),
    props: fullProps,
  };

  if (existingIdx !== -1) {
    cups[existingIdx] = cupRecord;
  } else {
    cups.push(cupRecord);
  }
  saveCups(cups);

  const hydratedAll = loadCups();
  const hydratedCup = hydratedAll.find((c) => c.id === cupId) ?? cupRecord;

  return {
    cup: hydratedCup,
    cups: hydratedAll,
    scenes: loadVaultMeta(),
    seedComment: mergedPublishing.seedComment || '',
    kieuMoi: mergedPublishing.kieuMoi,
    gioDang: mergedPublishing.gioDang,
    preservedPublishingFields: mergedPublishing.preservedLabels,
    layoutWarnings: finalLayoutWarnings,
    autoFixesApplied: finalAutoFixes,
  };
}

export function normalizeScriptSceneId(rawId?: string, rawName?: string): string {
  const base = (rawId && rawId.trim()) || (rawName && rawName.trim()) || `SCENE_${Date.now().toString().slice(-4)}`;
  const clean = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
    .replace(/^SCRIPT_+/, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/, '');
  return `SCRIPT_${clean || 'SCENE'}`;
}

export function getStageScriptById(sceneId: string): {
  sceneId: string;
  name: string;
  isScript: boolean;
  script: StageScript;
} {
  const scriptsMap = loadStageScriptsMap();
  const customPropsMap = loadCustomPropsMap();
  const existing = scriptsMap[sceneId];

  if (existing) {
    const parsed = StageScriptSchema.parse(existing);
    return {
      sceneId,
      name: parsed.name || sceneId,
      isScript: true,
      script: {
        ...parsed,
        sceneId,
        customPropsResolved: {
          ...customPropsMap,
          ...(parsed.customPropsResolved ?? {}),
        },
      },
    };
  }

  const starterId = sceneId.startsWith('SCRIPT_')
    ? sceneId
    : normalizeScriptSceneId(sceneId);
  const starterScript: StageScript = StageScriptSchema.parse({
    sceneId: starterId,
    name: 'Kịch Bản Sân Khấu Mới',
    description: 'Kịch bản JSON khai báo V7.0',
    terrain: { type: 'flat', y: 352 },
    atmosphere: [
      {
        type: 'wind',
        direction: 'left',
        count: 4,
        leaveAt: 'pivot',
        fadeDuration: 1.5,
      },
      {
        type: 'crescent',
        x: 'far_right',
        y: 208,
        radius: 16,
        colorRole: 'accent',
        enterAt: 'pivot',
        fadeDuration: 1.8,
      },
    ],
    actors: [
      {
        id: 'hero',
        x: 'left',
        scale: 1.2,
        facing: 'right',
        pose: 'walk',
        colorRole: 'ink',
      },
    ],
    props: [
      {
        id: 'bench1',
        type: 'bench',
        x: 'center_right',
        y: 0,
        colorRole: 'ink',
      },
    ],
    timeline: [
      {
        at: 'start',
        duration: 2.8,
        target: 'hero',
        toX: 'center_right',
      },
      {
        at: 'pivot',
        duration: 2.2,
        target: 'hero',
        sitProgress: 1,
        leanDeg: -8,
        showTeaCup: 1,
      },
    ],
  });

  return {
    sceneId: starterId,
    name: starterScript.name || starterId,
    isScript: false,
    script: starterScript,
  };
}

export function upsertStageScript(params: {
  sceneId?: string;
  name?: string;
  description?: string;
  rawScript: unknown;
  cupId?: string;
}): {
  scene: VaultSceneMeta;
  script: StageScript;
  scenes: VaultSceneMeta[];
  cups: CupRecord[];
} {
  let candidateObj: unknown = params.rawScript;
  if (typeof candidateObj === 'string') {
    try {
      candidateObj = JSON.parse(candidateObj);
    } catch (e: unknown) {
      throw new Error(
        `Lỗi cú pháp JSON: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }

  const scriptData =
    candidateObj && typeof candidateObj === 'object' && !Array.isArray(candidateObj)
      ? sanitizeStageScriptObject(candidateObj as Record<string, unknown>)
      : (() => {
          const parsedResult = StageScriptSchema.safeParse(candidateObj);
          if (!parsedResult.success) {
            throw new Error(
              `Lỗi cấu trúc StageScript (Zod Validation):\n${formatStageScriptZodError(
                parsedResult.error
              )}`
            );
          }
          return parsedResult.data;
        })();
  const finalSceneId = normalizeScriptSceneId(
    params.sceneId || scriptData.sceneId,
    params.name || scriptData.name
  );
  const finalName =
    params.name?.trim() || scriptData.name?.trim() || finalSceneId;

  const customPropsMap = loadCustomPropsMap();
  let customPropsUpdated = false;

  const updatedProps = (scriptData.props ?? []).map((prop) => {
    const saveAsName = prop.saveAs?.trim();
    if (saveAsName && prop.shapes && prop.shapes.length > 0) {
      customPropsMap[saveAsName] = {
        anchorType: prop.anchorType ?? 'ground',
        shapes: prop.shapes,
        altShapes: prop.altShapes,
      };
      customPropsUpdated = true;
      return {
        ...prop,
        type: saveAsName,
      };
    }
    return prop;
  });

  if (customPropsUpdated) {
    saveCustomPropsMap(customPropsMap);
  }

  const usedCustomProps: Record<string, CustomPropDefinition> = {
    ...(scriptData.customPropsResolved ?? {}),
  };
  for (const prop of updatedProps) {
    const pType = prop.type ?? 'custom';
    if (customPropsMap[pType]) {
      usedCustomProps[pType] = customPropsMap[pType];
    }
  }

  const finalScriptForDisk: StageScript = {
    ...scriptData,
    sceneId: finalSceneId,
    name: finalName,
    description: params.description?.trim() || scriptData.description,
    props: updatedProps,
    customPropsResolved: undefined,
  };

  const finalScriptHydrated: StageScript = {
    ...finalScriptForDisk,
    customPropsResolved:
      Object.keys(usedCustomProps).length > 0 ? usedCustomProps : undefined,
  };

  const scriptsMap = loadStageScriptsMap();
  scriptsMap[finalSceneId] = finalScriptForDisk;
  saveStageScriptsMap(scriptsMap);

  const baseScenes: VaultSceneMeta[] = fs.existsSync(VAULT_META_PATH)
    ? (JSON.parse(
        fs.readFileSync(VAULT_META_PATH, 'utf-8')
      ) as VaultSceneMeta[])
    : [];
  const existingIdx = baseScenes.findIndex((s) => s.sceneId === finalSceneId);
  const sceneMeta: VaultSceneMeta = {
    sceneId: finalSceneId,
    name: finalName,
    category: 'TRAVELER',
    origin: 'script',
    act1:
      finalScriptForDisk.act1 ||
      finalScriptForDisk.description ||
      'Kịch bản sân khấu khai báo JSON (V7.0 StageScript)',
    act2AtPivot:
      finalScriptForDisk.act2AtPivot ||
      'Chuyển hóa mượt tại điểm bẻ lái pivotWord',
    act3Afterimage:
      finalScriptForDisk.act3Afterimage ||
      'Dư âm tĩnh lặng đến cuối video',
    redProp:
      finalScriptForDisk.redProp || 'Đạo cụ điểm nhấn Đỏ Gạch (#CE472E)',
    tags: finalScriptForDisk.tags || ['script', 'v7'],
    usageCount: existingIdx !== -1 ? baseScenes[existingIdx].usageCount : 1,
  };

  if (existingIdx !== -1) {
    baseScenes[existingIdx] = sceneMeta;
  } else {
    baseScenes.unshift(sceneMeta);
  }
  saveVaultMeta(baseScenes);

  const cups = loadCups();
  let cupsChanged = false;
  for (const cup of cups) {
    const activeId = cup.props.motion.sceneId || cup.props.motion.archetype;
    if (cup.id === params.cupId || activeId === finalSceneId) {
      cup.props.motion = {
        ...cup.props.motion,
        sceneId: finalSceneId,
        archetype: finalSceneId,
        stageScript: undefined,
      };
      cupsChanged = true;
    }
  }
  if (cupsChanged) {
    saveCups(cups);
  }

  return {
    scene: sceneMeta,
    script: finalScriptHydrated,
    scenes: loadVaultMeta(),
    cups: loadCups(),
  };
}

export function deleteStageScript(sceneId: string): {
  scenes: VaultSceneMeta[];
  cups: CupRecord[];
} {
  const scriptsMap = loadStageScriptsMap();
  if (scriptsMap[sceneId]) {
    delete scriptsMap[sceneId];
    saveStageScriptsMap(scriptsMap);
  }

  if (fs.existsSync(VAULT_META_PATH)) {
    const baseScenes = (
      JSON.parse(fs.readFileSync(VAULT_META_PATH, 'utf-8')) as VaultSceneMeta[]
    ).filter((s) => s.sceneId !== sceneId);
    saveVaultMeta(baseScenes);
  }

  const cups = loadCups();
  let cupsChanged = false;
  for (const cup of cups) {
    const activeId = cup.props.motion.sceneId || cup.props.motion.archetype;
    if (activeId === sceneId) {
      cup.props.motion = {
        ...cup.props.motion,
        sceneId: 'BOULDER_TO_BENCH',
        archetype: 'BOULDER_TO_BENCH',
        stageScript: undefined,
      };
      cupsChanged = true;
    }
  }
  if (cupsChanged) {
    saveCups(cups);
  }

  return {
    scenes: loadVaultMeta(),
    cups: loadCups(),
  };
}
