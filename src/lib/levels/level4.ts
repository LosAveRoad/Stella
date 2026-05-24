export const level4 = {
  name: '记忆审讯',
  room: { cols: 4, rows: 3 },
  stella: { gridX: 0, gridY: 1 },      // left side center
  stellaClone: { gridX: 3, gridY: 1 },  // right side center
  barricade: { x: 2 },
  timerDuration: 30,
  timerPosition: [1, 0.5, 1] as [number, number, number],
  winCondition: { type: 'choice', required: 1 },
  messageBudget: 999,
};
