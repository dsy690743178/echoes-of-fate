import type { SimEventRecord, SimRunState } from '../types';
import { temperamentSummary } from './narrative';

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

function buildPersonalityAndNpcLines(run: SimRunState): string[] {
  const out: string[] = [];
  if (run.age >= 12) out.push(`你这一生${temperamentSummary(run)}，每一次抉择落笔时，其实都是你心里的自己在替你做主。`);
  const friend = run.npcs?.find((n) => n.role === 'friend');
  const rival = run.npcs?.find((n) => n.role === 'rival');
  if (friend && friend.bond >= 14) out.push(`多年风雨散场后，老友 ${friend.name} 仍是那个愿意坐下来陪你喝一碗热茶的人。`);
  else if (friend && friend.bond <= -12) out.push(`老友 ${friend.name} 的名字后来被你收进了心底最角落，有些路走岔了，就再没并肩过。`);
  if (rival && rival.bond >= 14) out.push(`就连当年事事与你较劲的 ${rival.name}，到了最后也成了你最念旧的那位老对手。`);
  return out.slice(0, 2);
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

const CULT_ORIGIN_TEXT: [string, string][] = [
  ['cult_origin_box', '月光宝盒的一缕银辉跨过十六岁的窗棂落进你手心'],
  ['cult_origin_elder', '云游道人在人海里多看了你一眼，一句「眼里的神」点破了尘缘'],
  ['cult_origin_kidnap', '山道黑影将你卷入幽洞，你在刀锋之下把绝境走成了师门'],
  ['cult_origin_scroll', '旧书摊上一卷三文钱的无名图谱，被你翻开了另一重天地'],
  ['cult_origin_martial', '武馆后巷的破缸与怪话，成了你叩开仙门的敲门砖'],
  ['cult_origin_buy', '你用一年嚼用的重金买下那册《青牛养气集》，从此青灯相伴'],
  ['cult_origin_sutra', '故纸堆里那卷蝉翼薄纸无火自燃，烧亮了你的道途'],
  ['cult_origin_dream', '七夜星斗入梦，第八夜仙人一句「醒来，试试」把你唤醒在另一个世界'],
  ['cult_origin_sword', '破庙山雨夜里的一堆篝火，换来了前辈托付于你的剑与传承'],
  ['cult_origin_sect', '开山收徒日的测灵石前，你的名字被写进了仙门的名册'],
];

function computeMortalCultivationVerdict(run: SimRunState): LifeVerdict {
  const realmFlag = getHighestRealmFlag(run.flags);
  const power = REALM_POWER[realmFlag] ?? 0;
  const realmLabel = getCultivationRealmLabel(run);
  const ascended = run.flags.includes('ascended');
  const diedCalamity = run.deathType === 'anomaly' || run.deathType === 'tribulation' || run.flags.includes('died_tribulation');
  const diedLifespan = run.deathType === 'natural' || run.flags.includes('passed_peacefully');
  const anomalyDied = run.deathType === 'anomaly' || run.flags.includes('fate_unmoored');
  const anomalyEnding = anomalyDied || run.anomalies.length >= 2;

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

  const startAge = run.cultivationStartAge;
  const originPhrase = CULT_ORIGIN_TEXT.find(([f]) => run.flags.includes(f))?.[1] ?? '在一次凡尘际遇里叩开了仙门';
  const startLine =
    startAge !== undefined
      ? `${startAge === 16 ? '十六岁那年' : `${startAge} 岁那年`}，${originPhrase}。`
      : `你自凡尘中踏上了仙途，${originPhrase}。`;

  let outcomeLine = '';
  if (ascended) {
    outcomeLine = `历经 ${run.age} 载寒暑，你从淬体的凡骨一步步走到雷海尽头，终以白日飞升、登名仙籍——人间少了一个寻常客，九天多了一段你的传说。`;
  } else if (diedCalamity) {
    outcomeLine = `你自淬体入道，一路修至${realmLabel}之境，却在 ${run.age} 岁的劫数里停住了脚步。长生路上多风雨，你也曾在高处看过别人看不到的人间。`;
  } else if (diedLifespan) {
    outcomeLine = `你从淬体修至${realmLabel}之境，于 ${run.age} 岁寿元尽头放下万缘。长生一梦终有醒时，你把凡人百年的恩怨，走成了仙路上一段从容的足迹。`;
  } else {
    outcomeLine = `你从淬体修至${realmLabel}之境，于 ${run.age} 岁这一年合上了道途的书卷。半生问道，半生问心，来人间这一趟并不潦草。`;
  }

  const highlights: string[] = [];
  if (run.flags.includes('top_school')) highlights.push('入道之前，你也曾凭一纸金榜让旧巷为你亮过灯');
  if (run.flags.includes('married')) highlights.push('你也曾在红尘里与谁立过黄昏、暖过一盏灯');
  if (run.flags.includes('cult_companion')) highlights.push('漫长的仙路上，曾有一人与你并肩看过雪');
  if (run.flags.includes('cultivation_genius')) highlights.push('世人提起你的灵根，至今仍说是百年难遇的天资');

  const fragmentGains = { boxFragment: power >= REALM_POWER.realm_foundation ? 1 : 0, oldCoin: 0, dreamEcho: 0 };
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

  if (run.endedByChoice || run.alive) {
    evaluation = '留白';
    title = '仙途搁笔卷';
    outcomeLine = `你从淬体修至${realmLabel}之境，于 ${run.age} 岁这一年主动停下了剑与经卷——仙途漫漫，这一页暂收于你自选的一处风景。`;
  }

  const lines = [startLine, outcomeLine];
  if (highlights.length > 0) lines.push(highlights.slice(0, 2).join('；') + '。');
  lines.push(...buildPersonalityAndNpcLines(run).slice(0, 1));
  if (anomalyEnding) {
    lines.push(anomalyDied ? '只是最后一刻，你听见虚空中传来一声轻笑：命途异常，因果未散。' : '那些无法解释的瞬间没有随你散去——命途异常，因果未散。');
  }

  const causalityGain = Math.max(18, Math.round(run.age * 0.25) + (power + 1) * 12 + (ascended ? 120 : 0));
  const markGain = (ascended ? 3 : power >= REALM_POWER.realm_fusion ? 2 : 1) + (anomalyDied ? 1 : 0);
  const score = Math.round(run.age * 0.8 + power * 35 + (ascended ? 300 : 0));
  const keyEvents = pickDistinctKeyEvents(run.history);

  return {
    evaluation,
    title,
    epitaph: lines.join(''),
    score,
    causalityGain,
    markGain,
    fragmentGains,
    keyEvents: keyEvents.length > 0 ? keyEvents : run.history.slice(-5),
    anomalyEnding,
    clues: clueLines,
  };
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
  const luck = a.luck ?? 0;
  const ins = a.insight ?? 0;

  const wealthScore = (fam * 8 + (run.flags.includes('wealthy') ? 35 : 0) + (run.flags.includes('tycoon') ? 60 : 0));
  const careerScore = (int * 4 + (run.flags.includes('top_school') ? 25 : 0) + (run.flags.includes('elite_career') ? 25 : 0));
  const socialScore = looks * 3 + (run.flags.includes('married') ? 12 : 0) + (run.flags.includes('children') ? 10 : 0);
  // 凡尘入道者：按仙途境界折算人生评分加成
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
  else if (run.flags.includes('centenarian') || (run.age >= 100 && eliteFlags) || score >= 218 || (run.flags.includes('tycoon') && run.flags.includes('top_school'))) evaluation = '天选';
  else if (score >= 202 || run.flags.includes('great_fortune') || run.age >= 92 || (eliteFlags && run.age >= 70 && score >= 178)) evaluation = '传奇';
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

  // 凡尘入道者：按仙途境界重拟卷名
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

  const lines: string[] = [];
  if (endedByChoice) {
    lines.push(`这一卷在你 ${run.age} 岁那年由你亲手搁下了笔——故事不必处处都有句点，停在烟火尚浓的地方，也是你给自己选的一种收束。`);
  } else if (run.age >= 85) {
    lines.push(`你在人间停留了 ${run.age} 个春秋，把皱纹走成了年轮，把故事讲给了晚风。`);
  } else if (run.age >= 50) {
    lines.push(`人生过半载有余，你在 ${run.age} 岁停下了脚步，留下的脚印深浅不一，却都真切。`);
  } else if (run.age >= 20) {
    lines.push(`命运在 ${run.age} 岁合上了书页，有些章节尚未来得及展开，墨香却已经干透。`);
  } else if (run.age < 1) {
    lines.push('你只来得及发出人间第一声啼哭，像一滴朝露还未来得及映见太阳，便消散在了清晨的风里。');
  } else {
    lines.push(`短短 ${run.age} 年的光阴，像一颗过早坠落的流星，照亮过某个人的眼眸便归于沉寂。`);
  }

  if (run.flags.includes('entered_cultivation')) {
    const realmLabel = (() => {
      let best = 'realm_mortal';
      for (const f of run.flags) {
        if (f.startsWith('realm_') && (REALM_POWER[f] ?? 0) > (REALM_POWER[best] ?? 0)) best = f;
      }
      return REALM_LABELS[best] ?? '凡人';
    })();
    lines.push(
      run.flags.includes('ascended')
        ? '这一世你自凡尘中踏上仙途，历经淬体、引气、破境，终以白日飞升，登名仙籍——人间少了一个普通人，天上多了一颗问道的星。'
        : `这一世你于尘世中踏入仙门，自淬体而始，修至${realmLabel}之境：半生问道，半生问心，把凡人百年的恩怨，活成了仙路上的几度春秋。`,
    );
  }

  const highlights: string[] = [];
  if (run.flags.includes('top_school')) highlights.push('少年时那一纸金榜，曾让整条旧巷为你亮过灯');
  if (run.flags.includes('tycoon')) highlights.push('商海浮沉里你建起过自己的高楼');
  else if (run.flags.includes('wealthy')) highlights.push('凭双手攒下了旁人羡慕的殷实家业');
  if (run.flags.includes('married') && run.flags.includes('children')) highlights.push('也曾有人与你立黄昏，有人为你温粥暖');
  if (run.flags.includes('recluse')) highlights.push('山风与明月做过你最久远的知己');
  if (con >= 8 && run.age >= 80) highlights.push('一副好筋骨陪你扛过了大半生的风霜');
  if (run.flags.includes('m_line_done') && !run.flags.includes('entered_cultivation')) {
    if (run.flags.includes('m_route_home')) highlights.push('你守住了一间临街小铺，也守住了一条街几十年的针线灯火');
    else if (run.flags.includes('m_route_south')) highlights.push('你曾背着一套手艺南下闯荡，风雨半生又把故事带回了故里炊烟');
    else highlights.push('你在轰鸣的老车间里熬过青春，把手艺与口碑传给了后来的人');
  }
  if (run.flags.includes('w_line_done') && !run.flags.includes('entered_cultivation')) {
    if (run.flags.includes('w_escort')) highlights.push('你扛起过长风镖旗，走南闯北护过千金与故人');
    else if (run.flags.includes('w_sect')) highlights.push('你在洗剑池畔练剑半生，把剑心与侠义传给了后来人');
    else highlights.push('你没争天下虚名，却护住了城南几条街的人间烟火');
  }

  if (highlights.length > 0) {
    lines.push(highlights.slice(0, 2).join('；') + '。');
  } else {
    const peak = Math.max(looks, int, con, fam, luck, ins);
    if (run.age < 3) lines.push('人间这一趟虽短，却被亲人的手暖过，也被离去的人用余下的半生记挂。');
    else if (peak >= 8) lines.push('虽未尽如人意，但你骨子里那份难得的禀赋，曾在岁月里发过光。');
    else lines.push('没有惊天动地的传奇，只有一日三餐、四季晨昏，和认真活过的证据。');
  }

  const clueLines: string[] = [];
  const fragmentGains = { boxFragment: 0, oldCoin: 0, dreamEcho: 0 };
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

  const innerLines = buildPersonalityAndNpcLines(run);
  const insertAt = lines.length > 2 ? 2 : lines.length;
  lines.splice(insertAt, 0, ...innerLines);

  if (anomalyDied) {
    lines.push('只是最后一刻，你听见虚空中传来一声轻笑：命途异常，因果未散。');
  } else if (anomalyEnding) {
    lines.push('那些无法解释的瞬间没有随你入土——命途异常，因果未散。');
  }

  const baseCausality = Math.round(run.age * 0.45) + (score > 200 ? 8 : 0) + (score > 280 ? 12 : 0);
  const anomalyBonus = run.anomalies.length * 6 + (anomalyDied ? 10 : 0);
  const causalityGain = Math.max(2, baseCausality + anomalyBonus);

  const markGain =
    1 + (anomalyDied ? 1 : 0) + (run.flags.includes('saw_deja_vu') ? 1 : 0) + (run.anomalies.length >= 2 ? 1 : 0);

  const keyEvents = pickDistinctKeyEvents(run.history);

  return {
    evaluation,
    title,
    epitaph: lines.join(''),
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

  let evaluation = '散修庸碌';
  if (ascended) evaluation = '白日飞升';
  else if (realmFlag === 'realm_mahayana' || realmFlag === 'realm_tribulation') evaluation = '陆地神仙';
  else if (realmFlag === 'realm_void' || realmFlag === 'realm_fusion') evaluation = '一方大能';
  else if (realmFlag === 'realm_nascent' || realmFlag === 'realm_soul') evaluation = '宗门长老';
  else if (realmFlag === 'realm_core' || realmFlag === 'realm_foundation') evaluation = '仙门中坚';
  else if (age < 40) evaluation = '仙途早夭';

  const epitaph = ascended
    ? `历经 ${age} 载寒暑，雷海散尽时，你回首望了一眼人间。曾有旧友问你姓名，你只笑而不答，踏月而去。`
    : diedCalamity
      ? `你最终停在了「${realmName}」之境。天地不仁，劫火焚身，唯有那点不肯屈服的道心余温未冷。`
      : `你停在「${realmName}」之境，享年 ${age} 岁。长生路上多枯骨，你也曾见过山顶的雪。`;

  const causalityGain = Math.max(15, Math.round(age * 0.18) + REALM_POWER[realmFlag] * 12 + (ascended ? 120 : 0));

  const fragmentGains = { boxFragment: 1, oldCoin: 0, dreamEcho: run.flags.includes('saw_deja_vu') ? 1 : 0 };
  const keyEvents = pickDistinctKeyEvents(run.history);

  return {
    evaluation,
    title: ascended ? '登仙簿' : `${realmName}残录`,
    epitaph,
    score: causalityGain,
    causalityGain,
    markGain: ascended ? 3 : realmFlag === 'realm_mahayana' || realmFlag === 'realm_tribulation' ? 2 : 1,
    fragmentGains,
    keyEvents: keyEvents.length > 0 ? keyEvents : run.history.slice(-5),
    anomalyEnding: false,
    clues: run.flags.includes('fate_unmoored') ? ['此间天道之外，似有另一只眼睛。'] : [],
  };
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
