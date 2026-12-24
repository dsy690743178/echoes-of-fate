import type {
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
}

export const LIFE_CHAPTERS: ChapterMeta[] = [
  { index: 1, numeral: '第一折', title: '旧巷襁褓', rangeLabel: '0–12 岁', minAge: 0, maxAge: 12, motto: '人间初见，岁月尚浅' },
  { index: 2, numeral: '第二折', title: '少年意气', rangeLabel: '13–18 岁', minAge: 13, maxAge: 18, motto: '风过林梢，心事初长' },
  { index: 3, numeral: '第三折', title: '初入红尘', rangeLabel: '19–30 岁', minAge: 19, maxAge: 30, motto: '背起行囊，人海问路' },
  { index: 4, numeral: '第四折', title: '中年风浪', rangeLabel: '31–52 岁', minAge: 31, maxAge: 52, motto: '肩上有山，眼里有光' },
  { index: 5, numeral: '第五折', title: '岁月回响', rangeLabel: '53 岁往后', minAge: 53, maxAge: 100000, motto: '灯火可归，来路成诗' },
];

export function chapterForAge(age: number): ChapterMeta {
  return LIFE_CHAPTERS.find((c) => age >= c.minAge && age <= c.maxAge) ?? LIFE_CHAPTERS[LIFE_CHAPTERS.length - 1];
}

const FRIEND_NAMES = ['陈麦生', '林阿禾', '周小满', '赵立冬', '许青禾', '何大江', '苏念桥', '宋知夏', '郑晚舟', '方予安', '唐见微', '孟春山'];
const RIVAL_NAMES = ['韩铁山', '罗成岳', '邵平川', '杜衡舟', '高望北', '石敢川', '梁笑虎', '季寒松', '牛大川', '任长风'];
const MENTOR_NAMES = ['沈既白', '顾松年', '钟离谨', '陆怀舟', '闻人渡', '梅守拙', '裴砚声', '齐半山'];
const FRIEND_TRAITS = ['热心肠，嘴上拌嘴心里最软', '性子稳，答应你的事一定做到', '鬼点子多，总爱拉着你往前闯', '精打细算，把情义看得最重'];
const RIVAL_TRAITS = ['要强好胜，凡事都要跟你比一头', '嘴巴毒，心眼却不坏', '心气高，最受不了你在他前头', '拧巴认死理，却又极讲旧日情分'];
const MENTOR_TRAITS = ['外冷内热，看人极准', '行事散漫，紧要关头最靠得住', '话少但句句扎在理上', '旧派脾气，最看重一个「信」字'];

function pickFrom<T>(arr: T[], r: number): T {
  return arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
}

export function generateNpcs(seed: string): NpcState[] {
  const rand = createRng(`${seed}:npcs`);
  const friend = pickFrom(FRIEND_NAMES, rand());
  let rival = pickFrom(RIVAL_NAMES, rand());
  if (rival === friend) rival = RIVAL_NAMES[(RIVAL_NAMES.indexOf(rival) + 3) % RIVAL_NAMES.length];
  const mentor = pickFrom(MENTOR_NAMES, rand());
  return [
    { role: 'friend', name: friend, trait: pickFrom(FRIEND_TRAITS, rand()), bond: 4, ageOffset: rand() < 0.5 ? -1 : 1 },
    { role: 'rival', name: rival, trait: pickFrom(RIVAL_TRAITS, rand()), bond: -2, ageOffset: rand() < 0.5 ? -2 : 2 },
    { role: 'mentor', name: mentor, trait: pickFrom(MENTOR_TRAITS, rand()), bond: 0, ageOffset: 24 + Math.floor(rand() * 12) },
  ];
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
  const traitOf = (role: NpcRole) => getNpc(run, role)?.trait ?? '重情义';
  // 长辈统一以奶奶形象出现（与原「她自己」指代一致）；玩家自身称谓按真实性别动态生成，杜绝「爸爸/妈妈」斜杠模板
  const elderKin = '奶奶';
  const selfParent = run.gender === 'female' ? '妈妈' : '爸爸';
  const selfChild = run.gender === 'female' ? '闺女' : '儿子';
  const selfTitle = run.gender === 'female' ? '妈' : '爸';
  return text
    .replace(/\{npc_friend\}/g, friend)
    .replace(/\{npc_rival\}/g, rival)
    .replace(/\{npc_mentor\}/g, mentor)
    .replace(/\{npc_friend_trait\}/g, traitOf('friend'))
    .replace(/\{npc_rival_trait\}/g, traitOf('rival'))
    .replace(/\{npc_mentor_trait\}/g, traitOf('mentor'))
    .replace(/\{elder_kin\}/g, elderKin)
    .replace(/\{self_parent\}/g, selfParent)
    .replace(/\{self_child\}/g, selfChild)
    .replace(/\{self_title\}/g, selfTitle)
    // 兜底：任何漏配的英文占位符一律替换为中文「故人」，绝不让大括号英文出现在玩家面前
    .replace(/\{[a-zA-Z_][a-zA-Z0-9_]*\}/g, '故人')
    .replace(/太爷爷\/太奶奶/g, '祖辈老人')
    .replace(/爷爷你吃/g, '您尝尝');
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
  '你不太喜欢争一时长短，换个角度一想，心里也就松快放下了。',
  '你知道什么时候该顶上去，也知道什么时候不必硬拗——这份通透，让你省了许多内耗。',
];
const WORLDLY_POS = [
  '日子要有看得见摸得着的奔头，这是你心里最踏实的一条理。',
  '你心里明镜似的：想要体面，就得一步步把筹码挣到自己手里。',
];
const WORLDLY_NEG = [
  '名利场上的热闹你没太往心里去，倒是傍晚吹进窗的凉风让你记了很久。',
  '在你看来，钱够花、觉够睡、心里不慌，就是顶好的光景了。',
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
    return '你守了一辈子的临街小铺，后来成了这条街远近闻名的小店。如今铺子里掌针的已是晚辈或徒弟，你每天上午踱过去喝壶茶，摸一摸那台上了油的老缝纫机。旁人聊起这条街几十年的变迁都绕不开你的名字，你只笑着摆手——当年娘在缝纫机旁给你缝裤边的那盏灯，到今天好像还没熄。';
  }
  if (run.flags.includes('m_route_south')) {
    return '你在南边闯过的那些年有赚有赔，后来把生意交给了年轻人，带着老伴回到了老家的小院。当年下火车时的车站早已扩建得你快认不出，你偶尔会翻出那张南下的旧车票根看看——这一生最值钱的不是存折上的数字，是当年敢背着一套缝纫工具上车的胆气，和眼前这一院子的晚风。';
  }
  return '老厂的牌子早换新了，但厂史纪念墙上还挂着你的老照片。逢年过节，带过的徒弟们轮流拎着水果上门来看你，进门喊一声「师父」。你泡上最好的茶听他们聊厂里的新机器、新年轻人——铁饭碗的时代过去了，可你手里的手艺和做人的口碑，谁也没能拿走。';
}

function wuxiaFinaleBody(run: SimRunState): string {
  if (run.flags.includes('w_escort')) {
    return '长风镖局的镖旗如今在南北十九座州府都能看见，新入行的趟子手提起老总镖头三个字都要肃然起敬。交印那天你只把贴身藏了半辈子的那半截暗青剑穗留了下来，夜里常摆在灯下看——半生走镖护过千金之财，也救过无名之人，临到老来最让你心安的，是当年接住了那条风雪夜里的命。';
  }
  if (run.flags.includes('w_sect')) {
    return '你在洗剑池畔教了半辈子剑，门下弟子如今遍布江湖：有成了一派掌门的，也有回乡开武馆过平凡日子的。每年重阳后山摆酒，各地赶回来的弟子围满一桌，一声声「师父」喊得你耳热。剑谱里未必每一式都记着你的名字，可你常说的「先做人再握剑」，已经流进了下一代人的剑里。';
  }
  return '你没做过天下盟主，名字也未必写进过兵器谱第一页，可城南那几条街的老街坊提起你，都会沏上最热的一壶茶。铁拳武馆门口的旧牌匾还是当年那三个字，穷苦人家的孩子来学拳依旧不收束脩。你坐在门槛上看夕阳落满青石板路——江湖人一辈子追名逐利，你走了一条最慢的路，却把日子过成了别人心里最暖的去处。';
}

export function personalizeEventBody(ev: EventDef, run: SimRunState): string {
  if (ev.id === 'mx_entry_box_resonance') return boxResonanceText(run);
  if (ev.id === 'm_line_finale') return marketFinaleBody(run);
  if (ev.id === 'w_line_finale') return wuxiaFinaleBody(run);
  let text = renderNpcTokens(ev.text, run);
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
      ? '你的心性还像一张慢慢晕开的宣纸，在晨昏冷暖里一寸寸染上属于自己的颜色。'
      : `身边与你熟稔的人都说，你如今越发是个${t}的人。`;
  if (frags.length === 0) {
    return `从 ${startAge} 岁到 ${endAge} 岁，这 ${span} 年像窗前移过的日影，一晃就到了 ${endAge} 岁。晨起暮落，柴米油盐，寻常日子被你过得有声有色。${temperSentence}再抬眼时，新的关口已经到了面前。`;
  }
  const fragText =
    frags.length === 1
      ? `${frags[0]}还历历在目`
      : `${frags.slice(0, -1).join('、')}，还有${frags[frags.length - 1]}，都还能想起几分当时的光景`;
  return `从 ${startAge} 岁到 ${endAge} 岁，岁月像溪水流过卵石——${fragText}。更多来不及细写的晨昏，都悄悄收进了你的眼底。${temperSentence}而此刻，新的关口已到了面前。`;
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
    return '家里这门小生意的起落像一根线，一头牵着你的从前，另一头不知要牵你到什么地方去。';
  }
  if (run.flags.includes('w_blade_seed') && !run.flags.includes('w_line_done')) {
    return '江湖上的风声一阵紧过一阵，当年教你握刀/握剑的那个人说过的话，你最近常想起。';
  }
  if (run.flags.includes('met_mentor')) {
    const m = getNpc(run, 'mentor');
    if (m) return `引路人 ${m.name} 曾说你「命里有一道关要自己过」，这句话近来总在你闲下来时冒出来。`;
  }
  return null;
}
