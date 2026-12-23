export type AttributeKey = 'looks' | 'intelligence' | 'constitution' | 'family' | 'luck' | 'insight';

export type Attributes = Record<AttributeKey, number>;

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'hidden';

export type WorldId = 'mortal' | 'xiuxian' | 'yaoxiu' | 'cyber' | 'mystery' | 'dream';

export type AnomalyTag = 'box' | 'coin' | 'dream' | 'mirror' | 'door';

export type CrossWorldKey = 'deja_vu' | 'old_dream' | 'lost_memory' | 'relic_pick' | 'soul_echo';

export interface TalentEffect {
  attributes?: Partial<Attributes>;
  eventWeight?: Record<string, number>;
  tags?: string[];
}

export interface TalentDef {
  id: string;
  name: string;
  rarity: Rarity;
  description: string;
  flavor?: string;
  effects: TalentEffect;
  crossWorldKey?: CrossWorldKey | null;
  unlockHint?: string;
}

export interface EventOption {
  label: string;
  effects?: Partial<Attributes>;
  flagsSet?: string[];
  conditions?: Record<string, number>;
}

export interface EventDef {
  id: string;
  world: WorldId;
  title: string;
  type: string;
  rarity: Rarity | 'anomaly';
  ageRange: [number, number];
  conditions?: Record<string, number>;
  weight: number;
  flagsRequired: string[];
  flagsSet: string[];
  anomalyTag?: AnomalyTag | null;
  unlockHint?: WorldId;
  text: string;
  options?: EventOption[];
  deathChance?: number;
}

export interface GameState {
  seed: string;
  world: WorldId;
  age: number;
  attributes: Attributes;
  freePoints: number;
  talents: string[];
  flags: string[];
  achievements: string[];
  anomalies: string[];
  alive: boolean;
}

export interface MetaState {
  causality: number;
  reincarnationMarks: number;
  fragments: {
    boxFragment: number;
    oldCoin: number;
    dreamEcho: number;
  };
  unlockedWorlds: WorldId[];
  lockedWorldHints: WorldId[];
  unlockedTalents: string[];
  achievements: string[];
}

export type AchievementCategory = 'mortal' | 'hidden' | 'cross' | 'xiuxian';

export interface AchievementDef {
  id: string;
  title: string;
  category: AchievementCategory;
  hint: string;
  secret?: boolean;
  previewUnlocked?: boolean;
}

export interface RecentLifeMock {
  id: string;
  title: string;
  age: number;
  evaluation: string;
  ending: string;
  tags: string[];
  anomaly?: boolean;
}
