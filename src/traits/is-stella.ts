import { trait } from 'koota';

export const IsStella = trait({
  gridX: 0,
  gridY: 0,
  targetGridX: 0,
  targetGridY: 0,
  isMoving: false,
  moveDirX: 0,
  moveDirY: 0,
  moveQueue: [] as string[],
  isClone: false,
});
