import type { EventDef, WorldId } from '../types';
import mortalJson from './events.json';
import xiuxianJson from './worldPacks/xiuxian.json';
import mortalXiuxianJson from './worldPacks/mortal-xiuxian.json';
import mortalVarietyJson from './worldPacks/mortal-variety.json';
import genreMarketJson from './worldPacks/genre-market.json';
import genreWuxiaJson from './worldPacks/genre-wuxia.json';
import childhoodFamilyJson from './worldPacks/childhood-family.json';
import storyChainsJson from './worldPacks/story-chains.json';
import infantDawnJson from './worldPacks/infant-dawn.json';
import lifeEchoesJson from './worldPacks/life-echoes.json';
import chaptersJson from './worldPacks/chapters.json';
import echoThreadsJson from './worldPacks/echo-threads.json';
import npcLivesJson from './worldPacks/npc-lives.json';
import threadSagasJson from './worldPacks/thread-sagas.json';
import attrMortalJson from './worldPacks/attr-mortal.json';
import xiuxianExtraJson from './worldPacks/xiuxian-extra.json';
import easterEggsJson from './worldPacks/easter-eggs.json';
import horrorJson from './worldPacks/horror.json';
import sagaLegaciesJson from './worldPacks/saga-legacies.json';
import npcCameoJson from './worldPacks/npc-cameo.json';
import v191MortalJson from './worldPacks/v191-mortal.json';
import v191XiuxianJson from './worldPacks/v191-xiuxian.json';
import { registerEventPool } from '../engine/simEngine';

export const BASE_MORTAL_EVENTS = mortalJson as unknown as EventDef[];
export const MORTAL_XIUXIAN_EVENTS = mortalXiuxianJson as unknown as EventDef[];
export const MORTAL_VARIETY_EVENTS = mortalVarietyJson as unknown as EventDef[];
export const GENRE_MARKET_EVENTS = genreMarketJson as unknown as EventDef[];
export const GENRE_WUXIA_EVENTS = genreWuxiaJson as unknown as EventDef[];
export const CHILDHOOD_FAMILY_EVENTS = childhoodFamilyJson as unknown as EventDef[];
export const STORY_CHAIN_EVENTS = storyChainsJson as unknown as EventDef[];
export const INFANT_DAWN_EVENTS = infantDawnJson as unknown as EventDef[];
export const LIFE_ECHO_EVENTS = lifeEchoesJson as unknown as EventDef[];
export const CHAPTER_EVENTS = chaptersJson as unknown as EventDef[];
export const ECHO_THREAD_EVENTS = echoThreadsJson as unknown as EventDef[];
export const NPC_LIFE_EVENTS = npcLivesJson as unknown as EventDef[];
export const THREAD_SAGA_EVENTS = threadSagasJson as unknown as EventDef[];
export const ATTR_MORTAL_EVENTS = attrMortalJson as unknown as EventDef[];
export const XIUXIAN_EXTRA_EVENTS = xiuxianExtraJson as unknown as EventDef[];
export const EASTER_EGG_EVENTS = easterEggsJson as unknown as EventDef[];
export const HORROR_EVENTS = horrorJson as unknown as EventDef[];
export const SAGA_LEGACY_EVENTS = sagaLegaciesJson as unknown as EventDef[];
export const NPC_CAMEO_EVENTS = npcCameoJson as unknown as EventDef[];
export const V191_MORTAL_EVENTS = v191MortalJson as unknown as EventDef[];
export const V191_XIUXIAN_EVENTS = v191XiuxianJson as unknown as EventDef[];

export const MORTAL_EVENTS = [
  ...BASE_MORTAL_EVENTS,
  ...MORTAL_XIUXIAN_EVENTS,
  ...MORTAL_VARIETY_EVENTS,
  ...GENRE_MARKET_EVENTS,
  ...GENRE_WUXIA_EVENTS,
  ...CHILDHOOD_FAMILY_EVENTS,
  ...STORY_CHAIN_EVENTS,
  ...INFANT_DAWN_EVENTS,
  ...LIFE_ECHO_EVENTS,
  ...CHAPTER_EVENTS,
  ...ECHO_THREAD_EVENTS,
  ...NPC_LIFE_EVENTS,
  ...THREAD_SAGA_EVENTS,
  ...ATTR_MORTAL_EVENTS,
  ...EASTER_EGG_EVENTS,
  ...SAGA_LEGACY_EVENTS,
  ...NPC_CAMEO_EVENTS,
  ...HORROR_EVENTS.filter((ev) => ev.world === 'mortal'),
  ...V191_MORTAL_EVENTS,
];
export const XIUXIAN_EVENTS = [
  ...(xiuxianJson as unknown as EventDef[]),
  ...XIUXIAN_EXTRA_EVENTS,
  ...V191_XIUXIAN_EVENTS,
  ...HORROR_EVENTS.filter((ev) => ev.world === 'xiuxian'),
];

registerEventPool('mortal', MORTAL_EVENTS);
registerEventPool('xiuxian', XIUXIAN_EVENTS);

export function getPoolForWorld(world: WorldId): EventDef[] {
  if (world === 'mortal') return MORTAL_EVENTS;
  if (world === 'xiuxian') return XIUXIAN_EVENTS;
  return [];
}
