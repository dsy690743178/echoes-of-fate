import type { EventDef, WorldId } from '../types';
import mortalJson from './events.json';
import { registerEventPool } from '../engine/simEngine';

export const MORTAL_EVENTS = mortalJson as unknown as EventDef[];

registerEventPool('mortal', MORTAL_EVENTS);

export function getPoolForWorld(world: WorldId): EventDef[] {
  if (world === 'mortal') return MORTAL_EVENTS;
  return [];
}
