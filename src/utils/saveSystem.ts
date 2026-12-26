import type { Gender, MetaState, SimEventRecord, SimRunState } from '../types';
import type { LifeVerdict } from '../engine/verdict';
import { GENRE_META } from '../engine/narrative';
import { getCultivationRealmLabel } from '../engine/verdict';

export interface SavedStateSlice {
  meta: MetaState;
  recentLives: unknown[];
  selectedTalents: string[];
  draftCurrent: unknown;
  draftHistory: unknown[];
  draftResetCount: number;
  innate: Record<string, number>;
  bonus: Record<string, number>;
  innateSalt: number;
  seed: string;
  sim: SimRunState | null;
  lastVerdict: LifeVerdict | null;
  lastRunStart: unknown;
  settledLedger: Record<string, number>;
  view?: string;
  themeMode?: string;
  readingDetail?: string;
}

export interface ManualSlotEnvelope {
  slot: number;
  name: string;
  savedAt: string;
  summary: string;
  age: number;
  seed: string;
  worldTag: string;
  slice: SavedStateSlice;
}

export interface ArchiveLife {
  id: string;
  ts: number;
  savedAt: string;
  seed: string;
  gender: Gender;
  genreLabel: string;
  worldTag: string;
  title: string;
  evaluation: string;
  age: number;
  endedByChoice?: boolean;
  epitaph: string;
  talentNames: string[];
  talentIds: string[];
  innateSalt: number;
  originSnapshot?: SimRunState['originSnapshot'];
  fateSource?: SimRunState['fateSource'];
  score?: number;
  realmLabel?: string;
  recordCount: number;
  records: SimEventRecord[];
}

const SLOT_PREFIX = 'eof_manual_slot_v1_';
export const AUTO_BACKUP_KEY = 'eof_auto_backup_v1';
const DB_NAME = 'echoes-of-fate-archive-v1';
const STORE_NAME = 'lives';
const CODE_PREFIX = 'EOF1.';

function ls(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function cloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function cloneSlice(slice: SavedStateSlice): SavedStateSlice {
  return cloneJson(slice);
}

export function buildSlotSummary(slice: SavedStateSlice): { summary: string; age: number; worldTag: string } {
  const sim = slice.sim;
  if (!sim) {
    return { summary: '命盘择签阶段 · 尚未入凡', age: 0, worldTag: '命盘' };
  }
  const worldTag =
    sim.world === 'xiuxian' ? '修仙残卷' : sim.flags.includes('entered_cultivation') ? '凡尘入道' : (GENRE_META[sim.genre ?? 'classic']?.short ?? '凡尘人间');
  const stage = sim.alive ? (sim.settled ? '已结算' : '进行中') : sim.endedByChoice ? '主动收笔' : '已落幕';
  return {
    age: sim.age,
    worldTag,
    summary: `${worldTag} · ${sim.age} 岁 · ${stage}`,
  };
}

export function listManualSlotEnvelopes(): (ManualSlotEnvelope | null)[] {
  const storage = ls();
  const out: (ManualSlotEnvelope | null)[] = [];
  for (let i = 1; i <= 3; i++) {
    try {
      const raw = storage?.getItem(`${SLOT_PREFIX}${i}`);
      if (!raw) {
        out.push(null);
        continue;
      }
      const parsed = JSON.parse(raw) as ManualSlotEnvelope;
      if (parsed && parsed.slot === i && parsed.slice) out.push(parsed);
      else out.push(null);
    } catch {
      out.push(null);
    }
  }
  return out;
}

export function writeManualSlot(slot: number, name: string, sliceIn: SavedStateSlice): ManualSlotEnvelope {
  const storage = ls();
  if (!storage) throw new Error('当前环境不支持本地存储');
  const slice = cloneSlice(sliceIn);
  const info = buildSlotSummary(slice);
  const env: ManualSlotEnvelope = {
    slot,
    name: (name || '').trim() || `命匣存档 ${slot}`,
    savedAt: new Date().toISOString(),
    summary: info.summary,
    age: info.age,
    seed: slice.seed,
    worldTag: info.worldTag,
    slice,
  };
  try {
    storage.setItem(`${SLOT_PREFIX}${slot}`, JSON.stringify(env));
  } catch {
    throw new Error('浏览器本地存储空间不足，请先导出存档文件备份，再清理不用的存档位。');
  }
  return env;
}

export function removeManualSlot(slot: number): void {
  ls()?.removeItem(`${SLOT_PREFIX}${slot}`);
}

export function saveAutoBackup(sliceIn: SavedStateSlice, reason = '自动备份'): void {
  try {
    ls()?.setItem(
      AUTO_BACKUP_KEY,
      JSON.stringify({ savedAt: new Date().toISOString(), reason, slice: cloneSlice(sliceIn) }),
    );
  } catch {
    // 备份写不进去时不能因此阻断正常游戏；静默忽略
  }
}

export function readAutoBackup(): { savedAt: string; reason: string; slice: SavedStateSlice } | null {
  try {
    const raw = ls()?.getItem(AUTO_BACKUP_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// ---------------- IndexedDB 人生卷宗库 ----------------

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('indexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by_ts', 'ts', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('indexedDB open failed'));
  });
}

function mergeRecords(sim: SimRunState): SimEventRecord[] {
  const map = new Map<number, SimEventRecord>();
  for (const r of sim.keyHistory ?? []) map.set(r.order, r);
  for (const r of sim.history ?? []) map.set(r.order, r);
  const list = [...map.values()].sort((a, b) => a.order - b.order);
  if (list.length <= 1600) return list;
  // 极端超长寿人生超出上限时保留全部关键记录并均匀采样普通记录
  const keySet = new Set(list.filter((r) => r.key || r.chosenOption || r.flagsAdded.includes('entered_cultivation')));
  const rest = list.filter((r) => !keySet.has(r));
  const keepCount = Math.max(200, 1600 - keySet.size);
  const sampled: SimEventRecord[] = [];
  for (let i = 0; i < keepCount && i < rest.length; i++) {
    sampled.push(rest[Math.floor((i * rest.length) / keepCount)]);
  }
  return [...keySet, ...sampled].sort((a, b) => a.order - b.order);
}

export function buildArchiveLife(sim: SimRunState, verdict: LifeVerdict, talentNameOf: (id: string) => string): ArchiveLife {
  const now = Date.now();
  const ts = now + Math.floor(Math.random() * 100);
  const records = mergeRecords(sim);
  const isCult = sim.world === 'xiuxian' || sim.flags.includes('entered_cultivation');
  const genreLabel =
    sim.world === 'xiuxian' ? '修仙残卷' : isCult ? '凡尘入道' : GENRE_META[sim.genre ?? 'classic']?.label ?? '凡尘人间';
  return {
    id: `${sim.seed}_${sim.age}_${ts}`,
    ts,
    savedAt: new Date(ts).toISOString(),
    seed: sim.seed,
    gender: sim.gender,
    genreLabel,
    worldTag: sim.world === 'xiuxian' ? '修仙残卷' : isCult ? '凡尘入道' : '凡尘人间',
    title: verdict.title,
    evaluation: verdict.evaluation,
    age: sim.age,
    endedByChoice: sim.endedByChoice || sim.alive,
    epitaph: verdict.epitaph,
    talentNames: sim.talentIds.map(talentNameOf),
    talentIds: [...sim.talentIds],
    innateSalt: sim.innateSalt ?? 0,
    originSnapshot: sim.originSnapshot
      ? {
          ...sim.originSnapshot,
          talentIds: [...sim.originSnapshot.talentIds],
          startAttributes: { ...sim.originSnapshot.startAttributes },
          extraFlags: [...(sim.originSnapshot.extraFlags ?? [])],
        }
      : undefined,
    fateSource: sim.fateSource ? { ...sim.fateSource } : null,
    score: verdict.score,
    realmLabel: isCult ? getCultivationRealmLabel(sim) : undefined,
    recordCount: records.length,
    records,
  };
}

export async function saveArchiveLife(rec: ArchiveLife): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function listArchiveLives(): Promise<ArchiveLife[]> {
  try {
    const db = await openDb();
    const out = await new Promise<ArchiveLife[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as ArchiveLife[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return out.sort((a, b) => b.ts - a.ts);
  } catch {
    return [];
  }
}

export async function deleteArchiveLife(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // 忽略删除失败
  }
}

// ---------------- 文件导出与恢复码 ----------------

export interface FullSaveBundle {
  app: 'echoes-of-fate';
  kind: 'full-save';
  schema: 1;
  exportedAt: string;
  slice: SavedStateSlice;
  manualSlots: (ManualSlotEnvelope | null)[];
  autoBackup: { savedAt: string; reason: string; slice: SavedStateSlice } | null;
}

export function createFullExportBundle(slice: SavedStateSlice): FullSaveBundle {
  return {
    app: 'echoes-of-fate',
    kind: 'full-save',
    schema: 1,
    exportedAt: new Date().toISOString(),
    slice: cloneSlice(slice),
    manualSlots: listManualSlotEnvelopes(),
    autoBackup: readAutoBackup(),
  };
}

export function serializeFullExport(slice: SavedStateSlice): string {
  return JSON.stringify(createFullExportBundle(slice), null, 2);
}

export function downloadTextFile(filename: string, text: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// 短恢复码：只编码跨周目因果资产、印记碎片、天赋图鉴与成就解锁，长度可控、方便微信粘贴
export function createRecoveryCode(slice: SavedStateSlice): string {
  const compact = {
    app: 'echoes-of-fate',
    kind: 'recovery-code',
    schema: 1,
    meta: slice.meta,
    seed: slice.seed,
    innateSalt: slice.innateSalt,
  };
  const json = JSON.stringify(compact);
  const b64 = bytesToBase64Url(new TextEncoder().encode(json));
  return `${CODE_PREFIX}${b64}`;
}

export interface ParsedImport {
  kind: 'full' | 'recovery' | 'slice';
  slice: Partial<SavedStateSlice>;
  manualSlots?: (ManualSlotEnvelope | null)[];
  autoBackup?: { savedAt: string; reason: string; slice: SavedStateSlice } | null;
  label: string;
}

function sanitizeMetaInput(meta: unknown): MetaState | null {
  if (!meta || typeof meta !== 'object') return null;
  const m = meta as Partial<MetaState>;
  if (typeof m.causality !== 'number' || typeof m.reincarnationMarks !== 'number') return null;
  return m as MetaState;
}

export function parseImportText(rawInput: string): ParsedImport {
  const text = rawInput.trim();
  if (!text) throw new Error('请先粘贴恢复码或存档 JSON 文本');

  if (text.startsWith(CODE_PREFIX)) {
    try {
      const bytes = base64UrlToBytes(text.slice(CODE_PREFIX.length));
      const json = JSON.parse(new TextDecoder().decode(bytes));
      const meta = sanitizeMetaInput(json?.meta);
      if (!json || json.app !== 'echoes-of-fate' || json.kind !== 'recovery-code' || !meta) {
        throw new Error('bad format');
      }
      return {
        kind: 'recovery',
        label: '因果进度恢复码（恢复因果点、轮回印记、碎片与图鉴解锁，并切换到备份时的命签）',
        slice: {
          meta: cloneJson(meta),
          seed: typeof json.seed === 'string' ? json.seed : undefined,
          innateSalt: typeof json.innateSalt === 'number' ? json.innateSalt : undefined,
        },
      };
    } catch {
      throw new Error('恢复码无法识别或已损坏，请检查是否完整复制（以 EOF1. 开头）');
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('这不是有效的 JSON 存档文件内容，请检查文件是否正确');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj && obj.app === 'echoes-of-fate' && obj.kind === 'full-save' && obj.schema === 1) {
    const sliceObj = obj.slice as Partial<SavedStateSlice> | undefined;
    if (!sliceObj || !sanitizeMetaInput(sliceObj.meta)) throw new Error('存档文件缺少因果元数据');
    return {
      kind: 'full',
      label: '完整存档文件（含当前人生与手动存档位）',
      slice: cloneSlice(sliceObj as SavedStateSlice),
      manualSlots: Array.isArray(obj.manualSlots) ? (obj.manualSlots as (ManualSlotEnvelope | null)[]) : [],
      autoBackup: (obj.autoBackup as ParsedImport['autoBackup']) ?? null,
    };
  }

  // 兼容 zustand persist 导出或纯 slice 对象
  const candidate = (obj?.state ?? obj) as Partial<SavedStateSlice> | undefined;
  if (candidate && sanitizeMetaInput(candidate.meta)) {
    return {
      kind: 'slice',
      label: '通用存档数据（恢复元数据与当前进度）',
      slice: cloneSlice(candidate as SavedStateSlice),
    };
  }

  throw new Error('存档格式不正确：未找到命途回响的因果与人生数据');
}
