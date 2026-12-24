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

export function evaluateRunAchievements(run: SimRunState, meta: MetaState): string[] {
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

  check('a_age_80', isMortal && run.age >= 80);
  check('a_top_school', isMortal && run.flags.includes('top_school'));
  check('a_wealth', isMortal && run.flags.includes('tycoon'));
  check('a_solitude', isMortal && run.age >= 70 && (run.flags.includes('recluse') || run.flags.includes('unmarried')));
  check('a_survive_three', isMortal && run.flags.includes('crisis_3'));
  check('a_nomad', isMortal && ((movedCount >= 2 && run.flags.includes('wandering')) || movedCount >= 3));

  check('a_first_light', run.anomalies.length >= 1 || meta.fragments.boxFragment > 0 || meta.fragments.oldCoin > 0 || meta.fragments.dreamEcho > 0);
  check(
    'a_deja_cycle',
    run.flags.includes('saw_deja_vu') || run.flags.includes('lost_memory_dream') || run.talentIds.includes('t_deja_vu') || (meta.totalDeaths ?? 0) >= 3,
  );

  check('a_xiuxian_peak', isXiuxianPeakReached(run));
  check('a_fly_up', (isXiuxian || run.flags.includes('entered_cultivation')) && run.flags.includes('ascended'));

  check('a_secret_box', run.anomalyTags.includes('box') || meta.fragments.boxFragment > 0);
  check('a_secret_coin', run.anomalyTags.includes('coin') || meta.fragments.oldCoin > 0);
  check('a_secret_memory', died && (hasCrossTalent || run.flags.includes('soul_echo_used')) || (meta.totalDeaths ?? 0) >= 5);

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

  return newly;
}
