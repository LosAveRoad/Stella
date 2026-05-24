export const level3 = {
  name: '光影密码',
  room: { cols: 4, rows: 3 },
  stella: { gridX: 0, gridY: 2 },
  lights: [
    { color: 'red',    startX: 1, startY: 2, wallZ: 0 },
    { color: 'yellow', startX: 0, startY: 0, wallZ: 0 },
    { color: 'blue',   startX: 3, startY: 0, wallZ: 0 },
  ],
  door: { id: 'light-door', position: [2, 0, 0.08] as [number, number, number] },
  winCondition: { type: 'lights_on', required: 2 },
  messageBudget: 8,
};
