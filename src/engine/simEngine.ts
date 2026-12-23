import type {
  ActiveSimCard,
  AttributeKey,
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

export const ANOMALY_BASE_CHANCE = 0.0016; // 0.16%/年，处于 README 0.1%–1% 区间，保证普通人生不被诡异感冲淡
export const MAX_ANOMALIES_PER_LIFE = 3;
export const ANOMALY_MIN_GAP_YEARS = 8;

const pools: Partial<Record<WorldId, EventDef[]>> = {};

export function registerEventPool(world: WorldId, events: EventDef[]) {
  pools[world] = events;
}

export function getEventPool(world: WorldId): EventDef[] {
  return pools[world] ?? [];
}

export function getEventById(id: string, world?: WorldId, run?: SimRunState): EventDef | undefined {
  const inTemp = run?.tempEvents.find((e) => e.id === id);
  if (inTemp) return inTemp;
  if (world && pools[world]) return pools[world]!.find((e) => e.id === id);
  for (const list of Object.values(pools)) {
    const found = list?.find((e) => e.id === id);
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
    }
    return true;
  });
}

function isOnceEvent(ev: EventDef): boolean {
  return ev.once ?? ev.rarity !== 'common';
}

export function isEventEligible(ev: EventDef, run: SimRunState, age: number): boolean {
  if (ev.world !== run.world) return false;
  if (age < ev.ageRange[0] || age > ev.ageRange[1]) return false;
  if (isOnceEvent(ev) && run.seenEventIds.includes(ev.id)) return false;
  if (ev.maxTimes !== undefined) {
    let cnt = 0;
    for (const id of run.seenEventIds) if (id === ev.id) cnt++;
    if (cnt >= ev.maxTimes) return false;
  }
  if (!isOnceEvent(ev) && run.lastSeenAge[ev.id] !== undefined && age - run.lastSeenAge[ev.id] < 4) return false;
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
  }
  return true;
}

function computeEventWeight(ev: EventDef, run: SimRunState, preTalents?: TalentDef[]): number {
  let w = ev.weight;
  if (w <= 0) return 0;

  const attrs = run.attributes;
  const luck = attrs.luck ?? attrs.serendipity ?? 5;
  const tags = ev.tags ?? [];
  if (tags.includes('fortune') || tags.includes('curiosity')) {
    w *= 1 + Math.max(0, luck) * 0.03;
  }
  if (tags.includes('study')) {
    w *= 1 + (attrs.intelligence ?? attrs.comprehension ?? 5) * 0.015;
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
    run.flags = run.flags.filter((f) => f !== 'unmarried' && f !== 'in_relationship');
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

  const con = run.attributes.constitution ?? run.attributes.daoHeart ?? 5;
  const luck = run.attributes.luck ?? run.attributes.serendipity ?? 5;

  let p = ctx.baseChance;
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
    case 'natural':
      return age >= 90
        ? `你在一个阳光温和的午后安然睡去，再没醒来。${age} 岁，这一生平顺落笔。`
        : `岁月走到了尽头，你在 ${age} 岁这年安静阖眼，化作尘世一缕轻烟。`;
    default:
      return `命运的弦在 ${age} 岁这年骤然绷断，世间再无你的足迹。`;
  }
}

function isKeyEvent(ev: EventDef, died: boolean, outcomeText: string): boolean {
  if (died || ev.keyEvent || ev.anomalyTag) return true;
  if (ev.rarity !== 'common') return true;
  return outcomeText.length > 0 && (ev.tags ?? []).includes('key');
}

function resolveCard(run: SimRunState, card: ActiveSimCard, optionIdx?: number): SimEventRecord {
  const ev = card.event;
  let outcomeText = ev.outcomeText ?? '';
  let effects: Partial<Record<string, number>> = ev.effects ?? {};
  let flagsSet = ev.flagsSet ?? [];
  let flagsRemove = ev.flagsRemove ?? [];
  let baseDeathChance = ev.deathChance ?? 0;
  let chosenOptionLabel: string | undefined;

  if (optionIdx !== undefined && ev.options && ev.options.length > 0) {
    const visible = getVisibleOptions(ev, run);
    const opt = visible[optionIdx] ?? visible[0];
    if (opt) {
      chosenOptionLabel = opt.label;
      flagsSet = [...flagsSet, ...(opt.flagsSet ?? [])];
      flagsRemove = [...flagsRemove, ...(opt.flagsRemove ?? [])];
      if (opt.outcomes && opt.outcomes.length > 0) {
        const luck = run.attributes.luck ?? run.attributes.serendipity ?? 5;
        const weighted = opt.outcomes.map((o) => {
          let w = o.weight;
          if (o.tone === 'good') w *= 1 + Math.max(0, luck) * 0.06;
          if (o.tone === 'bad') w *= Math.max(0.4, 1 - Math.max(0, luck) * 0.03);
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
        baseDeathChance = branch.deathChance ?? opt.deathChance ?? ev.deathChance ?? 0;
      } else {
        outcomeText = opt.outcomeText ?? '';
        effects = opt.effects ?? {};
        baseDeathChance = opt.deathChance ?? ev.deathChance ?? 0;
      }
    }
  }

  removeFlags(run, flagsRemove);
  const appliedEffects = applyAttributeDeltas(run, effects);
  const addedFlags = addFlags(run, flagsSet);
  run.seenEventIds.push(ev.id);
  if (!isOnceEvent(ev)) run.lastSeenAge[ev.id] = card.age;

  const effectiveDeath = computeEffectiveDeathChance(
    {
      baseChance: baseDeathChance,
      deathType: ev.deathType ?? (ev.type === '健康' ? 'illness' : ev.type === '意外' ? 'accident' : 'calamity'),
      ev,
    },
    run,
  );

  let died = false;
  let deathText: string | undefined;
  let waiverText: string | undefined;

  if (effectiveDeath > 0 && nextRandom(run) < effectiveDeath) {
    const waiver = tryDeathWaiver(run);
    if (waiver) {
      waiverText = waiver;
    } else {
      died = true;
      deathText = ev.deathText ?? defaultDeathText(ev.deathType ?? 'accident', card.age);
      run.alive = false;
      run.deathText = deathText;
      run.deathType = ev.anomalyTag ? 'anomaly' : (ev.deathType ?? 'unknown');
      if (ev.anomalyTag) {
        addedFlags.push(...addFlags(run, ['fate_unmoored']));
      }
    }
  }

  let fullText = ev.text;
  if (run.talentIds.includes('t_deja_vu') && !ev.anomalyTag && effectiveDeath === 0) {
    if (createRng(`${run.seed}:dv:${card.age}:${ev.id}`)() < 0.06) {
      fullText += '\n（某个瞬间，你觉得这句话仿佛在哪儿听过。）';
      if (!run.flags.includes('saw_deja_vu')) run.flags.push('saw_deja_vu');
    }
  }

  const record: SimEventRecord = {
    order: run.history.length,
    eventId: ev.id,
    age: card.age,
    title: ev.title,
    type: ev.type,
    rarity: ev.rarity,
    text: fullText,
    chosenOption: chosenOptionLabel,
    outcomeText,
    effects: appliedEffects,
    flagsAdded: addedFlags,
    anomalyTag: ev.anomalyTag ?? null,
    died,
    deathText,
    waiverText,
    key: isKeyEvent(ev, died, outcomeText),
  };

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

function naturalDeathCheck(run: SimRunState, age: number): EventDef | null {
  if (run.world !== 'mortal' || age < 68) return null;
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
  if (run.world === 'xiuxian') count = countRoll < 0.4 ? 2 : 1;

  // 人生必经里程碑保底注入（weight >= 90 且 once 的事件在首个符合条件年份必触发）
  const mandatory = pool
    .filter((ev) => !ev.anomalyTag && (ev.weight ?? 0) >= 90 && isOnceEvent(ev) && isEventEligible(ev, run, age))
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
      // 极端情况下放宽“非一次性”事件的已见限制，保证每年都有事发生
      candidates = pool.filter(
        (ev) =>
          !ev.anomalyTag &&
          ev.ageRange[0] <= age &&
          ev.ageRange[1] >= age &&
          ev.world === run.world &&
          !isOnceEvent(ev) &&
          !excludedThisYear.includes(ev.id) &&
          !(ev.flagsRequired && !ev.flagsRequired.every((f) => run.flags.includes(f))) &&
          !(ev.flagsForbidden && ev.flagsForbidden.some((f) => run.flags.includes(f))),
      );
    }
    const picked = pickWeighted(candidates, run);
    if (!picked) break;
    queue.push(picked.id);
    excludedThisYear.push(picked.id);
  }

  return queue;
}

function makeActiveCard(run: SimRunState, ev: EventDef): ActiveSimCard {
  const card: ActiveSimCard = { event: ev, age: run.age };
  const hasChoices = ev.options && ev.options.length > 0;
  if (!hasChoices) {
    const rec = resolveCard(run, card);
    card.record = rec;
    run.history.push(rec);
  }
  return card;
}

export interface CreateSimConfig {
  seed: string;
  world: WorldId;
  talentIds: string[];
  startAttributes: SimAttributes;
  startAge?: number;
  extraFlags?: string[];
}

export function createSimRun(config: CreateSimConfig): SimRunState {
  const startAge = config.startAge ?? 0;
  const run: SimRunState = {
    seed: config.seed,
    world: config.world,
    age: startAge,
    attributes: { ...config.startAttributes },
    talentIds: [...config.talentIds],
    flags: [
      ...(config.extraFlags ?? []),
      ...config.talentIds.filter((id) => TALENT_MAP[id]?.crossWorldKey).map((id) => `talent_${id}`),
    ],
    seenEventIds: [],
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
  };
}

export function resolveActiveChoice(runIn: SimRunState, optionIndex: number): SimRunState {
  const run = cloneRunDraft(runIn);
  if (!run.activeCard || run.activeCard.record || !run.alive) return run;
  const rec = resolveCard(run, run.activeCard, optionIndex);
  run.activeCard.record = rec;
  run.history.push(rec);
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
    run.history.push(rec);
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
  if (run.world === 'mortal') {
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
      s += v;
      if (k === 'constitution' && (run.attributes.constitution ?? 5) <= 3) s += v * 1.5;
    }
    return s;
  };

  let bestIdx = 0;
  let bestScore = -Infinity;
  visible.forEach((opt, idx) => {
    let score = 0;
    if (opt.outcomes && opt.outcomes.length > 0) {
      const totalW = opt.outcomes.reduce((s, b) => s + b.weight, 0) || 1;
      for (const br of opt.outcomes) {
        const p = br.weight / totalW;
        score += p * (scoreEff(br.effects) + scoreEff(opt.effects) + (br.flagsSet?.includes('wealthy') ? 4 : 0));
        if (br.deathChance) score -= br.deathChance * p * 35;
      }
    } else {
      score = scoreEff(opt.effects) + scoreEff(opt.outcomes as undefined);
    }
    if (opt.flagsSet?.includes('in_relationship')) score += 1.5;
    if (opt.deathChance) score -= opt.deathChance * 25;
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

export function simulateFullLife(run: SimRunState, maxSteps = 4000): SimRunState {
  let cur = run;
  for (let i = 0; i < maxSteps && cur.alive; i++) {
    cur = autoStep(cur);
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
