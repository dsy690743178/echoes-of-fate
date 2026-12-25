import { ATTRIBUTE_ORDER, getAttributeCap, getFreePoolTotal } from '../engine/attributes';
import { TALENT_MAP } from '../data/talents';
import type { Attributes, FateSourceCard, SimRunState, TalentDef, WorldId } from '../types';
import type { LifeVerdict } from '../engine/verdict';

// 命帖口令前缀：MT1.<base64url>，既可放在 URL ?fp= 参数里，也可直接粘贴到命签框
export const FATE_POST_PREFIX = 'MT1.';

// 固定天赋索引表（只允许在末尾追加，绝不修改已有顺序，保证历史命帖编码永久可解）
const POST_TALENT_TABLE: string[] = [
  't_lamp_ember', 't_eaves_wind', 't_lane_breeze', 't_full_rice_jar', 't_casual_pick', 't_slow_bird',
  't_symmetry_bone', 't_silver_tongue', 't_plain_cloth', 't_hearth_smoke', 't_palm_callus', 't_midnight_star',
  't_glean_gold', 't_slow_blessing', 't_deja_vu', 't_relic_pick', 't_old_dream', 't_lost_memory',
  't_soul_echo', 't_spring_ink', 't_warm_rain', 't_ancestral_shade', 't_forged_frame', 't_spark_mind',
  't_gentle_wealth', 't_turn_calamity', 't_plain_wisdom', 't_snow_visitor', 't_jade_tree', 't_ink_sleeve',
  't_seasons_endure', 't_phoenix_will', 't_heaven_hint', 't_abyss_swan', 't_white_robe', 't_golden_hall',
  't_all_in', 't_lamp_relight', 't_fear_nothing', 't_ziwei_shine', 't_wenqu_star', 't_glaze_body',
  't_all_return', 't_three_lives', 't_spring_heart', 't_time_rebeller', 't_box_guest', 't_star_observer',
  't_leaky_roof', 't_willow_frail', 't_dull_mirror', 't_rough_countenance', 't_solitary_star', 't_wealth_leak',
  't_inner_knot', 't_frost_blight', 't_fading_lamp',
  't_chosen_one', 't_wisdom_root_epic', 't_wisdom_root_common', 't_flaw_defect',
  't_bamboo_shadow', 't_steady_hands', 't_warm_apron', 't_keen_ear', 't_sunlit_stride',
  't_peach_breeze', 't_iron_skeleton', 't_early_sprout', 't_inherited_silver', 't_noble_aid',
  't_book_devotion', 't_steadfast_heart', 't_martial_bone', 't_sweet_tongue', 't_frost_endurance',
  't_starlight_fate', 't_sword_bone', 't_silk_palace', 't_moon_beauty', 't_still_water',
  't_lingxi_point', 't_wind_cloud', 't_samsara_guard', 't_nine_turn_immortal', 't_innate_dao_womb',
  't_purple_star', 't_qilin_omen', 't_foot_stones', 't_restless_mind', 't_thin_fortune',
  't_thorn_road', 't_jade_mirror', 't_heart_sword_lamp', 't_samsara_lotus',
];

export interface FatePost {
  v: 1;
  seed: string;
  innateSalt: number;
  bonus: Attributes;
  talents: string[];
  bless: boolean; // 原局是否携带宝盒仙缘感应（16 岁必逢仙缘）
  world: WorldId;
  metaCard?: FateSourceCard;
}

export type FateInputResult =
  | { ok: true; kind: 'post'; post: FatePost }
  | { ok: true; kind: 'seed'; seed: string; salt: number }
  | { ok: false; message: string };

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = (() => {
  const m: Record<string, number> = {};
  for (let i = 0; i < B64_CHARS.length; i++) m[B64_CHARS[i]] = i;
  m['-'] = 62;
  m['_'] = 63;
  return m;
})();

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(triplet >>> 18) & 63];
    out += B64_CHARS[(triplet >>> 12) & 63];
    if (i + 1 < bytes.length) out += B64_CHARS[(triplet >>> 6) & 63];
    if (i + 2 < bytes.length) out += B64_CHARS[triplet & 63];
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const clean = b64url.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/g, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_LOOKUP[clean[i]] ?? 0;
    const c1 = B64_LOOKUP[clean[i + 1]] ?? 0;
    const c2 = i + 2 < clean.length ? (B64_LOOKUP[clean[i + 2]] ?? 0) : 0;
    const c3 = i + 3 < clean.length ? (B64_LOOKUP[clean[i + 3]] ?? 0) : 0;
    const triplet = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out.push((triplet >>> 16) & 0xff);
    if (i + 2 < clean.length) out.push((triplet >>> 8) & 0xff);
    if (i + 3 < clean.length) out.push(triplet & 0xff);
  }
  return new Uint8Array(out);
}

const clampInt = (n: unknown, min: number, max: number): number => {
  const v = Math.floor(Number(n));
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
};

// 按命帖自带天赋的真实自由点池与单项上限裁剪，保证带缺陷/破上限天赋时数值不缩水
function sanitizeBonus(raw: unknown, talents: TalentDef[] = []): Attributes {
  const out = { looks: 0, intelligence: 0, constitution: 0, family: 0, luck: 0, insight: 0 };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  const pool = getFreePoolTotal(talents);
  const cap = getAttributeCap(talents);
  let used = 0;
  for (const k of ATTRIBUTE_ORDER) {
    const v = clampInt(r[k], 0, cap);
    const allow = Math.max(0, Math.min(v, pool - used));
    out[k] = allow;
    used += allow;
  }
  return out;
}

function sanitizeTalents(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    let id = '';
    if (typeof item === 'number') id = POST_TALENT_TABLE[item] ?? '';
    else if (typeof item === 'string') id = item;
    if (id && TALENT_MAP[id] && !seen.has(id)) {
      seen.add(id);
      out.push(id);
      if (out.length >= 3) break;
    }
  }
  return out;
}

function sanitizeMetaCard(raw: unknown): FateSourceCard | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const evaluation = typeof r.evaluation === 'string' ? r.evaluation.slice(0, 8) : '';
  const title = typeof r.title === 'string' ? r.title.slice(0, 18) : '';
  if (!evaluation || !title) return undefined;
  return {
    evaluation,
    title,
    age: clampInt(r.age, 0, 100000),
    endedByChoice: Boolean(r.endedByChoice),
    realm: typeof r.realm === 'string' ? r.realm.slice(0, 24) : undefined,
    score: clampInt(r.score, 0, 999999),
    isCult: Boolean(r.isCult),
    epitaph: typeof r.epitaph === 'string' && r.epitaph ? r.epitaph.slice(0, 180) : undefined,
  };
}

export function encodeFatePost(post: FatePost): string {
  const cleanTalents = sanitizeTalents(post.talents);
  const compactT = cleanTalents.map((id) => {
    const idx = POST_TALENT_TABLE.indexOf(id);
    return idx >= 0 ? idx : id;
  });
  const b = sanitizeBonus(
    post.bonus,
    cleanTalents.map((id) => TALENT_MAP[id]).filter(Boolean),
  );
  const payload: Record<string, unknown> = {
    v: 1,
    s: post.seed,
    ir: post.innateSalt || 0,
    b: ATTRIBUTE_ORDER.map((k) => b[k]),
    t: compactT,
    bl: post.bless ? 1 : 0,
  };
  if (post.world && post.world !== 'mortal') payload.w = post.world;
  const m = sanitizeMetaCard(post.metaCard);
  if (m) {
    payload.m = {
      ev: m.evaluation,
      ttl: m.title,
      age: m.age,
      ...(m.endedByChoice ? { ec: 1 } : {}),
      ...(m.realm ? { rl: m.realm } : {}),
      sc: m.score,
      ic: m.isCult ? 1 : 0,
      ...(m.epitaph ? { ep: m.epitaph } : {}),
    };
  }
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return `${FATE_POST_PREFIX}${bytesToBase64Url(bytes)}`;
}

export function decodeFatePost(rawToken: string): FatePost | null {
  try {
    let token = rawToken.trim();
    // 兼容 URL 中可能带出的首尾标点
    token = token.replace(/^["'“”]+|["'”），。、）]+$/g, '');
    if (token.startsWith(FATE_POST_PREFIX)) token = token.slice(FATE_POST_PREFIX.length);
    if (!token || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
    const bytes = base64UrlToBytes(token);
    const obj = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (!obj || obj.v !== 1 || typeof obj.s !== 'string') return null;
    const seed = obj.s.trim().toUpperCase().slice(0, 20);
    if (!seed) return null;
    const bonusArr = Array.isArray(obj.b) ? obj.b : [];
    const bObj: Record<string, number> = {};
    ATTRIBUTE_ORDER.forEach((k, i) => {
      bObj[k] = bonusArr[i] ?? 0;
    });
    let metaCard: FateSourceCard | undefined;
    const mRaw = obj.m as Record<string, unknown> | undefined;
    if (mRaw && typeof mRaw === 'object') {
      metaCard = sanitizeMetaCard({
        evaluation: mRaw.ev,
        title: mRaw.ttl,
        age: mRaw.age,
        endedByChoice: mRaw.ec === 1,
        realm: mRaw.rl,
        score: mRaw.sc,
        isCult: mRaw.ic === 1,
        epitaph: mRaw.ep,
      });
    }
    const world: WorldId = obj.w === 'xiuxian' ? 'xiuxian' : 'mortal';
    const talents = sanitizeTalents(obj.t);
    return {
      v: 1,
      seed,
      innateSalt: clampInt(obj.ir, 0, 1),
      bonus: sanitizeBonus(
        bObj,
        talents.map((id) => TALENT_MAP[id]).filter(Boolean),
      ),
      talents,
      bless: obj.bl === 1,
      world,
      metaCard,
    };
  } catch {
    return null;
  }
}

export function buildFatePostFromSim(sim: SimRunState, verdict: LifeVerdict, extra?: { epitaph?: string; realmLabel?: string }): FatePost {
  const isCult = sim.world === 'xiuxian' || sim.flags.includes('entered_cultivation');
  // 自由点还原：从 originSnapshot.startAttributes 与当前最终属性差值不易反推时，优先从当前持久化 bonus 快照传参覆盖；
  // 本函数允许调用方传入 bonus，见下方 buildFatePostFromRun 三参完整版。
  const bonus: Attributes = { looks: 0, intelligence: 0, constitution: 0, family: 0, luck: 0, insight: 0 };
  const epitaphText = (extra?.epitaph ?? verdict.epitaph).replace(/\s+/g, ' ').trim().slice(0, 120);
  return {
    v: 1,
    seed: sim.seed,
    innateSalt: clampInt(sim.innateSalt ?? sim.originSnapshot?.innateSalt ?? 0, 0, 1),
    bonus,
    talents: [...sim.talentIds],
    bless: sim.flags.includes('box_immortal_blessing') || (sim.originSnapshot?.extraFlags ?? []).includes('box_immortal_blessing'),
    world: sim.world,
    metaCard: {
      evaluation: verdict.evaluation,
      title: verdict.title,
      age: sim.age,
      endedByChoice: Boolean(sim.endedByChoice || sim.alive),
      realm: extra?.realmLabel,
      score: verdict.score,
      isCult,
      epitaph: epitaphText,
    },
  };
}

export function buildFatePostFull(
  seed: string,
  innateSalt: number,
  bonus: Attributes,
  talentIds: string[],
  bless: boolean,
  world: WorldId = 'mortal',
  metaCard?: FateSourceCard,
): FatePost {
  const cleanTalents = sanitizeTalents(talentIds);
  return {
    v: 1,
    seed: seed.trim().toUpperCase(),
    innateSalt: clampInt(innateSalt || 0, 0, 1),
    bonus: sanitizeBonus(
      bonus,
      cleanTalents.map((id) => TALENT_MAP[id]).filter(Boolean),
    ),
    talents: cleanTalents,
    bless: Boolean(bless),
    world,
    metaCard,
  };
}

export function buildFatePostLink(post: FatePost, baseUrl?: string): string {
  const fallbackOrigin = typeof window !== 'undefined' && window.location ? window.location.origin : 'https://moonlight.englisstudy.us.ci';
  const fallbackPath = typeof window !== 'undefined' && window.location ? window.location.pathname : '/';
  if (baseUrl) {
    const u = new URL(baseUrl, `${fallbackOrigin}${fallbackPath}`);
    u.search = '';
    u.hash = '';
    u.searchParams.set('fp', encodeFatePost(post));
    return u.toString();
  }
  return `${fallbackOrigin}${fallbackPath}?fp=${encodeFatePost(post)}`;
}

function cleanSeedToken(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 20);
}

// 统一超级容错解析：支持 MT1. 口令、?fp=、?seed=&ir= 链接、#Q9W2E7、命签 #Q9W2E7、纯裸码、夹杂在句子里的 6~8 位码
export function parseFateInput(rawInput: string): FateInputResult {
  const str = (rawInput ?? '').trim();
  if (!str) return { ok: false, message: '请输入命签码、命帖口令，或直接粘贴好友发来的链接与文案' };

  // 1. MT1. 命帖口令（含贴在整段分享文案里的情况）
  const mtMatch = str.match(/MT1\.[A-Za-z0-9_-]+/);
  if (mtMatch) {
    const post = decodeFatePost(mtMatch[0]);
    if (post) return { ok: true, kind: 'post', post };
    return { ok: false, message: '这段命帖口令似乎不完整或被截断了，请让对方重新复制完整口令发给你' };
  }

  // 2. URL（完整链接或以 ?fp= / ?seed= 开头的参数串）
  if (/:\/\/|^[?&]/.test(str) || /[?&](fp|seed)=/i.test(str)) {
    try {
      const u = new URL(str, 'https://local.invalid');
      const fp = u.searchParams.get('fp') ?? u.searchParams.get('FP');
      if (fp) {
        const post = decodeFatePost(fp);
        if (post) return { ok: true, kind: 'post', post };
      }
      const spSeed = u.searchParams.get('seed');
      if (spSeed) {
        const seed = cleanSeedToken(spSeed);
        if (seed) {
          const ir = clampInt(u.searchParams.get('ir'), 0, 1);
          return { ok: true, kind: 'seed', seed, salt: ir };
        }
      }
    } catch {
      // 继续走后续文本提取规则
    }
    const qSeed = str.match(/[?&]seed=([A-Za-z0-9_]+)/i);
    if (qSeed) {
      const seed = cleanSeedToken(qSeed[1]);
      const qIr = str.match(/[?&]ir=(\d+)/i);
      if (seed) return { ok: true, kind: 'seed', seed, salt: qIr ? clampInt(qIr[1], 0, 1) : 0 };
    }
  }

  // 3. 带 # 的命签写法（非 URL 场景）
  if (!/:\/\//.test(str)) {
    const hashMatch = str.match(/#\s*([A-Za-z0-9_]{2,20})\b/);
    if (hashMatch) {
      const seed = cleanSeedToken(hashMatch[1]);
      if (seed) return { ok: true, kind: 'seed', seed, salt: 0 };
    }
  }

  // 4. “命签 xxx” 关键字引导写法
  const labelMatch = str.match(/命签[^A-Za-z0-9#]{0,8}#?\s*([A-Za-z0-9_]{2,20})/);
  if (labelMatch) {
    const seed = cleanSeedToken(labelMatch[1]);
    if (seed) return { ok: true, kind: 'seed', seed, salt: 0 };
  }

  // 5. 纯裸命签码（2~20 位字母数字下划线）
  if (/^[A-Za-z0-9_]{2,20}$/.test(str)) {
    const seed = cleanSeedToken(str);
    if (seed) return { ok: true, kind: 'seed', seed, salt: 0 };
  }

  // 6. 混在一句自然话里的命签码特征：6~8 位、同时含字母和数字的大写 token（如“来试试我的 q9w2e7 呗”）
  const inlineMatch = str.toUpperCase().match(/\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{5,8}\b/);
  if (inlineMatch) {
    const seed = cleanSeedToken(inlineMatch[0]);
    if (seed) return { ok: true, kind: 'seed', seed, salt: 0 };
  }

  return { ok: false, message: '没能认出有效的命签或命帖。可直接粘贴好友发来的完整链接/文案，或输入形如 Q9W2E7 的命签码' };
}
