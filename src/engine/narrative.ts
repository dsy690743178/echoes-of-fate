import type {
  EchoLine,
  EventDef,
  LifeGenre,
  NpcRole,
  NpcState,
  SimEventRecord,
  SimRunState,
  TemperamentKey,
} from '../types';
import { createRng } from './rng';

export const GENRE_META: Record<LifeGenre, { label: string; short: string; subtitle: string; tagLine: string }> = {
  classic: {
    label: '凡尘人间',
    short: '经典凡尘',
    subtitle: '寻常日子 · 悲欢人间',
    tagLine: '校园、职场、街巷与家常，在寻常岁月里照见一个人的浮沉。',
  },
  market: {
    label: '年代市井',
    short: '年代烟火',
    subtitle: '烟火长街 · 岁月变迁',
    tagLine: '从凭票供应的尾声到霓虹与互联网，一条长街上的饭碗、铺面与手艺。',
  },
  wuxia: {
    label: '江湖市井',
    short: '武侠江湖',
    subtitle: '刀光茶烟 · 侠义春秋',
    tagLine: '镖旗、山门、茶肆与恩怨，在一介凡躯的武道里写侠义春秋。',
  },
};

export function genreForSeed(seed: string): LifeGenre {
  const r = createRng(`${seed}:genre`)();
  return r < 0.36 ? 'market' : r < 0.72 ? 'wuxia' : 'classic';
}

export interface ChapterMeta {
  index: number;
  numeral: string;
  title: string;
  rangeLabel: string;
  minAge: number;
  maxAge: number;
  motto: string;
  goal: string;
  transition: string;
  destinyHint: string;
}

export const LIFE_CHAPTERS: ChapterMeta[] = [
  {
    index: 1,
    numeral: '第一折',
    title: '旧巷襁褓',
    rangeLabel: '0–12 岁',
    minAge: 0,
    maxAge: 12,
    motto: '人间初见，岁月尚浅',
    goal: '在旧巷烟火里平安长大，记住第一个真正属于你的念头。',
    transition: '一声啼哭落进人间，旧巷的槐影与炊烟，从此有了你的名字。',
    destinyHint: '这一折的尽头，你将第一次亲手为人生选一条路。',
  },
  {
    index: 2,
    numeral: '第二折',
    title: '少年意气',
    rangeLabel: '13–18 岁',
    minAge: 13,
    maxAge: 18,
    motto: '风过林梢，心事初长',
    goal: '把心里的那点意气，落到一门手艺、一个人或一个念头上。',
    transition: '檐下的孩子抽高了身子，风过林梢，心事第一次有了形状。',
    destinyHint: '少年人的一次选择，会在此后许多年反复回响。',
  },
  {
    index: 3,
    numeral: '第三折',
    title: '立业成家',
    rangeLabel: '19–30 岁',
    minAge: 19,
    maxAge: 30,
    motto: '背起行囊，人海问路',
    goal: '在人海里站稳脚跟，给手艺、家业与身边人一个交代。',
    transition: '行囊已经背好，前路是未曾走过的人海。',
    destinyHint: '这一折中，你将为往后的日子定下主心骨。',
  },
  {
    index: 4,
    numeral: '第四折',
    title: '中年风雨',
    rangeLabel: '31–52 岁',
    minAge: 31,
    maxAge: 52,
    motto: '肩上有山，眼里有光',
    goal: '在风雨里守住肩上的担子，也守住眼里的那点光。',
    transition: '肩上的山重了几分，风也紧了起来。',
    destinyHint: '风雨最大的时候，总得亲手做一回主。',
  },
  {
    index: 5,
    numeral: '第五折',
    title: '暮年回望',
    rangeLabel: '53 岁往后',
    minAge: 53,
    maxAge: 100000,
    motto: '灯火可归，来路成诗',
    goal: '把这一生的来路慢慢看一遍，给心里最念的那件事一个归处。',
    transition: '走了很远的路，暮色里终于能回头看看来时的灯火。',
    destinyHint: '最后一次为这一生落笔，往后只剩下回望。',
  },
];

export function chapterIndexForAge(age: number): number {
  return chapterForAge(age).index;
}

export function chapterDoneFlag(index: number): string {
  return `chapter_${index}_done`;
}

export function chapterForAge(age: number): ChapterMeta {
  return LIFE_CHAPTERS.find((c) => age >= c.minAge && age <= c.maxAge) ?? LIFE_CHAPTERS[LIFE_CHAPTERS.length - 1];
}

const FRIEND_NAMES = ['陈麦生', '林阿禾', '周小满', '赵立冬', '许青禾', '何大江', '苏念桥', '宋知夏', '郑晚舟', '方予安', '唐见微', '孟春山'];
const RIVAL_NAMES = ['韩铁山', '罗成岳', '邵平川', '杜衡舟', '高望北', '石敢川', '梁笑虎', '季寒松', '牛大川', '任长风'];
const MENTOR_NAMES = ['沈既白', '顾松年', '钟离谨', '陆怀舟', '闻人渡', '梅守拙', '裴砚声', '齐半山'];
const CRUSH_NAMES = ['苏青梧', '温明棠', '江晚照', '白露生', '林知微', '阮清和', '许云舟', '谢听雨'];
const FRIEND_TRAITS = ['热心肠，嘴上拌嘴心里最软', '性子稳，答应你的事一定做到', '鬼点子多，总爱拉着你往前闯', '精打细算，把情义看得最重'];
const RIVAL_TRAITS = ['要强好胜，凡事都要跟你比一头', '嘴巴毒，心眼却不坏', '心气高，最受不了你在他前头', '拧巴认死理，却又极讲旧日情分'];
const MENTOR_TRAITS = ['外冷内热，看人极准', '行事散漫，紧要关头最靠得住', '话少但句句扎在理上', '旧派脾气，最看重一个「信」字'];
const CRUSH_TRAITS = ['笑起来眼睛弯，说话总留着半句', '安静爱干净，书页翻得很轻', '爽利要强，从不肯让人看轻', '糊涂时倔得很，认真起来最动人'];

function pickFrom<T>(arr: T[], r: number): T {
  return arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
}

export function generateNpcs(seed: string): NpcState[] {
  const rand = createRng(`${seed}:npcs`);
  const friend = pickFrom(FRIEND_NAMES, rand());
  let rival = pickFrom(RIVAL_NAMES, rand());
  if (rival === friend) rival = RIVAL_NAMES[(RIVAL_NAMES.indexOf(rival) + 3) % RIVAL_NAMES.length];
  const mentor = pickFrom(MENTOR_NAMES, rand());
  let crush = pickFrom(CRUSH_NAMES, rand());
  if (crush === friend || crush === rival || crush === mentor) {
    crush = CRUSH_NAMES[(CRUSH_NAMES.indexOf(crush) + 2) % CRUSH_NAMES.length];
  }
  return [
    { role: 'friend', name: friend, trait: pickFrom(FRIEND_TRAITS, rand()), bond: 4, ageOffset: rand() < 0.5 ? -1 : 1 },
    { role: 'rival', name: rival, trait: pickFrom(RIVAL_TRAITS, rand()), bond: -2, ageOffset: rand() < 0.5 ? -2 : 2 },
    { role: 'mentor', name: mentor, trait: pickFrom(MENTOR_TRAITS, rand()), bond: 0, ageOffset: 24 + Math.floor(rand() * 12) },
    { role: 'crush', name: crush, trait: pickFrom(CRUSH_TRAITS, rand()), bond: 0, ageOffset: rand() < 0.5 ? -1 : 0 },
  ];
}

export function ensureCrushNpc(existing: NpcState[] | undefined, seed: string): NpcState[] {
  const base = existing && existing.length > 0 ? existing : generateNpcs(seed);
  if (base.some((n) => n.role === 'crush')) return base;
  const crush = generateNpcs(seed).find((n) => n.role === 'crush');
  return crush ? [...base, crush] : base;
}

export function getNpc(run: SimRunState, role: NpcRole): NpcState | undefined {
  return run.npcs?.find((n) => n.role === role);
}

export function renderNpcTokens(text: string, run: SimRunState): string {
  if (!text) return text;
  const friend = getNpc(run, 'friend')?.name ?? '阿禾';
  const rival = getNpc(run, 'rival')?.name ?? '铁山';
  const mentorNpc = getNpc(run, 'mentor');
  const mentor = mentorNpc?.name ?? '沈先生';
  const crush = getNpc(run, 'crush')?.name ?? '青梧';
  const traitOf = (role: NpcRole) => getNpc(run, role)?.trait ?? '重情义';
  // 长辈统一以奶奶形象出现（与原「她自己」指代一致）；玩家自身称谓按真实性别动态生成，杜绝「爸爸/妈妈」斜杠模板
  const elderKin = '奶奶';
  const isFemale = run.gender === 'female';
  const isIntersex = run.gender === 'intersex';
  const selfParent = isFemale ? '妈妈' : '爸爸';
  const selfChild = isFemale ? '闺女' : '儿子';
  const selfTitle = isFemale ? '妈' : '爸';
  const spouseWord = isIntersex ? '爱人' : isFemale ? '丈夫' : '妻子';
  const spouseShort = isIntersex ? '爱人' : isFemale ? '夫' : '妻';
  const partnerWord = isIntersex ? '心上人' : isFemale ? '少年' : '姑娘';
  const babyGender = isIntersex ? '特别的小娃娃' : isFemale ? '女娃' : '男娃';
  const babyWord = isIntersex ? '特别的孩子' : isFemale ? '女孩' : '男孩';
  const babyShort = isIntersex ? '特别的孩子' : isFemale ? '小女娃' : '小男娃';
  const selfHeShe = isIntersex ? '这孩子' : isFemale ? '她' : '他';
  // 记忆回指：取玩家最近一次亲手做过的抉择，供后续事件引用原话（「那年你选了……，如今……」）
  const pastRec = [...(run.history ?? [])].reverse().find((h) => h.chosenOption && !h.died);
  const pastChoice = pastRec?.chosenOption ?? '顺其自然';
  const pastAge = pastRec ? String(pastRec.age) : String(Math.max(0, (run.age ?? 0) - 1));
  const pastTitle = pastRec?.title ?? '旧事';
  return text
    .replace(/\{past_choice\}/g, pastChoice)
    .replace(/\{past_age\}/g, pastAge)
    .replace(/\{past_title\}/g, pastTitle)
    .replace(/\{npc_friend\}/g, friend)
    .replace(/\{npc_rival\}/g, rival)
    .replace(/\{npc_mentor\}/g, mentor)
    .replace(/\{npc_crush\}/g, crush)
    .replace(/\{npc_friend_trait\}/g, traitOf('friend'))
    .replace(/\{npc_rival_trait\}/g, traitOf('rival'))
    .replace(/\{npc_mentor_trait\}/g, traitOf('mentor'))
    .replace(/\{npc_crush_trait\}/g, traitOf('crush'))
    .replace(/\{elder_kin\}/g, elderKin)
    .replace(/\{self_parent\}/g, selfParent)
    .replace(/\{self_child\}/g, selfChild)
    .replace(/\{self_title\}/g, selfTitle)
    .replace(/\{spouse_word\}/g, spouseWord)
    .replace(/\{spouse_short\}/g, spouseShort)
    .replace(/\{partner_word\}/g, partnerWord)
    .replace(/\{baby_gender\}/g, babyGender)
    .replace(/\{baby_word\}/g, babyWord)
    .replace(/\{\s*baby\s*\}/g, babyShort)
    .replace(/\{self_he_she\}/g, selfHeShe)
    // 兜底：任何漏配的英文占位符一律替换为中文「故人」，绝不让大括号英文出现在玩家面前
    .replace(/\{\s*[a-zA-Z_][a-zA-Z0-9_]*\s*\}/g, '故人')
    .replace(/太爷爷\/太奶奶/g, '祖辈老人')
    .replace(/爷爷你吃/g, '您尝尝');
}

function isRomanceEvent(ev: Pick<EventDef, 'type' | 'title' | 'tags'>): boolean {
  const t = `${ev.type ?? ''} ${ev.title ?? ''} ${(ev.tags ?? []).join(' ')}`;
  return /爱情|婚恋|情感|相亲|表白|恋爱|结婚|婚礼|姻缘|丈夫|妻子|老公|老婆|媳妇/.test(t);
}

// 只针对婚恋卡里写死玩家配偶身份的措辞做最小替换，不动路人代词
export function personalizeGenderWording(text: string, run: SimRunState): string {
  if (!text || run.gender === 'intersex') return text;
  if (run.gender === 'female') {
    return text
      .replace(/你娶了她做媳妇/g, '你嫁给了他')
      .replace(/你娶了她/g, '你嫁给了他')
      .replace(/娶她为妻/g, '嫁给他为妻')
      .replace(/迎娶了她/g, '嫁给了对方')
      .replace(/把她娶进门/g, '嫁进他们家')
      .replace(/娶进门/g, '过门成家')
      .replace(/娶媳妇/g, '嫁人成家')
      .replace(/你媳妇/g, '你丈夫')
      .replace(/你的媳妇/g, '你的丈夫')
      .replace(/你的妻子/g, '你的丈夫')
      .replace(/你老婆/g, '你丈夫');
  }
  return text
    .replace(/你嫁给了他/g, '你娶了她')
    .replace(/你嫁给他/g, '你娶她')
    .replace(/你丈夫/g, '你妻子')
    .replace(/你的丈夫/g, '你的妻子')
    .replace(/你老公/g, '你媳妇');
}

const BOX_ORIGIN_TEXT: Record<string, string> = {
  box_origin_attic:
    '爷爷在世时总说，阁楼那只打不开的朽木小匣是咱家「压在箱底的念想」。爹娘没当真，只拿它装过纽扣和旧票根。十六岁生辰这夜，你上楼找旧课本，忽听得木匣里传来极轻的一声「嗒」——虫蛀的木纹缝里，竟透出一缕缕细碎的月光。',
  box_origin_rice:
    '十一岁那年家里换了台新电饭煲，纸箱里除了说明书和饭勺，还多搭了这只巴掌大的朽木小盒。娘嫌它土气像旧货市场捡的，随手搁在橱柜顶上，一搁就是五年灰。今夜你正温书，只听厨房「咚」的一声轻响——那只赠品木盒滚了下来，裂开的木缝里渗着清清冷冷的月光，比电饭煲的面板还亮。',
  box_origin_mentor:
    '七岁那年走街串巷收旧书的老先生临走前，把这只木匣硬塞进你怀里，笑着说「这物件跟了我半生没认主，跟你投眼缘，别拿去换糖吃」。此后八年它一直压在你的旧书堆底下，连漆都掉光了。今晚月色正浓，压在最上面的那本旧字典忽然被推开——木匣自己开了一线，里面亮起了月光。',
  box_origin_stall:
    '八岁那年你在庙会旧货摊上花三块钱买下这只掉漆的小木盒，回家用它装了半盒子玻璃弹珠，一玩就是好几年。十六岁生辰这夜，盒里的弹珠忽然一颗颗滚到一边，像在给什么东西让路——紧接着，一缕银亮的月光从盒底慢慢升了起来。',
  box_origin_found:
    '小时候老宅翻修院墙，你在墙根挖土玩时刨出了这只裹着油纸的小木匣。爹看了看只当是前人埋的针线盒，随手丢给了你。这些年你把它藏在床底下装卡片，从来没打开过。十六岁这夜，床底忽然亮起一片柔柔的光，你趴下去看，正看见匣盖上那道古怪的圆纹亮得像一轮满月。',
  box_origin_dream:
    '昨晚你又做了那个重复过许多次的梦：月色很白，一位看不清面目的故人把一只小木盒放在你枕边，只说了两个字：「十六」。醒来时你笑自己魔怔了，直到今夜生辰——月光刚爬上窗台，枕边的空气里忽然浮出一只似曾相识的小木匣，静静地、一寸寸在你眼前显了形。',
};

const BOX_FALLBACK_TEXT =
  '十六岁生辰这夜，一位走街串巷的货郎歇在你家门口，从挑子最底下摸出一只不起眼的旧木盒，说是早年受一位故人所托，「遇到一个十六岁能看见盒中光的孩子，就把它交出去」。他将木盒递给你便挑担走了。你独坐灯下，指尖刚碰到盒面，里头忽然传来一声轻响，木纹间漫出了盈盈月光。';

export function boxResonanceText(run: SimRunState): string {
  for (const key of Object.keys(BOX_ORIGIN_TEXT)) {
    if (run.flags.includes(key)) return BOX_ORIGIN_TEXT[key];
  }
  return BOX_FALLBACK_TEXT;
}

const TEMPERAMENT_FLAGS: [string, TemperamentKey, number][] = [
  ['temper_kind', 'heart', 3],
  ['temper_cold', 'heart', -3],
  ['temper_bold', 'nerve', 3],
  ['temper_cautious', 'nerve', -3],
  ['temper_stubborn', 'will', 4],
  ['temper_open', 'will', -4],
  ['temper_worldly', 'worldly', 4],
  ['temper_free', 'worldly', -4],
];

export function syncTemperamentFlags(run: SimRunState): void {
  const t = run.temperament ?? {};
  const flagNames = new Set(TEMPERAMENT_FLAGS.map(([f]) => f));
  run.flags = run.flags.filter((f) => !flagNames.has(f));
  for (const [flag, key, threshold] of TEMPERAMENT_FLAGS) {
    const v = t[key] ?? 0;
    const active = threshold > 0 ? v >= threshold : v <= threshold;
    if (active && !run.flags.includes(flag)) run.flags.push(flag);
  }
}

export function applyTemperamentDelta(run: SimRunState, delta?: Partial<Record<TemperamentKey, number>>): void {
  if (!delta) return;
  const cur = { ...(run.temperament ?? {}) };
  for (const k of ['heart', 'nerve', 'will', 'worldly'] as TemperamentKey[]) {
    const d = delta[k];
    if (typeof d !== 'number' || !Number.isFinite(d)) continue;
    cur[k] = Math.max(-12, Math.min(12, (cur[k] ?? 0) + d));
  }
  run.temperament = cur;
  syncTemperamentFlags(run);
}

export function temperamentSummary(run: SimRunState): string {
  const t = run.temperament ?? {};
  const parts: string[] = [];
  const h = t.heart ?? 0, n = t.nerve ?? 0, w = t.will ?? 0, wd = t.worldly ?? 0;
  if (h >= 3) parts.push('仁厚'); else if (h <= -3) parts.push('外冷内利');
  if (n >= 3) parts.push('果敢'); else if (n <= -3) parts.push('谨慎');
  if (w >= 4) parts.push('执拗'); else if (w <= -4) parts.push('豁达');
  if (wd >= 4) parts.push('进取重功名'); else if (wd <= -4) parts.push('淡泊');
  return parts.length > 0 ? parts.slice(0, 3).join('而') : '纯真未定';
}

const HEART_POS = [
  '你嘴上没多说什么，事后却惦记了很久，总想着下次遇上类似的事，自己还能不能多帮一把手。',
  '旁人记得的是事情的结果，你记住的却是其中人的难处——这一点，往后很多年都没有变。',
];
const HEART_NEG = [
  '你在心里悄悄把人情账算了一遍：不欠人的，也不白便宜谁。',
  '你没把这事说给别人听，只在心里把界线又划清楚了一分。',
];
const NERVE_POS = [
  '别人还在瞻前顾后，你心里那把火已经替你拿了主意。',
  '你后知后觉才觉得有点险，可奇怪的是，手心冒汗的同时，你竟觉得痛快。',
];
const NERVE_NEG = [
  '你把前后的路都想了一圈，确认哪边更稳妥，才肯把脚迈出去。',
  '你不是胆小，只是不喜欢打没把握的仗——这一点你很早就认清楚了。',
];
const WILL_POS = [
  '旁人说得再有道理，你心里认定的那一处，还是要自己去撞一撞才肯服。',
  '你嘴上应承得痛快，转过身来，脚下走的仍是早先想好的那条路。',
];
const WILL_NEG = [
  '你不太喜欢争一时长短，别人多说两句，你摆摆手就去忙自己的事了。',
  '什么时候该顶上去、什么时候犯不着硬碰硬，你分得清楚，也很少为此跟人红脸。',
];
const WORLDLY_POS = [
  '对你来说，工钱按时发、存款月月涨，比什么好听的话都管用。',
  '想要体面就得手里有本钱，这笔账你从年轻起就算得清楚。',
];
const WORLDLY_NEG = [
  '评职称、抢功劳这些事你没太上心，下班铃一响，你总是头一个收拾东西回家的。',
  '在你看来，手里有点余钱、晚上睡得着觉，日子就算过得去。',
];

const LOW_INT_TAILS = [
  '你嘴笨，讲不出那些弯弯绕绕的道理，只把别人交代的事又掰着手指头核对了两遍。',
  '别人一句话拐三个弯，你只听了最直白的那个意思——说来也怪，反倒少了许多睡不着的心事。',
  '有些门道你没琢磨明白，索性认下「不懂就学」四个字，把要紧的那点注意事项一笔一画抄在了掌心。',
  '旁边人笑你想得简单，你也跟着嘿嘿笑，觉得想得简单些，晚上睡得倒香。',
];

export interface FlavorOptions {
  allowFlourish?: boolean;
}

function isPlainMortalEvent(ev: EventDef): boolean {
  return (
    ev.world === 'mortal' &&
    !ev.anomalyTag &&
    !ev.genre &&
    !ev.id.startsWith('mx_') &&
    ev.type !== '修仙'
  );
}

function marketFinaleBody(run: SimRunState): string {
  if (run.flags.includes('m_route_home')) {
    return '这间临街小铺你守了三十多年，从踩缝纫机改裤脚干到帮人缝被子、换拉链。如今铺子里掌针的是侄女，你每天早上还是习惯过来坐半个钟头，擦一擦那台老缝纫机。门口那条街拆了一半、翻新了一半，老主顾进来还是喊你当年的小名。';
  }
  if (run.flags.includes('m_route_south')) {
    return '你在南边干了十九年，从流水线上的车工熬到自己的档口，赔过一回大的，后来慢慢又挣了回来。五十岁那年你把档口盘给徒弟，带着攒下的钱回了老家县城，买了套离菜市场近的房子。当年那张南下的硬座车票还夹在存折里，票面字迹早磨花了。';
  }
  return '老厂五年前彻底关了，下岗名单上你是倒数第二批。后来你在菜市场后街支了个修电器的小摊，电扇、电饭煲、旧电视都修，价钱收得公道。逢年过节，当年车间里带过的几个徒弟会拎着酒菜过来，在你那张油腻的小方桌上喝到半夜。';
}

function wuxiaFinaleBody(run: SimRunState): string {
  if (run.flags.includes('w_escort')) {
    return '你在长风镖局走了二十六年镖，最后十年做了总镖头。四十八岁那年冬天走最后一趟西路，左肩中了一镖，回来就把镖旗交给大徒弟了。如今你住在镖局后院，每天教趟子手扎马步、认路引。走镖那几年攒下的腰伤一到阴天就疼，可南北十九条道上你走过的每一处地名，张口就来。';
  }
  if (run.flags.includes('w_sect')) {
    return '你在洗剑池畔教了二十四年剑。门下出师的四十七个弟子里，有三个在府城开了武馆，两个入了六扇门当差，其余的回乡种田做买卖。你教徒弟头一条规矩从没改过：剑出鞘前先想清楚，这一剑是不是非出不可。';
  }
  return '你没去过洛阳争什么盟主，一辈子就在城南铁拳武馆教拳。穷人家的孩子来学，米粮随拿多少算多少，实在交不起就留下扫地抵。城里混混打架都得绕开武馆这条街——不是怕你名号大，是街面上大半店铺的老板小时候都挨过你的戒尺。';
}

const BIRTH_GENDER_LINES: Record<'male' | 'female' | 'intersex', string[]> = {
  male: [
    '接生婆把你洗干净裹进小被里，笑着朝外头报喜：是个小男娃，嗓门亮，腿脚蹬得有劲。',
    '折腾了大半夜，屋里总算传出响亮的啼哭——添了个小男娃，你爹搓着手在门口转了好几圈才敢进来抱。',
    '是个小男娃。你娘累得睁不开眼，还要侧过头看一眼，伸手碰了碰你攥紧的小拳头。',
  ],
  female: [
    '接生婆把你洗干净裹进小被里，笑着朝外头报喜：是个小女娃，眉眼齐整，哭起来脆生生的。',
    '折腾了大半夜，屋里总算传出啼哭——添了个小女娃，你爹搓着手在门口转了好几圈才敢进来抱。',
    '是个小女娃。你娘累得睁不开眼，还要侧过头看一眼，伸手碰了碰你攥紧的小拳头。',
  ],
  intersex: [
    '是个特别的孩子。接生婆愣了一下又仔细看了看，轻声跟你爹娘说身子骨看着结实，你爹只说平安生下来就好。',
    '爹娘抱过你看了半晌，知道这孩子天生与旁人有些不一样。你娘把你往怀里拢了拢，说先平平安安养大再说。',
    '是个天生有些特别的小娃娃。接生婆压低声音交代了几句，你爹摆摆手只问了一句：能吃能睡就好，别的以后再说。',
  ],
};

// 高频日常按题材区分的开篇句变体：同一段日常在不同题材、不同年份换一种起笔，降低复读感
const GENRE_DAILY_OPENERS: Record<LifeGenre, string[]> = {
  classic: [
    '日子照旧往前淌，谁也没料到会有这一出。',
    '那年月，街坊间的消息传得比风还快。',
    '寻常得不能再寻常的一天，事情就这么找上了门。',
  ],
  market: [
    '长街上的铺面刚卸下门板。',
    '那年头，县城里的日子一天一个样。',
    '街口的大喇叭又响了一阵，人来人往正热闹。',
  ],
  wuxia: [
    '江湖上的风声，总比茶凉得还快。',
    '城门口贴出的告示，浆糊都还没干透。',
    '茶肆里正热闹，走镖歇脚的人把消息带了进来。',
  ],
};

function dailyGenreOpener(ev: EventDef, run: SimRunState): string {
  if (!ev.tags?.includes('daily')) return '';
  const pool = GENRE_DAILY_OPENERS[run.genre ?? 'classic'] ?? GENRE_DAILY_OPENERS.classic;
  const r = createRng(`${run.seed}:opener:${ev.id}:${run.age}`)();
  if (r < 0.4) return '';
  return pool[Math.floor(r * 100) % pool.length];
}

export function personalizeEventBody(ev: EventDef, run: SimRunState): string {
  if (ev.id === 'mx_entry_box_resonance') return boxResonanceText(run);
  if (ev.id === 'm_line_finale') return marketFinaleBody(run);
  if (ev.id === 'w_line_finale') return wuxiaFinaleBody(run);
  let text = renderNpcTokens(ev.text ?? '', run);
  // 自指性别成语轻校正：女性与双性命盘不套「男儿」自称（路人对男儿志的讨论也顺势中性化）
  text = text.replace(/男儿志在四方/g, run.gender === 'male' ? '男儿志在四方' : '此身志在四方');
  const opener = dailyGenreOpener(ev, run);
  if (opener) text = `${opener}${text}`;
  if (ev.world === 'mortal' && !ev.anomalyTag && isRomanceEvent(ev)) {
    text = personalizeGenderWording(text, run);
  }
  // 仅给「初生卡」补性别报喜句：满月、取名等 0 岁选项卡或跨岁风险卡不再错加接生台词
  const isBirthCard = ev.ageRange[0] === 0 && ev.ageRange[1] === 0 && !(ev.options && ev.options.length > 0);
  if (run.age === 0 && isBirthCard && ev.world === 'mortal' && !ev.anomalyTag) {
    if (!/男娃|女娃|男孩|女孩|小子|小姑娘|小闺女/.test(text)) {
      const pool = BIRTH_GENDER_LINES[run.gender] ?? BIRTH_GENDER_LINES.male;
      const r = createRng(`${run.seed}:birth-gender:${ev.id}`)();
      const line = pool[Math.floor(r * pool.length) % pool.length];
      text = text ? `${text}${line}` : line;
    }
  }
  // 低智力的正文轻点缀：12 岁往后才添加（幼儿听不懂话只因年幼），写成自然叙事句不加括号
  if (run.age >= 12 && isPlainMortalEvent(ev) && (run.attributes.intelligence ?? 5) <= 2 && ev.options && ev.ageRange[1] >= 12) {
    const r = createRng(`${run.seed}:body-lowint:${ev.id}`)();
    if (r < 0.2) {
      text += '旁人说得热闹，你只把跟自己最要紧的那一句牢牢记在了心里。';
    }
  }
  return text;
}

export function personalizeOutcomeText(baseText: string, ev: EventDef, run: SimRunState, allowFlourish: boolean): string {
  let text = renderNpcTokens(baseText, run);
  if (ev.world === 'mortal' && !ev.anomalyTag && isRomanceEvent(ev)) {
    text = personalizeGenderWording(text, run);
  }
  // 12 岁以前的童年岁月保持纯粹童真描述，不提前挂成人式性情/低智评语，让人物有成长弧线
  if (!text || !allowFlourish || run.age < 12) return text;
  if (ev.anomalyTag || ev.id.startsWith('mx_') || ev.tags?.includes('box_origin') || ev.npcRole) return text;

  const r1 = createRng(`${run.seed}:flavor:${run.age}:${ev.id}:${ev.world}`)();
  const t = run.temperament ?? {};
  const candidates: { v: number; pool: string[] }[] = [
    { v: t.heart ?? 0, pool: (t.heart ?? 0) >= 3 ? HEART_POS : HEART_NEG },
    { v: t.nerve ?? 0, pool: (t.nerve ?? 0) >= 3 ? NERVE_POS : NERVE_NEG },
    { v: t.will ?? 0, pool: (t.will ?? 0) >= 4 ? WILL_POS : WILL_NEG },
    { v: t.worldly ?? 0, pool: (t.worldly ?? 0) >= 4 ? WORLDLY_POS : WORLDLY_NEG },
  ];
  const strong = candidates.filter((c) => Math.abs(c.v) >= 4 && c.pool.length > 0);
  if (isPlainMortalEvent(ev) && strong.length > 0 && r1 < 0.34) {
    const chosen = strong[Math.floor(r1 * 97) % strong.length];
    const pool = chosen.pool;
    text += pool[Math.floor(createRng(`${run.seed}:flavor-pick:${ev.id}:${run.age}`)() * pool.length)];
    return text;
  }

  if (isPlainMortalEvent(ev) && (run.attributes.intelligence ?? 5) <= 2 && r1 < 0.3) {
    const pick = LOW_INT_TAILS[Math.floor(createRng(`${run.seed}:lowint-pick:${ev.id}:${run.age}`)() * LOW_INT_TAILS.length)];
    text += pick;
  }
  return text;
}

export function buildInterludeSummary(
  startAge: number,
  endAge: number,
  spanRecords: SimEventRecord[],
  run: SimRunState,
): string {
  const span = Math.max(1, endAge - startAge);
  const usable = spanRecords.filter((r) => !r.died && r.age > startAge && r.age <= endAge);
  const seen = new Set<string>();
  const frags: string[] = [];
  for (let i = 0; i < usable.length && frags.length < 3; i++) {
    const idx = Math.floor((i * usable.length) / Math.min(usable.length, 4));
    const r = usable[Math.min(usable.length - 1, idx)];
    if (!r || seen.has(r.eventId)) continue;
    seen.add(r.eventId);
    frags.push(`${r.age} 岁前后的「${r.title}」`);
  }
  const t = temperamentSummary(run);
  const temperSentence =
    t === '纯真未定'
      ? '旁人对你的评价还不固定，有人说你老实，也有人觉得你有主见。'
      : `相熟的人提起你，都说你是个${t}的人。`;
  const variant = Math.floor(createRng(`${run.seed}:interlude:${startAge}:${endAge}`)() * 3);
  if (frags.length === 0) {
    if (variant === 0) {
      return `从 ${startAge} 岁到 ${endAge} 岁，这 ${span} 年多是吃饭睡觉、跑腿干活、逢年过节走亲访友的平常日子，没摊上什么大灾，也没撞上什么横财。${temperSentence}转眼已到 ${endAge} 岁，前头又有新的事找上门来。`;
    }
    if (variant === 1) {
      return `${startAge} 到 ${endAge} 岁这几年过得平平顺顺，存折没多出一大截，也没欠下一屁股债。${temperSentence}日子翻到了 ${endAge} 岁这一页，新的麻烦已经在路上了。`;
    }
    return `一晃到了 ${endAge} 岁。从 ${startAge} 岁算起的这 ${span} 年里，最大的花销是家里添的几件物件，最大的乐子是逢年过节那几顿团圆饭。${temperSentence}这不，没等你歇口气，新的事又来了。`;
  }
  const fragList = frags.length === 1 ? frags[0] : `${frags.slice(0, -1).join('、')}和${frags[frags.length - 1]}`;
  if (variant === 0) {
    return `${startAge} 岁到 ${endAge} 岁这 ${span} 年间，值得记上一笔的有${fragList}，其余日子就是上班下学、柴米油盐地过下来了。${temperSentence}到了 ${endAge} 岁，又有新的事摆到了面前。`;
  }
  if (variant === 1) {
    return `回头数这 ${span} 年（${startAge} 至 ${endAge} 岁），旁人记得最清楚的还是${fragList}。剩下的大多是重复了上千遍的日常。${temperSentence}新的一道坎已经横在眼前。`;
  }
  return `${startAge} 岁往后这几年，你主要忙的是${fragList}。账本上进出相抵，人也从 ${startAge} 岁长到了 ${endAge} 岁。${temperSentence}眼下一桩新事等着拿主意。`;
}

// 折尾回望：翻入新一折时，为刚走过的一折摘出最要紧的几笔，把静态转场文案变成属于此生的回顾
export function chapterRecap(run: SimRunState, chapterIndex: number): string | null {
  const meta = LIFE_CHAPTERS.find((c) => c.index === chapterIndex);
  if (!meta) return null;
  const records = run.history.filter(
    (h) => !h.died && h.age >= meta.minAge && h.age <= Math.min(meta.maxAge, run.age),
  );
  if (records.length === 0) return null;
  const picks = records
    .map((h, i) => {
      let s = i * 0.01;
      if (h.key) s += 8;
      if (h.echoLine) s += 7;
      if (h.npcRole) s += 5;
      if (h.chosenOption) s += 3;
      if (h.rarity === 'epic' || h.rarity === 'legendary') s += 3;
      if (h.anomalyTag) s += 2;
      return { h, s };
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .sort((a, b) => a.h.age - b.h.age)
    .map((x) => `${x.h.age} 岁「${x.h.title}」`);
  const joined = picks.length === 1 ? picks[0] : `${picks.slice(0, -1).join('、')}和${picks[picks.length - 1]}`;
  const t = temperamentSummary(run);
  const temper = t === '纯真未定' ? '那时的你还没被岁月定下模样' : `旁人说起你，已是个${t}的人`;
  return `这一折里，你走过了 ${records.length} 段际遇，最要紧的是${joined}。${temper}。`;
}

// 当前进行中的未完结母题/伏笔，给出不剧透结果的悬念提示
export function activeMysteryHint(run: SimRunState): string | null {
  if (run.flags.includes('box_origin_rice') && !run.flags.includes('entered_cultivation') && run.age >= 11 && run.age <= 16) {
    return '橱柜顶上那只买电饭煲送的旧木盒已经落了好几年灰，你总恍惚觉得它还有哪里不太一样……';
  }
  if (run.flags.some((f) => f.startsWith('box_origin_')) && !run.flags.includes('entered_cultivation') && run.age >= 11 && run.age <= 16) {
    return '小时候得来的那只旧木匣，近来夜里偶尔像有月光在木头里面轻轻晃……';
  }
  if (run.flags.includes('m_stall_seed') && !run.flags.includes('m_line_done')) {
    return '家里那门小生意最近货源不稳，爹娘吃饭时总商量这摊子往后还要不要接着做。';
  }
  if (run.flags.includes('w_blade_seed') && !run.flags.includes('w_line_done')) {
    return '城里近来外乡人多了，茶楼里都在传北边镖局和门派起了冲突，当年教你使兵刃的人叮嘱过的话又在你耳边响起。';
  }
  if (run.flags.includes('met_mentor')) {
    const m = getNpc(run, 'mentor');
    if (m) return `引路人 ${m.name} 曾说你「命里有一道关要自己过」，这句话近来总在你闲下来时冒出来。`;
  }
  return null;
}

// 回响 2.0：五条主线回响的标签与配色
export const ECHO_LINE_META: Record<EchoLine, { label: string; short: string; color: string; ink: string; bg: string; border: string }> = {
  book: { label: '书香回响', short: '书香', color: '#e9d5ff', ink: 'var(--echo-book-ink)', bg: 'rgba(147,197,253,0.12)', border: 'rgba(147,197,253,0.45)' },
  wuxia: { label: '武道回响', short: '武道', color: '#fde68a', ink: 'var(--echo-wuxia-ink)', bg: 'rgba(251,191,36,0.12)', border: 'rgba(251,191,36,0.45)' },
  trade: { label: '商路回响', short: '商路', color: '#bbf7d0', ink: 'var(--echo-trade-ink)', bg: 'rgba(74,222,128,0.12)', border: 'rgba(74,222,128,0.45)' },
  family: { label: '亲情回响', short: '亲情', color: '#fecdd3', ink: 'var(--echo-family-ink)', bg: 'rgba(251,113,133,0.12)', border: 'rgba(251,113,133,0.45)' },
  wound: { label: '旧伤回响', short: '旧伤', color: '#fdba74', ink: 'var(--echo-wound-ink)', bg: 'rgba(251,146,60,0.12)', border: 'rgba(251,146,60,0.45)' },
};

export function isEchoEvent(ev: Pick<EventDef, 'id' | 'tags' | 'echoLine' | 'conditions'>): boolean {
  if (ev.echoLine) return true;
  if (ev.tags?.includes('echo')) return true;
  if (ev.id.startsWith('echo_')) return true;
  return Boolean(ev.conditions?.flagsAny && /_seed|_done|echo|thread_/.test(ev.conditions.flagsAny.join(' ')));
}

export function echoLineOf(ev: Pick<EventDef, 'echoLine' | 'id' | 'tags' | 'conditions'>): EchoLine | null {
  if (ev.echoLine) return ev.echoLine;
  const joined = `${ev.id} ${(ev.tags ?? []).join(' ')} ${(ev.conditions?.flagsAny ?? []).join(' ')}`;
  if (/thread_book|math_seed|math_award|art_seed|art_talent|stargazer|lyric_writer|good_student|scholar/.test(joined)) return 'book';
  if (/thread_wuxia|sports_pride|swim_skill|stood_ground|w_blade|w_line|escort|martial/.test(joined)) return 'wuxia';
  if (/thread_trade|self_made|entrepreneur|tycoon|m_stall|m_line|wealthy|elite_career/.test(joined)) return 'trade';
  if (/thread_family|family_warm|golden_marriage|filial|caregiver|mature_early|wise_parent/.test(joined)) return 'family';
  if (/thread_wound|fracture|chronic|health_neglect|burnout|alcohol|old_injury/.test(joined)) return 'wound';
  return null;
}

export function npcBondLabel(bond: number): string {
  if (bond >= 18) return '一生知己';
  if (bond >= 10) return '时常挂念';
  if (bond >= 3) return '仍有来往';
  if (bond > -3) return '渐行渐远';
  if (bond > -10) return '心存芥蒂';
  return '早已陌路';
}

export interface LifeHighlight {
  record: SimEventRecord;
  line: EchoLine | null;
  label: string;
  blurb: string;
}

// 结算页「这一生最念的一件事」：从一生际遇里挑出最有回响的一笔（主线回响、人物牵绊、命运抉择优先）
export function pickLifeHighlight(run: SimRunState): LifeHighlight | null {
  let candidates = run.history.filter((h) => !h.died && h.age >= 3);
  if (candidates.length === 0) candidates = run.history;
  if (candidates.length === 0) return null;
  let best: SimEventRecord = candidates[0];
  let bestScore = -Infinity;
  candidates.forEach((h, idx) => {
    let s = idx * 0.02;
    if (h.echoLine) s += 12;
    else if (h.eventId.startsWith('echo_')) s += 7;
    if (h.npcRole) s += 8;
    if (h.chosenOption) s += 4;
    if (h.key) s += 5;
    if (h.rarity === 'epic' || h.rarity === 'legendary') s += 4;
    if (h.anomalyTag) s += 3;
    const textLen = (h.outcomeText ?? '').length;
    s += Math.min(3, textLen / 40);
    if (s > bestScore) {
      bestScore = s;
      best = h;
    }
  });
  const line = best.echoLine ?? null;
  const label = line
    ? ECHO_LINE_META[line].label
    : best.npcRole
      ? best.npcRole === 'friend'
        ? '故友旧约'
        : best.npcRole === 'rival'
          ? '一生之敌'
          : best.npcRole === 'mentor'
            ? '师恩难忘'
            : '少年心事'
      : best.chosenOption
        ? '命运落笔'
        : '岁月留痕';
  const raw = best.outcomeText || best.text;
  const blurb = raw.length > 96 ? `${raw.slice(0, 96)}……` : raw;
  return { record: best, line, label, blurb };
}

// 人物结局判词：按羁绊深浅，为每位常驻 NPC 补一句「后来」
export function npcEpilogue(run: SimRunState, role: NpcRole): string {
  const n = getNpc(run, role);
  if (!n) return '';
  const name = n.name;
  const bond = n.bond;
  // 关系结局分支：长卷客串卡里若在人生半途把这段关系落定，判词改为对应的归宿
  if (run.flags.includes(`bond_ending_${role}`)) {
    if (role === 'friend') return `后来你和${name}把当年没说完的话都说完了，两家院子挨着，屋檐下的灯夜夜亮着——这一回，谁也没先走。`;
    if (role === 'crush') return `后来你还是把当年那半句话说给了${name}听，往后的每个冬天，都有人替你留一盏灯。`;
    if (role === 'mentor') return `后来${name}把这半生的本事与遗憾一并交给了你，你替他守着那盏灯，也替他看着后来的年轻人。`;
    return `后来你和${name}在一张桌上把旧账翻了个干净，从此世上少了一个对手，多了一个肯替你说真话的人。`;
  }
  if (role === 'friend') {
    if (bond >= 10) return `后来，${name}搬得不远，隔三差五来敲门，两家人处成了亲戚。`;
    if (bond >= 3) return `后来各忙各的，逢年过节，${name}总还记得捎来一句问候。`;
    if (bond > -3) return `后来联系渐渐少了，偶尔在街上遇见，还能认出彼此。`;
    return `后来为一件旧事断了来往，这个名字却一直没从记忆里挪走。`;
  }
  if (role === 'crush') {
    if (bond >= 10) return `年少时没说完的那半句话，后来有了一生的时间去说。`;
    if (bond >= 3) return `后来各自成家，偶尔想起，仍是当年那副模样。`;
    if (bond > -3) return `后来在人群里远远见过一面，谁也没有先开口。`;
    return `后来再没有消息，只留下一个翻旧书时会想起的名字。`;
  }
  if (role === 'mentor') {
    if (bond >= 10) return `后来每逢难处，你仍会想起${name}当年说过的那句话。`;
    if (bond >= 3) return `逢年过节，你总会去看望${name}，坐一坐，说上几句话。`;
    if (bond > -3) return `后来${name}老了，话也少了，可你一直记着这份引路的情。`;
    return `后来师徒疏远，可你如今走的许多路，仍是因他而起。`;
  }
  if (bond >= 10) return `斗了一辈子，到头来最懂你的，反而是${name}。`;
  if (bond >= 3) return `后来较量少了，见面倒能坐下来喝一杯。`;
  if (bond > -3) return `后来各奔前程，谁也不服谁，却也各自记得对方。`;
  return `后来${name}再没有出现，可你每走一步，都像还在跟他较劲。`;
}

export interface NpcRosterEntry {
  role: NpcRole;
  roleLabel: string;
  name: string;
  bond: number;
  bondLabel: string;
  trait: string;
  epilogue: string;
  trail: { age: number; bond: number }[];
  endingLocked: boolean;
}

export function npcRoster(run: SimRunState): NpcRosterEntry[] {
  const roleLabels: Record<NpcRole, string> = {
    friend: '邻家玩伴',
    rival: '命中对手',
    mentor: '引路师父',
    crush: '少年初恋',
  };
  const order: NpcRole[] = ['friend', 'crush', 'mentor', 'rival'];
  return order
    .map((role) => {
      const n = getNpc(run, role);
      if (!n) return null;
      return {
        role,
        roleLabel: roleLabels[role],
        name: n.name,
        bond: n.bond,
        bondLabel: npcBondLabel(n.bond),
        trait: n.trait,
        epilogue: npcEpilogue(run, role),
        trail: n.bondTrail ?? [],
        endingLocked: run.flags.includes(`bond_ending_${role}`),
      };
    })
    .filter(Boolean) as NpcRosterEntry[];
}

// 五折人生回顾长卷：按五折分节，摘出真正改变命运的路口（有亲手抉择、回响、命运抉择或稀有转折），连后果一并列出
export interface ChroniclePoint {
  age: number;
  title: string;
  choice?: string;
  consequence: string;
  line: EchoLine | null;
  death?: boolean;
}

export interface ChronicleChapter {
  index: number;
  numeral: string;
  title: string;
  rangeLabel: string;
  motto: string;
  points: ChroniclePoint[];
}

export function lifeChronicle(
  run: Pick<SimRunState, 'history' | 'age'> & Partial<Pick<SimRunState, 'flags'>>,
): ChronicleChapter[] {
  const history = run.history ?? [];
  const scoreOf = (h: SimEventRecord, idx: number): number => {
    let s = idx * 0.01;
    if (h.chosenOption) s += 6;
    if (h.key) s += 5;
    if (h.echoLine) s += 5;
    if (h.rarity === 'epic' || h.rarity === 'legendary') s += 3;
    if (h.anomalyTag) s += 2;
    if (h.died) s += 4;
    if (h.flagsAdded?.some((f) => f.startsWith('thread_') || f.startsWith('saga_') || f.startsWith('chapter_'))) s += 3;
    return s;
  };
  const chapters = LIFE_CHAPTERS.map((meta) => {
    const inChapter = history
      .map((h, idx) => ({ h, idx, s: scoreOf(h, idx) }))
      .filter((x) => x.h.age >= meta.minAge && x.h.age <= meta.maxAge)
      .sort((a, b) => b.s - a.s || a.h.age - b.h.age);
    const picked = inChapter.slice(0, 2).filter((x) => x.h.chosenOption || x.h.key || x.h.echoLine || x.h.died);
    const points: ChroniclePoint[] = picked
      .sort((a, b) => a.h.age - b.h.age)
      .map(({ h }) => {
        const raw = h.died ? (h.deathText ?? h.outcomeText ?? h.text) : (h.outcomeText || h.text);
        const consequence = raw.length > 74 ? `${raw.slice(0, 74)}……` : raw;
        return {
          age: h.age,
          title: h.title,
          choice: h.chosenOption,
          consequence,
          line: h.echoLine ?? null,
          death: h.died || undefined,
        };
      });
    return {
      index: meta.index,
      numeral: meta.numeral,
      title: meta.title,
      rangeLabel: meta.rangeLabel,
      motto: meta.motto,
      points,
    };
  });
  // 若全篇路口超过五个，按评分保留最要紧的五处
  const flat = chapters.flatMap((ch) => ch.points.map((p) => ({ ch, p })));
  if (flat.length > 5) {
    const keep = new Set(
      flat
        .map((x, i) => ({
          key: `${x.ch.index}:${x.p.age}:${x.p.title}`,
          s: (x.p.choice ? 6 : 0) + (x.p.line ? 5 : 0) + (x.p.death ? 4 : 0) - i * 0.01,
        }))
        .sort((a, b) => b.s - a.s)
        .slice(0, 5)
        .map((x) => x.key),
    );
    for (const ch of chapters) {
      ch.points = ch.points.filter((p) => keep.has(`${ch.index}:${p.age}:${p.title}`));
    }
  }
  return chapters;
}
