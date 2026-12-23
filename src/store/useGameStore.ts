import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AttributeKey, Attributes, MetaState } from '../types';
import {
  FREE_SINGLE_CAP,
  FREE_TOTAL,
  createZeroAttributes,
  rollInnateAttributes,
  sumAttributes,
} from '../engine/attributes';
import { createRng, randomSeedCode } from '../engine/rng';
import { DRAW_POOL_WEIGHTS, DRAWABLE_TALENTS, STILLBIRTH_TALENT_ID, TALENT_MAP, TALENTS } from '../data/talents';
import { playChime, playClick, playDraw, playRareChime } from '../utils/sound';
import '../data/pools';
import type { DraftRoundState, RecentLifeRecord, SimRunState, WorldId } from '../types';
import { computeFinalAttributes } from '../engine/attributes';
import {
  autoStep,
  continueSim,
  createSimRun,
  fastForwardManual,
  manualStep,
  retreatSim,
  resolveActiveChoice,
  simulateFullLife,
} from '../engine/simEngine';
import { computeLifeVerdict, type LifeVerdict } from '../engine/verdict';
import { evaluateRunAchievements, evaluateTalentUnlocks } from '../engine/achievements';

export type DrawMode = 'ten' | 'three';
export type ModalKind = 'achievements' | 'talents' | 'box' | 'launch' | null;
export type PageView = 'home' | 'sim' | 'summary';

export const XIUXIAN_BOX_CAUSALITY = 120;
export const XIUXIAN_BOX_MARKS = 3;

interface GameStore {
  seed: string;
  drawCount: number;
  innate: Attributes;
  bonus: Attributes;
  mode: DrawMode;
  drawnTalents: string[];
  selectedTalents: string[];
  soundEnabled: boolean;
  autoDecide: boolean;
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
  lastRunStart: {
    seed: string;
    world: WorldId;
    talentIds: string[];
    startAttributes: Record<string, number>;
    startAge?: number;
    extraFlags?: string[];
  } | null;

  setView: (v: PageView) => void;
  setAutoDecide: (v: boolean) => void;
  abandonCurrentLife: () => void;
  startSimulation: (world?: WorldId, force?: boolean) => void;
  replaySameSeed: () => void;
  simChoose: (optionIndex: number) => void;
  simContinue: () => void;
  simAutoStep: () => void;
  simFastForward: () => void;
  simRetreat: (years: number) => void;
  settleCurrentLife: () => void;
  setActiveModal: (m: ModalKind) => void;
  showToast: (text: string, tone?: 'gold' | 'spirit' | 'violet') => void;
  toggleSound: () => void;
  rerollInnate: () => void;
  applySeed: (seed: string) => void;
  changeBonus: (key: AttributeKey, delta: number) => void;
  resetBonus: () => void;
  setMode: (mode: DrawMode) => void;
  drawTalents: () => void;
  toggleTalent: (id: string) => void;
  draftPick: (id: string) => void;
  draftReroll: () => void;
  draftUndo: () => void;
  clearTalents: () => void;
  draftCurrent: DraftRoundState;
  draftHistory: { picked: string; candidates: string[]; rerolled: boolean }[];
  draftResetCount: number;
}

export { TALENT_MAP };

function rollTalentCards(seed: string, drawCount: number, count: number, unlockedHidden: string[]): string[] {
  const rand = createRng(`${seed}:talent:${drawCount}`);
  const pool = [
    ...DRAWABLE_TALENTS,
    ...TALENTS.filter((t) => t.rarity === 'hidden' && unlockedHidden.includes(t.id)),
  ];
  const rarityWeight: Record<string, number> = { ...DRAW_POOL_WEIGHTS, hidden: 2 };
  const picked: string[] = [];

  while (picked.length < count) {
    const totalWeight = Object.entries(rarityWeight)
      .filter(([r]) => pool.some((t) => t.rarity === r && !picked.includes(t.id)))
      .reduce((sum, [, w]) => sum + w, 0);
    let roll = rand() * totalWeight;
    let chosenRarity = 'common';
    for (const [r, w] of Object.entries(rarityWeight)) {
      if (!pool.some((t) => t.rarity === r && !picked.includes(t.id))) continue;
      roll -= w;
      if (roll <= 0) {
        chosenRarity = r;
        break;
      }
    }
    const candidates = pool.filter((t) => t.rarity === chosenRarity && !picked.includes(t.id));
    const chosen = candidates[Math.floor(rand() * candidates.length)];
    picked.push(chosen.id);
  }
  return picked;
}

// 三选一专属候选池：约 24% 普通/高级凶签 + 约 6% 劫命签「命灯如豆」+ 约 70% 常规天赋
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

const INITIAL_SEED = 'Q9W2E7';
const INITIAL_INNATE = rollInnateAttributes(createRng(`${INITIAL_SEED}:innate:0`));

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      seed: INITIAL_SEED,
      drawCount: 1,
      innate: INITIAL_INNATE,
      bonus: createZeroAttributes(),
      mode: 'three',
      drawnTalents: rollTalentCards(INITIAL_SEED, 1, 10, []),
      selectedTalents: [],
      draftCurrent: freshDraftState(INITIAL_SEED, []),
      draftHistory: [],
      draftResetCount: 0,
      soundEnabled: true,
      autoDecide: true,
      meta: {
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
      },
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

      setView: (v) => set({ view: v }),

      setAutoDecide: (v) => set({ autoDecide: v }),

      abandonCurrentLife: () => {
        set({ sim: null, lastVerdict: null });
      },

      startSimulation: (world = 'mortal', force = false) => {
        const s = get();
        if (!force && s.sim && s.sim.alive) {
          set({ view: 'sim', activeModal: null });
          s.showToast('已为你带回未走完的人生，不会清空进度', 'spirit');
          return;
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
        }

        const startCfg = {
          seed: isXiuxian ? `X_${s.seed}_${(s.meta.livesLived ?? 0) + 1}` : s.seed,
          world: targetWorld,
          talentIds: s.selectedTalents.length === 3 ? s.selectedTalents : ['t_eaves_wind', 't_glean_gold', 't_palm_callus'],
          startAttributes,
          startAge,
          extraFlags,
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

      simChoose: (optionIndex) => {
        const { sim, soundEnabled } = get();
        if (!sim) return;
        const next = resolveActiveChoice(sim, optionIndex);
        const rec = next.activeCard?.record;
        if (rec?.died) playDraw(soundEnabled);
        else playClick(soundEnabled);
        set({ sim: next });
      },

      simContinue: () => {
        const { sim, soundEnabled } = get();
        if (!sim || !sim.alive) return;
        if (sim.activeCard && !sim.activeCard.record) return;
        const next = continueSim(sim);
        playClick(soundEnabled);
        set({ sim: next });
      },

      simAutoStep: () => {
        const { sim, autoDecide } = get();
        if (!sim || !sim.alive) return;
        const next = autoDecide ? autoStep(sim) : manualStep(sim);
        set({ sim: next });
      },

      simFastForward: () => {
        const { sim, autoDecide } = get();
        if (!sim || !sim.alive) return;
        const next = autoDecide ? simulateFullLife(sim, 30000) : fastForwardManual(sim, 30000);
        set({ sim: next });
      },

      simRetreat: (years) => {
        const { sim, showToast } = get();
        if (!sim || !sim.alive) return;
        const res = retreatSim(sim, years);
        let msg = `闭关归来，山中已过 ${res.yearsPassed} 载春秋。`;
        if (res.stopReason === 'ascended') msg = '雷海散尽，仙音贯耳——闭关途中你渡劫飞升了！';
        else if (res.stopReason === 'died') msg = '闭关途中劫数降临，未能走出洞府……';
        else if (res.stopReason === 'key_choice' || res.stopReason === 'milestone' || res.stopReason === 'anomaly') {
          msg = `闭关至第 ${res.yearsPassed} 年，忽逢命途要事，已为你停下修行。`;
        }
        showToast(msg, res.stopReason === 'died' ? 'violet' : 'spirit');
        set({ sim: res.run });
      },

      settleCurrentLife: () => {
        const s = get();
        const sim = s.sim;
        if (!sim || s.lastVerdict) return;
        const verdict = computeLifeVerdict(sim);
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
          totalDeaths: (prevMeta.totalDeaths ?? 0) + (sim.deathText ? 1 : 0),
          livesLived: (prevMeta.livesLived ?? 0) + 1,
          unlockedWorlds: unlockXiuxian ? [...prevMeta.unlockedWorlds, 'xiuxian'] : prevMeta.unlockedWorlds,
          lockedWorldHints: unlockXiuxian ? prevMeta.lockedWorldHints.filter((w) => w !== 'xiuxian') : prevMeta.lockedWorldHints,
          achievements: [...new Set([...prevMeta.achievements, ...evaluateRunAchievements(sim, prevMeta)])],
        };
        const newAchievements = updatedMeta.achievements.filter((id) => !prevMeta.achievements.includes(id));
        const newTalents = evaluateTalentUnlocks(updatedMeta, sim);
        updatedMeta.unlockedTalents = [...prevMeta.unlockedTalents, ...newTalents];

        const recent: RecentLifeRecord = {
          id: `${sim.seed}_${Date.now()}`,
          title: verdict.title,
          age: sim.age,
          evaluation: verdict.evaluation,
          ending: sim.deathText ?? verdict.epitaph.slice(0, 46),
          tags: [sim.world === 'xiuxian' ? '修仙残卷' : '凡尘人间', ...(verdict.anomalyEnding ? ['命途异常，因果未散'] : [])],
          anomaly: verdict.anomalyEnding,
        };

        set({
          meta: updatedMeta,
          recentLives: [recent, ...s.recentLives].slice(0, 8),
          lastVerdict: verdict,
          newlyAchievements: newAchievements,
          newlyTalents: newTalents,
          worldJustUnlocked: unlockXiuxian ? 'xiuxian' : null,
          view: 'summary',
          activeModal: null,
        });
        playChime(s.soundEnabled);
      },

      setActiveModal: (m) => set({ activeModal: m }),

      showToast: (text, tone = 'spirit') => {
        const id = Date.now();
        set({ toast: { id, text, tone } });
        window.setTimeout(() => {
          if (get().toast?.id === id) set({ toast: null });
        }, 2600);
      },

      toggleSound: () => {
        const next = !get().soundEnabled;
        set({ soundEnabled: next });
        playChime(next);
      },

      rerollInnate: () => {
        const { soundEnabled, meta } = get();
        const nextSeed = randomSeedCode();
        const innate = rollInnateAttributes(createRng(`${nextSeed}:innate:0`));
        set({
          seed: nextSeed,
          innate,
          drawCount: 1,
          drawnTalents: rollTalentCards(nextSeed, 1, 10, meta.unlockedTalents),
          selectedTalents: [],
          draftHistory: [],
          draftResetCount: 0,
          draftCurrent: freshDraftState(nextSeed, meta.unlockedTalents),
        });
        playClick(soundEnabled);
      },

      applySeed: (rawSeed) => {
        const clean = rawSeed.trim().toUpperCase();
        if (!clean) return;
        const innate = rollInnateAttributes(createRng(`${clean}:innate:0`));
        const { meta } = get();
        set({
          seed: clean,
          drawCount: 1,
          innate,
          bonus: createZeroAttributes(),
          drawnTalents: rollTalentCards(clean, 1, 10, meta.unlockedTalents),
          selectedTalents: [],
          draftHistory: [],
          draftResetCount: 0,
          draftCurrent: freshDraftState(clean, meta.unlockedTalents),
        });
        playChime(get().soundEnabled);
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

      setMode: (mode) => {
        if (get().mode === mode) return;
        const { seed, meta } = get();
        set({
          mode,
          drawnTalents: mode === 'ten' ? rollTalentCards(seed, 1, 10, meta.unlockedTalents) : [],
          selectedTalents: [],
          drawCount: 1,
          draftHistory: [],
          draftResetCount: 0,
          draftCurrent: freshDraftState(seed, meta.unlockedTalents),
        });
        playClick(get().soundEnabled);
      },

      drawTalents: () => {
        const { mode, seed, drawCount, meta, soundEnabled } = get();
        if (mode !== 'ten') return;
        const nextCount = drawCount + 1;
        const base = rollTalentCards(seed, nextCount, 10, meta.unlockedTalents);
        set({ drawCount: nextCount, drawnTalents: base, selectedTalents: [] });
        if (base.some((id) => TALENT_MAP[id]?.rarity === 'legendary')) playRareChime(soundEnabled);
        else playDraw(soundEnabled);
      },

      toggleTalent: (id) => {
        const { selectedTalents, soundEnabled } = get();
        if (selectedTalents.includes(id)) {
          set({ selectedTalents: selectedTalents.filter((t) => t !== id) });
          playClick(soundEnabled);
          return;
        }
        if (selectedTalents.length >= 3) {
          get().showToast('至多携带 3 个天赋，点击已选天赋可撤下', 'gold');
          return;
        }
        const next = [...selectedTalents, id];
        set({ selectedTalents: next });
        playChime(soundEnabled);
      },

      draftPick: (id) => {
        const { mode, selectedTalents, draftCurrent, draftHistory, seed, draftResetCount, meta, soundEnabled } = get();
        if (mode !== 'three' || selectedTalents.length >= 3 || !draftCurrent.candidates.includes(id)) return;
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
        const { mode, selectedTalents, draftCurrent, draftResetCount, seed, meta, soundEnabled } = get();
        if (mode !== 'three' || selectedTalents.length >= 3 || draftCurrent.rerolled) return;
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
        const { mode, selectedTalents, draftHistory, soundEnabled } = get();
        if (mode !== 'three' || draftHistory.length === 0) return;
        const prev = draftHistory[draftHistory.length - 1];
        set({
          selectedTalents: selectedTalents.slice(0, -1),
          draftHistory: draftHistory.slice(0, -1),
          draftCurrent: { candidates: prev.candidates, rerolled: prev.rerolled },
        });
        playClick(soundEnabled);
      },

      clearTalents: () => {
        const { mode, seed, meta, draftResetCount } = get();
        const nextSalt = draftResetCount + 1;
        set({
          selectedTalents: [],
          drawnTalents: mode === 'ten' ? rollTalentCards(seed, 1, 10, meta.unlockedTalents) : [],
          draftHistory: [],
          draftResetCount: nextSalt,
          draftCurrent: freshDraftState(seed, meta.unlockedTalents, nextSalt),
        });
        playClick(get().soundEnabled);
      },
    }),
    {
      name: 'echoes-of-fate-storage-v1',
      version: 2,
      partialize: (state) => ({
        meta: state.meta,
        soundEnabled: state.soundEnabled,
        autoDecide: state.autoDecide,
        recentLives: state.recentLives,
        sim: state.sim,
        lastRunStart: state.lastRunStart,
        mode: state.mode,
        draftCurrent: state.draftCurrent,
        draftHistory: state.draftHistory,
        draftResetCount: state.draftResetCount,
      }),
      migrate: (persisted: unknown) => {
        const obj = (persisted ?? {}) as Partial<Pick<GameStore, 'meta' | 'soundEnabled' | 'recentLives'>>;
        const defaults = {
          causality: 0,
          reincarnationMarks: 0,
          fragments: { boxFragment: 0, oldCoin: 0, dreamEcho: 0 },
          unlockedWorlds: ['mortal'] as WorldId[],
          lockedWorldHints: ['xiuxian', 'yaoxiu', 'cyber', 'mystery', 'dream'] as WorldId[],
          unlockedTalents: [] as string[],
          achievements: [] as string[],
          totalDeaths: 0,
          livesLived: 0,
          clueFlags: [] as string[],
        };
        return {
          ...obj,
          meta: { ...defaults, ...(obj.meta ?? {}), fragments: { ...defaults.fragments, ...(obj.meta?.fragments ?? {}) } },
          recentLives: obj.recentLives ?? [],
          soundEnabled: obj.soundEnabled ?? true,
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

