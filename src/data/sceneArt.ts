// 场景插画库：37 张国风横幅插画，按事件标题/正文/标签、玩家性别与年龄段严格匹配；
// 明确女性人物图绝不配给男性角色，童年图不跨到成年，高光节点无特定命中时按同性别题材池兜底。
import type { EventDef, Gender } from '../types';

export interface SceneArt {
  src: string;
  caption: string;
}

// src 保留规范路径键用于去重；浏览器渲染统一经 sceneImageUrl 适配根域与子路径部署
const ART = {
  ascension: { src: '/scenes/ascension.jpg', caption: '九霄雷散 · 白日登仙' },
  boxMoonlight: { src: '/scenes/box-moonlight.jpg', caption: '匣中月光 · 因果暗线' },
  breakthrough: { src: '/scenes/breakthrough.jpg', caption: '灵台破壁 · 境界跃迁' },
  childFamily: { src: '/scenes/child-family.jpg', caption: '檐下稚子 · 人间烟火' },
  coreFormation: { src: '/scenes/core-formation.jpg', caption: '金丹一粒 · 万法归宗' },
  heartDemon: { src: '/scenes/heart-demon.jpg', caption: '心猿意马 · 一念成魔' },
  lightning: { src: '/scenes/lightning-tribulation.jpg', caption: '九霄雷劫 · 逆天而行' },
  mortalBirth: { src: '/scenes/mortal-birth.jpg', caption: '初啼入尘 · 襁褓新安' },
  mortalTwilight: { src: '/scenes/mortal-twilight.jpg', caption: '斜阳归暮 · 岁月成章' },
  secretRealm: { src: '/scenes/secret-realm.jpg', caption: '秘境古府 · 另有机缘' },
  sectGate: { src: '/scenes/sect-gate.jpg', caption: '山门云深 · 仙缘叩首' },
  swordFlight: { src: '/scenes/sword-flight.jpg', caption: '剑光破空 · 一苇渡江' },
  alchemyFurnace: { src: '/scenes/alchemy-furnace.jpg', caption: '炉香冉冉 · 丹成九转' },
  caveMeditation: { src: '/scenes/cave-meditation.jpg', caption: '洞天静坐 · 一气归根' },
  sectDuel: { src: '/scenes/sect-duel.jpg', caption: '演武论剑 · 锋芒初试' },
  battleClash: { src: '/scenes/battle-clash.jpg', caption: '剑气纵横 · 正邪交锋' },
  scholarLamp: { src: '/scenes/scholar-lamp.jpg', caption: '青灯古卷 · 十年寒窗' },
  marketFair: { src: '/scenes/market-fair.jpg', caption: '长街灯暖 · 人间烟火' },
  weddingJoy: { src: '/scenes/wedding-joy.jpg', caption: '红烛映堂 · 喜结连理' },
  riverJourney: { src: '/scenes/river-journey.jpg', caption: '孤舟远影 · 江湖万里' },
  frostLotus: { src: '/scenes/frost-lotus.jpg', caption: '雪岭冰莲 · 绝境逢生' },
  herbValley: { src: '/scenes/herb-valley.jpg', caption: '灵谷芝兰 · 仙草生香' },
  farewell: { src: '/scenes/lantern-farewell.jpg', caption: '长亭烟柳 · 故人别绪' },
  starry: { src: '/scenes/star-observatory.jpg', caption: '星垂平野 · 夜观天象' },
  childToddler: { src: '/scenes/child-toddler.jpg', caption: '蹒跚学步 · 稚语初成' },
  sectInitiate: { src: '/scenes/sect-initiate.jpg', caption: '初入宗门 · 青衫叩阶' },
  wuxiaRain: { src: '/scenes/wuxia-rain-night.jpg', caption: '江湖夜雨 · 一盏孤灯' },
  // v1.9.1 男女双版与成年视角补齐
  scholarLampMale: { src: '/scenes/scholar-lamp-male.jpg', caption: '青灯古卷 · 十年寒窗' },
  boxAdultMale: { src: '/scenes/box-adult-male.jpg', caption: '匣中月光 · 因果暗线' },
  boxAdultFemale: { src: '/scenes/box-adult-female.jpg', caption: '匣中月光 · 因果暗线' },
  sectInitiateMale: { src: '/scenes/sect-initiate-male.jpg', caption: '初入宗门 · 青衫叩阶' },
  swordFlightMale: { src: '/scenes/sword-flight-male.jpg', caption: '剑光破空 · 一苇渡江' },
  swordFlightFemale: { src: '/scenes/sword-flight-female.jpg', caption: '剑光破空 · 一苇渡江' },
  weddingGroom: { src: '/scenes/wedding-groom.jpg', caption: '红烛映堂 · 喜结连理' },
  weddingBride: { src: '/scenes/wedding-bride.jpg', caption: '红烛映堂 · 喜结连理' },
  wuxiaDuelFemale: { src: '/scenes/wuxia-duel-female.jpg', caption: '竹林试剑 · 锋芒初绽' },
  townLife: { src: '/scenes/riverside-town-life.jpg', caption: '长街旧巷 · 人间烟火' },
};

type ArtKey = keyof typeof ART;

const pickArt = (k: ArtKey): SceneArt => ART[k];

/** 把规范 /scenes 路径转换为适配当前部署根路径（含 GitHub Pages 子目录）的真实地址 */
export function sceneImageUrl(src: string): string {
  if (!src.startsWith('/')) return src;
  const env = (import.meta as unknown as { env?: { BASE_URL?: string } }).env;
  const base = env?.BASE_URL ?? '/';
  if (base === '/') return src;
  return `${base.endsWith('/') ? base : `${base}/`}${src.slice(1)}`;
}

export interface SceneContext {
  age: number;
  enteredCultivation: boolean;
  gender?: Gender;
  /** 高光节点传 true：即使未命中关键词也按题材兜底给一张图 */
  force?: boolean;
  /** 高光节点多候选轮替池，避免结算页多张连续卡片撞同一张图 */
  preferKey?: string;
  /** 结算页已用过的插画 src：命中时顺延到下一张未用的图，彻底杜绝重复插画 */
  avoid?: Set<string>;
}

const ALL_ART_KEYS = Object.keys(ART) as ArtKey[];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

// 每张插画的人物性别与年龄约束，用于最终兜底严格过滤（绝不跨性别、跨年龄段）
const GENDER_ONLY: Partial<Record<ArtKey, 'male' | 'female'>> = {
  scholarLamp: 'female',
  scholarLampMale: 'male',
  sectInitiate: 'female',
  sectInitiateMale: 'male',
  swordFlightFemale: 'female',
  swordFlightMale: 'male',
  weddingBride: 'female',
  weddingGroom: 'male',
  wuxiaDuelFemale: 'female',
  boxAdultMale: 'male',
  boxAdultFemale: 'female',
};

const CHILD_ONLY = new Set<ArtKey>(['mortalBirth', 'childToddler', 'childFamily', 'boxMoonlight', 'sectGate']);
const ADULT_ONLY = new Set<ArtKey>(['boxAdultMale', 'boxAdultFemale', 'mortalTwilight', 'weddingBride', 'weddingGroom']);
const WEDDING_KEYS = new Set<ArtKey>(['weddingBride', 'weddingGroom', 'weddingJoy']);

function matchesPlayer(k: ArtKey, ctx: SceneContext, weddingAllowed: boolean): boolean {
  const only = GENDER_ONLY[k];
  if (only) {
    if (ctx.gender === 'male' && only !== 'male') return false;
    if (ctx.gender === 'female' && only !== 'female') return false;
  }
  if (CHILD_ONLY.has(k) && ctx.age > 12) return false;
  if (ADULT_ONLY.has(k) && ctx.age < 18) return false;
  if (k === 'mortalTwilight' && ctx.age < 60) return false;
  if (WEDDING_KEYS.has(k) && !weddingAllowed) return false;
  if (k === 'swordFlight') return false; // 原御剑图人物偏女性且不明确，统一走男女专属新图
  return true;
}

// 性别双版选择：男性只取男版（其次无人物风景），女性只取女版；双性按 key 哈希在两版间确定性择一
function genderCandidates(femaleKey: ArtKey, maleKey: ArtKey, neutralKey: ArtKey | undefined, ctx: SceneContext, seedKey: string, undefinedPrefersLegacy = true): ArtKey[] {
  if (ctx.gender === 'male') return neutralKey ? [maleKey, neutralKey] : [maleKey];
  if (ctx.gender === 'female') return neutralKey ? [femaleKey, neutralKey] : [femaleKey];
  if (ctx.gender === 'intersex') {
    const firstMale = hashStr(seedKey) % 2 === 1;
    const pair = firstMale ? [maleKey, femaleKey] : [femaleKey, maleKey];
    return neutralKey ? [...pair, neutralKey] : pair;
  }
  return undefinedPrefersLegacy ? [femaleKey, maleKey] : [maleKey, femaleKey];
}

interface Rule {
  re: RegExp;
  candidates: (ctx: SceneContext, seedKey: string) => ArtKey[];
  wedding?: boolean;
}

// 顺序即优先级：越专属、越高光的场景越靠前
const RULES: Rule[] = [
  { re: /飞升|登仙|仙籍|接引天梯|霞举|白日飞|肉身成圣|飞升雷劫/, candidates: () => ['ascension'] },
  { re: /雷劫|天雷|渡劫|雷海|紫霄雷|九重雷|雷光|劫云|雷罚/, candidates: () => ['lightning'] },
  { re: /心魔|走火入魔|心猿|梦魇|幻境试心|红尘问心|问心关|魔障|妄念丛生/, candidates: () => ['heartDemon'] },
  {
    re: /月光宝盒|宝盒|月光匣|旧木盒|紫檀匣|神秘铁盒|小木匣|星匣|铜匣/,
    candidates: (ctx, key) => {
      if (ctx.age <= 12) return ['boxMoonlight', 'childFamily'];
      return genderCandidates('boxAdultFemale', 'boxAdultMale', 'townLife', ctx, key, false);
    },
  },
  { re: /斗法|大战|魔修|邪修|魔门|妖潮|兽潮|妖兽|劫修|护宗|血战|围攻|入侵|破阵|正邪|杀上|围攻山|魔头/, candidates: () => ['battleClash'] },
  { re: /炼丹|丹炉|炼药|灵丹|丹药|开炉|九转金丹|培元丹|筑基丹|炉鼎|丹房|炼器|锻造|铸剑/, candidates: () => ['alchemyFurnace'] },
  { re: /结丹|金丹|凝丹|结金丹/, candidates: () => ['coreFormation'] },
  { re: /突破|破境|筑基|元婴|化神|炼虚|合体|渡劫期|炼气期|晋升|冲击瓶颈|瓶颈松动/, candidates: () => ['breakthrough'] },
  {
    re: /御剑|飞剑|剑遁|御空飞行|踏剑|剑仙|驾剑/,
    candidates: (ctx, key) => genderCandidates('swordFlightFemale', 'swordFlightMale', undefined, ctx, key),
  },
  { re: /冰莲|雪岭|冰原|寒潭|极寒|冰窟|雪山|冰封|天山|昆仑雪|雪崩/, candidates: () => ['frostLotus'] },
  { re: /采药|灵药|仙草|灵草|药园|灵田|灵植|灵芝|草药|药谷|灵泉|采芝|灵谷|仙谷/, candidates: () => ['herbValley'] },
  { re: /秘境|古遗迹|古墓|禁地|地宫|遗迹|洞天福地|秘境古府|古修士洞府|探宝|藏宝/, candidates: () => ['secretRealm'] },
  {
    re: /小比|比武|切磋|演武|擂台|论剑|大比|比试|试剑|剑术|剑法|夺魁|外门考核|内门选拔|比武招亲|斗剑|本命法宝|法器|神兵/,
    candidates: (ctx, key) => genderCandidates('wuxiaDuelFemale', 'sectDuel', undefined, ctx, key),
  },
  {
    re: /初入宗门|拜入山门|初入仙门|入门弟子|新入山门|初入师门|领到宗门|外门新晋/,
    candidates: (ctx) => {
      if (ctx.gender === 'male') return ['sectInitiateMale'];
      if (ctx.gender === 'female' || ctx.gender === 'intersex') return ['sectInitiate'];
      return ['sectInitiate', 'sectInitiateMale'];
    },
  },
  {
    re: /仙门|拜师|入派|测灵根|山门|求仙|仙缘|收徒|宗门入门|外门弟子|仙长|道人传法/,
    candidates: (ctx, key) => {
      if (ctx.age <= 13) return ctx.gender === 'male' ? ['sectGate', 'sectInitiateMale'] : ['sectGate', 'sectInitiate'];
      return genderCandidates('sectInitiate', 'sectInitiateMale', undefined, ctx, key, true);
    },
  },
  { re: /闭关|打坐|静修|吐纳|悟道|参悟|入定|潜修|苦修|修炼|洞府静居/, candidates: () => ['caveMeditation'] },
  {
    re: /成亲|婚嫁|婚礼|洞房|红烛|娶亲|出嫁|提亲|媒妁|姻缘|喜结|新婚|良缘|拜堂|结发|大婚|订婚/,
    wedding: true,
    candidates: (ctx) => {
      if (ctx.gender === 'male') return ['weddingGroom', 'weddingJoy'];
      if (ctx.gender === 'female') return ['weddingBride', 'weddingJoy'];
      if (ctx.gender === 'intersex') return ['weddingJoy'];
      return ['weddingJoy'];
    },
  },
  {
    re: /读书|科举|学堂|书院|赶考|秀才|举人|状元|私塾|考场|求学|考试|学业|高考|应试|寒窗|夜读|金榜|功名/,
    candidates: (ctx, key) => genderCandidates('scholarLamp', 'scholarLampMale', 'townLife', ctx, key),
  },
  { re: /市集|集市|夜市|经商|商铺|摆摊|生意|商贾|店铺|掌柜|买卖|钱庄|灯会|庙会|古镇|市井|商贸|客商|开张|铺子|摊贩|坊市/, candidates: () => ['marketFair'] },
  { re: /江湖夜雨|夜雨|雨夜|阴雨|下雨|雨丝|雨天|连绵雨|破庙避雨|檐下避雨|雨打青瓦|孤灯听雨/, candidates: () => ['wuxiaRain'] },
  { re: /远行|远游|漂泊|行舟|渡口|旅途|游历|闯荡|离乡|坐船|水路|驿路|远行他乡|江湖|剑侠|侠客|武林|镖局/, candidates: () => ['riverJourney'] },
  { re: /星象|观星|星辰|星轨|天文|星盘|天机|命数|银河|流星|占卜|算命|浑天仪|推命|观星台/, candidates: () => ['starry'] },
  { re: /送别|离别|道别|故人|老友|重逢|故友|怀旧|旧友|故地重游|长亭|挚友来访/, candidates: () => ['farewell'] },
  { re: /童年|幼年|父母|娘亲|爹爹|父亲|母亲|家人|孩童|捉迷藏|私塾启蒙|亲情|爷爷|奶奶|外公|外婆|玩伴|竹马/, candidates: (ctx) => (ctx.age <= 12 ? ['childFamily', 'townLife'] : ['townLife', 'riverJourney']) },
  { re: /暮年|白首|寿终|弥留|病逝|离世|辞世|病重|大限|油尽灯枯|古稀|耄耋|寿辰|临终|走完一生/, candidates: () => ['mortalTwilight'] },
];

function resolveArt(
  parts: { id: string; title: string; text: string; tags: string[] },
  ctx: SceneContext,
): SceneArt | null {
  const safeText = parts.text ?? '';
  const hay = `${parts.id} ${parts.title} ${safeText} ${parts.tags.join(' ')}`;
  const seedKey = ctx.preferKey ?? parts.id;
  const isFree = (k: ArtKey) => !ctx.avoid?.has(ART[k].src);
  let weddingAllowed = false;

  // 0 岁为初生章：固定襁褓；1–3 岁幼年：固定蹒跚学步（玩家明确幼年不要求按性别区分）
  if (ctx.age === 0 && isFree('mortalBirth')) return pickArt('mortalBirth');
  if (ctx.age >= 1 && ctx.age <= 3 && isFree('childToddler')) return pickArt('childToddler');

  for (const rule of RULES) {
    if (!rule.re.test(hay)) continue;
    if (rule.wedding) weddingAllowed = true;
    for (const k of rule.candidates(ctx, seedKey)) {
      if (!isFree(k)) continue;
      if (!matchesPlayer(k, ctx, weddingAllowed)) continue;
      return pickArt(k);
    }
  }

  if (ctx.force) {
    const isChild = ctx.age <= 12;
    if (ctx.age <= 6 && isFree('childFamily')) return pickArt('childFamily');
    if (ctx.age >= 75 && !ctx.enteredCultivation && isFree('mortalTwilight')) return pickArt('mortalTwilight');

    const pool: ArtKey[] = ctx.enteredCultivation
      ? [
          ...genderCandidates('sectInitiate', 'sectInitiateMale', undefined, ctx, seedKey),
          ...genderCandidates('swordFlightFemale', 'swordFlightMale', undefined, ctx, `${seedKey}:s`),
          'caveMeditation',
          'herbValley',
          'starry',
          'secretRealm',
          'alchemyFurnace',
        ]
      : [
          'townLife',
          'marketFair',
          ...genderCandidates('scholarLamp', 'scholarLampMale', undefined, ctx, `${seedKey}:sch`),
          'riverJourney',
          'starry',
          ...(isChild ? ['childFamily' as ArtKey] : []),
        ];

    const uniquePool = [...new Set(pool)];
    const start = uniquePool.length > 0 ? hashStr(seedKey) % uniquePool.length : 0;
    for (let i = 0; i < uniquePool.length; i++) {
      const k = uniquePool[(start + i) % uniquePool.length];
      if (isFree(k) && matchesPlayer(k, ctx, weddingAllowed)) return pickArt(k);
    }
    for (const k of ALL_ART_KEYS) {
      if (isFree(k) && matchesPlayer(k, ctx, weddingAllowed)) return pickArt(k);
    }
    // 全部图都被避让时，优先本性别专属图兜底（仍不破性别约束）
    for (const k of ALL_ART_KEYS) {
      if (matchesPlayer(k, ctx, weddingAllowed)) return pickArt(k);
    }
    return null;
  }
  return null;
}

export function sceneArtForEvent(ev: EventDef, ctx: SceneContext): SceneArt | null {
  const isHighlight = Boolean(ev.keyEvent) || Boolean(ev.anomalyTag) || ev.rarity === 'epic' || ev.rarity === 'legendary';
  return resolveArt(
    { id: ev.id, title: ev.title, text: ev.text ?? '', tags: ev.tags ?? [] },
    { ...ctx, force: ctx.force ?? isHighlight },
  );
}

export interface HighlightArtInput {
  key: string;
  title: string;
  text?: string;
  age: number;
  gender?: Gender;
  anomalyTag?: string;
  died?: boolean;
}

export function sceneArtForHighlight(item: HighlightArtInput, isCultivation: boolean, avoid?: Set<string>): SceneArt | null {
  const combinedText = item.text ?? '';
  const ctx: SceneContext = {
    age: item.age,
    enteredCultivation: isCultivation,
    gender: item.gender,
    force: true,
    preferKey: item.key,
    avoid,
  };
  const isFree = (k: ArtKey) => !avoid?.has(ART[k].src);
  // 婴幼儿早夭：用襁褓初生图，不套用长亭送别
  if (item.died && item.age <= 2 && !/飞升|登仙/.test(`${item.title} ${combinedText}`) && isFree('mortalBirth')) {
    return pickArt('mortalBirth');
  }
  if (item.died && !/飞升|登仙/.test(`${item.title} ${combinedText}`)) {
    // 离世节点若未命中病因/暮年，用长亭送别图，更具告别意境
    if (!/病逝|寿终|弥留|大限|暮年/.test(`${item.title} ${combinedText}`) && isFree('farewell')) return pickArt('farewell');
  }
  return resolveArt(
    { id: item.key, title: item.title, text: combinedText, tags: [] },
    ctx,
  );
}
