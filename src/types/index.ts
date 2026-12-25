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

export type LifeGenre = 'classic' | 'market' | 'wuxia';

export type TemperamentKey = 'heart' | 'nerve' | 'will' | 'worldly';

export type TemperamentMap = Partial<Record<TemperamentKey, number>>;

export type NpcRole = 'friend' | 'rival' | 'mentor' | 'crush';

export type EchoLine = 'book' | 'wuxia' | 'trade' | 'family' | 'wound';

export interface NpcState {
  role: NpcRole;
  name: string;
  trait: string;
  bond: number;
  ageOffset: number;
  // 羁绊变化轨迹：每次关系因抉择发生变化时记下年龄与当时羁绊，用于结算页呈现亲近与疏远的年份
  bondTrail?: { age: number; bond: number }[];
}

export interface TalentEffect {
  attributes?: Partial<SimAttributes>;
  eventWeight?: Record<string, number>;
  tags?: string[];
  freePoints?: number; // 增减开局可自由分配点数（正数通常同时打破单项 10 点上限，负数只扣点不破上限）
  attributeCap?: number; // 该天赋宣称的单项属性上限；多枚破上限天赋叠加时取最大值，不累加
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
  // 距离某时间锚点（如 first_child_age）经过的年数范围，用于亲属共同成长等逻辑
  sinceFlags?: Record<string, { min?: number; max?: number }>;
}

export interface EventOutcomeBranch {
  weight: number;
  tone?: 'good' | 'bad' | 'neutral';
  // 六维与标记门控：只有满足条件的分支才参与抽签（如体质够硬才可能反手制敌、道心稳固才扛得住邪修摄魂）
  conditions?: EventCondition;
  text: string;
  effects?: Partial<SimAttributes>;
  flagsSet?: string[];
  flagsRemove?: string[];
  temperament?: TemperamentMap;
  npcRole?: NpcRole;
  npcBond?: number;
  deathChance?: number;
  deathType?: EventDef['deathType'];
  deathText?: string;
}

export interface EventOption {
  label: string;
  effects?: Partial<SimAttributes>;
  flagsSet?: string[];
  flagsRemove?: string[];
  temperament?: TemperamentMap;
  npcRole?: NpcRole;
  npcBond?: number;
  conditions?: EventCondition;
  talentTags?: string[]; // 持有带对应标签的天赋时出现隐藏选项
  outcomeText?: string;
  deathChance?: number;
  deathType?: EventDef['deathType'];
  deathText?: string;
  outcomes?: EventOutcomeBranch[];
  chainEventId?: string; // 选定该项后立即接续的后续剧情链事件 ID（多步连续抉择，不触发跨年）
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
  genre?: LifeGenre;
  npcRole?: NpcRole;
  echoLine?: EchoLine; // 主线回响（书香、武道、商路、亲情、旧伤）
  text: string;
  effects?: Partial<SimAttributes>;
  options?: EventOption[];
  outcomeText?: string;
  // 无选项叙事卡的多次情境变体（重复触发时用 seed 确定性换段原创文案，避免复读）
  altTexts?: string[];
  altOutcomes?: string[];
  deathChance?: number;
  deathType?: 'illness' | 'accident' | 'natural' | 'calamity' | 'anomaly' | 'tribulation';
  deathText?: string;
  attrAffinity?: Partial<Record<AttributeKey, number>>; // 六维对事件触发权重的显式亲和方向与强度（-1..1，缺省按类型/效果推导）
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
  echoLine?: EchoLine;
  npcRole?: NpcRole;
}

export interface ActiveSimCard {
  event: EventDef;
  age: number;
  record?: SimEventRecord;
}

// 出生起点自包含快照：直接随 sim / 卷宗持久化，重活或接帖重开时不依赖当前面板自由点或当前账号解锁状态
export interface LifeOriginSnapshot {
  seed: string;
  world: WorldId;
  talentIds: string[];
  startAttributes: Record<string, number>;
  bonus?: Attributes;
  startAge?: number;
  extraFlags?: string[];
  innateSalt: number;
  genre?: LifeGenre;
  fateSource?: FateSourceCard | null;
}

// 命帖来源名片：记录寄帖人这一世的最终成绩，供接帖页与结算页「同命帖对照」展示（不带路标提示）
export interface FateSourceCard {
  evaluation: string;
  title: string;
  age: number;
  endedByChoice?: boolean;
  realm?: string;
  score: number;
  isCult: boolean;
  epitaph?: string;
}

export interface SimRunState {
  seed: string;
  world: WorldId;
  gender: Gender;
  age: number;
  realmYears: number;
  cultivationStartAge?: number;
  genre?: LifeGenre;
  innateSalt?: number;
  originSnapshot?: LifeOriginSnapshot;
  fateSource?: FateSourceCard | null;
  pendingChain?: string[]; // 待接续的剧情链事件队列（优先级高于普通年份队列且不受普通随机池过滤）
  temperament?: TemperamentMap;
  timelineMarks?: Record<string, number>;
  npcs?: NpcState[];
  endedByChoice?: boolean;
  settled?: boolean;
  keyHistory?: SimEventRecord[];
  lastInterlude?: string;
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

export type AchievementCategory = 'mortal' | 'hidden' | 'cross' | 'xiuxian' | 'saga';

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
