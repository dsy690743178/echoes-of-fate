import type { SimEventRecord, SimRunState } from '../types';
import { temperamentSummary } from './narrative';
import { computeDaoName } from '../utils/daoNameHelper';

function pickDistinctKeyEvents(history: SimEventRecord[]): SimEventRecord[] {
  const seenIds = new Set<string>();
  const out: SimEventRecord[] = [];
  for (const h of [...history].reverse()) {
    if (!h.key || seenIds.has(h.eventId)) continue;
    seenIds.add(h.eventId);
    out.push(h);
    if (out.length >= 10) break;
  }
  return out.reverse();
}

export interface LifeVerdict {
  evaluation: string; // 平凡 / 小康 / 传奇 / 天选 / 悲惨 等
  title: string; // 本世人生命名（卷名）
  epitaph: string; // 本地人生判词（M5 支持 AI 异步润色覆盖）
  score: number; // 综合人生评分
  causalityGain: number; // 因果点收益
  markGain: number; // 轮回印记收益
  fragmentGains: { boxFragment: number; oldCoin: number; dreamEcho: number };
  keyEvents: SimEventRecord[];
  anomalyEnding: boolean; // 命途异常，因果未散
  clues: string[]; // 收集到的伏笔线索文本
  repeatReduced?: boolean; // 同命签同抉择轨迹重复重演时奖励衰减标记（仅作提示，不污染判词）
}

export function getHighestRealmFlag(flags: string[]): string {
  let best = 'realm_mortal';
  for (const f of flags) {
    if (f.startsWith('realm_') && (REALM_POWER[f] ?? 0) > (REALM_POWER[best] ?? 0)) best = f;
  }
  return best;
}

export function getCultivationRealmLabel(run: { flags: string[] }): string {
  if (run.flags.includes('ascended')) return '白日飞升';
  const flag = getHighestRealmFlag(run.flags);
  if (flag === 'realm_mortal' && run.flags.includes('entered_cultivation')) return '淬体';
  return REALM_LABELS[flag] ?? '凡人';
}

export const REALM_LABELS: Record<string, string> = {
  realm_mortal: '凡人',
  realm_qi: '炼气',
  realm_foundation: '筑基',
  realm_core: '金丹',
  realm_nascent: '元婴',
  realm_soul: '化神',
  realm_fusion: '炼虚',
  realm_void: '合体',
  realm_mahayana: '大乘',
  realm_tribulation: '渡劫',
};

export const REALM_POWER: Record<string, number> = {
  realm_mortal: 0,
  realm_qi: 1,
  realm_foundation: 2,
  realm_core: 3,
  realm_nascent: 4,
  realm_soul: 5,
  realm_fusion: 6,
  realm_void: 7,
  realm_mahayana: 8,
  realm_tribulation: 9,
};

function cleanClause(raw: string | undefined, maxLen = 16): string {
  if (!raw) return '';
  const s = raw
    .replace(/[A-Za-z0-9]/g, '')
    .replace(/[\/／\\]/g, '')
    .replace(/[「」『』“”"'\s]/g, '')
    .replace(/[。！？!?，,、；;：:]+$/g, '')
    .trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function recordAddedFlag(h: SimEventRecord, flag: string): boolean {
  return h.flagsAdded?.includes(flag);
}

function findFlagAge(run: SimRunState, flag: string): number | undefined {
  for (const h of run.history) {
    if (recordAddedFlag(h, flag)) return h.age;
  }
  return undefined;
}

function findRealmAge(run: SimRunState, realmFlag: string): number | undefined {
  const targetPower = REALM_POWER[realmFlag] ?? 0;
  for (const h of run.history) {
    for (const f of h.flagsAdded ?? []) {
      if (f.startsWith('realm_') && (REALM_POWER[f] ?? 0) >= targetPower) return h.age;
    }
  }
  return undefined;
}

function pickDistinctStories(run: SimRunState, count: number, preferCult: boolean): SimEventRecord[] {
  const seen = new Set<string>();
  const candidates = run.history.filter((h) => {
    if (h.died || h.age < 3 || seen.has(h.eventId)) return false;
    seen.add(h.eventId);
    return h.chosenOption || h.key || h.rarity !== 'common';
  });
  const scored = candidates.map((h, i) => {
    let s = 0;
    if (h.chosenOption) s += 3;
    if (h.key) s += 2;
    if (h.rarity !== 'common') s += 1.5;
    if (preferCult && (h.flagsAdded.some((f) => f.startsWith('realm_')) || h.flagsAdded.includes('entered_cultivation'))) s += 5;
    s += (i / Math.max(1, candidates.length)) * 0.8;
    return { h, s };
  });
  scored.sort((a, b) => b.s - a.s);
  const out: SimEventRecord[] = [];
  for (const item of scored) {
    if (out.some((o) => Math.abs(o.age - item.h.age) < 3)) continue;
    out.push(item.h);
    if (out.length >= count) break;
  }
  out.sort((a, b) => a.age - b.age);
  return out;
}

function formatChoiceMemory(h: SimEventRecord): string {
  const title = cleanClause(h.title, 12);
  const opt = cleanClause(h.chosenOption, 14);
  if (!title) return '';
  if (opt) return `${h.age} 岁那年遇上${title}，你选了${opt}`;
  return `${h.age} 岁那年有${title}这一桩`;
}

function buildNpcAndKinPhrase(run: SimRunState): string {
  const parts: string[] = [];
  const firstMarriage = run.timelineMarks?.first_marriage_age;
  if (run.flags.includes('divorced')) parts.push('婚事后来散了伙');
  else if (run.flags.includes('widowed')) parts.push('老伴先你一步走了');
  else if (run.flags.includes('married')) {
    parts.push(firstMarriage !== undefined ? `${firstMarriage} 岁成的家，老伴陪你到了后头` : '有老伴陪你过日子');
  }
  if (run.flags.includes('children')) {
    const fc = run.timelineMarks?.first_child_age;
    parts.push(fc !== undefined ? `${fc} 岁添了头一个孩子，膝下有儿女` : '膝下有儿女');
  }
  if (run.flags.includes('parent_loss')) parts.push('爹娘都已送走了');

  const friend = run.npcs?.find((n) => n.role === 'friend');
  const rival = run.npcs?.find((n) => n.role === 'rival');
  const crush = run.npcs?.find((n) => n.role === 'crush');
  if (friend && friend.bond >= 14) parts.push(`老友${cleanClause(friend.name, 6)}跟你走动了一辈子`);
  else if (friend && friend.bond <= -12) parts.push(`跟老友${cleanClause(friend.name, 6)}闹翻过，到死没和好`);
  if (crush && crush.bond >= 14) parts.push(`初恋${cleanClause(crush.name, 6)}后来成了常伴身边的故人`);
  else if (crush && crush.bond <= -12) parts.push(`初恋${cleanClause(crush.name, 6)}一别两宽，再没重逢`);
  if (rival && rival.bond >= 14) parts.push(`对头${cleanClause(rival.name, 6)}跟你争了大半辈子，老了倒能坐下喝一壶`);
  return parts.slice(0, 2).join('，');
}

function buildCultSocialPhrase(run: SimRunState): string {
  const parts: string[] = [];
  if (run.flags.includes('cult_companion')) parts.push('有固定道侣陪你合籍修行');
  else if (run.flags.includes('married')) parts.push('红尘里成过亲');
  const friend = run.npcs?.find((n) => n.role === 'friend');
  const rival = run.npcs?.find((n) => n.role === 'rival');
  if (friend && friend.bond >= 14) parts.push(`旧友${cleanClause(friend.name, 6)}还常与你互通书信`);
  else if (friend && friend.bond <= -12) parts.push(`与旧友${cleanClause(friend.name, 6)}翻了脸，再没来往`);
  if (rival && rival.bond >= 14) parts.push(`老对手${cleanClause(rival.name, 6)}到末了最知你的底细`);
  return parts.slice(0, 2).join('，');
}

function deathCauseWord(run: SimRunState): string {
  switch (run.deathType) {
    case 'illness':
      return '久病不愈';
    case 'accident':
      return '一场意外';
    case 'tribulation':
      return '雷劫';
    case 'anomaly':
      return '一桩说不清的横祸';
    case 'natural':
      return '寿尽';
    default:
      return '伤重不治';
  }
}

function joinSentences(sentences: (string | undefined)[], maxSentences = 3): string {
  const clean = sentences.map((s) => (s ?? '').trim()).filter(Boolean);
  const limited = clean.slice(0, maxSentences);
  return limited.map((s) => (s.endsWith('。') ? s : `${s}。`)).join('');
}

function buildAnomalyTail(anomalyDied: boolean): string {
  return anomalyDied ? '断气前你听见虚空里有人轻笑一声，命途异常，因果未散' : '这一生还撞见过几件没法解释的怪事，命途异常，因果未散';
}

function computeMortalCultivationVerdict(run: SimRunState): LifeVerdict {
  const realmFlag = getHighestRealmFlag(run.flags);
  const power = REALM_POWER[realmFlag] ?? 0;
  const realmLabel = getCultivationRealmLabel(run);
  const ascended = run.flags.includes('ascended');
  const diedCalamity = run.deathType === 'anomaly' || run.deathType === 'tribulation' || run.flags.includes('died_tribulation');
  const diedLifespan = run.deathType === 'natural' || run.flags.includes('passed_peacefully');
  const anomalyDied = run.deathType === 'anomaly' || run.flags.includes('fate_unmoored');
  const anomalyEnding = anomalyDied || run.anomalies.length >= 2;
  const endedByChoice = Boolean(run.endedByChoice || run.alive);

  let evaluation = '淬体问道';
  let title = '淬体问仙记';
  if (ascended) {
    evaluation = '白日飞升';
    title = '白日飞仙传';
  } else if (run.age < 14) {
    evaluation = '仙途早夭';
    title = '折枝问仙途';
  } else if (power >= REALM_POWER.realm_mahayana) {
    evaluation = '陆地神仙';
    title = '乘槎问天录';
  } else if (power >= REALM_POWER.realm_fusion) {
    evaluation = '一方大能';
    title = '星汉横笛行';
  } else if (power >= REALM_POWER.realm_nascent) {
    evaluation = '宗门长老';
    title = '青冥驭剑图';
  } else if (power === REALM_POWER.realm_core) {
    evaluation = '金丹真人';
    title = '丹火照夜行';
  } else if (power === REALM_POWER.realm_foundation) {
    evaluation = '仙门中坚';
    title = '道基初成录';
  } else if (power === REALM_POWER.realm_qi) {
    evaluation = '炼气散修';
    title = '引气登仙途';
  }
  if (endedByChoice) {
    evaluation = '留白';
    title = '仙途搁笔卷';
  }

  const startAge = run.cultivationStartAge;
  const daoName = computeDaoName(run.seed);
  const originShort =
    CULT_ORIGIN_SHORT.find(([f]) => run.flags.includes(f))?.[1] ?? '在一次凡尘际遇里摸进了仙门';
  const mortalPre: string[] = [];
  if (run.flags.includes('top_school')) mortalPre.push('读过名校');
  else if (run.flags.includes('tycoon') || run.flags.includes('wealthy')) mortalPre.push('做过生意攒下家业');
  if (run.flags.includes('m_line_done') && run.flags.includes('m_route_home')) mortalPre.push('守过家里小铺');
  else if (run.flags.includes('w_line_done') && run.flags.includes('w_escort')) mortalPre.push('押过镖');

  const startAgeText = startAge !== undefined ? `${startAge} 岁` : '成年后不久';
  const s1Parts = [
    `${startAgeText}${originShort}`,
    `道号「${daoName}」`,
    mortalPre.length > 0 ? `入道前${mortalPre.join('，')}` : '',
  ].filter(Boolean);
  const s1 = s1Parts.join('，');

  const identity = run.flags.includes('dark_sect')
    ? '出身邪道宗门'
    : run.flags.includes('sect_cangwu')
      ? '拜在苍梧宗门下'
      : run.flags.includes('loose_cultivator') || !run.flags.some((f) => f.startsWith('sect_'))
        ? '没正经宗门撑腰，顶着散修的名头自己摸门路'
        : '入了宗门修行';
  const topRealmAge = findRealmAge(run, realmFlag) ?? startAge;
  const yearsAtTop = topRealmAge !== undefined ? Math.max(0, run.age - topRealmAge) : 0;
  const stories = pickDistinctStories(run, 1, true);
  const memory = stories.length > 0 ? formatChoiceMemory(stories[0]) : '';
  const rootKarma = run.attributes.karma ?? 0;
  const s2Mid = (() => {
    if (ascended) return '从淬体一路熬过炼气、筑基，最后站到了雷海尽头';
    if (yearsAtTop >= 10 && realmFlag !== 'realm_mortal') {
      return `${identity}，从入道起前后修了${Math.max(1, run.age - (startAge ?? run.age))}年，光在${realmLabel}这道关口上就耗了${yearsAtTop}年`;
    }
    return `${identity}，一路修到了${realmLabel}境`;
  })();
  const s2 = [s2Mid, rootKarma >= 10 ? '根骨厚实，淬体打熬的功夫没白费' : '', memory, buildCultSocialPhrase(run)]
    .filter(Boolean)
    .slice(0, 3)
    .join('，');

  let s3 = '';
  if (endedByChoice) {
    s3 = `在 ${run.age} 岁这一年由你自己搁下了笔，修为停在${realmLabel}境，往后的道途先收在这里`;
  } else if (ascended) {
    s3 = `${run.age} 岁那年白日飞升，人间名册上再也查不到你的生辰八字`;
  } else if (diedCalamity) {
    s3 = `${run.age} 岁那年没能渡过雷劫，肉身道基毁在雷火里，洞府里的灵石和法器后来都散了出去`;
  } else if (diedLifespan) {
    s3 = `修到${realmLabel}境也没能再破一关，${run.age} 岁寿元耗尽坐化，弟子把你批注过的经卷收进了藏经阁`;
  } else {
    s3 = `${run.age} 岁那年因${deathCauseWord(run)}断了气，修为停在${realmLabel}境`;
  }

  const epitaph = anomalyEnding
    ? joinSentences([s1, s2, s3, buildAnomalyTail(anomalyDied)], 4)
    : joinSentences([s1, s2, s3], 3);

  const fragmentGains = { boxFragment: power >= REALM_POWER.realm_foundation ? 1 : 0, oldCoin: 0, dreamEcho: 0 };
  const clueLines = buildClues(run, fragmentGains);

  const causalityGain = Math.max(18, Math.round(run.age * 0.25) + (power + 1) * 12 + (ascended ? 120 : 0));
  const markGain = (ascended ? 3 : power >= REALM_POWER.realm_fusion ? 2 : 1) + (anomalyDied ? 1 : 0);
  const score = Math.round(run.age * 0.8 + power * 35 + (ascended ? 300 : 0));
  const keyEvents = pickDistinctKeyEvents(run.history);

  return {
    evaluation,
    title,
    epitaph,
    score,
    causalityGain,
    markGain,
    fragmentGains,
    keyEvents: keyEvents.length > 0 ? keyEvents : run.history.slice(-5),
    anomalyEnding,
    clues: clueLines,
  };
}

const CULT_ORIGIN_SHORT: [string, string][] = [
  ['cult_origin_box', '因那只月光宝盒入了仙缘'],
  ['cult_origin_elder', '被云游道人一句点醒引上了道'],
  ['cult_origin_kidnap', '被山道黑影掳进幽洞，反在刀锋下挣出了一条师门路'],
  ['cult_origin_scroll', '靠旧书摊三文钱淘来的一卷无名图谱摸进门'],
  ['cult_origin_martial', '在武馆后巷打熬桩功时引气入体'],
  ['cult_origin_buy', '拿一年嚼用的银子买下《青牛养气集》自学吐纳'],
  ['cult_origin_sutra', '靠着故纸堆里翻出的一页残篇引气'],
  ['cult_origin_dream', '连做七夜星斗入梦后得了仙人传法'],
  ['cult_origin_sword', '在破庙雨夜里接下前辈托付的剑与剑诀'],
  ['cult_origin_sect', '开山收徒日在测灵石前被录进了仙门名册'],
];

function buildClues(run: SimRunState, fragmentGains: { boxFragment: number; oldCoin: number; dreamEcho: number }): string[] {
  const clueLines: string[] = [];
  for (const tag of run.anomalyTags) {
    if (tag === 'box') {
      fragmentGains.boxFragment += 1;
      clueLines.push('你似乎见过盒子里的光。');
    } else if (tag === 'coin') {
      fragmentGains.oldCoin += 1;
      clueLines.push('有一枚铜钱不属于这个时代。');
    } else if (tag === 'dream') {
      fragmentGains.dreamEcho += 1;
      clueLines.push('那段旧梦在醒来后仍未散去。');
    } else {
      fragmentGains.dreamEcho += 1;
      clueLines.push(tag === 'mirror' ? '镜子里的你曾慢过半秒。' : '你似乎望见过一扇不该存在的门。');
    }
  }
  if (run.flags.includes('saw_deja_vu')) clueLines.push('你死过一次，但记忆没有清空——至少残留了一点影子。');
  return clueLines;
}

export function computeLifeVerdict(run: SimRunState): LifeVerdict {
  if (run.world === 'xiuxian') {
    return computeXiuxianVerdict(run);
  }
  if (run.flags.includes('entered_cultivation')) {
    return computeMortalCultivationVerdict(run);
  }

  const a = run.attributes;
  const looks = a.looks ?? 0;
  const int = a.intelligence ?? 0;
  const con = a.constitution ?? 0;
  const fam = a.family ?? 0;

  const wealthScore = fam * 8 + (run.flags.includes('wealthy') ? 35 : 0) + (run.flags.includes('tycoon') ? 60 : 0);
  const careerScore = int * 4 + (run.flags.includes('top_school') ? 25 : 0) + (run.flags.includes('elite_career') ? 25 : 0);
  const socialScore = looks * 3 + (run.flags.includes('married') ? 12 : 0) + (run.flags.includes('children') ? 10 : 0);
  const cultivationRealmPower = run.flags.reduce(
    (m, f) => (f.startsWith('realm_') ? Math.max(m, REALM_POWER[f] ?? 0) : m),
    0,
  );
  const cultivationBoost = run.flags.includes('entered_cultivation')
    ? 15 + Math.min(95, Math.round(cultivationRealmPower * 0.55))
    : 0;

  const score = Math.round(run.age * 1.1 + wealthScore * 0.45 + careerScore * 0.45 + socialScore * 0.3 + cultivationBoost);

  const diedEarly = run.age < 25;
  const diedInSuffering = run.deathType === 'illness' || run.deathType === 'accident';
  const anomalyDied = run.deathType === 'anomaly' || run.flags.includes('fate_unmoored');
  const anomalyEnding = anomalyDied || run.anomalies.length >= 2;

  const endedByChoice = Boolean(run.endedByChoice || run.alive);
  let evaluation = '平凡';
  const eliteFlags = run.flags.includes('top_school') || run.flags.includes('tycoon') || run.flags.includes('famous');
  if (endedByChoice) evaluation = '留白';
  else if (run.age < 12) evaluation = '夭折';
  else if (diedEarly && diedInSuffering) evaluation = '悲惨';
  else if (
    run.flags.includes('centenarian') ||
    (run.age >= 100 && eliteFlags) ||
    score >= 218 ||
    (run.flags.includes('tycoon') && run.flags.includes('top_school'))
  )
    evaluation = '天选';
  else if (score >= 202 || run.flags.includes('great_fortune') || run.age >= 92 || (eliteFlags && run.age >= 70 && score >= 178))
    evaluation = '传奇';
  else if (run.age < 46) evaluation = '坎坷';
  else if (score >= 158 && run.age >= 55) evaluation = '小康';
  else evaluation = '平凡';

  let title = '人间寻常客';
  if (evaluation === '天选') title = '云巅执星人';
  else if (evaluation === '传奇') title = '沧浪照夜行';
  else if (evaluation === '小康') title = '灯火可归录';
  else if (evaluation === '悲惨' || evaluation === '夭折') title = '折枝风雨夜';
  else if (evaluation === '坎坷') title = '逆旅短歌行';
  else if (run.flags.includes('recluse') || (run.flags.includes('unmarried') && run.age >= 70)) title = '空山独坐图';

  if (run.flags.includes('entered_cultivation')) {
    if (run.flags.includes('ascended')) title = '白日飞仙传';
    else if (cultivationRealmPower >= REALM_POWER.realm_nascent) title = '剑指苍穹录';
    else if (cultivationRealmPower >= REALM_POWER.realm_core) title = '丹火照夜行';
    else if (cultivationRealmPower >= REALM_POWER.realm_foundation) title = '道基初成录';
    else if (cultivationRealmPower >= REALM_POWER.realm_qi) title = '引气登仙途';
    else title = '淬体问仙记';
  }

  if (endedByChoice) {
    title = score >= 175 ? '山河未竟卷' : '人间未竟卷';
  }

  const startAttrs = run.originSnapshot?.startAttributes ?? run.attributes;
  const fam0 = startAttrs.family ?? fam;
  const con0 = startAttrs.constitution ?? con;
  const looks0 = startAttrs.looks ?? looks;

  const originPart = (() => {
    let s = fam0 >= 7 ? '生在殷实人家' : fam0 >= 5 ? '家境小康' : fam0 >= 3 ? '普通人家出身' : '生在穷人家';
    if (con0 <= 2) s += '，自小体弱';
    else if (con0 >= 6 && fam0 <= 2) s += '，好在身体结实';
    if (looks0 >= 4) s += '，长相惹眼';
    return s;
  })();

  const topSchoolAge = findFlagAge(run, 'top_school');
  const careerAge = run.timelineMarks?.career_start_age;
  const careerPart = (() => {
    if (run.flags.includes('top_school')) return topSchoolAge !== undefined ? `${topSchoolAge} 岁考学出头` : '少年时考学出头';
    if (careerAge !== undefined) return `${careerAge} 岁出来做事挣钱`;
    return '';
  })();

  let routeClause = '';
  if (run.flags.includes('m_line_done')) {
    if (run.flags.includes('m_route_home')) routeClause = '后来守着家里那间临街小铺做针线营生';
    else if (run.flags.includes('m_route_south')) routeClause = '后来背着手艺南下闯荡，赚过也赔过';
    else routeClause = '后来在老车间里从青工熬到老师傅';
  } else if (run.flags.includes('w_line_done')) {
    if (run.flags.includes('w_escort')) routeClause = '后来在长风镖局走镖吃饭，刀口上讨生活';
    else if (run.flags.includes('w_sect')) routeClause = '后来在洗剑池练剑授徒，教了半辈子剑';
    else routeClause = '后来守着城南铁拳武馆教拳度日';
  } else if (run.flags.includes('tycoon')) routeClause = '后来生意做得大，名下置办了不少产业';
  else if (run.flags.includes('wealthy')) routeClause = '后来靠着自己攒下了一份家业';
  else if (run.flags.includes('elite_career')) routeClause = '后来在正经营生里干出了名堂';
  else if (run.flags.includes('recluse')) routeClause = '后来搬去清静处独居，不大与人应酬';

  const stories = pickDistinctStories(run, 2, false);
  const firstStory = stories[0] ? formatChoiceMemory(stories[0]) : '';
  const secondStory = stories[1] ? formatChoiceMemory(stories[1]) : '';

  const temper = temperamentSummary(run);
  const s1 = [originPart, careerPart || firstStory].filter(Boolean).join('，');
  const s2Parts: string[] = [];
  if (routeClause) s2Parts.push(routeClause);
  if (secondStory) s2Parts.push(secondStory);
  else if (firstStory && s1.indexOf(firstStory) === -1) s2Parts.push(firstStory);
  if (temper !== '纯真未定' && run.age >= 12) s2Parts.push(`相熟的人都说你${temper}`);
  const s2 = s2Parts.slice(0, 2).join('，');

  const kinPhrase = buildNpcAndKinPhrase(run);
  let s3 = '';
  if (endedByChoice) {
    const pre = kinPhrase || (temper !== '纯真未定' ? `你为人${temper}` : '');
    s3 = `${pre ? `${pre}；` : ''}这一世到 ${run.age} 岁由你自己搁下了笔，后面的日子不替你先写`;
  } else if (run.age < 1) {
    s3 = '生下来没熬过头一天，襁褓还没裹热就停了气';
  } else if (run.age < 5) {
    s3 = `${kinPhrase ? `${kinPhrase}，` : ''}${run.age} 岁那年一场病没救回来，家里人把你埋在了屋后坡地上`;
  } else if (run.age < 12) {
    s3 = `${run.age} 岁那年因${deathCauseWord(run)}没能救回来，家里连孝服都是跟邻居家借来改小的`;
  } else if (run.deathType === 'natural' || run.age >= 85) {
    s3 = `${kinPhrase ? `${kinPhrase}；` : ''}${run.age} 岁寿终，走的时候炕前床边围着自家人`;
  } else {
    const baseEnd = `${run.age} 岁那年因${deathCauseWord(run)}丢了性命`;
    s3 = kinPhrase ? `${kinPhrase}；${baseEnd}` : `${baseEnd}，名声留在街坊嘴里，有人说你厚道，也有人说你认死理`;
  }

  const epitaph = anomalyEnding
    ? joinSentences([s1, s2, s3, buildAnomalyTail(anomalyDied)], 4)
    : joinSentences([s1, s2, s3], 3);

  const fragmentGains = { boxFragment: 0, oldCoin: 0, dreamEcho: 0 };
  const clueLines = buildClues(run, fragmentGains);

  const baseCausality = Math.round(run.age * 0.45) + (score > 200 ? 8 : 0) + (score > 280 ? 12 : 0);
  const anomalyBonus = run.anomalies.length * 6 + (anomalyDied ? 10 : 0);
  const causalityGain = Math.max(2, baseCausality + anomalyBonus);

  const markGain =
    1 + (anomalyDied ? 1 : 0) + (run.flags.includes('saw_deja_vu') ? 1 : 0) + (run.anomalies.length >= 2 ? 1 : 0);

  const keyEvents = pickDistinctKeyEvents(run.history);

  return {
    evaluation,
    title,
    epitaph,
    score,
    causalityGain,
    markGain,
    fragmentGains,
    keyEvents: keyEvents.length > 0 ? keyEvents : run.history.slice(-5),
    anomalyEnding,
    clues: clueLines,
  };
}

function computeXiuxianVerdict(run: SimRunState): LifeVerdict {
  const age = run.age;
  const realmFlag = getHighestRealmFlag(run.flags);
  const realmName = REALM_LABELS[realmFlag] ?? '凡人';
  const ascended = run.flags.includes('ascended');
  const diedCalamity = run.deathType === 'anomaly' || run.deathType === 'tribulation' || run.flags.includes('died_tribulation');
  const endedByChoice = Boolean(run.endedByChoice || run.alive);

  let evaluation = '散修庸碌';
  if (endedByChoice) evaluation = '留白';
  else if (ascended) evaluation = '白日飞升';
  else if (realmFlag === 'realm_mahayana' || realmFlag === 'realm_tribulation') evaluation = '陆地神仙';
  else if (realmFlag === 'realm_void' || realmFlag === 'realm_fusion') evaluation = '一方大能';
  else if (realmFlag === 'realm_nascent' || realmFlag === 'realm_soul') evaluation = '宗门长老';
  else if (realmFlag === 'realm_core' || realmFlag === 'realm_foundation') evaluation = '仙门中坚';
  else if (age < 40) evaluation = '仙途早夭';

  const title = endedByChoice ? '仙途搁笔卷' : ascended ? '登仙簿' : `${realmName}残录`;
  const daoName = computeDaoName(run.seed);
  const sectPart = run.flags.includes('sect_cangwu')
    ? '苍梧宗弟子'
    : run.flags.includes('loose_cultivator') || !run.flags.some((f) => f.startsWith('sect_') && !f.endsWith('_none'))
      ? '无门无派的散修'
      : '宗门修士';
  const rootKarma = run.attributes.karma ?? 0;
  const s1 = `道号「${daoName}」，${sectPart}${rootKarma >= 10 ? '，根骨厚实耐打熬' : ''}，最终修到${realmName}境`;

  const topRealmAge = findRealmAge(run, realmFlag);
  const stuckYears = topRealmAge !== undefined ? Math.max(0, age - topRealmAge) : 0;
  const stories = pickDistinctStories(run, 2, true);
  const memories = stories.map(formatChoiceMemory).filter(Boolean);
  const social = buildCultSocialPhrase(run);
  const s2 = [
    stuckYears >= 20 && !ascended ? `卡在${realmName}关前一停就是 ${stuckYears} 年` : '',
    memories[0] ?? '',
    memories[1] ?? '',
    social,
  ]
    .filter(Boolean)
    .slice(0, 2)
    .join('，');

  let s3 = '';
  if (endedByChoice) {
    s3 = `${age} 岁这一年由你自己搁下了笔，境界停在${realmName}，没渡完的劫先留在那里`;
  } else if (ascended) {
    s3 = `于 ${age} 岁扛过最后一场天劫白日飞升，下界宗门的碑林里至今刻着你的道号`;
  } else if (diedCalamity) {
    s3 = `${age} 岁在雷劫里道基崩毁，护身法宝尽数碎裂，只余下几卷功法留在洞府`;
  } else {
    s3 = `${age} 岁因${deathCauseWord(run)}陨落，道统传承后来落在了${run.flags.includes('loose_cultivator') ? '几个受过你指点的后辈' : '门中后辈'}手里`;
  }

  const epitaph = joinSentences([s1, s2 || '一门心思扑在修炼上，极少掺和外头宗门的争斗', s3], 3);

  const causalityGain = Math.max(15, Math.round(age * 0.18) + REALM_POWER[realmFlag] * 12 + (ascended ? 120 : 0));

  const fragmentGains = { boxFragment: 1, oldCoin: 0, dreamEcho: run.flags.includes('saw_deja_vu') ? 1 : 0 };
  const keyEvents = pickDistinctKeyEvents(run.history);

  return {
    evaluation,
    title,
    epitaph,
    score: causalityGain + Math.round(rootKarma * 0.5),
    causalityGain,
    markGain: ascended ? 3 : realmFlag === 'realm_mahayana' || realmFlag === 'realm_tribulation' ? 2 : 1,
    fragmentGains,
    keyEvents: keyEvents.length > 0 ? keyEvents : run.history.slice(-5),
    anomalyEnding: false,
    clues: run.flags.includes('fate_unmoored') ? ['此间天道之外，似有另一只眼睛。'] : [],
  };
}
