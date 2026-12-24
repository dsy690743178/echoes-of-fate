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

export function computeFinalAttributes(
  innate: Attributes,
  bonus: Attributes,
  talents: TalentDef[],
): Attributes {
  const final = createZeroAttributes();
  for (const k of ATTRIBUTE_ORDER) {
    final[k] = innate[k] + bonus[k];
  }
  for (const t of talents) {
    if (!t.effects.attributes) continue;
    for (const k of ATTRIBUTE_ORDER) {
      const delta = t.effects.attributes[k];
      if (delta) final[k] += delta;
    }
  }
  for (const k of ATTRIBUTE_ORDER) {
    final[k] = Math.max(0, final[k]);
  }
  return final;
}

export interface DestinyProfile {
  name: string;
  subtitle: string;
  lines: string[];
  tags: { label: string; tone: 'gold' | 'spirit' | 'violet' }[];
}

const HIGH_TITLES: Record<AttributeKey, { name: string; sub: string; line: string }> = {
  looks: { name: '芝兰映月', sub: '六维之首 · 姿容出众', line: '容色出众，人情往来间常遇善意与青睐。' },
  intelligence: { name: '文昌照夜', sub: '六维之首 · 聪慧早显', line: '心思缜密，学业与技艺之事更易登堂入室。' },
  constitution: { name: '松柏凌霜', sub: '六维之首 · 根基深厚', line: '根基扎实，漫漫岁月里的风雨较难将你击倒。' },
  family: { name: '钟鸣鼎食', sub: '六维之首 · 门第有荫', line: '起点自有荫庇，许多关口有资源为你铺路。' },
  luck: { name: '吉星入垣', sub: '六维之首 · 气运加身', line: '山穷水尽处，往往藏着意想不到的柳暗花明。' },
  insight: { name: '灵台星现', sub: '六维之首 · 灵台通透', line: '灵窍通透，更容易触类旁通，窥见玄妙门径。' },
};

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
  if (isHexagonInnate(innate)) {
    return {
      name: '六边形战士',
      subtitle: '六棱同辉 · 无缺之命',
      lines: [
        '不偏不倚，无缺无漏。世人穷尽一生只为补一块短板，你生来六面皆圆。',
        '命盘像一枚被月光磨匀的六面晶石——往后的路不在补短板，而在于你心甘情愿为哪一件事偏心。',
      ],
      tags: [
        { label: '六边形战士', tone: 'gold' },
        { label: '六维无缺', tone: 'spirit' },
      ],
    };
  }
  const innateSorted = [...ATTRIBUTE_ORDER].sort((a, b) => final[b] - final[a]);
  const top = innateSorted[0];
  const bottom = innateSorted[innateSorted.length - 1];
  const topVal = final[top];
  const secondVal = final[innateSorted[1]];

  let name = '命盘初悬';
  let subtitle = '六维气机尚在酝酿，拨动星盘可窥一二倾向。';
  const lines: string[] = [];
  const tags: DestinyProfile['tags'] = [];

  if (topVal >= 4 && topVal - final[bottom] >= 2) {
    name = HIGH_TITLES[top].name;
    subtitle = HIGH_TITLES[top].sub;
    if (topVal - secondVal <= 1) {
      const second = HIGH_TITLES[innateSorted[1]];
      subtitle = `兼具「${second.name}」之象`;
      lines.push(`${second.line}`);
    }
    lines.unshift(HIGH_TITLES[top].line);
  } else {
    name = '潜龙在渊';
    subtitle = '六维均衡含蓄，后发之命更看际遇。';
    lines.push('各项指标尚无偏颇，前路开阔，全看后天抉择与际遇。');
  }

  if (final[bottom] <= 2) {
    lines.push(LOW_WARNINGS[bottom]);
  }

  for (const k of ATTRIBUTE_ORDER) {
    if (final[k] >= SOFT_CAP) {
      tags.push({ label: ATTRIBUTE_META[k].softCapNote, tone: 'gold' });
    }
  }
  if (final.insight >= 7) {
    tags.push({ label: '仙缘微显', tone: 'spirit' });
  }
  const crossCount = talents.filter((t) => t.crossWorldKey).length;
  if (crossCount >= 2) {
    tags.push({ label: '旧梦萦回', tone: 'violet' });
  } else if (talents.some((t) => t.crossWorldKey === 'soul_echo')) {
    tags.push({ label: '魂灯微曳', tone: 'violet' });
  }
  if (innate.luck >= 4 && innate.intelligence >= 4) {
    tags.push({ label: '巧思逢时', tone: 'spirit' });
  }

  return {
    name,
    subtitle,
    lines: lines.slice(0, 2),
    tags: tags.slice(0, 5),
  };
}
