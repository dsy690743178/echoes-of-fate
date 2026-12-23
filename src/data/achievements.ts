import type { AchievementDef, RecentLifeMock } from '../types';

// 注意：所有成就名称与描述均为原创；previewUnlocked 仅用于 M1 视觉演示，M3 接入真实解锁逻辑。
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'a_age_80', title: '岁月悠长', category: 'mortal', hint: '在一世人间走到耄耋之年。', previewUnlocked: true },
  { id: 'a_top_school', title: '蟾宫折桂', category: 'mortal', hint: '少年笔下的锋芒，终被最高学府看见。', previewUnlocked: true },
  { id: 'a_wealth', title: '堆金积玉', category: 'mortal', hint: '把世俗意义上的财富积攒到极致。', previewUnlocked: true },
  { id: 'a_solitude', title: '空谷幽兰', category: 'mortal', hint: '不曾依附谁，独自把日子过成风景。' },
  { id: 'a_survive_three', title: '百炼不折', category: 'mortal', hint: '三次与死神擦肩，仍能从病榻上站起。' },
  { id: 'a_nomad', title: '四海为家', category: 'mortal', hint: '脚步不停，把异乡走成故乡。' },
  { id: 'a_first_light', title: '初见微光', category: 'cross', hint: '在无数次平凡之后，第一次瞥见那只盒子。' },
  { id: 'a_deja_cycle', title: '似曾相识燕归来', category: 'cross', hint: '带着不属于这一世的记忆醒来。', previewUnlocked: false },
  { id: 'a_xiuxian_peak', title: '云中一问', category: 'xiuxian', hint: '踏足那条残卷指向的长生路，并走到极高处。' },
  { id: 'a_fly_up', title: '乘鹤凌虚', category: 'xiuxian', hint: '渡尽劫波之后，人间再留不住你。' },
  { id: 'a_secret_box', title: '???', category: 'hidden', hint: '你似乎见过盒子里的光。', secret: true },
  { id: 'a_secret_coin', title: '???', category: 'hidden', hint: '有一枚铜钱不属于这个时代。', secret: true },
  { id: 'a_secret_memory', title: '???', category: 'hidden', hint: '你死过一次，但记忆没有清空。', secret: true },
];

export const RECENT_LIVES_MOCK: RecentLifeMock[] = [
  {
    id: 'mock_life_1',
    title: '市井烟火录',
    age: 78,
    evaluation: '小康 · 安稳终老',
    ending: '儿孙绕膝，春日午睡时安详阖眼。',
    tags: ['寿至耄耋', '知足常乐'],
  },
  {
    id: 'mock_life_2',
    title: '雨夜失名录',
    age: 31,
    evaluation: '命途异常',
    ending: '你消失在雨夜里，只留下一个湿透的盒子。',
    tags: ['命途异常，因果未散'],
    anomaly: true,
  },
];
