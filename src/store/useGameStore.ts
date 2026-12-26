import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AttributeKey, Attributes, MetaState } from '../types';
import {
  createZeroAttributes,
  getAttributeCap,
  getFreePoolTotal,
  normalizeBonusToPool,
  rollInnateAttributes,
  sumAttributes,
} from '../engine/attributes';
import { createRng, getDailySeedCode, getTodayKey } from '../engine/rng';
import { DRAW_POOL_WEIGHTS, DRAWABLE_TALENTS, STILLBIRTH_TALENT_ID, TALENT_MAP, TALENTS } from '../data/talents';
import { playChime, playClick, playDraw, playRareChime } from '../utils/sound';
import '../data/pools';
import { getGenderMeta, type DraftRoundState, type LifeOriginSnapshot, type RecentLifeRecord, type SimRunState, type WorldId } from '../types';
import { computeFinalAttributes } from '../engine/attributes';
import { parseFateInput, type FatePost } from '../utils/fatePost';
import {
  continueSim,
  createSimRun,
  type CreateSimConfig,
  fastForwardNarrative,
  genderForSeed,
  hasPendingChoice,
  manualStep,
  retreatSim,
  resolveActiveChoice,
  simulateFullLife,
} from '../engine/simEngine';
import { computeLifeVerdict, type LifeVerdict } from '../engine/verdict';
import { ensureCrushNpc } from '../engine/narrative';
import { evaluateRunAchievements, evaluateTalentUnlocks, reconcileMetaUnlocks } from '../engine/achievements';
import { playSceneFxSound, type SceneFxKind } from '../utils/fxSound';
import {
  buildArchiveLife,
  createRecoveryCode,
  listManualSlotEnvelopes as listManualSlotEnvelopesSafe,
  parseImportText,
  readAutoBackup,
  removeManualSlot,
  saveArchiveLife,
  saveAutoBackup,
  serializeFullExport,
  writeManualSlot,
  type SavedStateSlice,
} from '../utils/saveSystem';

export type ModalKind = 'achievements' | 'talents' | 'box' | 'launch' | 'archive' | 'fate' | null;
export type PageView = 'home' | 'sim' | 'summary';
export type ReadingDetail = 'concise' | 'full';
export type ThemeMode = 'auto' | 'dark' | 'light';

/** 需求2：按系统时间判明暗——17:30 至次日 5:30 为暗夜，其余明亮 */
export function resolveThemeByTime(now = new Date()): 'dark' | 'light' {
  const h = now.getHours();
  const m = now.getMinutes();
  const minutes = h * 60 + m;
  const nightStart = 17 * 60 + 30; // 17:30
  const nightEnd = 5 * 60 + 30; // 次日 05:30
  return minutes >= nightStart || minutes < nightEnd ? 'dark' : 'light';
}
export type FxKind = 'firework' | 'immortal' | 'thunder' | 'breakthrough' | 'lotus' | 'sword' | 'moon';
export interface FxTrigger {
  id: number;
  kind: FxKind;
  text?: string;
}

export const XIUXIAN_BOX_CAUSALITY = 120;
export const XIUXIAN_BOX_MARKS = 3;

type LastRunStartCfg = CreateSimConfig;

// 命帖/今日命途统一弹窗数据源（不持久化，仅本次会话弹窗态）
export type FateModalData =
  | { kind: 'post'; post: FatePost }
  | { kind: 'seed'; seed: string; salt: number }
  | { kind: 'daily'; dailySeed: string; dateLabel: string; recommendedTalents: string[] };

interface GameStore {
  seed: string;
  innate: Attributes;
  bonus: Attributes;
  innateSalt: number;
  selectedTalents: string[];
  soundEnabled: boolean;
  devMode: boolean;
  devUnlockOpen: boolean;
  readingDetail: ReadingDetail;
  themeMode: ThemeMode;
  fxTrigger: FxTrigger | null;
  meta: MetaState;
  activeModal: ModalKind;
  fateModalData: FateModalData | null;
  toast: { id: number; text: string; tone: 'gold' | 'spirit' | 'violet' } | null;
  view: PageView;
  sim: SimRunState | null;
  recentLives: RecentLifeRecord[];
  lastVerdict: LifeVerdict | null;
  newlyAchievements: string[];
  newlyTalents: string[];
  worldJustUnlocked: WorldId | null;
  lastRunStart: LastRunStartCfg | null;
  settledLedger: Record<string, number>;
  slotsRevision: number;
  archiveTick: number;

  setView: (v: PageView) => void;
  setDevMode: (v: boolean) => void;
  setDevUnlockOpen: (open: boolean) => void;
  toggleReadingDetail: () => void;
  toggleThemeMode: () => void;
  triggerFx: (kind: FxKind, text?: string) => void;
  clearFx: () => void;
  abandonCurrentLife: () => void;
  startSimulation: (world?: WorldId, force?: boolean) => void;
  replaySameSeed: () => void;
  replayFromSnapshot: (snap: LifeOriginSnapshot) => void;
  replayPresetStart: (seed: string, talentIds: string[], salt?: number, snapshot?: LifeOriginSnapshot) => void;
  simChoose: (optionIndex: number) => void;
  simContinue: () => void;
  simAutoStep: () => void;
  simFastForward: () => void;
  simNarrativeFastForward: () => void;
  simRetreat: (years: number) => void;
  settleCurrentLife: () => void;
  setActiveModal: (m: ModalKind) => void;
  showToast: (text: string, tone?: 'gold' | 'spirit' | 'violet') => void;
  toggleSound: () => void;
  rerollInnate: () => void;
  applySeed: (seed: string) => void;
  applyInnateSalt: (salt: number) => void;
  openFateModal: (data: FateModalData) => void;
  submitSeedInput: (raw: string) => boolean;
  startFateRun: (post: FatePost, force?: boolean) => boolean;
  applyFatePostToDraft: (post: FatePost) => void;
  changeSeedDraft: (seed: string, salt: number, keepTalents: boolean) => void;
  applyDailyDraft: (mode: 'recommended' | 'current' | 'keep-current-draft', dailySeed?: string) => 'launch' | 'talents';
  openDailyFateModal: () => void;
  changeBonus: (key: AttributeKey, delta: number) => void;
  autoFillBonus: () => void;
  randomizeBonus: () => void;
  resetBonus: () => void;
  draftPick: (id: string) => void;
  draftReroll: () => void;
  draftUndo: () => void;
  equipHiddenTalentStart: (talentId: string) => void;
  draftCurrent: DraftRoundState;
  draftHistory: { picked: string; candidates: string[]; rerolled: boolean }[];
  draftResetCount: number;

  // 本地多存档与卷宗导出导入（快照存放在独立 localStorage / IndexedDB，避免每次推演重复序列化大对象）
  saveToManualSlot: (slot: number, name?: string) => void;
  loadFromManualSlot: (slot: number) => void;
  deleteManualSlotAction: (slot: number) => void;
  loadAutoBackupAction: () => void;
  exportFullSaveText: () => string;
  exportRecoveryCodeText: () => string;
  importSaveText: (text: string) => { ok: boolean; message: string };
}

export { TALENT_MAP };

const INITIAL_SEED = 'Q9W2E7';
const INITIAL_INNATE = rollInnateAttributes(createRng(`${INITIAL_SEED}:innate:0`));

function defaultMeta(): MetaState {
  return {
    causality: 0,
    reincarnationMarks: 0,
    fragments: { boxFragment: 0, oldCoin: 0, dreamEcho: 0 },
    unlockedWorlds: ['mortal'],
    lockedWorldHints: ['xiuxian', 'yaoxiu', 'cyber', 'mystery', 'dream'],
    unlockedTalents: [],
    achievements: [],
    totalDeaths: 0,
    livesLived: 0,
    clueFlags: [],
  };
}

// 三选一候选池：约 24% 普通/高级凶签 + 约 6% 劫命签「命灯如豆」+ 约 70% 常规天赋
// 同一命签 salt 固定为 0，只有每轮自带的 1 次换批能换一轮候选——杜绝任何「重掷/重择刷传说池」漏洞
// 全服公共天赋池：只由命签 seed 决定，不再混入个人 meta.unlockedTalents，确保天下人同命签必同候选池
function rollDraftThree(
  seed: string,
  roundIdx: number,
  rerollIdx: number,
  salt: number,
  excludeIds: string[],
  avoidIds: string[] = [],
): string[] {
  const rand = createRng(`${seed}:draft3:${roundIdx}:${rerollIdx}:${salt}:${excludeIds.join(',')}:${avoidIds.join(',')}`);
  const positivePool = [...DRAWABLE_TALENTS];
  const otherCurses = TALENTS.filter((t) => t.curse && t.id !== STILLBIRTH_TALENT_ID);
  const stillbirthTalent = TALENT_MAP[STILLBIRTH_TALENT_ID];
  const rarityWeight: Record<string, number> = { ...DRAW_POOL_WEIGHTS, hidden: 2 };
  const curseRarityWeight: Record<string, number> = { common: 44, rare: 34, epic: 22 };
  const picked: string[] = [];
  const used = new Set(excludeIds);

  for (let slot = 0; slot < 3; slot++) {
    const availPositive = positivePool.filter((t) => !used.has(t.id));
    const availCurses = otherCurses.filter((t) => !used.has(t.id));
    const canStill = Boolean(stillbirthTalent && !used.has(stillbirthTalent.id));

    let posPool = availPositive.filter((t) => !avoidIds.includes(t.id));
    if (posPool.length < 2) posPool = availPositive;
    let cursePool = availCurses.filter((t) => !avoidIds.includes(t.id));
    if (cursePool.length < 2) cursePool = availCurses;

    const wPos = posPool.length > 0 ? 70 : 0;
    const wCurse = cursePool.length > 0 ? 24 : 0;
    const wStill = canStill && !avoidIds.includes(STILLBIRTH_TALENT_ID) ? 6 : 0;
    const total = wPos + wCurse + wStill || 1;
    const roll = rand() * total;
    let chosenId = '';

    if (wStill > 0 && roll < wStill) {
      chosenId = STILLBIRTH_TALENT_ID;
    } else if (wCurse > 0 && roll < wStill + wCurse && cursePool.length > 0) {
      const cw = cursePool.reduce((s, t) => s + (curseRarityWeight[t.rarity] ?? 20), 0);
      let cr = rand() * cw;
      chosenId = cursePool[cursePool.length - 1].id;
      for (const t of cursePool) {
        cr -= curseRarityWeight[t.rarity] ?? 20;
        if (cr <= 0) {
          chosenId = t.id;
          break;
        }
      }
    } else if (posPool.length > 0) {
      const availRarities = Object.keys(rarityWeight).filter((r) => posPool.some((t) => t.rarity === r));
      const rwTotal = availRarities.reduce((s, r) => s + rarityWeight[r], 0);
      let rr = rand() * (rwTotal || 1);
      let chosenRarity = availRarities[0];
      for (const r of availRarities) {
        rr -= rarityWeight[r];
        if (rr <= 0) {
          chosenRarity = r;
          break;
        }
      }
      const cand = posPool.filter((t) => t.rarity === chosenRarity);
      const pick = cand[Math.floor(rand() * cand.length)] ?? posPool[0];
      chosenId = pick.id;
    }

    if (chosenId && !used.has(chosenId)) {
      picked.push(chosenId);
      used.add(chosenId);
    }
  }
  return picked;
}

function freshDraftState(seed: string, salt = 0): DraftRoundState {
  return { candidates: rollDraftThree(seed, 0, 0, salt, []), rerolled: false };
}

function buildDraftForTalents(
  seed: string,
  rawTalents: string[],
): { selectedTalents: string[]; draftHistory: GameStore['draftHistory']; draftCurrent: DraftRoundState } {
  const selectedTalents = [...new Set(rawTalents.filter((id) => Boolean(TALENT_MAP[id])))].slice(0, 3);
  const draftHistory: GameStore['draftHistory'] = [];
  for (let i = 0; i < selectedTalents.length; i++) {
    const prev = selectedTalents.slice(0, i);
    const cands = rollDraftThree(seed, i, 0, 0, prev);
    if (!cands.includes(selectedTalents[i])) cands[0] = selectedTalents[i];
    draftHistory.push({ picked: selectedTalents[i], candidates: cands, rerolled: false });
  }
  const draftCurrent: DraftRoundState =
    selectedTalents.length < 3
      ? { candidates: rollDraftThree(seed, selectedTalents.length, 0, 0, selectedTalents), rerolled: false }
      : { candidates: rollDraftThree(seed, 2, 0, 0, selectedTalents), rerolled: false };
  return { selectedTalents, draftHistory, draftCurrent };
}

function buildXiuxianStartAttributes(innate: Attributes, bonus: Attributes, talentIds: string[], seed: string) {
  const finalMortal = computeFinalAttributes(innate, bonus, talentIds.map((id) => TALENT_MAP[id]));
  const rootRand = createRng(`${seed}:xiuxian:root`)();
  const spiritRoot = rootRand < 0.25 ? 2 : rootRand < 0.75 ? 4 : rootRand < 0.95 ? 6 : 8;
  const rootTier = spiritRoot <= 2 ? '凡灵根' : spiritRoot <= 4 ? '真灵根' : spiritRoot <= 6 ? '地灵根' : '天灵根';
  const startAttributes = {
    spiritRoot,
    comprehension: Math.max(2, Math.min(12, Math.round(2 + finalMortal.insight * 0.6))),
    daoHeart: Math.max(2, Math.min(10, Math.round(3 + finalMortal.constitution * 0.4))),
    serendipity: Math.max(2, Math.min(10, Math.round(2 + finalMortal.luck * 0.5))),
    karma: 2,
  };
  const extraFlags = [
    `root_tier_${spiritTierCode(spiritRoot)}`,
    `spirit_root_label_${rootTier}`,
    'unlocked_tiandao',
  ];
  return { startAttributes, extraFlags };
}

function innateForSeedAndSalt(seed: string, salt: number): Attributes {
  return rollInnateAttributes(createRng(`${seed}:innate:${salt}`));
}

function buildCurrentSlice(s: GameStore): SavedStateSlice {
  return {
    meta: s.meta,
    recentLives: s.recentLives,
    selectedTalents: s.selectedTalents,
    draftCurrent: s.draftCurrent,
    draftHistory: s.draftHistory,
    draftResetCount: s.draftResetCount,
    innate: s.innate,
    bonus: s.bonus,
    innateSalt: s.innateSalt,
    seed: s.seed,
    sim: s.sim,
    lastVerdict: s.lastVerdict,
    lastRunStart: s.lastRunStart,
    settledLedger: s.settledLedger,
    view: s.view,
    themeMode: s.themeMode,
    readingDetail: s.readingDetail,
  };
}

// 规整一组持久化字段，保证 draftHistory / selectedTalents / sim 字段自洽（供 migrate 与导入恢复共用）
function normalizeSliceFields(raw: Partial<SavedStateSlice> & Record<string, unknown>): Partial<GameStore> {
  const defaults = defaultMeta();
  const metaIn = (raw.meta ?? {}) as Partial<MetaState> & Record<string, unknown>;
  const nonNegativeInt = (v: unknown, fallback: number): number => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
  };
  const stringArray = (v: unknown, fallback: string[]): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : fallback;
  const worldArray = (v: unknown, fallback: WorldId[]): WorldId[] =>
    Array.isArray(v) ? (v.filter((x): x is WorldId => typeof x === 'string') as WorldId[]) : fallback;
  const fragIn = (metaIn.fragments ?? {}) as Partial<MetaState['fragments']>;
  const unlockedWorldsIn = worldArray(metaIn.unlockedWorlds, []);
  const meta: MetaState = reconcileMetaUnlocks({
    causality: nonNegativeInt(metaIn.causality, defaults.causality),
    reincarnationMarks: nonNegativeInt(metaIn.reincarnationMarks, defaults.reincarnationMarks),
    fragments: {
      boxFragment: nonNegativeInt(fragIn.boxFragment, 0),
      oldCoin: nonNegativeInt(fragIn.oldCoin, 0),
      dreamEcho: nonNegativeInt(fragIn.dreamEcho, 0),
    },
    unlockedWorlds: unlockedWorldsIn.length > 0 ? [...new Set(unlockedWorldsIn)] : defaults.unlockedWorlds,
    lockedWorldHints: worldArray(metaIn.lockedWorldHints, defaults.lockedWorldHints),
    unlockedTalents: stringArray(metaIn.unlockedTalents, []).filter((id) => Boolean(TALENT_MAP[id])),
    achievements: stringArray(metaIn.achievements, []),
    totalDeaths: nonNegativeInt(metaIn.totalDeaths, 0),
    livesLived: nonNegativeInt(metaIn.livesLived, 0),
    clueFlags: stringArray(metaIn.clueFlags, []),
  });
  const seed = typeof raw.seed === 'string' && raw.seed.trim() ? raw.seed.trim().toUpperCase() : INITIAL_SEED;
  // v1.4.0：innateSalt 语义改为「本世已重掷次数（0 或 1）」，旧档 salt>1 一律视为已用掉本次机会
  const innateSalt = Math.max(0, Math.min(1, Math.floor(Number(raw.innateSalt ?? 0) || 0)));

  const innateCandidate = raw.innate as Attributes | undefined;
  const innate =
    innateCandidate && typeof innateCandidate === 'object' && typeof innateCandidate.looks === 'number' && typeof innateCandidate.insight === 'number'
      ? { ...createZeroAttributes(), ...innateCandidate }
      : innateForSeedAndSalt(seed, innateSalt);
  const bonusCandidate = raw.bonus as Attributes | undefined;
  const bonusRaw =
    bonusCandidate && typeof bonusCandidate === 'object' && typeof bonusCandidate.looks === 'number'
      ? { ...createZeroAttributes(), ...bonusCandidate }
      : createZeroAttributes();

  const rawHistory = Array.isArray(raw.draftHistory)
    ? (raw.draftHistory as GameStore['draftHistory']).filter((h) => h && Array.isArray(h.candidates) && h.candidates.length > 0)
    : [];
  const rawSelected = Array.isArray(raw.selectedTalents)
    ? (raw.selectedTalents as string[]).filter((id) => typeof id === 'string' && Boolean(TALENT_MAP[id]))
    : [];
  const selectedTalents = (rawSelected.length === rawHistory.length ? rawSelected : rawHistory.map((h) => h.picked)).slice(0, 3);
  const bonus = normalizeBonusToPool(
    bonusRaw,
    selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean),
  );
  const draftHistory = rawHistory.slice(0, selectedTalents.length);
  const draftResetCount = 0; // 固定为 0，删除一切改变 salt 刷候选池的通道
  let draftCurrent = raw.draftCurrent as DraftRoundState | undefined;
  if (
    !draftCurrent ||
    !Array.isArray(draftCurrent.candidates) ||
    draftCurrent.candidates.length !== 3 ||
    (selectedTalents.length < 3 && draftCurrent.candidates.some((id) => selectedTalents.includes(id)))
  ) {
    draftCurrent = {
      candidates: rollDraftThree(seed, selectedTalents.length, 0, 0, selectedTalents),
      rerolled: false,
    };
  }

  const simRaw = raw.sim as SimRunState | null | undefined;
  const sim: SimRunState | null =
    simRaw && typeof simRaw === 'object'
      ? {
          ...simRaw,
          gender:
            simRaw.gender === 'male' || simRaw.gender === 'female' || simRaw.gender === 'intersex'
              ? simRaw.gender
              : genderForSeed(simRaw.seed || seed),
          genre: simRaw.genre ?? 'classic',
          innateSalt: simRaw.innateSalt ?? innateSalt,
          temperament: simRaw.temperament ?? {},
          timelineMarks: simRaw.timelineMarks ?? {},
          realmYears: simRaw.realmYears ?? 0,
          keyHistory: Array.isArray(simRaw.keyHistory) ? simRaw.keyHistory : [],
          npcs: ensureCrushNpc(simRaw.npcs, simRaw.seed || seed),
          settled: Boolean(simRaw.settled),
        }
      : null;

  const lastVerdict = (raw.lastVerdict as LifeVerdict | null | undefined) ?? null;
  let view: PageView = raw.view === 'sim' || raw.view === 'summary' || raw.view === 'home' ? raw.view : 'home';
  if (view === 'summary' && (!sim || !lastVerdict)) view = sim && (sim.alive || !sim.settled) ? 'sim' : 'home';
  if (view === 'sim' && !sim) view = 'home';

  const settledLedger =
    raw.settledLedger && typeof raw.settledLedger === 'object'
      ? (raw.settledLedger as Record<string, number>)
      : {};

  return {
    seed,
    innateSalt,
    innate,
    bonus,
    selectedTalents,
    draftCurrent,
    draftHistory,
    draftResetCount,
    sim,
    lastVerdict,
    view,
    settledLedger,
    meta,
    lastRunStart: (raw.lastRunStart as LastRunStartCfg | null | undefined) ?? null,
    recentLives: Array.isArray(raw.recentLives) ? (raw.recentLives as RecentLifeRecord[]) : [],
    readingDetail: raw.readingDetail === 'full' ? 'full' : 'concise',
    themeMode: raw.themeMode === 'auto' || raw.themeMode === 'light' || raw.themeMode === 'dark' ? raw.themeMode : 'auto',
  };
}

/**
 * 需求6：关键节点特效检测——对比推演前后 flag 集合，命中关键里程碑则触发对应全屏特效与音律。
 * 返回触发的 kind（若无则 null）。由 store 推演 action 在 set() 后消费。
 */
function detectKeyNodeFx(before: SimRunState | null, after: SimRunState): SceneFxKind | null {
  const beforeFlags = new Set(before?.flags ?? []);
  const afterFlags = new Set(after.flags ?? []);
  const added = [...afterFlags].filter((f) => !beforeFlags.has(f));
  if (added.includes('ascended')) return 'immortal';
  if (added.includes('entered_cultivation')) return 'moon';
  if (added.some((f) => f.startsWith('realm_') && f !== 'realm_mortal')) return 'breakthrough';
  if (added.some((f) => f.startsWith('chain_') && f.endsWith('_done'))) return 'lotus';
  if (added.includes('chain_secret_done') || added.includes('chain_cave_done')) return 'sword';
  if (added.includes('chain_temple_done')) return 'firework';
  return null;
}

function trajectoryFingerprint(sim: SimRunState): string {
  const src =
    sim.keyHistory && sim.keyHistory.length > 0
      ? sim.keyHistory.filter((h) => h.chosenOption)
      : sim.history.filter((h) => h.chosenOption);
  const seq = src.map((h) => `${h.age}:${h.eventId}:${h.chosenOption}`).join('|');
  const str = `${sim.seed}#${sim.talentIds.join(',')}#${seq}`;
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      seed: INITIAL_SEED,
      innate: INITIAL_INNATE,
      bonus: createZeroAttributes(),
      innateSalt: 0,
      selectedTalents: [],
      draftCurrent: freshDraftState(INITIAL_SEED),
      draftHistory: [],
      draftResetCount: 0,
      soundEnabled: true,
      devMode: false,
      devUnlockOpen: false,
      readingDetail: 'concise',
      themeMode: 'auto',
      meta: defaultMeta(),
      activeModal: null,
      fateModalData: null,
      toast: null,
      view: 'home',
      sim: null,
      recentLives: [],
      lastVerdict: null,
      newlyAchievements: [],
      newlyTalents: [],
      worldJustUnlocked: null,
      lastRunStart: null,
      settledLedger: {},
      slotsRevision: 0,
      archiveTick: 0,

      // 结算完毕回到主命盘：本世用过的天生重掷机会自动恢复（预览与下一局开局 100% 一致）
      setView: (v) => {
        const s = get();
        if (v === 'home' && s.sim?.settled && s.innateSalt > 0) {
          set({
            view: v,
            innateSalt: 0,
            innate: innateForSeedAndSalt(s.seed, 0),
          });
          return;
        }
        set({ view: v });
      },
      setDevUnlockOpen: (open) => set({ devUnlockOpen: open }),
      setDevMode: (v) => {
        set({ devMode: v });
        get().showToast(v ? '开发者模式已开启：速览此生等测试工具已显示' : '开发者模式已关闭', 'spirit');
      },
      toggleReadingDetail: () => {
        const next = get().readingDetail === 'concise' ? 'full' : 'concise';
        set({ readingDetail: next });
        get().showToast(next === 'full' ? '已展开详尽批注' : '已收起批注，页面更清爽', 'gold');
      },
      toggleThemeMode: () => {
        // 三态循环：auto(随系统时间) -> dark -> light -> auto
        const cur = get().themeMode;
        const next = cur === 'auto' ? 'dark' : cur === 'dark' ? 'light' : 'auto';
        set({ themeMode: next });
        const label = next === 'auto' ? '自动（按系统时间：17:30–05:30 暗夜）' : next === 'light' ? '明亮配色' : '暗夜配色';
        get().showToast(`配色模式：${label}`, 'spirit');
      },
      fxTrigger: null,
      triggerFx: (kind, text) => {
        const now = Date.now();
        const prev = get().fxTrigger;
        // 同类特效 800ms 冷却防连发刷屏
        if (prev && prev.kind === kind && now - prev.id < 800) return;
        set({ fxTrigger: { id: now, kind, text } });
      },
      clearFx: () => set({ fxTrigger: null }),

      abandonCurrentLife: () => {
        const s = get();
        if (s.sim && s.sim.alive && !s.sim.settled) {
          saveAutoBackup(buildCurrentSlice(s), '放弃人生前自动备份');
        }
        set({ sim: null, lastVerdict: null, view: 'home' });
        set({ slotsRevision: s.slotsRevision + 1 });
      },

      startSimulation: (world = 'mortal', force = false) => {
        const s = get();
        if (!force && s.sim && s.sim.alive && !s.sim.settled) {
          set({ view: 'sim', activeModal: null });
          s.showToast('已为你带回未走完的人生，不会清空进度', 'spirit');
          return;
        }
        if (force && s.sim && s.sim.alive && !s.sim.settled) {
          saveAutoBackup(buildCurrentSlice(s), '新局覆盖前自动备份上一段人生');
        }
        const chosen = s.selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean);
        const isXiuxian = world === 'xiuxian';
        const targetWorld: WorldId = isXiuxian ? 'xiuxian' : 'mortal';
        if (isXiuxian && !s.meta.unlockedWorlds.includes('xiuxian')) {
          s.showToast('此世尚未照见', 'violet');
          return;
        }
        if (chosen.length !== 3) {
          s.showToast(isXiuxian ? '请先择定三枚携带天赋，方可入道' : '请先择定三枚携带天赋，方可入凡', 'gold');
          return;
        }

        let startAttributes: Record<string, number>;
        let startAge = 0;
        const extraFlags: string[] = [];

        if (isXiuxian) {
          startAge = 16;
          const xs = buildXiuxianStartAttributes(s.innate, s.bonus, s.selectedTalents, s.seed);
          startAttributes = xs.startAttributes;
          extraFlags.push(...xs.extraFlags);
        } else {
          startAttributes = computeFinalAttributes(s.innate, s.bonus, chosen);
          if (s.meta.unlockedWorlds.includes('xiuxian')) {
            extraFlags.push('box_immortal_blessing');
          }
        }

        const startCfg: LastRunStartCfg = {
          seed: isXiuxian ? `X_${s.seed}_${(s.meta.livesLived ?? 0) + 1}` : s.seed,
          world: targetWorld,
          talentIds: [...s.selectedTalents],
          startAttributes,
          bonus: { ...s.bonus },
          startAge,
          extraFlags,
          innateSalt: isXiuxian ? 0 : s.innateSalt,
        };
        const sim = createSimRun(startCfg);

        set({
          sim,
          lastRunStart: startCfg,
          view: 'sim',
          activeModal: null,
          lastVerdict: null,
          newlyAchievements: [],
          newlyTalents: [],
          worldJustUnlocked: null,
          slotsRevision: s.slotsRevision + 1,
        });
        playChime(s.soundEnabled);
      },

      // 直接以当前 sim 自带的 originSnapshot（真实出生快照）重活，不再错用当前自由点或当前解锁状态
      replaySameSeed: () => {
        const s = get();
        const snap: LifeOriginSnapshot | null = s.sim?.originSnapshot
          ? s.sim.originSnapshot
          : s.lastRunStart
            ? {
                seed: s.lastRunStart.seed,
                world: s.lastRunStart.world,
                talentIds: [...s.lastRunStart.talentIds],
                startAttributes: { ...s.lastRunStart.startAttributes },
                bonus: s.lastRunStart.bonus ? { ...s.lastRunStart.bonus } : undefined,
                startAge: s.lastRunStart.startAge ?? 0,
                extraFlags: [...(s.lastRunStart.extraFlags ?? [])],
                innateSalt: s.lastRunStart.innateSalt ?? 0,
                genre: s.lastRunStart.genre,
                fateSource: s.lastRunStart.fateSource ? { ...s.lastRunStart.fateSource } : null,
              }
            : null;
        if (!snap) return;
        get().replayFromSnapshot(snap);
      },

      replayFromSnapshot: (snap) => {
        const s = get();
        if (s.sim && s.sim.alive && !s.sim.settled) {
          saveAutoBackup(buildCurrentSlice(s), '同命重活前自动备份上一段人生');
        }
        const startCfg: LastRunStartCfg = {
          seed: snap.seed,
          world: snap.world,
          talentIds: snap.talentIds.filter((id) => Boolean(TALENT_MAP[id])).slice(0, 3),
          startAttributes: { ...snap.startAttributes },
          bonus: snap.bonus ? { ...snap.bonus } : undefined,
          startAge: snap.startAge ?? 0,
          extraFlags: [...(snap.extraFlags ?? [])],
          innateSalt: snap.innateSalt ?? 0,
          genre: snap.genre,
          fateSource: snap.fateSource ? { ...snap.fateSource } : null,
        };
        const sim = createSimRun(startCfg);
        set({
          sim,
          lastRunStart: startCfg,
          view: 'sim',
          lastVerdict: null,
          newlyAchievements: [],
          newlyTalents: [],
          worldJustUnlocked: null,
          activeModal: null,
        });
        playChime(s.soundEnabled);
      },

      replayPresetStart: (rawSeed, rawTalentIds, salt, snapshot) => {
        const s = get();
        if (snapshot) {
          get().replayFromSnapshot(snapshot);
          return;
        }
        const seed = rawSeed.trim().toUpperCase();
        const talentIds = rawTalentIds.filter((id) => Boolean(TALENT_MAP[id])).slice(0, 3);
        if (talentIds.length !== 3 || !seed) {
          s.showToast('卷宗天赋记录不完整，已为你返回命盘重新择签', 'gold');
          set({ view: 'home', activeModal: null });
          return;
        }
        const nextSalt = Math.max(0, Math.floor(salt ?? s.innateSalt));
        const innate = innateForSeedAndSalt(seed, nextSalt);
        // 早期卷宗无出生快照时按零自由点还原，绝不错用当前面板上的自由加点
        const startAttributes = computeFinalAttributes(innate, createZeroAttributes(), talentIds.map((id) => TALENT_MAP[id]));
        get().replayFromSnapshot({
          seed,
          world: 'mortal',
          talentIds,
          startAttributes,
          startAge: 0,
          extraFlags: [],
          innateSalt: nextSalt,
        });
      },

      simChoose: (optionIndex) => {
        const { sim, soundEnabled } = get();
        if (!sim || sim.settled) return;
        const next = resolveActiveChoice(sim, optionIndex);
        const rec = next.activeCard?.record;
        if (rec?.died) playDraw(soundEnabled);
        else playClick(soundEnabled);
        // 需求6：关键节点特效
        const fx = detectKeyNodeFx(sim, next);
        if (fx) {
          playSceneFxSound(fx);
          get().triggerFx(fx);
        }
        set({ sim: { ...next, lastInterlude: undefined } });
      },

      simContinue: () => {
        const { sim, soundEnabled } = get();
        if (!sim || !sim.alive || sim.settled) return;
        if (sim.activeCard && !sim.activeCard.record) return;
        const next = continueSim(sim);
        playClick(soundEnabled);
        const fx = detectKeyNodeFx(sim, next);
        if (fx) {
          playSceneFxSound(fx);
          get().triggerFx(fx);
        }
        set({ sim: { ...next, lastInterlude: undefined } });
      },

      // 自动连播步：不替玩家选选项，遇到抉择或异常即停（由 SimPage 暂停自动播放）
      simAutoStep: () => {
        const { sim } = get();
        if (!sim || !sim.alive || sim.settled) return;
        const next = manualStep(sim);
        const fx = detectKeyNodeFx(sim, next);
        if (fx) {
          playSceneFxSound(fx);
          get().triggerFx(fx);
        }
        set({ sim: { ...next, lastInterlude: undefined } });
      },

      // 开发者「速览此生」专用：一键推演到人生终点（普通玩家不可见，需管理员口令开启）
      simFastForward: () => {
        const { sim } = get();
        if (!sim || !sim.alive || sim.settled) return;
        const next = simulateFullLife(sim, 30000);
        set({ sim: { ...next, lastInterlude: undefined } });
      },

      simNarrativeFastForward: () => {
        const { sim, soundEnabled } = get();
        if (!sim || !sim.alive || sim.settled) return;
        const res = fastForwardNarrative(sim, 4);
        if (!res.run.alive) playDraw(soundEnabled);
        else if (res.stopReason === 'chapter') playChime(soundEnabled);
        else playClick(soundEnabled);
        set({ sim: res.run });
      },

      simRetreat: (years) => {
        const { sim, showToast } = get();
        if (!sim || !sim.alive || sim.settled) return;
        if (hasPendingChoice(sim)) {
          showToast('请先定夺当前抉择，再入定闭关', 'gold');
          return;
        }
        const res = retreatSim(sim, years);
        let msg = `闭关归来，山中已过 ${res.yearsPassed} 载春秋。`;
        if (res.stopReason === 'ascended') msg = '雷海散尽，仙音贯耳——闭关途中你渡劫飞升了！';
        else if (res.stopReason === 'died') msg = '闭关途中劫数降临，未能走出洞府……';
        else if (res.stopReason === 'key_choice' || res.stopReason === 'milestone' || res.stopReason === 'anomaly') {
          msg = `闭关至第 ${res.yearsPassed} 年，忽逢命途要事，已为你停下修行。`;
        }
        showToast(msg, res.stopReason === 'died' ? 'violet' : 'spirit');
        set({ sim: { ...res.run, lastInterlude: undefined } });
      },

      settleCurrentLife: () => {
        const s = get();
        const sim = s.sim;
        if (!sim || s.lastVerdict || sim.settled) return;

        const simForSettle: SimRunState = {
          ...sim,
          endedByChoice: sim.alive ? true : Boolean(sim.endedByChoice),
          settled: true,
        };
        const rawVerdict = computeLifeVerdict(simForSettle);
        const fp = trajectoryFingerprint(simForSettle);
        const prevTimes = s.settledLedger[fp] ?? 0;
        const isRepeat = prevTimes > 0;

        const verdict: LifeVerdict = isRepeat
          ? {
              ...rawVerdict,
              causalityGain: Math.max(1, Math.round(rawVerdict.causalityGain * 0.2)),
              markGain: 0,
              fragmentGains: { boxFragment: 0, oldCoin: 0, dreamEcho: 0 },
              repeatReduced: true,
            }
          : rawVerdict;

        if (isRepeat) {
          s.showToast('同命签同一抉择轨迹重演：因果按两成结算，印记与碎片不再重复掉落。改一个关键选择会有全新人生', 'violet');
        }

        const nextLedger = { ...s.settledLedger, [fp]: prevTimes + 1 };
        const ledgerKeys = Object.keys(nextLedger);
        if (ledgerKeys.length > 80) {
          for (const k of ledgerKeys.slice(0, ledgerKeys.length - 80)) delete nextLedger[k];
        }

        const prevMeta = s.meta;
        const newCausality = prevMeta.causality + verdict.causalityGain;
        const newMarks = prevMeta.reincarnationMarks + verdict.markGain;
        const unlockXiuxian =
          !prevMeta.unlockedWorlds.includes('xiuxian') &&
          newCausality >= XIUXIAN_BOX_CAUSALITY &&
          newMarks >= XIUXIAN_BOX_MARKS;

        const updatedMeta: MetaState = reconcileMetaUnlocks({
          ...prevMeta,
          causality: newCausality,
          reincarnationMarks: newMarks,
          fragments: {
            boxFragment: prevMeta.fragments.boxFragment + verdict.fragmentGains.boxFragment,
            oldCoin: prevMeta.fragments.oldCoin + verdict.fragmentGains.oldCoin,
            dreamEcho: prevMeta.fragments.dreamEcho + verdict.fragmentGains.dreamEcho,
          },
          totalDeaths: (prevMeta.totalDeaths ?? 0) + (simForSettle.flags.includes('ascended') ? 0 : simForSettle.deathText !== null || !simForSettle.alive ? 1 : 0),
          livesLived: (prevMeta.livesLived ?? 0) + 1,
          unlockedWorlds: unlockXiuxian ? [...prevMeta.unlockedWorlds, 'xiuxian'] : prevMeta.unlockedWorlds,
          lockedWorldHints: unlockXiuxian ? prevMeta.lockedWorldHints.filter((w) => w !== 'xiuxian') : prevMeta.lockedWorldHints,
          achievements: [
            ...new Set([
              ...prevMeta.achievements,
              ...evaluateRunAchievements(simForSettle, prevMeta, { fragmentGains: verdict.fragmentGains }),
            ]),
          ],
        });
        const newAchievements = updatedMeta.achievements.filter((id) => !prevMeta.achievements.includes(id));
        const withAchTalents = evaluateTalentUnlocks(updatedMeta, simForSettle);
        updatedMeta.unlockedTalents = [...new Set([...updatedMeta.unlockedTalents, ...withAchTalents])];
        const newTalents = updatedMeta.unlockedTalents.filter((id) => !prevMeta.unlockedTalents.includes(id));

        const recent: RecentLifeRecord = {
          id: `${simForSettle.seed}_${simForSettle.age}_${(prevMeta.livesLived ?? 0) + 1}`,
          title: verdict.title,
          age: simForSettle.age,
          evaluation: verdict.evaluation,
          ending: simForSettle.deathText ?? verdict.epitaph.slice(0, 46),
          tags: [
            simForSettle.world === 'xiuxian'
              ? '修仙残卷'
              : simForSettle.flags.includes('entered_cultivation')
                ? '凡尘入道'
                : simForSettle.genre === 'market'
                  ? '年代市井'
                  : simForSettle.genre === 'wuxia'
                    ? '江湖武侠'
                    : '凡尘人间',
            getGenderMeta(simForSettle.gender).short,
            ...(verdict.anomalyEnding ? ['命途异常，因果未散'] : []),
          ],
          anomaly: verdict.anomalyEnding,
        };

        set({
          sim: simForSettle,
          meta: updatedMeta,
          recentLives: [recent, ...s.recentLives].slice(0, 8),
          lastVerdict: verdict,
          newlyAchievements: newAchievements,
          newlyTalents: newTalents,
          worldJustUnlocked: unlockXiuxian ? 'xiuxian' : null,
          settledLedger: nextLedger,
          view: 'summary',
          activeModal: null,
        });
        playChime(s.soundEnabled);

        // 异步写入 IndexedDB 完整人生卷宗库（不影响游戏结算，失败时提示用户）
        const archiveRec = buildArchiveLife(simForSettle, verdict, (id) => TALENT_MAP[id]?.name ?? id);
        void saveArchiveLife(archiveRec).then((ok) => {
          if (ok) {
            set((st) => ({ archiveTick: st.archiveTick + 1 }));
          } else {
            get().showToast('卷宗收录失败：浏览器本地存储已满，可导出存档备份后清理', 'violet');
          }
        });
      },

      setActiveModal: (m) => set({ activeModal: m }),

      showToast: (text, tone = 'spirit') => {
        const id = Date.now();
        set({ toast: { id, text, tone } });
        if (typeof window !== 'undefined' && window.setTimeout) {
          window.setTimeout(() => {
            if (get().toast?.id === id) set({ toast: null });
          }, 2800);
        }
      },

      toggleSound: () => {
        const next = !get().soundEnabled;
        set({ soundEnabled: next });
        playChime(next);
      },

      // v1.4.0：天生重掷一世限一次（innateSalt 0→1），刷新与中途放弃均不恢复，完整结算回命盘才重置
      rerollInnate: () => {
        const s = get();
        if (s.innateSalt >= 1) {
          s.showToast('本世天生已重掷过一次，完整走完这一世入轮回后方可再掷', 'gold');
          return;
        }
        set({ innate: innateForSeedAndSalt(s.seed, 1), innateSalt: 1 });
        playClick(s.soundEnabled);
      },

      applySeed: (rawSeed) => {
        const clean = rawSeed.trim().toUpperCase();
        if (!clean) return;
        const { slotsRevision } = get();
        set({
          seed: clean,
          innateSalt: 0,
          innate: innateForSeedAndSalt(clean, 0),
          bonus: createZeroAttributes(),
          selectedTalents: [],
          draftHistory: [],
          draftResetCount: 0,
          draftCurrent: freshDraftState(clean),
          slotsRevision: slotsRevision + 1,
        });
        playChime(get().soundEnabled);
      },

      applyInnateSalt: (rawSalt) => {
        const s = get();
        const salt = Math.max(0, Math.min(1, Math.floor(Number(rawSalt) || 0)));
        set({ innateSalt: salt, innate: innateForSeedAndSalt(s.seed, salt) });
      },

      openFateModal: (data) => {
        set({ fateModalData: data, activeModal: 'fate' });
      },

      openDailyFateModal: () => {
        const dailySeed = getDailySeedCode();
        const recommendedTalents = rollDraftThree(dailySeed, 0, 0, 0, []);
        get().openFateModal({ kind: 'daily', dailySeed, dateLabel: getTodayKey(), recommendedTalents });
      },

      // 命签框统一入口：能识别 MT1. 命帖、?fp=、?seed=&ir=、#Q9W2E7、命签 #Q9W2E7、裸码等，统一先弹确认卡绝不静默清盘
      submitSeedInput: (raw) => {
        const res = parseFateInput(raw);
        if (!res.ok) {
          get().showToast(res.message, 'violet');
          return false;
        }
        if (res.kind === 'post') {
          get().openFateModal({ kind: 'post', post: res.post });
        } else {
          get().openFateModal({ kind: 'seed', seed: res.seed, salt: res.salt });
        }
        playChime(get().soundEnabled);
        return true;
      },

      // 接帖入凡：完整继承好友三枚天赋（含未解锁隐藏天赋）、自由加点、先天盐值与仙缘加持，不带路标提示
      startFateRun: (post, force = false) => {
        const s = get();
        if (!force && s.sim && s.sim.alive && !s.sim.settled) return false;
        if (s.sim && s.sim.alive && !s.sim.settled) {
          saveAutoBackup(buildCurrentSlice(s), '接帖开启新人生前自动备份');
        }
        const seed = post.seed.trim().toUpperCase();
        const salt = Math.max(0, Math.floor(post.innateSalt || 0));
        const innate = innateForSeedAndSalt(seed, salt);
        const draftPack = buildDraftForTalents(seed, post.talents);
        const bonus: Attributes = normalizeBonusToPool(
          { ...createZeroAttributes(), ...post.bonus },
          draftPack.selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean),
        );
        const talentIds = draftPack.selectedTalents;
        const world: WorldId = post.world === 'xiuxian' ? 'xiuxian' : 'mortal';

        let startAttributes: Record<string, number>;
        let startAge = 0;
        let extraFlags: string[];
        let effectiveSalt = salt;
        if (world === 'xiuxian') {
          const xs = buildXiuxianStartAttributes(innate, bonus, talentIds, seed);
          startAttributes = xs.startAttributes;
          extraFlags = xs.extraFlags;
          startAge = 16;
          effectiveSalt = 0;
        } else {
          startAttributes = computeFinalAttributes(innate, bonus, talentIds.map((id) => TALENT_MAP[id]));
          extraFlags = post.bless ? ['box_immortal_blessing'] : [];
        }
        const startCfg: LastRunStartCfg = {
          seed,
          world,
          talentIds,
          startAttributes,
          bonus: { ...bonus },
          startAge,
          extraFlags,
          innateSalt: effectiveSalt,
          fateSource: post.metaCard ?? null,
        };
        const sim = createSimRun(startCfg);
        set({
          seed,
          innate,
          bonus,
          innateSalt: salt,
          selectedTalents: draftPack.selectedTalents,
          draftHistory: draftPack.draftHistory,
          draftCurrent: draftPack.draftCurrent,
          draftResetCount: 0,
          sim,
          lastRunStart: startCfg,
          view: 'sim',
          activeModal: null,
          lastVerdict: null,
          newlyAchievements: [],
          newlyTalents: [],
          worldJustUnlocked: null,
          slotsRevision: s.slotsRevision + 1,
        });
        playChime(s.soundEnabled);
        return true;
      },

      applyFatePostToDraft: (post) => {
        const seed = post.seed.trim().toUpperCase();
        const salt = Math.max(0, Math.floor(post.innateSalt || 0));
        const innate = innateForSeedAndSalt(seed, salt);
        const draftPack = buildDraftForTalents(seed, post.talents);
        const bonus: Attributes = normalizeBonusToPool(
          { ...createZeroAttributes(), ...post.bonus },
          draftPack.selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean),
        );
        set({
          seed,
          innate,
          bonus,
          innateSalt: salt,
          selectedTalents: draftPack.selectedTalents,
          draftHistory: draftPack.draftHistory,
          draftCurrent: draftPack.draftCurrent,
          draftResetCount: 0,
          view: 'home',
          activeModal: null,
          slotsRevision: get().slotsRevision + 1,
        });
        get().showToast('命帖的三枚天赋与六维已放入命盘，可自由微调后再点「推演这一生」', 'gold');
      },

      // 换命签但保留自由加点（不再把自由点清空）；keepTalents 控制是否保留已选天赋，全程由用户在确认卡主动选择
      changeSeedDraft: (rawSeed, rawSalt, keepTalents) => {
        const clean = rawSeed.trim().toUpperCase();
        if (!clean) return;
        const salt = Math.max(0, Math.min(1, Math.floor(rawSalt || 0)));
        const innate = innateForSeedAndSalt(clean, salt);
        const draftPack = buildDraftForTalents(clean, keepTalents ? get().selectedTalents : []);
        const nextTalents = draftPack.selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean);
        set({
          seed: clean,
          innate,
          innateSalt: salt,
          bonus: normalizeBonusToPool(get().bonus, nextTalents),
          selectedTalents: draftPack.selectedTalents,
          draftHistory: draftPack.draftHistory,
          draftCurrent: draftPack.draftCurrent,
          draftResetCount: 0,
          view: 'home',
          activeModal: null,
          slotsRevision: get().slotsRevision + 1,
        });
      },

      applyDailyDraft: (mode, dailySeedRaw) => {
        const dailySeed = (dailySeedRaw ?? '').trim().toUpperCase() || getDailySeedCode();
        // v1.9.3 漏洞修复：每日签沿用当前局已用掉的重掷次数，不再把 innateSalt 重置为 0——
        // 否则玩家只要刷每日签就能无限白嫖「重掷天生」，违背「一世限一次」的设计。
        const carriedSalt = get().innateSalt;
        if (mode === 'keep-current-draft') {
          get().changeSeedDraft(dailySeed, carriedSalt, true);
          return 'talents';
        }
        const recommended = rollDraftThree(dailySeed, 0, 0, 0, []);
        const targetTalents = mode === 'recommended' ? recommended : get().selectedTalents;
        const innate = innateForSeedAndSalt(dailySeed, carriedSalt);
        const draftPack = buildDraftForTalents(dailySeed, targetTalents);
        const nextTalents = draftPack.selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean);
        set({
          seed: dailySeed,
          innate,
          innateSalt: carriedSalt,
          bonus: normalizeBonusToPool(get().bonus, nextTalents),
          selectedTalents: draftPack.selectedTalents,
          draftHistory: draftPack.draftHistory,
          draftCurrent: draftPack.draftCurrent,
          draftResetCount: 0,
          view: 'home',
          activeModal: null,
          slotsRevision: get().slotsRevision + 1,
        });
        return 'launch';
      },

      changeBonus: (key, delta) => {
        const s = get();
        const { bonus, soundEnabled } = s;
        const talents = s.selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean);
        const freeTotal = getFreePoolTotal(talents);
        const cap = getAttributeCap(talents);
        const used = sumAttributes(bonus);
        const freeLeft = freeTotal - used;
        const currentFinal = computeFinalAttributes(s.innate, bonus, talents)[key];
        const nextVal = bonus[key] + delta;
        if (delta > 0) {
          if (freeLeft < delta) {
            s.showToast(`可分配自由点不足（本局上限池 ${freeTotal} 点）`, 'gold');
            return;
          }
          if (currentFinal >= cap) {
            s.showToast(`该项已达本局属性上限 ${cap} 点（由天赋决定）`, 'gold');
            return;
          }
        } else if (nextVal < 0 || bonus[key] <= 0) {
          return;
        }
        set({ bonus: { ...bonus, [key]: nextVal } });
        playClick(soundEnabled);
      },

      randomizeBonus: () => {
        const s = get();
        const talents = s.selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean);
        const freeTotal = getFreePoolTotal(talents);
        const cap = getAttributeCap(talents);
        const base = computeFinalAttributes(s.innate, createZeroAttributes(), talents);
        const keys: AttributeKey[] = ['looks', 'intelligence', 'constitution', 'family', 'luck', 'insight'];
        const next = createZeroAttributes();
        let used = 0;
        let guard = 0;
        while (used < freeTotal && guard < 400) {
          const k = keys[Math.floor(Math.random() * keys.length)];
          if (base[k] + next[k] < cap) {
            next[k] += 1;
            used += 1;
          }
          guard += 1;
        }
        set({ bonus: next });
        s.showToast(`已随机分配 ${used} 点自由属性（未超单项上限）`, 'gold');
        playClick(s.soundEnabled);
      },

      autoFillBonus: () => {
        const s = get();
        const talents = s.selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean);
        const freeTotal = getFreePoolTotal(talents);
        const cap = getAttributeCap(talents);
        const base = computeFinalAttributes(s.innate, createZeroAttributes(), talents);
        const next = createZeroAttributes();
        const keys: AttributeKey[] = ['looks', 'intelligence', 'constitution', 'family', 'luck', 'insight'];
        let used = 0;
        let guard = 0;
        while (used < freeTotal && guard < 400) {
          for (const k of keys) {
            if (used >= freeTotal) break;
            if (base[k] + next[k] < cap) {
              next[k] += 1;
              used += 1;
            }
          }
          guard += 1;
        }
        set({ bonus: next });
        playClick(s.soundEnabled);
      },

      resetBonus: () => {
        set({ bonus: createZeroAttributes() });
        playClick(get().soundEnabled);
      },

      draftPick: (id) => {
        const { selectedTalents, draftCurrent, draftHistory, seed, draftResetCount, soundEnabled } = get();
        if (selectedTalents.length >= 3 || !draftCurrent.candidates.includes(id) || selectedTalents.includes(id)) return;
        const nextSelected = [...selectedTalents, id];
        const nextHistory = [...draftHistory, { picked: id, candidates: draftCurrent.candidates, rerolled: draftCurrent.rerolled }];
        const nextDraft =
          nextSelected.length < 3
            ? {
                candidates: rollDraftThree(seed, nextSelected.length, 0, draftResetCount, nextSelected),
                rerolled: false,
              }
            : draftCurrent;
        // 天赋改变自由点池时，同步裁剪已分配自由点，保证不会出现负数余点或提示误判
        const nextBonus = normalizeBonusToPool(get().bonus, nextSelected.map((tid) => TALENT_MAP[tid]).filter(Boolean));
        set({ selectedTalents: nextSelected, draftHistory: nextHistory, draftCurrent: nextDraft, bonus: nextBonus });
        if (TALENT_MAP[id]?.effects.tags?.includes('stillbirth')) playRareChime(soundEnabled);
        else playChime(soundEnabled);
      },

      draftReroll: () => {
        const { selectedTalents, draftCurrent, draftResetCount, seed, soundEnabled } = get();
        if (selectedTalents.length >= 3 || draftCurrent.rerolled) return;
        const nextCandidates = rollDraftThree(
          seed,
          selectedTalents.length,
          1,
          draftResetCount,
          selectedTalents,
          draftCurrent.candidates,
        );
        set({ draftCurrent: { candidates: nextCandidates, rerolled: true } });
        playDraw(soundEnabled);
      },

      draftUndo: () => {
        const { selectedTalents, draftHistory, soundEnabled } = get();
        if (draftHistory.length === 0) return;
        const prev = draftHistory[draftHistory.length - 1];
        const nextSelected = selectedTalents.slice(0, -1);
        const nextBonus = normalizeBonusToPool(get().bonus, nextSelected.map((tid) => TALENT_MAP[tid]).filter(Boolean));
        set({
          selectedTalents: nextSelected,
          draftHistory: draftHistory.slice(0, -1),
          draftCurrent: { candidates: prev.candidates, rerolled: prev.rerolled },
          bonus: nextBonus,
        });
        playClick(soundEnabled);
      },

      // 已觉醒的隐藏天赋可在图鉴中点击携入：作为第 1 签放入草稿，其余两签仍走正常三选一，不改公共池确定性
      equipHiddenTalentStart: (talentId) => {
        const s = get();
        const t = TALENT_MAP[talentId];
        if (!t || t.rarity !== 'hidden' || !s.meta.unlockedTalents.includes(talentId)) return;
        const pack = buildDraftForTalents(s.seed, [talentId]);
        const nextBonus = normalizeBonusToPool(s.bonus, [t]);
        set({
          selectedTalents: pack.selectedTalents,
          draftHistory: pack.draftHistory,
          draftCurrent: pack.draftCurrent,
          draftResetCount: 0,
          bonus: nextBonus,
          view: 'home',
          activeModal: null,
          slotsRevision: s.slotsRevision + 1,
        });
        playChime(s.soundEnabled);
        s.showToast(`已携隐藏天赋「${t.name}」落座首签，再择两枚即可推演`, 'gold');
        if (typeof window !== 'undefined') {
          window.setTimeout(() => document.getElementById('talent-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
        }
      },

      saveToManualSlot: (slot, name) => {
        if (slot < 1 || slot > 3) return;
        try {
          writeManualSlot(slot, name || `命匣存档 ${slot}`, buildCurrentSlice(get()));
          set({ slotsRevision: get().slotsRevision + 1 });
          get().showToast(`已存入第 ${slot} 号命匣存档`, 'gold');
        } catch (e) {
          get().showToast(e instanceof Error ? e.message : '存档写入失败', 'violet');
        }
      },

      loadFromManualSlot: (slot) => {
        const envs = listManualSlotEnvelopesSafe();
        const env = envs[slot - 1];
        if (!env) {
          get().showToast('这个存档位还是空的', 'gold');
          return;
        }
        const s = get();
        saveAutoBackup(buildCurrentSlice(s), `读取第 ${slot} 号存档前自动备份`);
        const patch = normalizeSliceFields(env.slice as SavedStateSlice & Record<string, unknown>);
        set({ ...(patch as Partial<GameStore>), slotsRevision: s.slotsRevision + 1, activeModal: null });
        get().showToast(`已读取「${env.name}」，读取前的进度已自动备份`, 'spirit');
      },

      deleteManualSlotAction: (slot) => {
        removeManualSlot(slot);
        set({ slotsRevision: get().slotsRevision + 1 });
        get().showToast(`已清空第 ${slot} 号存档位`, 'spirit');
      },

      loadAutoBackupAction: () => {
        const bak = readAutoBackup();
        if (!bak) {
          get().showToast('目前还没有自动备份记录', 'gold');
          return;
        }
        const s = get();
        saveAutoBackup(buildCurrentSlice(s), '恢复自动备份前二次备份');
        const patch = normalizeSliceFields(bak.slice as SavedStateSlice & Record<string, unknown>);
        set({ ...(patch as Partial<GameStore>), slotsRevision: s.slotsRevision + 1, activeModal: null });
        get().showToast(`已恢复自动备份（${new Date(bak.savedAt).toLocaleString()}）`, 'spirit');
      },

      exportFullSaveText: () => serializeFullExport(buildCurrentSlice(get())),
      exportRecoveryCodeText: () => createRecoveryCode(buildCurrentSlice(get())),

      importSaveText: (text) => {
        try {
          const parsed = parseImportText(text);
          const s = get();
          saveAutoBackup(buildCurrentSlice(s), '导入外部存档前自动备份');

          if (parsed.kind === 'recovery') {
            const norm = normalizeSliceFields({
              meta: (parsed.slice.meta ?? {}) as MetaState,
              seed: parsed.slice.seed || s.seed,
              innateSalt: parsed.slice.innateSalt,
            });
            const meta = norm.meta as MetaState;
            const seed = norm.seed as string;
            const salt = norm.innateSalt as number;
            set({
              meta,
              seed,
              innateSalt: salt,
              innate: innateForSeedAndSalt(seed, salt),
              bonus: createZeroAttributes(),
              selectedTalents: [],
              draftHistory: [],
              draftResetCount: 0,
              draftCurrent: freshDraftState(seed),
              view: 'home',
              sim: null,
              lastVerdict: null,
              slotsRevision: s.slotsRevision + 1,
              activeModal: null,
            });
            return { ok: true, message: '因果与图鉴进度已恢复（导入前的数据已备份），请为新命签择取天赋' };
          }

          if (parsed.kind === 'full' && parsed.manualSlots) {
            for (const env of parsed.manualSlots) {
              if (env && env.slot >= 1 && env.slot <= 3 && env.slice) {
                try {
                  writeManualSlot(env.slot, env.name, env.slice);
                } catch {
                  // 个别槽位超容时跳过该槽，不影响主进度恢复
                }
              }
            }
          }

          const keepCurrentTalents = parsed.kind === 'slice' && !Array.isArray(parsed.slice.selectedTalents);
          const patchSource = keepCurrentTalents
            ? ({ ...parsed.slice, selectedTalents: s.selectedTalents } as SavedStateSlice & Record<string, unknown>)
            : ({ ...parsed.slice } as SavedStateSlice & Record<string, unknown>);
          const patch = normalizeSliceFields(patchSource);
          // 通用部分 slice 若未携带天赋草稿字段，保留当前天赋草稿不被清空（自由点已按当前天赋池裁剪）
          if (keepCurrentTalents) {
            delete patch.selectedTalents;
            delete patch.draftCurrent;
            delete patch.draftHistory;
            delete patch.draftResetCount;
          }
          set({ ...(patch as Partial<GameStore>), slotsRevision: s.slotsRevision + 1, activeModal: null });
          return { ok: true, message: `成功导入：${parsed.label}（导入前的进度已自动备份）` };
        } catch (e) {
          return { ok: false, message: e instanceof Error ? e.message : '导入失败：存档内容无法解析' };
        }
      },
    }),
    {
      name: 'echoes-of-fate-storage-v1',
      version: 4,
      partialize: (state) => ({
        seed: state.seed,
        meta: state.meta,
        soundEnabled: state.soundEnabled,
        devMode: state.devMode,
        readingDetail: state.readingDetail,
        themeMode: state.themeMode,
        recentLives: state.recentLives,
        sim: state.sim,
        lastRunStart: state.lastRunStart,
        lastVerdict: state.lastVerdict,
        view: state.view,
        selectedTalents: state.selectedTalents,
        draftCurrent: state.draftCurrent,
        draftHistory: state.draftHistory,
        draftResetCount: state.draftResetCount,
        innate: state.innate,
        bonus: state.bonus,
        innateSalt: state.innateSalt,
        settledLedger: state.settledLedger,
      }),
      migrate: (persisted: unknown) => {
        const obj = (persisted ?? {}) as Partial<GameStore> & Record<string, unknown>;
        const normalized = normalizeSliceFields(obj as SavedStateSlice & Record<string, unknown>);
        return {
          ...obj,
          ...normalized,
          meta: reconcileMetaUnlocks(normalized.meta as MetaState),
          soundEnabled: obj.soundEnabled ?? true,
          devMode: obj.devMode ?? false,
          readingDetail: obj.readingDetail === 'full' ? 'full' : 'concise',
          themeMode: obj.themeMode === 'auto' || obj.themeMode === 'light' || obj.themeMode === 'dark' ? obj.themeMode : 'auto',
        } as GameStore;
      },
      // 版本号不变时 persist 走 merge 而非 migrate：在此同样做字段归一与隐藏天赋觉醒补算，保证同版本升级/老存档也立即生效
      merge: (persistedState, currentState) => {
        const obj = (persistedState ?? {}) as Partial<GameStore> & Record<string, unknown>;
        const normalized = normalizeSliceFields(obj as SavedStateSlice & Record<string, unknown>);
        return {
          ...currentState,
          ...obj,
          ...normalized,
          meta: reconcileMetaUnlocks(normalized.meta as MetaState),
          soundEnabled: obj.soundEnabled ?? true,
          devMode: obj.devMode ?? false,
          readingDetail: obj.readingDetail === 'full' ? 'full' : 'concise',
          themeMode: obj.themeMode === 'auto' || obj.themeMode === 'light' || obj.themeMode === 'dark' ? obj.themeMode : 'auto',
        } as GameStore;
      },
    },
  ),
);

function spiritTierCode(root: number): string {
  if (root <= 2) return 'fan';
  if (root <= 4) return 'zhen';
  if (root <= 6) return 'di';
  return 'tian';
}
