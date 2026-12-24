import type {
  Attributes,
  ActiveSimCard,
  AttributeKey,
  Gender,
  LifeGenre,
  NpcRole,
  SimAttributes,
  EventDef,
  EventOption,
  SimEventRecord,
  SimRunState,
  TalentDef,
  WorldId,
} from '../types';
import { createRng } from './rng';
import { TALENT_MAP } from '../data/talents';
import {
  applyTemperamentDelta,
  buildInterludeSummary,
  generateNpcs,
  genreForSeed,
  personalizeEventBody,
  personalizeOutcomeText,
  renderNpcTokens,
} from './narrative';

export const ANOMALY_BASE_CHANCE = 0.0016; // 0.16%/年，处于 README 0.1%–1% 区间，保证普通人生不被诡异感冲淡
export const MAX_ANOMALIES_PER_LIFE = 3;
export const ANOMALY_MIN_GAP_YEARS = 8;

const pools: Partial<Record<WorldId, EventDef[]>> = {};
const poolIndexById: Partial<Record<WorldId, Map<string, EventDef>>> = {};

export function registerEventPool(world: WorldId, events: EventDef[]) {
  pools[world] = events;
  poolIndexById[world] = new Map(events.map((ev) => [ev.id, ev]));
}

export function getEventPool(world: WorldId): EventDef[] {
  return pools[world] ?? [];
}

export function isCultivationRun(run: { world: WorldId; flags: string[] }): boolean {
  return run.world === 'xiuxian' || run.flags.includes('entered_cultivation');
}

export function genderForSeed(seed: string): Gender {
  const r = createRng(`${seed}:gender`)();
  return r < 0.005 ? 'intersex' : r < 0.5025 ? 'male' : 'female';
}

const XIU_SOFT_KEYS = new Set(['spiritRoot', 'comprehension', 'daoHeart', 'serendipity']);

export function getEventById(id: string, world?: WorldId, run?: SimRunState): EventDef | undefined {
  if (run && run.tempEvents.length > 0) {
    const inTemp = run.tempEvents.find((e) => e.id === id);
    if (inTemp) return inTemp;
  }
  if (world) return poolIndexById[world]?.get(id);
  for (const list of Object.values(poolIndexById)) {
    const found = list?.get(id);
    if (found) return found;
  }
  return undefined;
}

function nextRandom(run: SimRunState): number {
  const v = createRng(`${run.seed}:${run.world}:step:${run.rngStep}`)();
  run.rngStep += 1;
  return v;
}

function talentsOf(run: SimRunState): TalentDef[] {
  return run.talentIds.map((id) => TALENT_MAP[id]).filter(Boolean);
}

export function hasTalentTag(run: SimRunState, tag: string): boolean {
  return talentsOf(run).some((t) => t.effects.tags?.includes(tag));
}

function hasAnyTalentTag(run: SimRunState, tags?: string[]): boolean {
  if (!tags || tags.length === 0) return true;
  const owned = new Set(talentsOf(run).flatMap((t) => t.effects.tags ?? []));
  return tags.some((tag) => owned.has(tag));
}

export function getVisibleOptions(ev: EventDef, run: SimRunState): EventOption[] {
  if (!ev.options) return [];
  return ev.options.filter((opt) => {
    if (opt.talentTags && !hasAnyTalentTag(run, opt.talentTags)) return false;
    if (opt.conditions) {
      const c = opt.conditions;
      if (c.minAttrs) {
        for (const [k, v] of Object.entries(c.minAttrs)) {
          if ((run.attributes[k] ?? 0) < (v ?? 0)) return false;
        }
      }
      if (c.maxAttrs) {
        for (const [k, v] of Object.entries(c.maxAttrs)) {
          if ((run.attributes[k] ?? 0) > (v ?? 0)) return false;
        }
      }
      if (c.talents && !c.talents.some((id) => run.talentIds.includes(id))) return false;
      if (!matchConditionFlags(c, run)) return false;
    }
    return true;
  });
}

function isOnceEvent(ev: EventDef): boolean {
  return ev.once ?? ev.rarity !== 'common';
}

function matchConditionFlags(c: NonNullable<EventDef['conditions']>, run: SimRunState): boolean {
  if (c.flags && !c.flags.every((f) => run.flags.includes(f))) return false;
  if (c.notFlags && c.notFlags.some((f) => run.flags.includes(f))) return false;
  if (c.flagsAny && !c.flagsAny.some((f) => run.flags.includes(f))) return false;
  if (c.sinceFlags) {
    for (const [markKey, range] of Object.entries(c.sinceFlags)) {
      let markAge = run.timelineMarks?.[markKey];
      if (markAge === undefined) {
        // 旧存档兼容：缺少时间锚点但已有对应人生标记时给出保守推算
        if (markKey === 'first_child_age' && run.flags.includes('children')) markAge = Math.min(run.age, 30);
        else if (markKey === 'first_marriage_age' && run.flags.includes('married')) markAge = run.age - 5;
        else if (markKey === 'career_start_age' && run.flags.includes('career_started')) markAge = run.age - 5;
      }
      if (markAge === undefined) return false;
      const elapsed = run.age - markAge;
      if (range.min !== undefined && elapsed < range.min) return false;
      if (range.max !== undefined && elapsed > range.max) return false;
    }
  }
  return true;
}

export function isEventEligible(ev: EventDef, run: SimRunState, age: number, ignoreCooldown = false): boolean {
  const isTempEvent = run.tempEvents.length > 0 && run.tempEvents.some((t) => t.id === ev.id);
  if (ev.world !== run.world && !isTempEvent) return false;
  // 凡尘入道后切换为江湖仙途日常池：普通现代凡尘事件不再触发，异常伏笔事件不受影响
  if (
    run.world === 'mortal' &&
    run.flags.includes('entered_cultivation') &&
    !ev.anomalyTag &&
    !ev.id.startsWith('mx_') &&
    !isTempEvent
  ) {
    return false;
  }
  // 题材子池分流：标记了 genre 的事件只在对应人生题材触发；未标 genre 的通用凡尘事件所有题材共享
  if (run.world === 'mortal' && ev.genre && (run.genre ?? 'classic') !== ev.genre) return false;
  if (ev.npcRole) {
    if (!run.npcs?.some((n) => n.role === ev.npcRole)) return false;
    if (ev.npcRole === 'mentor' && !ev.tags?.includes('npc_first_meet') && !run.flags.includes('met_mentor')) return false;
  }
  if (age < ev.ageRange[0] || age > ev.ageRange[1]) return false;
  if (isOnceEvent(ev) && run.seenEventIds.includes(ev.id)) return false;
  if (ev.maxTimes !== undefined) {
    let cnt = 0;
    for (const id of run.seenEventIds) if (id === ev.id) cnt++;
    if (cnt >= ev.maxTimes) return false;
  }
  if (!ignoreCooldown && !isOnceEvent(ev) && run.lastSeenAge[ev.id] !== undefined && age - run.lastSeenAge[ev.id] < 4) {
    return false;
  }
  if (ev.flagsRequired && !ev.flagsRequired.every((f) => run.flags.includes(f))) return false;
  if (ev.flagsForbidden && ev.flagsForbidden.some((f) => run.flags.includes(f))) return false;

  const c = ev.conditions;
  if (c) {
    if (c.minAttrs) {
      for (const [k, v] of Object.entries(c.minAttrs)) {
        if ((run.attributes[k] ?? 0) < (v ?? 0)) return false;
      }
    }
    if (c.maxAttrs) {
      for (const [k, v] of Object.entries(c.maxAttrs)) {
        if ((run.attributes[k] ?? 0) > (v ?? 0)) return false;
      }
    }
    if (c.talents && !c.talents.some((id) => run.talentIds.includes(id))) return false;
    if (!matchConditionFlags(c, run)) return false;
  }
  if (run.world === 'xiuxian' && (run.realmYears ?? 0) < minRealmYearsForEvent(ev)) return false;
  if (
    run.world === 'mortal' &&
    run.flags.includes('entered_cultivation') &&
    (run.realmYears ?? 0) < minRealmYearsForMortalCultivator(ev)
  ) {
    return false;
  }
  return true;
}

const MIN_REALM_YEARS: Record<string, number> = {
  qi_perfect: 12,
  ready_core: 22,
  ready_nascent: 35,
  ready_soul: 55,
  ready_fusion: 80,
  ready_void: 110,
  ready_mahayana: 150,
};

// 凡尘入道者（entered_cultivation）境界节奏门槛：realmYears 在入道与每次晋入新境界时清零
// 先在本境修行满对应年数才会触发「圆满」事件（或引动仙劫），随后突破卡只会在持有圆满标记时进入候选
const MORTAL_REALM_MIN_YEARS: Record<string, number> = {
  mx_ready_qi: 6,
  mx_ready_foundation: 14,
  mx_ready_core: 28,
  mx_ready_nascent: 45,
  mx_ready_soul: 70,
  mx_ready_fusion: 110,
  mx_ready_void: 160,
  mx_ready_mahayana: 220,
  ready_ascension: 150,
  ascended: 16,
};

function minRealmYearsForMortalCultivator(ev: EventDef): number {
  let req = 0;
  for (const [flag, yrs] of Object.entries(MORTAL_REALM_MIN_YEARS)) {
    const produces =
      ev.flagsSet?.includes(flag) ||
      ev.options?.some((o) => o.flagsSet?.includes(flag) || o.outcomes?.some((b) => b.flagsSet?.includes(flag)));
    if (produces) req = Math.max(req, yrs);
  }
  return req;
}

function minRealmYearsForEvent(ev: EventDef): number {
  if (ev.flagsRequired?.includes('ready_ascension')) return 12;
  if (ev.flagsSet?.includes('ready_ascension')) return 180;
  let req = 0;
  for (const [flag, yrs] of Object.entries(MIN_REALM_YEARS)) {
    const produces =
      ev.flagsSet?.includes(flag) ||
      ev.options?.some((o) => o.flagsSet?.includes(flag) || o.outcomes?.some((b) => b.flagsSet?.includes(flag)));
    if (produces) req = Math.max(req, yrs);
  }
  return req;
}

// 日常琐碎抉择降权：v1.0.3 为 0.25（抉择 39.37→23.79），v1.2.0 调至 0.195 使未入道平均抉择约 15.91 次（较 v1.1 的 23.23 再降约 31.5%）；里程碑与异常不降权
const CHOICE_EVENT_WEIGHT_FACTOR = 0.195;

function computeEventWeight(ev: EventDef, run: SimRunState, preTalents?: TalentDef[]): number {
  let w = ev.weight;
  if (w <= 0) return 0;
  if (ev.options && ev.options.length > 0) {
    w *= CHOICE_EVENT_WEIGHT_FACTOR;
  }

  const attrs = run.attributes;
  const cult = isCultivationRun(run);
  const luck = cult ? (attrs.serendipity ?? 5) : (attrs.luck ?? 5);
  const tags = ev.tags ?? [];
  if (tags.includes('fortune') || tags.includes('curiosity')) {
    w *= 1 + Math.max(0, luck) * 0.03;
  }
  if (tags.includes('study')) {
    w *= 1 + (cult ? (attrs.comprehension ?? 5) : (attrs.intelligence ?? 5)) * 0.015;
  }
  if (tags.includes('inner_demon')) {
    const karma = attrs.karma ?? 0;
    w *= Math.min(4, 1 + Math.max(0, karma - 3) * 0.22);
  }

  for (const t of preTalents ?? talentsOf(run)) {
    const ew = t.effects.eventWeight;
    if (!ew) continue;
    for (const [key, mult] of Object.entries(ew)) {
      if (tags.includes(key) || ev.type === key) {
        w *= mult;
      }
    }
  }

  if (ev.weightByFlag) {
    for (const [flag, mult] of Object.entries(ev.weightByFlag)) {
      if (run.flags.includes(flag)) w *= mult;
    }
  }
  // 题材浓度：当前人生题材专属事件权重上浮，让此生题材色彩鲜明又与通用人生自然混排
  if (ev.genre && ev.genre === (run.genre ?? 'classic')) w *= 7.0;
  // 仙缘在各题材中的自然倾向：经典凡尘维持原仙缘率，年代市井偏人间烟火，江湖武侠以武道侠义为主、仙缘极稀
  if (tags.includes('cult_entry') && run.genre === 'wuxia') w *= 0.25;
  if (tags.includes('cult_entry') && run.genre === 'market') w *= 0.5;
  return w;
}

function pickWeighted(events: EventDef[], run: SimRunState): EventDef | null {
  const preTalents = talentsOf(run);
  const weighted: { ev: EventDef; w: number }[] = [];
  for (const ev of events) {
    const w = computeEventWeight(ev, run, preTalents);
    if (w > 0.001) weighted.push({ ev, w });
  }
  if (weighted.length === 0) return null;
  const total = weighted.reduce((s, x) => s + x.w, 0);
  let r = nextRandom(run) * total;
  for (const item of weighted) {
    r -= item.w;
    if (r <= 0) return item.ev;
  }
  return weighted[weighted.length - 1].ev;
}

const MORTAL_KEYS = new Set(['looks', 'intelligence', 'constitution', 'family', 'luck', 'insight']);

function applyAttributeDeltas(run: SimRunState, delta: Partial<Record<string, number>>): Record<string, number> {
  const applied: Record<string, number> = {};
  for (const [k, d] of Object.entries(delta)) {
    if (typeof d !== 'number' || d === 0) continue;
    const before = run.attributes[k] ?? 0;
    let actual = d;
    if (run.world === 'mortal' && MORTAL_KEYS.has(k) && d > 0) {
      // 软上限 8 后收益递减（小增幅失效，大增幅减半），10 为后天成长软顶
      if (before >= 10) actual = 0;
      else if (before >= 8) actual = d >= 2 ? 1 : 0;
      if (before + actual > 10) actual = 10 - before;
    } else if (isCultivationRun(run) && XIU_SOFT_KEYS.has(k) && d > 0) {
      // 修仙五维温和递减：30 以上涨幅减半，50 软顶，避免数千年修炼后数值溢出（业力另行在底部截断为非负）
      if (before >= 50) actual = 0;
      else if (before >= 30) actual = Math.max(1, Math.floor(d * 0.5));
      if (before + actual > 50) actual = 50 - before;
    }
    const after = Math.max(0, Math.round(before + actual));
    run.attributes[k] = after;
    const diff = after - before;
    if (diff !== 0) applied[k] = diff;
  }
  return applied;
}

function removeFlags(run: SimRunState, flags?: string[]) {
  if (!flags || flags.length === 0) return;
  const set = new Set(flags);
  run.flags = run.flags.filter((f) => !set.has(f));
}

function addFlags(run: SimRunState, flags?: string[]): string[] {
  if (!flags || flags.length === 0) return [];
  const added: string[] = [];
  for (const f of flags) {
    if (!run.flags.includes(f)) {
      run.flags.push(f);
      added.push(f);
    }
  }
  if (flags.includes('married')) {
    run.flags = run.flags.filter((f) => !['unmarried', 'in_relationship', 'divorced', 'widowed'].includes(f));
  }
  if (flags.includes('divorced')) {
    run.flags = run.flags.filter((f) => f !== 'married' && f !== 'in_relationship');
  }
  // 父母丧亡后同步移除「长辈渐老」候选标记，杜绝办完葬礼又触发父母病危/衰老
  if (flags.includes('parent_loss')) {
    run.flags = run.flags.filter((f) => f !== 'parent_loss_candidate');
  }
  return added;
}

interface DeathContext {
  baseChance: number;
  deathType: NonNullable<EventDef['deathType']>;
  ev: EventDef;
}

function computeEffectiveDeathChance(ctx: DeathContext, run: SimRunState): number {
  if (ctx.baseChance <= 0) return 0;
  if (ctx.baseChance >= 0.999) return 1;

  const cult = isCultivationRun(run);
  const con = cult ? (run.attributes.daoHeart ?? 5) : (run.attributes.constitution ?? 5);
  const luck = cult ? (run.attributes.serendipity ?? 5) : (run.attributes.luck ?? 5);

  let p = ctx.baseChance;
  if (ctx.deathType === 'tribulation') {
    const daoFactor = Math.min(2.4, Math.max(0.3, 1 + (5 - con) * 0.06));
    const karmaFactor = Math.min(3.2, Math.max(0.5, 1 + Math.max(0, (run.attributes.karma ?? 0) - 3) * 0.09));
    return Math.min(0.95, Math.max(0, ctx.baseChance * daoFactor * karmaFactor));
  }
  if (ctx.deathType !== 'anomaly') {
    const conFactor = Math.min(2.6, Math.max(0.35, 1 + (4 - con) * 0.07));
    p *= conFactor;
  } else {
    p *= Math.min(1.2, Math.max(0.85, 1 + (3 - con) * 0.02));
  }

  if (ctx.deathType === 'accident' || ctx.deathType === 'calamity') {
    const luckFactor = Math.min(1.4, Math.max(0.6, 1 + (3 - luck) * 0.04));
    p *= luckFactor;
  }

  if (ctx.deathType === 'illness') {
    let resistBonus = 0;
    for (const t of talentsOf(run)) {
      const m = t.effects.eventWeight?.illness_resist;
      if (m && m > 1) resistBonus += m - 1;
    }
    p *= 1 - Math.min(0.5, resistBonus * 0.5);
  }

  if (ctx.deathType === 'accident' && hasTalentTag(run, 'iron_body')) {
    p *= 0.5;
  }
  if (ctx.deathType === 'natural') {
    if (hasTalentTag(run, 'longevity')) p *= 0.5;
    p *= Math.min(2.2, Math.max(0.35, 1 + (4 - con) * 0.08));
  }

  return Math.min(0.92, Math.max(0, p));
}

function tryDeathWaiver(run: SimRunState): string | null {
  for (const t of talentsOf(run)) {
    if (t.effects.tags?.includes('death_waiver')) {
      const flag = `waiver_used_${t.id}`;
      if (!run.flags.includes(flag)) {
        run.flags.push(flag);
        return `千钧一发之际，命格中的「${t.name}」骤然亮起微光，硬生生替你挡下了这场死劫。`;
      }
    }
  }
  if (hasTalentTag(run, 'soul_echo') && !run.flags.includes('soul_echo_used')) {
    if (nextRandom(run) < 0.28) {
      run.flags.push('soul_echo_used');
      return '……耳畔忽然传来一声极遥远的呼唤，你仿佛从另一个世界被借了回来。';
    }
  }
  return null;
}

function defaultDeathText(deathType: string, age: number): string {
  switch (deathType) {
    case 'illness':
      return `病痛终究没能熬过去。${age} 岁这年，你在亲友的注视或病房的寂静里闭上了眼睛。`;
    case 'accident':
      return `意外来得毫无预兆。${age} 岁的你没能从那场灾祸里走出来。`;
    case 'tribulation':
      return `天雷与心魔齐至，你的道基在轰鸣中寸寸崩塌。长生路上，你又化作了一抔黄土。`;
    case 'natural':
      return age >= 90
        ? `你在一个阳光温和的午后安然睡去，再没醒来。${age} 岁，这一生平顺落笔。`
        : `岁月走到了尽头，你在 ${age} 岁这年安静阖眼，化作尘世一缕轻烟。`;
    default:
      return `命运的弦在 ${age} 岁这年骤然绷断，世间再无你的足迹。`;
  }
}

function optDeathType(ev: EventDef): NonNullable<EventDef['deathType']> {
  return ev.deathType ?? (ev.type === '健康' ? 'illness' : ev.type === '意外' ? 'accident' : 'calamity');
}

function isKeyEvent(ev: EventDef, died: boolean, outcomeText: string): boolean {
  if (died || ev.keyEvent || ev.anomalyTag) return true;
  if (ev.rarity !== 'common') return true;
  return outcomeText.length > 0 && (ev.tags ?? []).includes('key');
}

// 凡尘入道时先按凡尘禀赋映射出完整修仙五维，再叠加入门事件的属性增减，避免事件自带 spiritRoot 导致初始化被跳过
function initCultivationBase(run: SimRunState, startAge: number): boolean {
  const a = run.attributes;
  const insight = a.insight ?? a.intelligence ?? 5;
  const con = a.constitution ?? 5;
  const luck = a.luck ?? 5;
  const genius = nextRandom(run) < 0.06;
  const darkSeed = run.flags.includes('dark_sect') || run.flags.includes('karma_seed_dark');
  run.attributes = {
    ...run.attributes,
    spiritRoot: Math.max(2, Math.min(10, Math.round(2 + insight * 0.6 + con * 0.15) + (genius ? 2 : 0))),
    comprehension: Math.max(2, Math.min(12, Math.round(2 + insight * 0.65))),
    daoHeart: Math.max(2, Math.min(10, Math.round(3 + con * 0.4))),
    serendipity: Math.max(2, Math.min(10, Math.round(2 + luck * 0.5))),
    karma: darkSeed ? 6 : 2,
  };
  run.realmYears = 0;
  run.cultivationStartAge = startAge;
  return genius;
}

function resolveCard(run: SimRunState, card: ActiveSimCard, optionIdx?: number): SimEventRecord {
  const ev = card.event;
  let outcomeText = ev.outcomeText ?? '';
  let effects: Partial<Record<string, number>> = ev.effects ?? {};
  let flagsSet = ev.flagsSet ?? [];
  let flagsRemove = ev.flagsRemove ?? [];
  let baseDeathChance = ev.deathChance ?? 0;
  let chosenDeathType = ev.deathType;
  let deathTextCustom = ev.deathText;
  let chosenOptionLabel: string | undefined;
  let branchTone: string | undefined;
  const temperDelta: Record<string, number> = {};
  let npcBondDelta = 0;
  let npcRoleDelta: NpcRole | undefined;
  const addTemper = (src?: Record<string, number>) => {
    for (const [k, v] of Object.entries(src ?? {})) {
      if (typeof v === 'number') temperDelta[k] = (temperDelta[k] ?? 0) + v;
    }
  };

  if (optionIdx !== undefined && ev.options && ev.options.length > 0) {
    const visible = getVisibleOptions(ev, run);
    const opt = visible[optionIdx] ?? visible[0];
    if (opt) {
      chosenOptionLabel = renderNpcTokens(opt.label, run);
      flagsSet = [...flagsSet, ...(opt.flagsSet ?? [])];
      flagsRemove = [...flagsRemove, ...(opt.flagsRemove ?? [])];
      addTemper(opt.temperament);
      if (opt.npcBond) npcBondDelta += opt.npcBond;
      if (opt.npcRole) npcRoleDelta = opt.npcRole;
      if (opt.deathText) deathTextCustom = opt.deathText;
      if (opt.deathType) chosenDeathType = opt.deathType;
      if (opt.outcomes && opt.outcomes.length > 0) {
        const luck = isCultivationRun(run) ? (run.attributes.serendipity ?? 5) : (run.attributes.luck ?? 5);
        const weighted = opt.outcomes.map((o) => {
          let w = o.weight;
          if (o.tone === 'good') w *= 1 + Math.min(0.4, Math.max(0, luck) * 0.03);
          if (o.tone === 'bad') w *= 1 - Math.min(0.2, Math.max(0, luck) * 0.012);
          return { o, w };
        });
        const total = weighted.reduce((s, x) => s + Math.max(0, x.w), 0);
        let r = nextRandom(run) * total;
        let branch = weighted[weighted.length - 1].o;
        for (const item of weighted) {
          r -= Math.max(0, item.w);
          if (r <= 0) {
            branch = item.o;
            break;
          }
        }
        outcomeText = branch.text;
        effects = branch.effects ?? opt.effects ?? {};
        flagsSet = [...flagsSet, ...(branch.flagsSet ?? [])];
        flagsRemove = [...flagsRemove, ...(branch.flagsRemove ?? [])];
        // v1.2.0 修复：outcomes 分支绝不继承外层选项 deathChance，防止「手术成功分支」被外层 8% 死亡率砸中
        baseDeathChance = branch.deathChance ?? 0;
        branchTone = branch.tone;
        addTemper(branch.temperament);
        if (branch.npcBond) npcBondDelta += branch.npcBond;
        if (branch.npcRole) npcRoleDelta = branch.npcRole;
        if (branch.deathType) chosenDeathType = branch.deathType;
        if (branch.deathText) deathTextCustom = branch.deathText;
      } else {
        outcomeText = opt.outcomeText ?? '';
        effects = opt.effects ?? {};
        baseDeathChance = opt.deathChance ?? ev.deathChance ?? 0;
      }
    }
  }

  const enteringNow = flagsSet.includes('entered_cultivation') && !run.flags.includes('entered_cultivation');
  const geniusOnEntry = enteringNow ? initCultivationBase(run, card.age) : false;

  const hadAscended = run.flags.includes('ascended');
  removeFlags(run, flagsRemove);
  const appliedEffects = applyAttributeDeltas(run, effects);
  const addedFlags = addFlags(run, flagsSet);
  applyTemperamentDelta(run, temperDelta);

  if (npcBondDelta !== 0 || npcRoleDelta) {
    const targetRole = npcRoleDelta ?? ev.npcRole;
    if (targetRole && run.npcs) {
      run.npcs = run.npcs.map((n) =>
        n.role === targetRole ? { ...n, bond: Math.max(-30, Math.min(30, n.bond + npcBondDelta)) } : n,
      );
    }
  }

  run.timelineMarks = { ...(run.timelineMarks ?? {}) };
  if (addedFlags.includes('children') && run.timelineMarks.first_child_age === undefined) {
    run.timelineMarks.first_child_age = card.age;
  }
  if (addedFlags.includes('married') && run.timelineMarks.first_marriage_age === undefined) {
    run.timelineMarks.first_marriage_age = card.age;
  }
  if (addedFlags.includes('career_started') && run.timelineMarks.career_start_age === undefined) {
    run.timelineMarks.career_start_age = card.age;
  }

  if (geniusOnEntry) addedFlags.push(...addFlags(run, ['cultivation_genius']));
  if (addedFlags.some((f) => f.startsWith('realm_') && f !== 'realm_mortal')) {
    run.realmYears = 0;
  }
  const effectiveDeathType: NonNullable<EventDef['deathType']> = chosenDeathType ?? optDeathType(ev);
  const justAscended = !hadAscended && run.flags.includes('ascended');
  if (isOnceEvent(ev) || ev.maxTimes !== undefined) run.seenEventIds.push(ev.id);
  if (!isOnceEvent(ev)) run.lastSeenAge[ev.id] = card.age;

  const effectiveDeath = justAscended
    ? 0
    : computeEffectiveDeathChance({ baseChance: baseDeathChance, deathType: effectiveDeathType, ev }, run);

  let died = false;
  let deathText: string | undefined;
  let waiverText: string | undefined;

  if (effectiveDeath > 0 && nextRandom(run) < effectiveDeath) {
    const waiver = tryDeathWaiver(run);
    if (waiver) {
      waiverText = renderNpcTokens(waiver, run);
    } else {
      died = true;
      deathText = renderNpcTokens(deathTextCustom ?? defaultDeathText(effectiveDeathType, card.age), run);
      run.alive = false;
      run.deathText = deathText;
      run.deathType = ev.anomalyTag ? 'anomaly' : effectiveDeathType;
      if (ev.anomalyTag) {
        addedFlags.push(...addFlags(run, ['fate_unmoored']));
      }
    }
  }

  // 重大手术/大病救治成功（或护命豁免）当年不再追加其他无关致死事件，避免「上午手术成功、下午横祸暴毙」
  const RECOVERY_SAFE_EVENTS = new Set([
    'm_m_major_surgery',
    'm_e_heart_bypass',
    'm_crisis_chain_2',
    'm_crisis_chain_3',
    'm_crisis_first_acute',
  ]);
  if ((!died || Boolean(waiverText)) && RECOVERY_SAFE_EVENTS.has(ev.id)) {
    run.yearQueue = [];
  }

  outcomeText = personalizeOutcomeText(outcomeText, ev, run, branchTone !== 'bad' && !died);

  let fullText = card.event.text;
  if (run.talentIds.includes('t_deja_vu') && !ev.anomalyTag && effectiveDeath === 0) {
    if (createRng(`${run.seed}:dv:${card.age}:${ev.id}`)() < 0.06) {
      fullText += '\n（某个瞬间，你觉得这句话仿佛在哪儿听过。）';
      if (!run.flags.includes('saw_deja_vu')) run.flags.push('saw_deja_vu');
    }
  }

  const record: SimEventRecord = {
    order: run.totalEvents++,
    eventId: ev.id,
    age: card.age,
    title: renderNpcTokens(ev.title, run),
    type: ev.type,
    rarity: ev.rarity,
    text: renderNpcTokens(fullText, run),
    chosenOption: chosenOptionLabel,
    outcomeText,
    effects: appliedEffects,
    flagsAdded: addedFlags,
    anomalyTag: ev.anomalyTag ?? null,
    died,
    ascended: justAscended || undefined,
    deathText,
    waiverText,
    key: isKeyEvent(ev, died, outcomeText),
  };

  if (justAscended) {
    run.alive = false;
    run.deathType = 'ascension';
    run.deathText = null;
  }

  if (ev.anomalyTag) {
    run.anomalies.push(ev.id);
    if (!run.anomalyTags.includes(ev.anomalyTag)) run.anomalyTags.push(ev.anomalyTag);
    run.lastAnomalyAge = card.age;
  }

  return record;
}

function drawAnomalyEvent(run: SimRunState, age: number): EventDef | null {
  if (run.anomalies.length >= MAX_ANOMALIES_PER_LIFE) return null;
  if (run.lastAnomalyAge >= 0 && age - run.lastAnomalyAge < ANOMALY_MIN_GAP_YEARS) return null;

  let mult = 1;
  for (const t of talentsOf(run)) {
    if (t.effects.tags?.includes('relic_pick')) mult += 0.5;
    const w = t.effects.eventWeight?.anomaly_hint;
    if (w) mult += w - 1;
  }
  const chance = Math.min(0.01, ANOMALY_BASE_CHANCE * mult);
  if (nextRandom(run) > chance) return null;

  const pool = getEventPool(run.world);
  const candidates = pool.filter((ev) => ev.anomalyTag && isEventEligible(ev, run, age));
  return pickWeighted(candidates, run);
}

export const XIUXIAN_REALM_META: { key: string; label: string; lifespan: number }[] = [
  { key: 'realm_mortal', label: '凡人', lifespan: 80 },
  { key: 'realm_qi', label: '炼气', lifespan: 125 },
  { key: 'realm_foundation', label: '筑基', lifespan: 260 },
  { key: 'realm_core', label: '金丹', lifespan: 560 },
  { key: 'realm_nascent', label: '元婴', lifespan: 1200 },
  { key: 'realm_soul', label: '化神', lifespan: 2200 },
  { key: 'realm_fusion', label: '炼虚', lifespan: 3600 },
  { key: 'realm_void', label: '合体', lifespan: 5500 },
  { key: 'realm_mahayana', label: '大乘', lifespan: 8200 },
  { key: 'realm_tribulation', label: '渡劫', lifespan: 9500 },
];

export function getCurrentXiuxianLifespan(run: SimRunState): { label: string; limit: number } {
  let best = XIUXIAN_REALM_META[0];
  for (const m of XIUXIAN_REALM_META) {
    if (run.flags.includes(m.key)) best = m;
  }
  const gifts = ['lifespan_gift_1', 'lifespan_gift_2', 'lifespan_gift_3'].filter((f) => run.flags.includes(f)).length;
  return { label: best.label, limit: best.lifespan + gifts * 50 };
}

function xiuxianLifespanEvent(run: SimRunState, age: number): EventDef | null {
  if (run.flags.includes('ascended')) return null;
  const { limit } = getCurrentXiuxianLifespan(run);
  const margin = Math.max(4, Math.round(limit * 0.012));
  if (age < limit - margin) return null;

  const giftIdx = !run.flags.includes('lifespan_gift_1')
    ? 1
    : !run.flags.includes('lifespan_gift_2')
      ? 2
      : !run.flags.includes('lifespan_gift_3')
        ? 3
        : 0;

  const options: NonNullable<EventDef['options']> = [];
  if (giftIdx > 0) {
    options.push({
      label: `燃尽最后寿元，再向天借五十载（第 ${giftIdx} 次逆天续命）`,
      outcomes: [
        {
          weight: 45,
          tone: 'good',
          text: '你以燃烧神魂本源为代价换来一线生机！丹田内近乎枯竭的灵力重新沸腾，硬生生为你向天道多借来了五十载寿元！',
          effects: { daoHeart: 3, spiritRoot: 2 },
          flagsSet: [`lifespan_gift_${giftIdx}`],
          deathChance: 0,
        },
        {
          weight: 55,
          tone: 'bad',
          text: '最后一缕生机在冲击关隘时彻底燃尽……',
          deathChance: 1,
          deathText: '寿元彻底燃尽。你在冲击天道的最后一步力竭倒下，化作一缕青烟消散在蒲团上方，只余一枚尚有余温的玉简。',
        },
      ],
      deathChance: 0.6,
    });
  }
  options.push({
    label: '无悲无喜，安然坐化于天地之间',
    deathChance: 1,
    outcomeText: '你盘膝端正，将这一生修道的心得与恩怨尽数放下，气息如晨雾般温柔散去。',
    deathText: '你在寿元尽头安然坐化，肉身化作漫天流萤散入云海。没有痛苦，也没有遗憾——长生一梦，你认真走过。',
    flagsSet: ['passed_peacefully'],
  });

  return {
    id: `xiuxian_lifespan_end_${age}`,
    world: run.world,
    title: '寿元大限，天年将至',
    type: '修仙',
    rarity: 'legendary',
    ageRange: [age, age],
    weight: 1,
    keyEvent: true,
    text: `你感应到体内生机正在不可逆转地流失——当前寿元上限已至尽头。洞府外的灵泉还在流淌，而你这具躯壳的灯火只剩下最后一点微光。摆在你面前的只有两条路：拼尽最后一口气再搏一次长生，或者放下万缘，安然坐化。`,
    options,
    deathChance: 0.7,
    deathType: 'natural',
    deathText: '寿元耗尽，你在山巅云海间安然坐化，肉身化作点点灵光消散于风里，只留下一缕清香经久不散。',
  };
}

function infantMortalityCheck(run: SimRunState, age: number): EventDef | null {
  const con = run.attributes.constitution ?? 5;
  const stillbirth = hasTalentTag(run, 'stillbirth');
  const longevity = hasTalentTag(run, 'longevity');
  let p: number;
  if (age === 0) {
    p = stillbirth ? 0.88 : Math.max(0.003, 0.006 + (5 - con) * 0.001);
  } else if (age === 1) {
    p = Math.max(0.001, 0.0032 + (5 - con) * 0.0005);
  } else if (age === 2) {
    p = Math.max(0.0008, 0.002 + (5 - con) * 0.0003);
  } else {
    p = Math.max(0.0005, 0.0012 + (5 - con) * 0.0002);
  }
  if (longevity && !stillbirth) p *= 0.4;
  if (nextRandom(run) >= p) return null;

  let title = '朝露易晞';
  let text = '你才来到人间不久，身子骨像初春刚冒尖的嫩芽。一场来势汹汹的弱症突然缠上来，你的小脸憋得青紫，哭声微弱得几乎听不见。';
  let deathText = '襁褓中的啼哭在黎明前停住了。你像一滴朝露，还未来得及映见人间天光便消散在了风里。';
  let deathType: EventDef['deathType'] = 'illness';

  if (age >= 3) {
    const variant = Math.floor(nextRandom(run) * 3);
    if (variant === 0) {
      title = '戏溪无归';
      text = '午后趁大人不在，你跟着村里的顽童溜到溪边摸螺蛳。青石板上长满青苔，你脚下一滑，整个人栽进了深水里。';
      deathText = '等大人顺着哭喊声跑到溪边，水面只剩一圈圈散开的涟漪。那年溪水看着不深，却把你的童声永远留在了水下。';
      deathType = 'accident';
    } else if (variant === 1) {
      title = '檐下塌木';
      text = '你在院角玩捉迷藏，钻进堆了多年的旧柴垛。连日阴雨泡松了横木，头顶一声闷响，狭小的天地骤然塌了下来。';
      deathText = '邻人扒开湿沉的柴木时，你的手心里还攥着半截当宝贝玩的竹哨。家里满院的欢笑在这一天全白了。';
      deathType = 'accident';
    } else {
      title = '急症抽风';
      text = '午后不过贪凉多吃了两块冷瓜果，傍晚便发起急热，继而四肢抽搐、牙关紧咬，郎中被差人冒雨去请，却怎么也赶不及了。';
      deathText = '你小小的手在大人掌心里一点点凉下去。窗外的雨敲了一夜瓦檐，像谁压低了的哭声。';
      deathType = 'illness';
    }
  } else if (age >= 1) {
    title = '惊风夜急';
    text = '入夜后你忽然啼哭不止，继而高热惊风、浑身抽搐，额头烫得灼手。父母抱着你一路小跑往医馆赶，夜色深得不见尽头。';
    deathText = '医馆的灯笼刚在前头亮起，怀里的哭声却已经停了。那年你刚学会扶着桌角走路，蹒跚的几步成了留在人间的全部足迹。';
  }

  return {
    id: `infant_fate_${age}`,
    world: 'mortal',
    title,
    type: deathType === 'illness' ? '健康' : '意外',
    rarity: 'rare',
    ageRange: [age, age],
    weight: 1,
    text,
    deathChance: 1,
    deathType,
    deathText,
    keyEvent: true,
  };
}

function naturalDeathCheck(run: SimRunState, age: number): EventDef | null {
  if (isCultivationRun(run)) {
    return xiuxianLifespanEvent(run, age);
  }
  if (run.world !== 'mortal') return null;
  if (age < 68) {
    return age <= 5 ? infantMortalityCheck(run, age) : null;
  }
  const con = run.attributes.constitution;
  const longevity = hasTalentTag(run, 'longevity');
  const effAge = longevity ? age - 8 : age;
  const baseCurve = effAge < 68 ? 0 : 0.042 * Math.exp((effAge - 75) * 0.12);
  const conFactor = Math.min(2.0, Math.max(0.6, 1 + (5 - Math.min(con, 10)) * 0.06));
  const adjusted = baseCurve * conFactor * (longevity ? 0.65 : 1);
  if (nextRandom(run) >= Math.min(0.92, adjusted)) return null;

  return {
    id: 'natural_end_lamp',
    world: 'mortal',
    title: age >= 90 ? '寿终正寝' : '油尽灯枯',
    type: '健康',
    rarity: 'common',
    ageRange: [age, age],
    weight: 1,
    text:
      age >= 85
        ? '你坐在窗边的旧藤椅里，看夕阳把院子染成暖金色。一生的悲欢离合像潮水一样退远，只剩下前所未有的安宁。'
        : '近来身体一日比一日沉了。你靠在枕上听着窗外的风声，心里那些放不下的名字，渐渐都变得温柔。',
    deathChance: 1,
    deathType: 'natural',
    deathText:
      age >= 90
        ? `你在 ${age} 岁这年的一个黄昏安然离去。儿孙与旧友后来提起你，都说这辈子没白活。`
        : `你在 ${age} 岁这年停止了呼吸。尘世的故事翻到了最后一页，唯有未尽的因果悄悄飘散。`,
    keyEvent: true,
  };
}

function buildYearQueue(run: SimRunState, age: number): string[] {
  const pool = getEventPool(run.world);
  const queue: string[] = [];
  const excludedThisYear: string[] = [];

  const naturalEvent = naturalDeathCheck(run, age);
  if (naturalEvent) {
    const id = `${naturalEvent.id}_${age}`;
    run.tempEvents.push({ ...naturalEvent, id });
    return [id];
  }

  const countRoll = nextRandom(run);
  let count = 1;
  if (age === 0) {
    count = 1;
  } else if (countRoll < 0.34) count = 2;
  else if (countRoll > 0.985) count = 3;
  if (isCultivationRun(run)) count = countRoll < 0.22 ? 2 : 1;

  // 16 岁仙缘界限：宝盒「仙缘感应」加持者 16 岁必逢一次仙缘抉择（入不入道自定）；普通凡人按属性概率触发仙缘
  if (run.world === 'mortal' && age === 16 && !run.flags.includes('entered_cultivation')) {
    if (run.flags.includes('box_immortal_blessing')) {
      const boxEv = getEventById('mx_entry_box_resonance', run.world, run);
      if (boxEv && isEventEligible(boxEv, run, age)) {
        queue.push(boxEv.id);
        excludedThisYear.push(boxEv.id);
      }
    } else {
      const a = run.attributes;
      const p16 = Math.min(
        0.1,
        0.008 + Math.max(0, (a.insight ?? 5) - 4) * 0.006 + Math.max(0, (a.constitution ?? 5) - 4) * 0.003 + Math.max(0, (a.luck ?? 5) - 4) * 0.002,
      );
      if (nextRandom(run) < p16) {
        const gatePool = pool.filter(
          (ev) => ev.tags?.includes('cult_entry') && ev.id !== 'mx_entry_box_resonance' && isEventEligible(ev, run, age),
        );
        const pickedGate = pickWeighted(gatePool, run);
        if (pickedGate) {
          queue.push(pickedGate.id);
          excludedThisYear.push(pickedGate.id);
        }
      }
    }
  }

  // 人生必经里程碑保底注入（weight >= 90 且 once / 飞升大劫 / 凡尘突破契机 在首个符合条件年份必触发）
  const mandatory = pool
    .filter(
      (ev) =>
        !ev.anomalyTag &&
        (ev.weight ?? 0) >= 90 &&
        (isOnceEvent(ev) || ev.flagsRequired?.includes('ready_ascension') || ev.tags?.includes('cult_breakthrough')) &&
        isEventEligible(ev, run, age),
    )
    .sort((a, b) => b.weight - a.weight);
  if (mandatory.length > 0) {
    queue.push(mandatory[0].id);
    excludedThisYear.push(mandatory[0].id);
  }

  const anomaly = drawAnomalyEvent(run, age);
  if (anomaly) {
    queue.push(anomaly.id);
    excludedThisYear.push(anomaly.id);
  }

  while (queue.length < count) {
    let candidates = pool.filter(
      (ev) => !ev.anomalyTag && isEventEligible(ev, run, age) && !excludedThisYear.includes(ev.id),
    );
    if (candidates.length === 0) {
      // 极端情况下仅放宽非一次性事件的 4 年冷却，仍严格保留 maxTimes、条件、境界年数与世界池限制
      candidates = pool.filter(
        (ev) => !ev.anomalyTag && !isOnceEvent(ev) && isEventEligible(ev, run, age, true) && !excludedThisYear.includes(ev.id),
      );
    }
    const picked = pickWeighted(candidates, run);
    if (!picked) break;
    queue.push(picked.id);
    excludedThisYear.push(picked.id);
  }

  return queue;
}

function pushHistory(run: SimRunState, rec: SimEventRecord) {
  run.history.push(rec);
  if (run.history.length > 500) run.history.splice(0, run.history.length - 500);
  if (rec.key || rec.flagsAdded.some((f) => f === 'entered_cultivation' || f === 'ascended')) {
    const kh = run.keyHistory ?? (run.keyHistory = []);
    kh.push(rec);
    if (kh.length > 400) kh.splice(0, kh.length - 400);
  }
}

function makeActiveCard(run: SimRunState, ev: EventDef): ActiveSimCard {
  let source = ev;
  // 无选项多情境变体：一生可重复触发但换段原创文案；8 年内刚触发过优先顺延到下一段防连续复读
  if (!ev.options?.length && ev.altTexts && ev.altTexts.length > 0 && !ev.anomalyTag) {
    const texts = [ev.text, ...ev.altTexts];
    const outs = [ev.outcomeText ?? '', ...(ev.altOutcomes ?? [])];
    const r = createRng(`${run.seed}:variant:${ev.id}:${run.age}:${run.realmYears ?? 0}`)();
    let idx = Math.floor(r * texts.length) % texts.length;
    const lastAge = run.lastSeenAge[ev.id];
    if (lastAge !== undefined && run.age - lastAge < 8) idx = (idx + 1) % texts.length;
    source = { ...ev, text: texts[idx], outcomeText: outs[idx] || ev.outcomeText };
  }
  const bodyText = personalizeEventBody(source, run);
  const titleText = renderNpcTokens(source.title, run);
  // 始终浅拷贝新对象并渲染标题与所有选项标签中的占位符，绝不把未替换的英文 token 或 JSON 原引用直接暴露给 UI/历史
  const cardEvent: EventDef = {
    ...source,
    title: titleText,
    text: bodyText,
    options: source.options
      ? source.options.map((o) => ({ ...o, label: renderNpcTokens(o.label, run) }))
      : source.options,
  };
  const card: ActiveSimCard = { event: cardEvent, age: run.age };
  const hasChoices = ev.options && ev.options.length > 0;
  if (!hasChoices) {
    const rec = resolveCard(run, card);
    card.record = rec;
    pushHistory(run, rec);
  }
  return card;
}

export interface CreateSimConfig {
  seed: string;
  world: WorldId;
  talentIds: string[];
  startAttributes: SimAttributes;
  bonus?: Attributes;
  startAge?: number;
  extraFlags?: string[];
  genre?: LifeGenre;
  innateSalt?: number;
  fateSource?: SimRunState['fateSource'];
}

export function createSimRun(config: CreateSimConfig): SimRunState {
  const startAge = config.startAge ?? 0;
  const gender = genderForSeed(config.seed);
  const genre: LifeGenre = config.genre ?? (config.world === 'mortal' ? genreForSeed(config.seed) : 'classic');
  const run: SimRunState = {
    seed: config.seed,
    world: config.world,
    gender,
    genre,
    innateSalt: config.innateSalt ?? 0,
    originSnapshot: {
      seed: config.seed,
      world: config.world,
      talentIds: [...config.talentIds],
      startAttributes: { ...config.startAttributes },
      bonus: config.bonus ? { ...config.bonus } : undefined,
      startAge,
      extraFlags: [...(config.extraFlags ?? [])],
      innateSalt: config.innateSalt ?? 0,
      genre,
    },
    fateSource: config.fateSource ?? null,
    settled: false,
    temperament: {},
    timelineMarks: {},
    npcs: config.world === 'mortal' ? generateNpcs(config.seed) : undefined,
    keyHistory: [],
    age: startAge,
    realmYears: 0,
    attributes: { ...config.startAttributes },
    talentIds: [...config.talentIds],
    flags: [
      ...(config.extraFlags ?? []),
      ...config.talentIds.filter((id) => TALENT_MAP[id]?.crossWorldKey).map((id) => `talent_${id}`),
    ],
    seenEventIds: [],
    totalEvents: 0,
    lastSeenAge: {},
    history: [],
    tempEvents: [],
    yearQueue: [],
    activeCard: null,
    alive: true,
    deathText: null,
    deathType: null,
    anomalies: [],
    anomalyTags: [],
    lastAnomalyAge: -100,
    achievements: [],
    rngStep: 0,
  };

  if (run.world === 'mortal' && run.flags.includes('entered_cultivation')) {
    initCultivationBase(run, startAge);
  }

  run.yearQueue = buildYearQueue(run, run.age);
  while (run.yearQueue.length > 0 && !run.activeCard) {
    const nextId = run.yearQueue.shift()!;
    const ev = getEventById(nextId, run.world, run);
    if (ev) run.activeCard = makeActiveCard(run, ev);
  }
  if (run.activeCard?.record && run.age === 0 && run.talentIds.includes('t_lost_memory')) {
    run.activeCard.record = {
      ...run.activeCard.record,
      text:
        run.activeCard.record.text +
        '\n只是刚要啼哭时，你脑海里莫名闪过一个不属于这里的画面：一口古井，井沿上落满了你从未见过的蓝色雪花。',
    };
    if (!run.flags.includes('lost_memory_dream')) run.flags.push('lost_memory_dream');
  }
  return run;
}

function cloneRunDraft(run: SimRunState): SimRunState {
  return {
    ...run,
    attributes: { ...run.attributes },
    talentIds: [...run.talentIds],
    flags: [...run.flags],
    seenEventIds: [...run.seenEventIds],
    lastSeenAge: { ...run.lastSeenAge },
    history: [...run.history],
    tempEvents: [...run.tempEvents],
    yearQueue: [...run.yearQueue],
    activeCard: run.activeCard ? { ...run.activeCard } : null,
    anomalies: [...run.anomalies],
    anomalyTags: [...run.anomalyTags],
    achievements: [...run.achievements],
    temperament: { ...(run.temperament ?? {}) },
    timelineMarks: { ...(run.timelineMarks ?? {}) },
    npcs: run.npcs?.map((n) => ({ ...n })),
    keyHistory: run.keyHistory ? [...run.keyHistory] : undefined,
    originSnapshot: run.originSnapshot
      ? {
          ...run.originSnapshot,
          talentIds: [...run.originSnapshot.talentIds],
          startAttributes: { ...run.originSnapshot.startAttributes },
          bonus: run.originSnapshot.bonus ? { ...run.originSnapshot.bonus } : undefined,
          extraFlags: [...(run.originSnapshot.extraFlags ?? [])],
        }
      : undefined,
    fateSource: run.fateSource ? { ...run.fateSource } : null,
  };
}

export function resolveActiveChoice(runIn: SimRunState, optionIndex: number): SimRunState {
  const run = cloneRunDraft(runIn);
  if (!run.activeCard || run.activeCard.record || !run.alive) return run;
  const rec = resolveCard(run, run.activeCard, optionIndex);
  run.activeCard.record = rec;
  pushHistory(run, rec);
  return run;
}

export function continueSim(runIn: SimRunState): SimRunState {
  const run = cloneRunDraft(runIn);
  if (!run.alive) return run;

  if (run.activeCard && !run.activeCard.record) {
    const opts = getVisibleOptions(run.activeCard.event, run);
    if (opts.length > 0) return run; // 必须先做选择
    const rec = resolveCard(run, run.activeCard, undefined);
    run.activeCard.record = rec;
    pushHistory(run, rec);
  }

  while (run.yearQueue.length > 0) {
    const nextId = run.yearQueue.shift()!;
    const ev = getEventById(nextId, run.world, run);
    if (ev && isEventEligible(ev, run, run.age)) {
      run.activeCard = makeActiveCard(run, ev);
      return run;
    }
  }

  run.age += 1;
  run.realmYears = (run.realmYears ?? 0) + 1;
  if (run.world === 'mortal' && !run.flags.includes('entered_cultivation')) {
    if (run.age === 55 && !run.flags.includes('married')) addFlags(run, ['unmarried']);
    // 自然衰老：48/58 岁颜值回落，60 岁后体质随年岁渐衰（不老泉心减半）
    if (run.age === 48 || run.age === 58) applyAttributeDeltas(run, { looks: -1 });
    if (run.age === 58) applyAttributeDeltas(run, { constitution: -1 });
    if (run.age >= 60 && run.age % 3 === 0) {
      const decay = hasTalentTag(run, 'longevity') && run.age % 6 !== 0 ? 0 : -1;
      if (decay !== 0) applyAttributeDeltas(run, { constitution: decay });
    }
  }
  run.yearQueue = buildYearQueue(run, run.age);
  while (run.yearQueue.length > 0) {
    const nextId = run.yearQueue.shift()!;
    const ev = getEventById(nextId, run.world, run);
    if (ev && isEventEligible(ev, run, run.age)) {
      run.activeCard = makeActiveCard(run, ev);
      return run;
    }
  }
  run.activeCard = null;
  return run;
}

function autoPickOption(run: SimRunState, ev: EventDef): number {
  const visible = getVisibleOptions(ev, run);
  if (visible.length === 0) return 0;
  if (visible.length === 1) return 0;

  const scoreEff = (eff?: Partial<Record<string, number>>) => {
    let s = 0;
    for (const [k, v] of Object.entries(eff ?? {})) {
      if (typeof v !== 'number') continue;
      // 凡尘入道者业力越高心魔与雷劫越重，消除业力是正收益（纯修仙旧线公式保持不变）
      if (k === 'karma' && run.world === 'mortal') s -= v;
      else s += v;
      if (k === 'constitution' && (run.attributes.constitution ?? 5) <= 3) s += v * 1.5;
    }
    return s;
  };

  let bestIdx = 0;
  let bestScore = -Infinity;
  const isMxBreak = ev.tags?.includes('cult_breakthrough') === true;
  visible.forEach((opt, idx) => {
    let score = 0;
    const hasMxAscend = isMxBreak && Boolean(opt.outcomes?.some((b) => b.flagsSet?.includes('ascended')));
    if (hasMxAscend) score += 14;
    if (opt.outcomes && opt.outcomes.length > 0) {
      const totalW = opt.outcomes.reduce((s, b) => s + b.weight, 0) || 1;
      for (const br of opt.outcomes) {
        const p = br.weight / totalW;
        score += p * (scoreEff(br.effects) + scoreEff(opt.effects) + (br.flagsSet?.includes('wealthy') ? 4 : 0));
        if (br.flagsSet?.includes('entered_cultivation')) score += p * 7;
        if (br.flagsSet?.some((f) => f.startsWith('realm_') || f === 'ascended')) score += p * 6;
        if (br.deathChance) score -= br.deathChance * p * (hasMxAscend ? 8 : 20);
      }
    } else {
      score = scoreEff(opt.effects) + scoreEff(opt.outcomes as undefined);
    }
    if (opt.flagsSet?.includes('in_relationship')) score += 1.5;
    if (opt.outcomes?.some((b) => b.flagsSet?.includes('elixir_guard'))) score += 4;
    if (opt.outcomes?.some((b) => b.flagsSet?.includes('thunder_charm'))) score += 6;
    if (opt.flagsSet?.includes('entered_cultivation')) score += 7;
    if (opt.flagsSet?.some((f) => f.startsWith('realm_'))) score += 6;
    if (opt.flagsSet?.includes('ascended')) score += 20;
    if (opt.deathChance) score -= opt.deathChance * 18;
    // 拖延选项（只重复加已有 flag 且数值极少）降权，避免自动推演无限苟命
    if (opt.label.includes('再缓') || opt.label.includes('暂缓') || opt.label.includes('不急')) score -= 2.5;
    score += createRng(`${run.seed}:autopick:${run.age}:${ev.id}:${idx}:${run.rngStep}`)() * 3.8;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

export function autoStep(runIn: SimRunState): SimRunState {
  if (!runIn.alive) return runIn;
  const run = cloneRunDraft(runIn);
  if (run.activeCard && !run.activeCard.record) {
    const idx = autoPickOption(run, run.activeCard.event);
    return resolveActiveChoice(run, idx);
  }
  return continueSim(run);
}

export function retreatSim(runIn: SimRunState, maxYears: number): { run: SimRunState; yearsPassed: number; stopReason: string | null } {
  const startAge = runIn.age;
  let cur = runIn;
  const stepsCap = maxYears * 4 + 40;
  for (let i = 0; i < stepsCap; i++) {
    if (!cur.alive) {
      return { run: cur, yearsPassed: cur.age - startAge, stopReason: cur.flags.includes('ascended') ? 'ascended' : 'died' };
    }
    if (hasPendingChoice(cur)) {
      return { run: cur, yearsPassed: cur.age - startAge, stopReason: 'key_choice' };
    }
    if (cur.activeCard && !cur.activeCard.record && cur.activeCard.event.anomalyTag) {
      return { run: cur, yearsPassed: cur.age - startAge, stopReason: 'anomaly' };
    }
    if (cur.age - startAge >= maxYears) break;
    cur = autoStep(cur);
    if (cur.activeCard) {
      const ev = cur.activeCard.event;
      const unresolvedChoice = !cur.activeCard.record;
      if (ev.anomalyTag) return { run: cur, yearsPassed: cur.age - startAge, stopReason: 'anomaly' };
      if (unresolvedChoice && (ev.rarity !== 'common' || ev.keyEvent || ev.tags?.includes('inner_demon'))) {
        return { run: cur, yearsPassed: cur.age - startAge, stopReason: 'key_choice' };
      }
      if (cur.activeCard.record?.waiverText) {
        return { run: cur, yearsPassed: cur.age - startAge, stopReason: 'waiver' };
      }
      if (cur.activeCard.record?.key && cur.age - startAge >= 1 && ev.rarity !== 'common') {
        // 关键破境/奇遇已发生，停下让玩家亲眼查看结果
        return { run: cur, yearsPassed: cur.age - startAge, stopReason: 'milestone' };
      }
    }
  }
  return { run: cur, yearsPassed: cur.age - startAge, stopReason: null };
}

export function simulateFullLife(run: SimRunState, maxSteps = 4000): SimRunState {
  let cur = run;
  for (let i = 0; i < maxSteps && cur.alive; i++) {
    cur = autoStep(cur);
  }
  return cur;
}

export interface NarrativeFastForwardResult {
  run: SimRunState;
  summary: string;
  stopReason: string | null;
}

// 「岁月快进」：推进到下一折/下一处关键剧情关口即停，并生成快进期间的「岁月掠影」旁白（面向玩家的小说式推进）
// 「岁月快进」：推进到下折、异常或任何抉择关口即停，绝不替玩家自动做抉择
export function fastForwardNarrative(
  runIn: SimRunState,
  maxYears = 4,
): NarrativeFastForwardResult {
  let cur = runIn;
  const startAge = runIn.age;
  const startChapter = chapterIndexOfAge(runIn.age);
  const stepsCap = maxYears * 10 + 40;
  let stopReason: string | null = null;

  for (let i = 0; i < stepsCap; i++) {
    if (!cur.alive) {
      stopReason = cur.flags.includes('ascended') ? 'ascended' : 'died';
      break;
    }
    if (cur.activeCard && cur.activeCard.event.anomalyTag) {
      stopReason = 'anomaly';
      break;
    }
    if (cur.age - startAge >= 1 && chapterIndexOfAge(cur.age) !== startChapter) {
      stopReason = 'chapter';
      break;
    }
    if (hasPendingChoice(cur)) {
      stopReason = 'choice';
      break;
    }
    if (cur.age - startAge >= maxYears) {
      stopReason = 'years';
      break;
    }
    cur = autoStep(cur);
  }

  if (!stopReason) stopReason = 'years';
  const spanRecords = cur.history.filter((h) => h.age >= startAge && h.age <= cur.age);
  const summary = buildInterludeSummary(startAge, cur.age, spanRecords, cur);
  return { run: { ...cur, lastInterlude: summary }, summary, stopReason };
}

function chapterIndexOfAge(age: number): number {
  if (age <= 12) return 1;
  if (age <= 18) return 2;
  if (age <= 30) return 3;
  if (age <= 52) return 4;
  return 5;
}

export function hasPendingChoice(run: SimRunState | null | undefined): boolean {
  if (!run || !run.alive || !run.activeCard || run.activeCard.record) return false;
  return getVisibleOptions(run.activeCard.event, run).length > 0;
}

// 非自动决策：不替玩家选选项，遇到抉择点或异常事件即停
export function manualStep(runIn: SimRunState): SimRunState {
  if (!runIn.alive || hasPendingChoice(runIn)) return runIn;
  if (runIn.activeCard && !runIn.activeCard.record && runIn.activeCard.event.anomalyTag) return runIn;
  return continueSim(runIn);
}

export function fastForwardManual(runIn: SimRunState, maxSteps = 30000): SimRunState {
  let cur = runIn;
  for (let i = 0; i < maxSteps && cur.alive; i++) {
    if (hasPendingChoice(cur)) return cur;
    if (cur.activeCard && !cur.activeCard.record && cur.activeCard.event.anomalyTag) return cur;
    cur = continueSim(cur);
  }
  return cur;
}

export const ATTRIBUTE_LABEL_FALLBACK: Record<string, string> = {
  spiritRoot: '灵根',
  comprehension: '悟性',
  daoHeart: '道心',
  serendipity: '机缘',
  karma: '业力',
};

export function getAttrLabel(key: string): string {
  const mortalLabels: Record<AttributeKey, string> = {
    looks: '颜值',
    intelligence: '智力',
    constitution: '体质',
    family: '家境',
    luck: '运气',
    insight: '悟性',
  };
  return mortalLabels[key as AttributeKey] ?? ATTRIBUTE_LABEL_FALLBACK[key] ?? key;
}
