import type { EventDef, WorldId } from '../types';
import mortalJson from './events.json';
import xiuxianJson from './worldPacks/xiuxian.json';
import mortalXiuxianJson from './worldPacks/mortal-xiuxian.json';
import { registerEventPool } from '../engine/simEngine';

export const MORTAL_EVENTS = [...(mortalJson as unknown as EventDef[]), ...(mortalXiuxianJson as unknown as EventDef[])];
export const XIUXIAN_EVENTS = xiuxianJson as unknown as EventDef[];

registerEventPool('mortal', MORTAL_EVENTS);
registerEventPool('xiuxian', XIUXIAN_EVENTS);

export function getPoolForWorld(world: WorldId): EventDef[] {
  if (world === 'mortal') return MORTAL_EVENTS;
  if (world === 'xiuxian') return XIUXIAN_EVENTS;
  return [];
}
