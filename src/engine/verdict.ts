import type { SimEventRecord, SimRunState } from '../types';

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
}

export function computeLifeVerdict(run: SimRunState): LifeVerdict {
  if (run.world === 'xiuxian') {
    return computeXiuxianVerdict(run);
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

  const score = Math.round(run.age * 1.1 + wealthScore * 0.45 + careerScore * 0.45 + socialScore * 0.3);

  const diedEarly = run.age < 25;
  const diedInSuffering = run.deathType === 'illness' || run.deathType === 'accident';
  const anomalyDied = run.deathType === 'anomaly' || run.flags.includes('fate_unmoored');
  const anomalyEnding = anomalyDied || run.anomalies.length >= 2;

  let evaluation = '平凡';
  const eliteFlags = run.flags.includes('top_school') || run.flags.includes('tycoon') || run.flags.includes('famous');
  if (run.age < 12) evaluation = '夭折';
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

  const lines: string[] = [];
  if (run.age >= 85) {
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

  const highlights: string[] = [];
  if (run.flags.includes('top_school')) highlights.push('少年时那一纸金榜，曾让整条旧巷为你亮过灯');
  if (run.flags.includes('tycoon')) highlights.push('商海浮沉里你建起过自己的高楼');
  else if (run.flags.includes('wealthy')) highlights.push('凭双手攒下了旁人羡慕的殷实家业');
  if (run.flags.includes('married') && run.flags.includes('children')) highlights.push('也曾有人与你立黄昏，有人为你温粥暖');
  if (run.flags.includes('recluse')) highlights.push('山风与明月做过你最久远的知己');
  if (con >= 8 && run.age >= 80) highlights.push('一副好筋骨陪你扛过了大半生的风霜');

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
  const realmFlag = [...run.flags].reverse().find((f) => f.startsWith('realm_')) ?? 'realm_mortal';
  const realmName = REALM_LABELS[realmFlag] ?? '凡人';
  const ascended = run.flags.includes('ascended');
  const diedCalamity = run.deathType === 'anomaly' || run.flags.includes('died_tribulation');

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
