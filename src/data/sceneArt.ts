// 关键大事件国风插画映射：只给特定氛围卡返回插画，普通日常卡返回 null 不打断阅读节奏
// 路径统一写 ./scenes/...（与 vite base:'./' 兼容，GitHub Pages 子路径下也能正确解析）

export interface SceneArt {
  src: string;
  caption: string;
}

export interface SceneArtEventInput {
  id?: string;
  title?: string;
  type?: string;
  rarity?: string;
  tags?: string[];
  anomalyTag?: string | null;
}

export interface SceneArtOpts {
  age?: number;
  enteredCultivation?: boolean;
  cultStageFlag?: string;
}

function hasTag(ev: SceneArtEventInput, tag: string): boolean {
  return (ev.tags ?? []).includes(tag);
}

function titleOf(ev: SceneArtEventInput): string {
  return ev.title ?? '';
}

export function sceneArtForEvent(ev: SceneArtEventInput, opts: SceneArtOpts = {}): SceneArt | null {
  const id = ev.id ?? '';
  const title = titleOf(ev);
  const type = ev.type ?? '';

  // 飞升（最高优先级）
  if (/ascend|feisheng/.test(id) || /飞升/.test(title)) {
    return { src: './scenes/ascension.jpg', caption: '白日飞升' };
  }
  // 雷劫/天劫
  if (/tribulation/.test(id) || hasTag(ev, 'tribulation') || /雷劫|天劫|渡劫/.test(title)) {
    return { src: './scenes/lightning-tribulation.jpg', caption: '雷劫临顶' };
  }
  // 心魔/走火入魔
  if (/demon|inner_demon|heart_demon/.test(id) || /心魔|走火入魔/.test(title)) {
    return { src: './scenes/heart-demon.jpg', caption: '心魔幻境' };
  }
  // 秘境链（入口与后续节点）
  if (/chain_(entry_secret|entry_wild_cave|secret_|cave_)/.test(id) || hasTag(ev, 'chain_secret_realm') || hasTag(ev, 'chain_wild_cave') || /秘境/.test(title)) {
    return { src: './scenes/secret-realm.jpg', caption: '秘境探幽' };
  }
  // 突破大境界：金丹/结丹/元婴及以上用金莲意象
  if (hasTag(ev, 'cult_breakthrough') || /突破|冲关|破境|结丹|金丹|元婴|化神|炼虚|合体|大乘/.test(title)) {
    if (/金丹|结丹|core/.test(id + title)) return { src: './scenes/core-formation.jpg', caption: '金丹大成' };
    return { src: './scenes/breakthrough.jpg', caption: '闭关破境' };
  }
  // 御剑/飞剑
  if (/御剑|飞剑|剑行/.test(title)) {
    return { src: './scenes/sword-flight.jpg', caption: '御剑千里' };
  }
  // 入道拜师/宗门山门（非宝盒共鸣）
  if ((hasTag(ev, 'cult_entry') && id !== 'mx_entry_box_resonance') || /entry_sect/.test(id) || /拜入|山门/.test(title)) {
    return { src: './scenes/sect-gate.jpg', caption: '仙门初叩' };
  }
  // 月光宝盒
  if (id === 'mx_entry_box_resonance' || hasTag(ev, 'box') || /box_/.test(id) || /月光宝盒|朽木小盒/.test(title)) {
    return { src: './scenes/box-moonlight.jpg', caption: '盒中月华' };
  }
  // 童年家境感人卡（克制使用：只认特定 id 前缀）
  if (/cf_poor_egg_mother|cf_poor_newyear_meat|cf_rich_family_fall|cf_gen_grandma_egg/.test(id)) {
    return { src: './scenes/child-family.jpg', caption: '童年烟火' };
  }
  // 凡尘寿终正寝
  if (/natural_end/.test(id) && (opts.age ?? 0) >= 85) {
    return { src: './scenes/mortal-twilight.jpg', caption: '暮年安然' };
  }
  // 0 岁出生凡尘卡（只给少数关键的出生卡）
  if (opts.age === 0 && !ev.anomalyTag && /出生|降生|襁褓|啼哭/.test(title + type)) {
    return { src: './scenes/mortal-birth.jpg', caption: '降生人间' };
  }
  return null;
}
