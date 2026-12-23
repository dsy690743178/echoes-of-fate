import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AttributeKey, Attributes, MetaState, TalentDef } from '../types';
import {
  FREE_SINGLE_CAP,
  FREE_TOTAL,
  createZeroAttributes,
  rollInnateAttributes,
  sumAttributes,
} from '../engine/attributes';
import { createRng, randomSeedCode } from '../engine/rng';
import { DRAW_POOL_WEIGHTS, DRAWABLE_TALENTS, TALENTS } from '../data/talents';
import { playChime, playClick, playDraw } from '../utils/sound';

export type DrawMode = 'ten' | 'three';
export type ModalKind = 'achievements' | 'talents' | 'box' | 'launch' | null;

interface GameStore {
  seed: string;
  drawCount: number;
  innate: Attributes;
  bonus: Attributes;
  mode: DrawMode;
  drawnTalents: string[];
  selectedTalents: string[];
  soundEnabled: boolean;
  meta: MetaState;
  activeModal: ModalKind;
  toast: { id: number; text: string; tone: 'gold' | 'spirit' | 'violet' } | null;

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
  pickThreeCard: (id: string) => void;
  clearTalents: () => void;
}

export const TALENT_MAP: Record<string, TalentDef> = Object.fromEntries(TALENTS.map((t) => [t.id, t]));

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

const INITIAL_SEED = 'Q9W2E7';
const INITIAL_INNATE = rollInnateAttributes(createRng(`${INITIAL_SEED}:innate:0`));

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      seed: INITIAL_SEED,
      drawCount: 1,
      innate: INITIAL_INNATE,
      bonus: createZeroAttributes(),
      mode: 'ten',
      drawnTalents: rollTalentCards(INITIAL_SEED, 1, 10, []),
      selectedTalents: [],
      soundEnabled: true,
      meta: {
        causality: 0,
        reincarnationMarks: 0,
        fragments: { boxFragment: 0, oldCoin: 0, dreamEcho: 0 },
        unlockedWorlds: ['mortal'],
        lockedWorldHints: ['xiuxian', 'yaoxiu', 'cyber', 'mystery', 'dream'],
        unlockedTalents: [],
        achievements: [],
      },
      activeModal: null,
      toast: null,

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
        const { soundEnabled } = get();
        const nextSeed = randomSeedCode();
        const innate = rollInnateAttributes(createRng(`${nextSeed}:innate:0`));
        set({ seed: nextSeed, innate, drawCount: 1, drawnTalents: rollTalentCards(nextSeed, 1, 10, get().meta.unlockedTalents), selectedTalents: [] });
        playClick(soundEnabled);
      },

      applySeed: (rawSeed) => {
        const clean = rawSeed.trim().toUpperCase();
        if (!clean) return;
        const innate = rollInnateAttributes(createRng(`${clean}:innate:0`));
        set({
          seed: clean,
          drawCount: 1,
          innate,
          bonus: createZeroAttributes(),
          drawnTalents: rollTalentCards(clean, 1, 10, get().meta.unlockedTalents),
          selectedTalents: [],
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
        });
        playClick(get().soundEnabled);
      },

      drawTalents: () => {
        const { mode, seed, drawCount, selectedTalents, meta, soundEnabled } = get();
        const nextCount = drawCount + 1;
        const baseCount = mode === 'ten' ? 10 : 3;
        const base = rollTalentCards(seed, nextCount, baseCount, meta.unlockedTalents);
        if (mode === 'ten') {
          set({ drawCount: nextCount, drawnTalents: base, selectedTalents: [] });
        } else {
          const remainSlots = 3 - selectedTalents.length;
          if (remainSlots <= 0) return;
          set({ drawCount: nextCount, drawnTalents: base });
        }
        playDraw(soundEnabled);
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

      pickThreeCard: (id) => {
        const { mode, selectedTalents, seed, drawCount, meta, soundEnabled } = get();
        if (mode !== 'three' || selectedTalents.includes(id) || selectedTalents.length >= 3) return;
        const nextSelected = [...selectedTalents, id];
        if (nextSelected.length >= 3) {
          set({ selectedTalents: nextSelected, drawnTalents: [] });
        } else {
          const nextCount = drawCount + 1;
          set({
            selectedTalents: nextSelected,
            drawCount: nextCount,
            drawnTalents: rollTalentCards(seed, nextCount, 3, meta.unlockedTalents),
          });
        }
        playChime(soundEnabled);
      },

      clearTalents: () => {
        set({ selectedTalents: [], drawnTalents: [] });
        playClick(get().soundEnabled);
      },
    }),
    {
      name: 'echoes-of-fate-storage-v1',
      partialize: (state) => ({ meta: state.meta, soundEnabled: state.soundEnabled }),
    },
  ),
);

