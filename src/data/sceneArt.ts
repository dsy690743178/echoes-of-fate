// 场景插画：24 张国风横幅插画库，按事件标题/正文/标签匹配；
// 高光节点（keyEvent / 异常 / 稀有高阶）若无特定命中也会按内容池兜底配图，保证高光时刻有画面。
import type { EventDef } from '../types';

export interface SceneArt {
  src: string;
  caption: string;
}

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
  // 新增 12 幅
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
  // 章节专属图：1–3 岁幼年、初入宗门、江湖夜雨
  childToddler: { src: '/scenes/child-toddler.jpg', caption: '蹒跚学步 · 稚语初成' },
  sectInitiate: { src: '/scenes/sect-initiate.jpg', caption: '初入宗门 · 青衫叩阶' },
  wuxiaRain: { src: '/scenes/wuxia-rain-night.jpg', caption: '江湖夜雨 · 一盏孤灯' },
};

type ArtKey = keyof typeof ART;

const pickArt = (k: ArtKey): SceneArt => ART[k];

// 顺序即优先级：越专属、越高光的场景越靠前
const RULES: Array<[ArtKey, RegExp]> = [
  ['ascension', /飞升|登仙|仙籍|接引天梯|霞举|白日飞|肉身成圣|飞升雷劫/],
  ['lightning', /雷劫|天雷|渡劫|雷海|紫霄雷|九重雷|雷光|劫云|雷罚/],
  ['heartDemon', /心魔|走火入魔|心猿|梦魇|幻境试心|红尘问心|问心关|魔障|妄念丛生/],
  ['boxMoonlight', /月光宝盒|宝盒|月光匣|旧木盒|紫檀匣|神秘铁盒|小木匣|星匣|铜匣/],
  ['battleClash', /斗法|大战|魔修|邪修|魔门|妖潮|兽潮|妖兽|劫修|护宗|血战|围攻|入侵|破阵|正邪|杀上|围攻山|魔头|斗剑/],
  ['alchemyFurnace', /炼丹|丹炉|炼药|灵丹|丹药|开炉|九转金丹|培元丹|筑基丹|炉鼎|丹房|炼器|锻造|铸剑/],
  ['coreFormation', /结丹|金丹|凝丹|结金丹/],
  ['breakthrough', /突破|破境|筑基|元婴|化神|炼虚|合体|渡劫期|炼气期|晋升|冲击瓶颈|瓶颈松动/],
  ['swordFlight', /御剑|飞剑|剑遁|御空飞行|踏剑|剑仙|本命法宝|法器|神兵/],
  ['frostLotus', /冰莲|雪岭|冰原|寒潭|极寒|冰窟|雪山|冰封|天山|昆仑雪|雪崩/],
  ['herbValley', /采药|灵药|仙草|灵草|药园|灵田|灵植|灵芝|草药|药谷|灵泉|采芝|灵谷|仙谷/],
  ['secretRealm', /秘境|古遗迹|古墓|禁地|地宫|遗迹|洞天福地|秘境古府|古修士洞府|探宝|藏宝/],
  ['sectDuel', /小比|比武|切磋|演武|擂台|论剑|大比|比试|试剑|剑术|剑法|夺魁|外门考核|内门选拔|比武招亲/],
  ['sectInitiate', /初入宗门|拜入山门|初入仙门|入门弟子|新入山门|初入师门|领到宗门|外门新晋/],
  ['sectGate', /仙门|拜师|入派|测灵根|山门|求仙|仙缘|收徒|宗门入门|外门弟子|仙长|道人传法/],
  ['caveMeditation', /闭关|打坐|静修|吐纳|悟道|参悟|入定|潜修|苦修|修炼|洞府静居/],
  ['weddingJoy', /成亲|婚嫁|婚礼|洞房|红烛|娶亲|出嫁|提亲|媒妁|姻缘|喜结|新婚|良缘|拜堂|结发|大婚|订婚/],
  ['scholarLamp', /读书|科举|学堂|书院|赶考|秀才|举人|状元|私塾|考场|求学|考试|学业|高考|应试|书院|寒窗|夜读|金榜|功名/],
  ['marketFair', /市集|集市|夜市|经商|商铺|摆摊|生意|商贾|店铺|掌柜|买卖|钱庄|灯会|庙会|古镇|市井|商贸|客商|开张|铺子|摊贩|坊市/],
  ['wuxiaRain', /江湖夜雨|夜雨|雨夜|破庙避雨|檐下避雨|雨打青瓦|孤灯听雨/],
  ['riverJourney', /远行|远游|漂泊|行舟|渡口|旅途|游历|闯荡|离乡|坐船|水路|驿路|远行他乡|江湖|剑侠|侠客|武林|镖局/],
  ['starry', /星象|观星|星辰|星轨|天文|星盘|天机|命数|银河|流星|占卜|算命|浑天仪|推命|观星台/],
  ['farewell', /送别|离别|道别|故人|老友|重逢|故友|怀旧|旧友|故地重游|长亭|挚友来访/],
  ['childFamily', /童年|幼年|父母|娘亲|爹爹|父亲|母亲|家人|孩童|捉迷藏|私塾启蒙|亲情|爷爷|奶奶|外公|外婆|玩伴|竹马/],
  ['mortalTwilight', /暮年|白首|寿终|弥留|病逝|离世|辞世|病重|大限|油尽灯枯|古稀|耄耋|寿辰|临终|走完一生/],
];

const CULT_FALLBACKS: ArtKey[] = [
  'sectGate',
  'caveMeditation',
  'swordFlight',
  'herbValley',
  'starry',
  'secretRealm',
  'alchemyFurnace',
];

const MORTAL_FALLBACKS: ArtKey[] = [
  'marketFair',
  'scholarLamp',
  'riverJourney',
  'weddingJoy',
  'starry',
  'childFamily',
];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export interface SceneContext {
  age: number;
  enteredCultivation: boolean;
  /** 高光节点传 true：即使未命中关键词也按题材兜底给一张图 */
  force?: boolean;
  /** 高光节点多候选轮替池，避免结算页多张连续卡片撞同一张图 */
  preferKey?: string;
  /** 结算页已用过的插画 src：命中时顺延到下一张未用的图，彻底杜绝重复插画 */
  avoid?: Set<string>;
}

const ALL_ART_KEYS = Object.keys(ART) as ArtKey[];

function resolveArt(
  parts: { id: string; title: string; text: string; tags: string[] },
  ctx: SceneContext,
): SceneArt | null {
  const hay = `${parts.id} ${parts.title} ${parts.text} ${parts.tags.join(' ')}`;
  const isAvoided = (k: ArtKey) => Boolean(ctx.avoid?.has(ART[k].src));
  // 0 岁为初生章：固定使用新生儿襁褓插画，避免被童年或市井关键词误配
  if (ctx.age === 0 && !isAvoided('mortalBirth')) return pickArt('mortalBirth');
  // 1–3 岁为幼年章：独立使用蹒跚学步幼年图，不再与 4–6 岁共用
  if (ctx.age >= 1 && ctx.age <= 3 && !isAvoided('childToddler')) return pickArt('childToddler');
  for (const [k, re] of RULES) {
    if (re.test(hay) && !isAvoided(k)) return pickArt(k);
  }
  if (ctx.force) {
    const key = ctx.preferKey ?? parts.id;
    const pool = ctx.enteredCultivation ? CULT_FALLBACKS : MORTAL_FALLBACKS;
    // 幼年时期优先童年插画，高龄优先暮年插画
    if (ctx.age <= 6 && !isAvoided('childFamily')) return pickArt('childFamily');
    if (ctx.age >= 75 && !ctx.enteredCultivation && !isAvoided('mortalTwilight')) return pickArt('mortalTwilight');
    const start = hashStr(key) % pool.length;
    for (let i = 0; i < pool.length; i++) {
      const k = pool[(start + i) % pool.length];
      if (!isAvoided(k)) return pickArt(k);
    }
    for (const k of ALL_ART_KEYS) {
      if (!isAvoided(k)) return pickArt(k);
    }
    return null;
  }
  return null;
}

export function sceneArtForEvent(ev: EventDef, ctx: SceneContext): SceneArt | null {
  const isHighlight = Boolean(ev.keyEvent) || Boolean(ev.anomalyTag) || ev.rarity === 'epic' || ev.rarity === 'legendary';
  return resolveArt(
    { id: ev.id, title: ev.title, text: ev.text, tags: ev.tags ?? [] },
    { ...ctx, force: ctx.force ?? isHighlight },
  );
}

export interface HighlightArtInput {
  key: string;
  title: string;
  text?: string;
  age: number;
  anomalyTag?: string;
  died?: boolean;
}

export function sceneArtForHighlight(item: HighlightArtInput, isCultivation: boolean, avoid?: Set<string>): SceneArt | null {
  const combinedText = item.text ?? '';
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
    { age: item.age, enteredCultivation: isCultivation, force: true, preferKey: item.key, avoid },
  );
}
