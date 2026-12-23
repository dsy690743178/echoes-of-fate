import { createRng } from '../engine/rng';

const TAO_NAMES = ['照夜', '守拙', '青梧', '听澜', '抱朴', '观微', '玄都', '止渊', '栖云', '忘机', '渡雪', '枕星'];
const TAO_SUFFIX = ['真人', '道君', '散人', '剑主', '上人'];

export function computeDaoName(seed: string): string {
  const r1 = Math.floor(createRng(`${seed}:dao1`)() * TAO_NAMES.length);
  const r2 = Math.floor(createRng(`${seed}:dao2`)() * TAO_SUFFIX.length);
  return `${TAO_NAMES[r1]}${TAO_SUFFIX[r2]}`;
}
