import type { MetaState, SimRunState } from '../types';
import { TALENT_MAP } from '../data/talents';
import { REALM_POWER } from './verdict';

export function isXiuxianPeakReached(run: SimRunState): boolean {
  if (run.world !== 'xiuxian' && !run.flags.includes('entered_cultivation')) return false;
  const highestRealm = run.flags.reduce((max, f) => {
    if (!f.startsWith('realm_')) return max;
    return Math.max(max, REALM_POWER[f] ?? 0);
  }, 0);
  return highestRealm >= REALM_POWER.realm_nascent;
}

export interface SettleDelta {
  fragmentGains?: MetaState['fragments'];
}

export function evaluateRunAchievements(run: SimRunState, meta: MetaState, settle?: SettleDelta): string[] {
  const owned = new Set(meta.achievements);
  const unlocked: string[] = [];
  const check = (id: string, cond: boolean) => {
    if (cond && !owned.has(id) && !unlocked.includes(id)) unlocked.push(id);
  };

  const isMortal = run.world === 'mortal' && !run.flags.includes('entered_cultivation');
  const isXiuxian = run.world === 'xiuxian';
  const movedCount = run.flags.filter((f) => f.startsWith('moved_')).length;
  const hasCrossTalent = run.talentIds.some((id) => Boolean(TALENT_MAP[id]?.crossWorldKey));
  const died = run.deathText !== null || !run.alive;
  // meta 为结算前快照：把本世的死亡、轮回与残片掉落一并计入，避免阈值延迟一世
  const deathsAfter = (meta.totalDeaths ?? 0) + (died ? 1 : 0);
  const livesAfter = (meta.livesLived ?? 0) + 1;
  const frags = {
    boxFragment: (meta.fragments?.boxFragment ?? 0) + (settle?.fragmentGains?.boxFragment ?? 0),
    oldCoin: (meta.fragments?.oldCoin ?? 0) + (settle?.fragmentGains?.oldCoin ?? 0),
    dreamEcho: (meta.fragments?.dreamEcho ?? 0) + (settle?.fragmentGains?.dreamEcho ?? 0),
  };

  check('a_age_80', isMortal && run.age >= 80);
  check('a_top_school', isMortal && run.flags.includes('top_school'));
  check('a_wealth', isMortal && run.flags.includes('tycoon'));
  check('a_solitude', isMortal && run.age >= 70 && (run.flags.includes('recluse') || run.flags.includes('unmarried')));
  check('a_survive_three', isMortal && run.flags.includes('crisis_3'));
  check('a_nomad', isMortal && ((movedCount >= 2 && run.flags.includes('wandering')) || movedCount >= 3));

  check('a_first_light', run.anomalies.length >= 1 || frags.boxFragment > 0 || frags.oldCoin > 0 || frags.dreamEcho > 0);
  check(
    'a_deja_cycle',
    run.flags.includes('saw_deja_vu') || run.flags.includes('lost_memory_dream') || run.talentIds.includes('t_deja_vu') || deathsAfter >= 3,
  );

  check('a_xiuxian_peak', isXiuxianPeakReached(run));
  check('a_fly_up', (isXiuxian || run.flags.includes('entered_cultivation')) && run.flags.includes('ascended'));

  check('a_secret_box', run.anomalyTags.includes('box') || frags.boxFragment > 0);
  check('a_secret_coin', run.anomalyTags.includes('coin') || frags.oldCoin > 0);
  check('a_secret_memory', (died && (hasCrossTalent || run.flags.includes('soul_echo_used'))) || deathsAfter >= 5);

  // 凡尘人生线
  const isCult = isXiuxian || run.flags.includes('entered_cultivation');
  check('a_centenarian', isMortal && (run.age >= 100 || run.flags.includes('centenarian')));
  check('a_golden_marriage', isMortal && run.flags.includes('golden_marriage'));
  check('a_grandparent', isMortal && run.flags.includes('grandparent'));
  check('a_memoir', isMortal && run.flags.includes('memoir_written'));
  check('a_financial_free', isMortal && run.flags.includes('financial_free'));
  check('a_own_house', isMortal && run.flags.includes('own_house'));
  check('a_mountaineer', isMortal && run.flags.includes('mountain_climber'));
  check('a_marathon', isMortal && run.flags.includes('marathon_finisher'));
  check('a_heroic', isMortal && run.flags.includes('heroic'));
  check('a_charity', isMortal && run.flags.includes('charity_soul'));
  check('a_jianghu_end', isMortal && (run.flags.includes('w_sect_clear') || run.flags.includes('w_line_done') || run.flags.includes('w_mid_done')));
  check('a_craft_master', isMortal && (run.flags.includes('scientist') || run.flags.includes('doctor') || run.flags.includes('artist') || run.flags.includes('senior_exec')));
  check(
    'a_abundant_life',
    isMortal && run.age >= 80 && run.flags.includes('golden_marriage') && (run.flags.includes('grandparent') || run.flags.includes('own_house')),
  );

  // 跨周目与事件链
  check('a_lives_ten', livesAfter >= 10);
  check('a_lives_thirty', livesAfter >= 30);
  check('a_deaths_ten', deathsAfter >= 10);
  check('a_anomaly_three', run.anomalies.length >= 3 || run.anomalyTags.length >= 3);
  check('a_chain_secret', run.flags.includes('secret_sword_gained') || run.flags.includes('chain_secret_done'));
  check('a_chain_cave', run.flags.includes('chain_cave_done'));
  check('a_chain_temple', run.flags.includes('chain_temple_done'));
  check('a_chain_business', run.flags.includes('chain_business_done'));
  check('a_chain_box', run.flags.includes('chain_box_done'));

  // 修仙线
  check('a_qi_entry', isCult && run.flags.includes('realm_qi'));
  check('a_foundation', isCult && run.flags.includes('realm_foundation'));
  check('a_core', isCult && run.flags.includes('realm_core'));
  check('a_sword_intent', isCult && run.flags.includes('sword_intent_awake'));
  check('a_sect_guardian', isCult && run.flags.includes('sect_guardian'));
  check('a_immortal_roots', isCult && (run.attributes.spiritRoot ?? 0) >= 8);

  // 隐秘异常
  check('a_secret_mirror', run.anomalyTags.includes('mirror'));
  check('a_secret_door', run.anomalyTags.includes('door'));
  check('a_secret_dream', run.anomalyTags.includes('dream'));

  // 命途长卷收集册：五条主线各三枚结局 + 跨年龄隐藏结局 + 五折章节成就
  const SAGA_END_FLAGS: [string, string][] = [
    ['a_saga_book_master', 'saga_book_master'],
    ['a_saga_book_letters', 'saga_book_letters'],
    ['a_saga_book_note', 'saga_book_note'],
    ['a_saga_wuxia_stand', 'saga_wuxia_stand'],
    ['a_saga_wuxia_teach', 'saga_wuxia_teach'],
    ['a_saga_wuxia_pass', 'saga_wuxia_pass'],
    ['a_saga_trade_trust', 'saga_trade_trust'],
    ['a_saga_trade_steady', 'saga_trade_steady'],
    ['a_saga_trade_small', 'saga_trade_small'],
    ['a_saga_family_together', 'saga_family_together'],
    ['a_saga_family_hands', 'saga_family_hands'],
    ['a_saga_family_letter', 'saga_family_letter'],
    ['a_saga_wound_loose', 'saga_wound_loose'],
    ['a_saga_wound_carry', 'saga_wound_carry'],
    ['a_saga_wound_plain', 'saga_wound_plain'],
    ['a_saga_hidden_book', 'saga_book_legacy_hidden'],
    ['a_saga_hidden_wuxia', 'saga_wuxia_legacy_hidden'],
    ['a_saga_hidden_trade', 'saga_trade_legacy_hidden'],
    ['a_saga_hidden_family', 'saga_family_legacy_hidden'],
    ['a_saga_hidden_wound', 'saga_wound_legacy_hidden'],
  ];
  for (const [achId, flag] of SAGA_END_FLAGS) check(achId, run.flags.includes(flag));
  for (let i = 1; i <= 5; i++) check(`a_chapter_${i}`, run.flags.includes(`chapter_${i}_done`));

  return unlocked;
}

// 隐藏天赋解锁条件：由跨周目因果/成就自动唤醒
export function evaluateTalentUnlocks(meta: MetaState, run?: SimRunState): string[] {
  const newly: string[] = [];
  const hasAch = (id: string) => meta.achievements.includes(id);
  const add = (id: string) => {
    if (!meta.unlockedTalents.includes(id) && !newly.includes(id)) newly.push(id);
  };

  // 观星人：达成 3 个成就或累计 3 次死亡轮回后领悟
  if (meta.achievements.length >= 3 || (meta.totalDeaths ?? 0) >= 3) add('t_star_observer');
  // 盒中旧客：见过盒子的光，或因果达到 100
  if (hasAch('a_secret_box') || meta.causality >= 100) add('t_box_guest');
  // 逆时行者：飞升过修仙线，或发现“记忆没有清空”，或累计 5 次轮回
  if (hasAch('a_fly_up') || hasAch('a_secret_memory') || (meta.totalDeaths ?? 0) >= 5 || run?.flags.includes('ascended')) {
    add('t_time_rebeller');
  }
  // 照骨玉镜：同时照见过盒子与前世记忆（注意此处 meta 已是结算后的 updatedMeta）
  if (hasAch('a_deja_cycle') && hasAch('a_first_light')) add('t_jade_mirror');
  // 心剑如灯：领悟剑意
  if (hasAch('a_sword_intent') || run?.flags.includes('sword_intent_awake')) add('t_heart_sword_lamp');
  // 轮回青莲：十世轮回初心不改
  if ((meta.livesLived ?? 0) >= 10) add('t_samsara_lotus');

  return newly;
}

/** 幂等对齐 meta：剔除误写入的非隐藏天赋 id，并补齐所有已满足条件的隐藏天赋（保证图鉴已解锁绝不再显示问号） */
export function reconcileMetaUnlocks(meta: MetaState): MetaState {
  const validHiddenIds = meta.unlockedTalents.filter((id) => TALENT_MAP[id]?.rarity === 'hidden');
  const base: MetaState = { ...meta, unlockedTalents: [...new Set(validHiddenIds)] };
  const extra = evaluateTalentUnlocks(base);
  if (extra.length === 0) return base;
  return { ...base, unlockedTalents: [...base.unlockedTalents, ...extra] };
}
