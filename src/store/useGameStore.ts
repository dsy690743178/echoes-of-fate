import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AttributeKey, Attributes, MetaState } from '../types';
import { FREE_SINGLE_CAP, FREE_TOTAL, createZeroAttributes, rollInnateAttributes, sumAttributes } from '../engine/attributes';
import { createRng } from '../engine/rng';
import { DRAW_POOL_WEIGHTS, DRAWABLE_TALENTS, STILLBIRTH_TALENT_ID, TALENT_MAP, TALENTS } from '../data/talents';
import { playChime, playClick, playDraw, playRareChime } from '../utils/sound';
import '../data/pools';
import { getGenderMeta, type DraftRoundState, type RecentLifeRecord, type SimRunState, type WorldId } from '../types';
import { computeFinalAttributes } from '../engine/attributes';
import {
  autoStep,
  continueSim,
  createSimRun,
  fastForwardManual,
  fastForwardNarrative,
  genderForSeed,
  hasPendingChoice,
  manualStep,
  retreatSim,
  resolveActiveChoice,
  simulateFullLife,
} from '../engine/simEngine';
import { computeLifeVerdict, type LifeVerdict } from '../engine/verdict';
import { evaluateRunAchievements, evaluateTalentUnlocks } from '../engine/achievements';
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

export type ModalKind = 'achievements' | 'talents' | 'box' | 'launch' | 'archive' | null;
export type PageView = 'home' | 'sim' | 'summary';

export const XIUXIAN_BOX_CAUSALITY = 120;
export const XIUXIAN_BOX_MARKS = 3;

type LastRunStartCfg = {
  seed: string;
  world: WorldId;
  talentIds: string[];
  startAttributes: Record<string, number>;
  startAge?: number;
  extraFlags?: string[];
  innateSalt?: number;
};

interface GameStore {
  seed: string;
  innate: Attributes;
  bonus: Attributes;
  innateSalt: number;
  selectedTalents: string[];
  soundEnabled: boolean;
  autoDecide: boolean;
  devMode: boolean;
  readingLarge: boolean;
  meta: MetaState;
  activeModal: ModalKind;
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
  setAutoDecide: (v: boolean) => void;
  setDevMode: (v: boolean) => void;
  toggleReadingLarge: () => void;
  abandonCurrentLife: () => void;
  startSimulation: (world?: WorldId, force?: boolean) => void;
  replaySameSeed: () => void;
  replayPresetStart: (seed: string, talentIds: string[], salt?: number) => void;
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
  changeBonus: (key: AttributeKey, delta: number) => void;
  resetBonus: () => void;
  draftPick: (id: string) => void;
  draftReroll: () => void;
  draftUndo: () => void;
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
function rollDraftThree(
  seed: string,
  roundIdx: number,
  rerollIdx: number,
  salt: number,
  excludeIds: string[],
  unlockedHidden: string[],
  avoidIds: string[] = [],
): string[] {
  const rand = createRng(`${seed}:draft3:${roundIdx}:${rerollIdx}:${salt}:${excludeIds.join(',')}:${avoidIds.join(',')}`);
  const positivePool = [
    ...DRAWABLE_TALENTS,
    ...TALENTS.filter((t) => t.rarity === 'hidden' && unlockedHidden.includes(t.id)),
  ];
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

function freshDraftState(seed: string, unlockedHidden: string[], salt = 0): DraftRoundState {
  return { candidates: rollDraftThree(seed, 0, 0, salt, [], unlockedHidden), rerolled: false };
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
  };
}

// 规整一组持久化字段，保证 draftHistory / selectedTalents / sim 字段自洽（供 migrate 与导入恢复共用）
function normalizeSliceFields(raw: Partial<SavedStateSlice> & Record<string, unknown>): Partial<GameStore> {
  const defaults = defaultMeta();
  const metaIn = raw.meta as Partial<MetaState> | undefined;
  const meta: MetaState = {
    ...defaults,
    ...(metaIn ?? {}),
    fragments: { ...defaults.fragments, ...(metaIn?.fragments ?? {}) },
  };
  const seed = typeof raw.seed === 'string' && raw.seed.trim() ? raw.seed.trim().toUpperCase() : INITIAL_SEED;
  const innateSalt = Math.max(0, Math.floor(Number(raw.innateSalt ?? 0) || 0));

  const innateCandidate = raw.innate as Attributes | undefined;
  const innate =
    innateCandidate && typeof innateCandidate === 'object' && typeof innateCandidate.looks === 'number' && typeof innateCandidate.insight === 'number'
      ? { ...createZeroAttributes(), ...innateCandidate }
      : innateForSeedAndSalt(seed, innateSalt);
  const bonusCandidate = raw.bonus as Attributes | undefined;
  const bonus =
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
      candidates: rollDraftThree(seed, selectedTalents.length, 0, 0, selectedTalents, meta.unlockedTalents),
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
  };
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
      draftCurrent: freshDraftState(INITIAL_SEED, []),
      draftHistory: [],
      draftResetCount: 0,
      soundEnabled: true,
      autoDecide: true,
      devMode: false,
      readingLarge: false,
      meta: defaultMeta(),
      activeModal: null,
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

      setView: (v) => set({ view: v }),
      setAutoDecide: (v) => set({ autoDecide: v }),
      setDevMode: (v) => {
        set({ devMode: v });
        get().showToast(v ? '开发者模式已开启：速览此生等测试工具已显示' : '开发者模式已关闭', 'spirit');
      },
      toggleReadingLarge: () => {
        const next = !get().readingLarge;
        set({ readingLarge: next });
        get().showToast(next ? '已切换至大字阅读模式' : '已切换至标准字号', 'gold');
      },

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
        if (!isXiuxian && chosen.length !== 3) {
          s.showToast('请先择定三枚携带天赋，方可入凡', 'gold');
          return;
        }

        let startAttributes: Record<string, number>;
        let startAge = 0;
        const extraFlags: string[] = [];

        if (isXiuxian) {
          startAge = 16;
          const finalMortal = computeFinalAttributes(s.innate, s.bonus, chosen);
          const rootRand = createRng(`${s.seed}:xiuxian:root`)();
          const spiritRoot = rootRand < 0.25 ? 2 : rootRand < 0.75 ? 4 : rootRand < 0.95 ? 6 : 8;
          const rootTier = spiritRoot <= 2 ? '凡灵根' : spiritRoot <= 4 ? '真灵根' : spiritRoot <= 6 ? '地灵根' : '天灵根';
          startAttributes = {
            spiritRoot,
            comprehension: Math.max(2, Math.min(12, Math.round(2 + finalMortal.insight * 0.6))),
            daoHeart: Math.max(2, Math.min(10, Math.round(3 + finalMortal.constitution * 0.4))),
            serendipity: Math.max(2, Math.min(10, Math.round(2 + finalMortal.luck * 0.5))),
            karma: 2,
          };
          extraFlags.push(`root_tier_${spiritTierCode(spiritRoot)}`);
          extraFlags.push(`spirit_root_label_${rootTier}`);
          extraFlags.push('unlocked_tiandao');
        } else {
          startAttributes = computeFinalAttributes(s.innate, s.bonus, chosen);
          if (s.meta.unlockedWorlds.includes('xiuxian')) {
            extraFlags.push('box_immortal_blessing');
          }
        }

        const startCfg: LastRunStartCfg = {
          seed: isXiuxian ? `X_${s.seed}_${(s.meta.livesLived ?? 0) + 1}` : s.seed,
          world: targetWorld,
          talentIds: s.selectedTalents.length === 3 ? s.selectedTalents : ['t_eaves_wind', 't_glean_gold', 't_palm_callus'],
          startAttributes,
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

      replaySameSeed: () => {
        const s = get();
        if (!s.lastRunStart) return;
        const sim = createSimRun(s.lastRunStart);
        set({
          sim,
          view: 'sim',
          lastVerdict: null,
          newlyAchievements: [],
          newlyTalents: [],
          worldJustUnlocked: null,
          activeModal: null,
        });
        playChime(s.soundEnabled);
      },

      replayPresetStart: (rawSeed, rawTalentIds, salt) => {
        const s = get();
        const seed = rawSeed.trim().toUpperCase();
        const talentIds = rawTalentIds.filter((id) => Boolean(TALENT_MAP[id])).slice(0, 3);
        if (talentIds.length !== 3 || !seed) {
          s.showToast('卷宗天赋记录不完整，已为你返回命盘重新择签', 'gold');
          set({ seed: seed || s.seed, view: 'home', activeModal: null });
          return;
        }
        const nextSalt = Math.max(0, Math.floor(salt ?? s.innateSalt));
        const innate = innateForSeedAndSalt(seed, nextSalt);
        const draftHistory = talentIds.map((picked, i) => ({
          picked,
          candidates: rollDraftThree(seed, i, 0, 0, talentIds.slice(0, i), s.meta.unlockedTalents),
          rerolled: false,
        }));
        const draftCurrent = {
          candidates: rollDraftThree(seed, 2, 0, 0, talentIds.slice(0, 2), s.meta.unlockedTalents),
          rerolled: false,
        };
        const startAttributes = computeFinalAttributes(innate, s.bonus, talentIds.map((id) => TALENT_MAP[id]));
        const startCfg: LastRunStartCfg = {
          seed,
          world: 'mortal',
          talentIds,
          startAttributes,
          startAge: 0,
          extraFlags: s.meta.unlockedWorlds.includes('xiuxian') ? ['box_immortal_blessing'] : [],
          innateSalt: nextSalt,
        };
        const sim = createSimRun(startCfg);
        set({
          seed,
          innate,
          innateSalt: nextSalt,
          selectedTalents: talentIds,
          draftHistory,
          draftCurrent,
          draftResetCount: 0,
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

      simChoose: (optionIndex) => {
        const { sim, soundEnabled } = get();
        if (!sim || sim.settled) return;
        const next = resolveActiveChoice(sim, optionIndex);
        const rec = next.activeCard?.record;
        if (rec?.died) playDraw(soundEnabled);
        else playClick(soundEnabled);
        set({ sim: { ...next, lastInterlude: undefined } });
      },

      simContinue: () => {
        const { sim, soundEnabled } = get();
        if (!sim || !sim.alive || sim.settled) return;
        if (sim.activeCard && !sim.activeCard.record) return;
        const next = continueSim(sim);
        playClick(soundEnabled);
        set({ sim: { ...next, lastInterlude: undefined } });
      },

      simAutoStep: () => {
        const { sim, autoDecide } = get();
        if (!sim || !sim.alive || sim.settled) return;
        const next = autoDecide ? autoStep(sim) : manualStep(sim);
        set({ sim: { ...next, lastInterlude: undefined } });
      },

      simFastForward: () => {
        const { sim, autoDecide } = get();
        if (!sim || !sim.alive || sim.settled) return;
        const next = autoDecide ? simulateFullLife(sim, 30000) : fastForwardManual(sim, 30000);
        set({ sim: { ...next, lastInterlude: undefined } });
      },

      simNarrativeFastForward: () => {
        const { sim, autoDecide, soundEnabled } = get();
        if (!sim || !sim.alive || sim.settled) return;
        const res = fastForwardNarrative(sim, 4, autoDecide);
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

        const updatedMeta: MetaState = {
          ...prevMeta,
          causality: newCausality,
          reincarnationMarks: newMarks,
          fragments: {
            boxFragment: prevMeta.fragments.boxFragment + verdict.fragmentGains.boxFragment,
            oldCoin: prevMeta.fragments.oldCoin + verdict.fragmentGains.oldCoin,
            dreamEcho: prevMeta.fragments.dreamEcho + verdict.fragmentGains.dreamEcho,
          },
          totalDeaths: (prevMeta.totalDeaths ?? 0) + (simForSettle.deathText ? 1 : 0),
          livesLived: (prevMeta.livesLived ?? 0) + 1,
          unlockedWorlds: unlockXiuxian ? [...prevMeta.unlockedWorlds, 'xiuxian'] : prevMeta.unlockedWorlds,
          lockedWorldHints: unlockXiuxian ? prevMeta.lockedWorldHints.filter((w) => w !== 'xiuxian') : prevMeta.lockedWorldHints,
          achievements: [...new Set([...prevMeta.achievements, ...evaluateRunAchievements(simForSettle, prevMeta)])],
        };
        const newAchievements = updatedMeta.achievements.filter((id) => !prevMeta.achievements.includes(id));
        const newTalents = evaluateTalentUnlocks(updatedMeta, simForSettle);
        updatedMeta.unlockedTalents = [...prevMeta.unlockedTalents, ...newTalents];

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

        // 异步写入 IndexedDB 完整人生卷宗库（不影响游戏结算，失败静默兜底）
        const archiveRec = buildArchiveLife(simForSettle, verdict, (id) => TALENT_MAP[id]?.name ?? id);
        void saveArchiveLife(archiveRec).then((ok) => {
          if (ok) set((st) => ({ archiveTick: st.archiveTick + 1 }));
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

      // v1.2.0：重掷天生只重投先天六维，不碰命签、不动已选天赋、不洗候选池（杜绝刷传说天赋漏洞）
      rerollInnate: () => {
        const s = get();
        const nextSalt = s.innateSalt + 1;
        set({ innate: innateForSeedAndSalt(s.seed, nextSalt), innateSalt: nextSalt });
        playClick(s.soundEnabled);
      },

      applySeed: (rawSeed) => {
        const clean = rawSeed.trim().toUpperCase();
        if (!clean) return;
        const { meta, slotsRevision } = get();
        set({
          seed: clean,
          innateSalt: 0,
          innate: innateForSeedAndSalt(clean, 0),
          bonus: createZeroAttributes(),
          selectedTalents: [],
          draftHistory: [],
          draftResetCount: 0,
          draftCurrent: freshDraftState(clean, meta.unlockedTalents),
          slotsRevision: slotsRevision + 1,
        });
        playChime(get().soundEnabled);
      },

      applyInnateSalt: (rawSalt) => {
        const s = get();
        const salt = Math.max(0, Math.min(99999, Math.floor(Number(rawSalt) || 0)));
        set({ innateSalt: salt, innate: innateForSeedAndSalt(s.seed, salt) });
      },

      changeBonus: (key, delta) => {
        const { bonus, soundEnabled } = get();
        const used = sumAttributes(bonus);
        const nextVal = bonus[key] + delta;
        if (delta > 0) {
          if (used >= FREE_TOTAL || nextVal > FREE_SINGLE_CAP) {
            if (nextVal > FREE_SINGLE_CAP) {
              get().showToast(`单项自由分配已达上限 ${FREE_SINGLE_CAP} 点（软上限 8）`, 'gold');
            }
            return;
          }
        } else if (nextVal < 0 || bonus[key] <= 0) {
          return;
        }
        set({ bonus: { ...bonus, [key]: nextVal } });
        playClick(soundEnabled);
      },

      resetBonus: () => {
        set({ bonus: createZeroAttributes() });
        playClick(get().soundEnabled);
      },

      draftPick: (id) => {
        const { selectedTalents, draftCurrent, draftHistory, seed, draftResetCount, meta, soundEnabled } = get();
        if (selectedTalents.length >= 3 || !draftCurrent.candidates.includes(id) || selectedTalents.includes(id)) return;
        const nextSelected = [...selectedTalents, id];
        const nextHistory = [...draftHistory, { picked: id, candidates: draftCurrent.candidates, rerolled: draftCurrent.rerolled }];
        const nextDraft =
          nextSelected.length < 3
            ? {
                candidates: rollDraftThree(seed, nextSelected.length, 0, draftResetCount, nextSelected, meta.unlockedTalents),
                rerolled: false,
              }
            : draftCurrent;
        set({ selectedTalents: nextSelected, draftHistory: nextHistory, draftCurrent: nextDraft });
        if (TALENT_MAP[id]?.effects.tags?.includes('stillbirth')) playRareChime(soundEnabled);
        else playChime(soundEnabled);
      },

      draftReroll: () => {
        const { selectedTalents, draftCurrent, draftResetCount, seed, meta, soundEnabled } = get();
        if (selectedTalents.length >= 3 || draftCurrent.rerolled) return;
        const nextCandidates = rollDraftThree(
          seed,
          selectedTalents.length,
          1,
          draftResetCount,
          selectedTalents,
          meta.unlockedTalents,
          draftCurrent.candidates,
        );
        set({ draftCurrent: { candidates: nextCandidates, rerolled: true } });
        playDraw(soundEnabled);
      },

      draftUndo: () => {
        const { selectedTalents, draftHistory, soundEnabled } = get();
        if (draftHistory.length === 0) return;
        const prev = draftHistory[draftHistory.length - 1];
        set({
          selectedTalents: selectedTalents.slice(0, -1),
          draftHistory: draftHistory.slice(0, -1),
          draftCurrent: { candidates: prev.candidates, rerolled: prev.rerolled },
        });
        playClick(soundEnabled);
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
            const meta = { ...defaultMeta(), ...(parsed.slice.meta ?? {}) } as MetaState;
            const seed = (parsed.slice.seed || s.seed).trim().toUpperCase();
            const salt = Math.max(0, Math.floor(parsed.slice.innateSalt ?? 0));
            set({
              meta,
              seed,
              innateSalt: salt,
              innate: innateForSeedAndSalt(seed, salt),
              bonus: createZeroAttributes(),
              selectedTalents: [],
              draftHistory: [],
              draftResetCount: 0,
              draftCurrent: freshDraftState(seed, meta.unlockedTalents),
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

          const patch = normalizeSliceFields({ ...parsed.slice } as SavedStateSlice & Record<string, unknown>);
          // 通用部分 slice 若未携带天赋草稿字段，保留当前天赋草稿不被清空
          if (parsed.kind === 'slice' && !Array.isArray(parsed.slice.selectedTalents)) {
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
        meta: state.meta,
        soundEnabled: state.soundEnabled,
        autoDecide: state.autoDecide,
        devMode: state.devMode,
        readingLarge: state.readingLarge,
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
          soundEnabled: obj.soundEnabled ?? true,
          autoDecide: obj.autoDecide ?? true,
          devMode: obj.devMode ?? false,
          readingLarge: obj.readingLarge ?? false,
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
