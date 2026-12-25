import type { AttributeKey, Attributes, TalentDef } from '../types';

export const ATTRIBUTE_ORDER: AttributeKey[] = ['looks', 'intelligence', 'constitution', 'family', 'luck', 'insight'];

export const ATTRIBUTE_META: Record<
  AttributeKey,
  { label: string; hint: string; color: string; softCapNote: string }
> = {
  looks: { label: '颜值', hint: '社交、婚恋与部分机遇', color: '#e879a9', softCapNote: '芝兰其貌' },
  intelligence: { label: '智力', hint: '学业、职业与解谜科研', color: '#60a5fa', softCapNote: '颖悟绝伦' },
  constitution: { label: '体质', hint: '健康、寿命与意外存活', color: '#4ade80', softCapNote: '气血如龙' },
  family: { label: '家境', hint: '资源、起点与家庭助力', color: '#d4af37', softCapNote: '钟鸣鼎食' },
  luck: { label: '运气', hint: '概率修正、奇遇与转机', color: '#fb923c', softCapNote: '洪福齐天' },
  insight: { label: '悟性', hint: '学习速度、领悟与仙缘', color: '#3ec6c0', softCapNote: '慧根天成' },
};

export const INNATE_TOTAL = 12;
export const FREE_TOTAL = 10;
export const INNATE_SINGLE_CAP = 5;
export const FREE_SINGLE_CAP = 8;
export const SOFT_CAP = 8;

export function createZeroAttributes(): Attributes {
  return { looks: 0, intelligence: 0, constitution: 0, family: 0, luck: 0, insight: 0 };
}

export function isHexagonInnate(innate: Attributes): boolean {
  return ATTRIBUTE_ORDER.every((k) => (innate[k] ?? 0) >= 2);
}

// 天生 12 点：每维先保底 1 点（共 6 点），余下 6 点按人设原型分配；约 4.5% 彩蛋 + 自然分布共同形成 ~5% 的六边形「2,2,2,2,2,2」
export function rollInnateAttributes(rand: () => number): Attributes {
  if (rand() < 0.03) {
    return { looks: 2, intelligence: 2, constitution: 2, family: 2, luck: 2, insight: 2 };
  }
  const result = createZeroAttributes();
  for (const k of ATTRIBUTE_ORDER) result[k] = 1;

  const mode = rand();
  const focalCount = rand() < 0.55 ? 1 : 2;
  const focals = new Set<AttributeKey>();
  while (focals.size < focalCount) {
    focals.add(ATTRIBUTE_ORDER[Math.floor(rand() * ATTRIBUTE_ORDER.length)]);
  }

  let remaining = INNATE_TOTAL - 6;
  while (remaining > 0) {
    const candidates = ATTRIBUTE_ORDER.filter((k) => result[k] < INNATE_SINGLE_CAP);
    if (candidates.length === 0) break;
    let picked: AttributeKey = candidates[candidates.length - 1];
    if (mode < 0.62) {
      // 偏科天骄：主打属性获得高权重，形成有长板有短板的鲜明命盘
      const weighted = candidates.map((k) => ({ k, w: focals.has(k) ? 5 : 1 }));
      const total = weighted.reduce((s, x) => s + x.w, 0);
      let r = rand() * total;
      for (const item of weighted) {
        r -= item.w;
        if (r <= 0) {
          picked = item.k;
          break;
        }
      }
    } else {
      // 烟火均衡：偏向当前较低维度，减少 0 蛋与极端怪盘
      const weighted = candidates.map((k) => ({ k, w: Math.max(1, 7 - result[k] * 2) }));
      const total = weighted.reduce((s, x) => s + x.w, 0);
      let r = rand() * total;
      for (const item of weighted) {
        r -= item.w;
        if (r <= 0) {
          picked = item.k;
          break;
        }
      }
    }
    result[picked] += 1;
    remaining -= 1;
  }
  return result;
}

export function sumAttributes(attrs: Attributes): number {
  return ATTRIBUTE_ORDER.reduce((acc, k) => acc + attrs[k], 0);
}

export function getTalentFreeDelta(talents: TalentDef[]): number {
  return (talents ?? []).reduce((sum, t) => sum + (t?.effects?.freePoints ?? 0), 0);
}

export function getFreePoolTotal(talents: TalentDef[]): number {
  return Math.max(4, FREE_TOTAL + getTalentFreeDelta(talents));
}

/**
 * 让已分配自由点与天赋自由点池保持一致：
 * 抽到「缺陷」等削减自由点的天赋（或撤销「慧根」等增益天赋）时，超出的点数确定性收回，避免负余点或误报未分配。
 */
export function normalizeBonusToPool(bonus: Partial<Attributes>, talents: TalentDef[]): Attributes {
  const freeTotal = getFreePoolTotal(talents);
  const cap = getAttributeCap(talents);
  const out = createZeroAttributes();
  for (const k of ATTRIBUTE_ORDER) {
    const v = Number(bonus[k]);
    out[k] = Number.isFinite(v) ? Math.min(cap, Math.max(0, Math.round(v))) : 0;
  }
  let sum = sumAttributes(out);
  const order = [...ATTRIBUTE_ORDER].sort((a, b) => out[b] - out[a]);
  let guard = 0;
  while (sum > freeTotal && guard++ < 500) {
    for (const k of order) {
      if (sum <= freeTotal) break;
      if (out[k] > 0) {
        out[k] -= 1;
        sum -= 1;
      }
    }
  }
  return out;
}

// 多枚破上限天赋同时携带时，单项上限取各天赋宣称上限的最大值（不累加）；
// 未显式声明 attributeCap 的天赋按「初始十点 + 自由点增量」兜底推导。
export function getAttributeCap(talents: TalentDef[]): number {
  let cap = 10;
  for (const t of talents ?? []) {
    const fx = t?.effects;
    if (!fx) continue;
    const declared = fx.attributeCap === undefined ? NaN : Number(fx.attributeCap);
    const cand = Number.isFinite(declared) ? declared : FREE_TOTAL + (fx.freePoints ?? 0);
    if (cand > cap) cap = cand;
  }
  return Math.max(10, cap);
}

export function computeFinalAttributes(
  innate: Attributes,
  bonus: Attributes,
  talents: TalentDef[],
): Attributes {
  const list = talents ?? [];
  const final = createZeroAttributes();
  for (const k of ATTRIBUTE_ORDER) {
    final[k] = (innate[k] ?? 0) + (bonus?.[k] ?? 0);
  }
  for (const t of list) {
    if (!t?.effects?.attributes) continue;
    for (const k of ATTRIBUTE_ORDER) {
      const delta = t.effects.attributes[k];
      if (delta) final[k] += delta;
    }
  }
  const cap = getAttributeCap(list);
  for (const k of ATTRIBUTE_ORDER) {
    final[k] = Math.min(cap, Math.max(0, final[k]));
  }
  return final;
}

export interface DestinyProfile {
  name: string;
  subtitle: string;
  lines: string[];
  tags: { label: string; tone: 'gold' | 'spirit' | 'violet' }[];
}

const INITIAL_DESTINY_MAP: Record<AttributeKey, { name: string; sub: string; line: string }> = {
  looks: { name: '芝兰映月', sub: '初始命格 · 倾国之姿', line: '容貌出众，人间春色先入眼。' },
  intelligence: { name: '文昌照夜', sub: '初始命格 · 智多星之象', line: '思维敏锐，读书谋事自有锋芒' },
  constitution: { name: '松柏凌霜', sub: '初始命格 · 钢筋铁骨', line: '气血充盈，经得起风霜磋磨' },
  family: { name: '钟鸣鼎食', sub: '初始命格 · 门庭有荫', line: '生来有依仗，世事多从容' },
  luck: { name: '吉星入垣', sub: '初始命格 · 洪福之命', line: '常逢柳暗花明，险处自有转机' },
  insight: { name: '灵台星现', sub: '初始命格 · 灵慧天成', line: '灵窍通透，一点即通，近道之人' },
};

const FLOURISH_TABLE: { key: AttributeKey; short: string; detail: string }[] = [
  { key: 'looks', short: '颜值即正义', detail: '容貌已至人间极致——世人见你三分先心软，出门处处逢绿灯。' },
  { key: 'intelligence', short: '智多星之象', detail: '智计无双，难题到你面前总能另辟蹊径。' },
  { key: 'constitution', short: '气血如龙之象', detail: '体魄雄浑如龙象，寻常病痛近不得身。' },
  { key: 'family', short: '富贵盈门之象', detail: '资财丰沛至极，想要什么平台都能自己搭。' },
  { key: 'luck', short: '洪福齐天之象', detail: '气运旺到离谱，走路都能捡到别人求不来的机缘。' },
  { key: 'insight', short: '灵心慧性之象', detail: '悟性超凡入圣，旁人苦参十年的关窍你一看便透。' },
];

export function computeFlourishNotes(finalAttrs: Attributes, cap: number): string[] {
  const out: string[] = [];
  for (const item of FLOURISH_TABLE) {
    if ((finalAttrs[item.key] ?? 0) >= cap) {
      out.push(`${item.short}：${item.detail}`);
    }
  }
  return out;
}

const LOW_WARNINGS: Record<AttributeKey, string> = {
  looks: '容貌素朴，人缘更需靠性情与真心经营。',
  intelligence: '文思稍钝，求学与钻研之路需下苦功。',
  constitution: '气血偏虚，成长路上的伤病风险偏高。',
  family: '家境清简，想要的山水须亲手去挣。',
  luck: '运势起伏多舛，抉择之时需多留余地。',
  insight: '灵窍半掩，深玄之事需反复揣摩方能领悟。',
};

export function deriveDestinyProfile(
  innate: Attributes,
  final: Attributes,
  talents: TalentDef[],
): DestinyProfile {
  const list = (talents ?? []).filter(Boolean);
  const cap = getAttributeCap(list);
  const flourishNotes = computeFlourishNotes(final, cap);
  const flourishTags: DestinyProfile['tags'] = flourishNotes.map((note) => ({
    label: note.split('：')[0],
    tone: 'gold',
  }));

  let baseProfile: DestinyProfile;
  if (isHexagonInnate(innate)) {
    baseProfile = {
      name: '六边形战士',
      subtitle: '初始命格 · 六棱同辉',
      lines: ['六维齐整无缺，先天十二点不偏不倚。'],
      tags: [
        { label: '六边形战士', tone: 'gold' },
        { label: '六维无缺', tone: 'spirit' },
      ],
    };
  } else {
    const sorted = [...ATTRIBUTE_ORDER].sort(
      (a, b) => (innate[b] ?? 0) - (innate[a] ?? 0) || ATTRIBUTE_ORDER.indexOf(a) - ATTRIBUTE_ORDER.indexOf(b),
    );
    const top = sorted[0];
    const bottom = sorted[sorted.length - 1];
    const def = INITIAL_DESTINY_MAP[top];
    const lines = [def.line];
    if (top !== bottom && (innate[bottom] ?? 0) <= 1) lines.push(LOW_WARNINGS[bottom]);
    const baseTags: DestinyProfile['tags'] = [{ label: def.name, tone: 'spirit' }];
    if (innate.luck >= 4 && innate.intelligence >= 4) baseTags.push({ label: '巧思逢时', tone: 'spirit' });
    baseProfile = { name: def.name, subtitle: def.sub, lines, tags: baseTags };
  }

  const lines = [...baseProfile.lines];
  lines.push(...flourishNotes);

  let bestDeltaKey: AttributeKey | null = null;
  let bestDelta = 0;
  for (const k of ATTRIBUTE_ORDER) {
    const diff = (final[k] ?? 0) - (innate[k] ?? 0);
    if (diff > bestDelta) {
      bestDelta = diff;
      bestDeltaKey = k;
    }
  }
  if (bestDeltaKey && bestDelta >= 3 && (final[bestDeltaKey] ?? 0) >= 7) {
    lines.push(`后天着力补养「${ATTRIBUTE_META[bestDeltaKey].label}」见成效，此项已至 ${final[bestDeltaKey]} 点，只添风采不改本命。`);
  }

  const extraTags: DestinyProfile['tags'] = [];
  const crossCount = list.filter((t) => t.crossWorldKey).length;
  if (crossCount >= 2) extraTags.push({ label: '旧梦萦回', tone: 'violet' });
  else if (list.some((t) => t.crossWorldKey === 'soul_echo')) extraTags.push({ label: '魂灯微曳', tone: 'violet' });

  const tags: DestinyProfile['tags'] = [];
  for (const tag of [...flourishTags, ...baseProfile.tags, ...extraTags]) {
    if (!tags.some((t) => t.label === tag.label)) tags.push(tag);
  }

  return {
    name: baseProfile.name,
    subtitle: baseProfile.subtitle,
    lines: lines.slice(0, 8),
    tags: tags.slice(0, 7),
  };
}
