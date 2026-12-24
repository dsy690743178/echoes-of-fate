export type AttributeKey = 'looks' | 'intelligence' | 'constitution' | 'family' | 'luck' | 'insight';

export type Attributes = Record<AttributeKey, number>;

export type XiuxianAttributeKey = 'spiritRoot' | 'comprehension' | 'daoHeart' | 'serendipity' | 'karma';

export type SimAttributes = Record<string, number>;

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'hidden';

export type WorldId = 'mortal' | 'xiuxian' | 'yaoxiu' | 'cyber' | 'mystery' | 'dream';

export type Gender = 'male' | 'female' | 'intersex';

export const GENDER_META: Record<Gender, { label: string; short: string; seal: string }> = {
  male: { label: '乾命 · 男', short: '男', seal: '乾' },
  female: { label: '坤命 · 女', short: '女', seal: '坤' },
  intersex: { label: '阴阳双身', short: '双性', seal: '双' },
};

export function getGenderMeta(gender?: Gender): { label: string; short: string; seal: string } {
  return (gender && GENDER_META[gender]) || GENDER_META.male;
}

export type AnomalyTag = 'box' | 'coin' | 'dream' | 'mirror' | 'door';

export type CrossWorldKey = 'deja_vu' | 'old_dream' | 'lost_memory' | 'relic_pick' | 'soul_echo';

export interface TalentEffect {
  attributes?: Partial<SimAttributes>;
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
  curse?: boolean;
}

export interface DraftRoundState {
  candidates: string[];
  rerolled: boolean;
}

export interface EventCondition {
  minAttrs?: Partial<SimAttributes>;
  maxAttrs?: Partial<SimAttributes>;
  talents?: string[];
  flags?: string[];
  flagsAny?: string[];
  notFlags?: string[];
}

export interface EventOutcomeBranch {
  weight: number;
  tone?: 'good' | 'bad' | 'neutral';
  text: string;
  effects?: Partial<SimAttributes>;
  flagsSet?: string[];
  flagsRemove?: string[];
  deathChance?: number;
  deathType?: EventDef['deathType'];
  deathText?: string;
}

export interface EventOption {
  label: string;
  effects?: Partial<SimAttributes>;
  flagsSet?: string[];
  flagsRemove?: string[];
  conditions?: EventCondition;
  talentTags?: string[]; // 持有带对应标签的天赋时出现隐藏选项
  outcomeText?: string;
  deathChance?: number;
  deathType?: EventDef['deathType'];
  deathText?: string;
  outcomes?: EventOutcomeBranch[];
}

export interface EventDef {
  id: string;
  world: WorldId;
  title: string;
  type: string;
  rarity: Rarity;
  ageRange: [number, number];
  weight: number;
  once?: boolean;
  maxTimes?: number;
  tags?: string[];
  conditions?: EventCondition;
  flagsRequired?: string[];
  flagsForbidden?: string[];
  weightByFlag?: Record<string, number>;
  flagsSet?: string[];
  flagsRemove?: string[];
  anomalyTag?: AnomalyTag | null;
  unlockHint?: WorldId;
  keyEvent?: boolean;
  text: string;
  effects?: Partial<SimAttributes>;
  options?: EventOption[];
  outcomeText?: string;
  deathChance?: number;
  deathType?: 'illness' | 'accident' | 'natural' | 'calamity' | 'anomaly' | 'tribulation';
  deathText?: string;
}

export interface SimEventRecord {
  order: number;
  eventId: string;
  age: number;
  title: string;
  type: string;
  rarity: Rarity;
  text: string;
  chosenOption?: string;
  outcomeText: string;
  effects: Record<string, number>;
  flagsAdded: string[];
  anomalyTag?: AnomalyTag | null;
  died: boolean;
  ascended?: boolean;
  deathText?: string;
  waiverText?: string;
  key: boolean;
}

export interface ActiveSimCard {
  event: EventDef;
  age: number;
  record?: SimEventRecord;
}

export interface SimRunState {
  seed: string;
  world: WorldId;
  gender: Gender;
  age: number;
  realmYears: number;
  cultivationStartAge?: number;
  attributes: SimAttributes;
  talentIds: string[];
  flags: string[];
  seenEventIds: string[];
  totalEvents: number;
  lastSeenAge: Record<string, number>;
  history: SimEventRecord[];
  tempEvents: EventDef[];
  yearQueue: string[];
  activeCard: ActiveSimCard | null;
  alive: boolean;
  deathText: string | null;
  deathType: string | null;
  anomalies: string[]; // eventIds of triggered anomalies
  anomalyTags: AnomalyTag[];
  lastAnomalyAge: number;
  achievements: string[];
  rngStep: number;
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
  totalDeaths?: number;
  livesLived?: number;
  clueFlags?: string[];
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

export interface RecentLifeRecord {
  id: string;
  title: string;
  age: number;
  evaluation: string;
  ending: string;
  tags: string[];
  anomaly?: boolean;
}

export type RecentLifeMock = RecentLifeRecord;
