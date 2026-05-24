export const level2 = {
  name: '错位转盘锁',
  room: { cols: 4, rows: 3 },
  stella: { gridX: 0, gridY: 2 },
  // Real dial group near (3, 0) — 4 dials side by side
  realDials: [
    { target: 8, orderIndex: 0 },  // rightmost, turn first
    { target: 3, orderIndex: 1 },  // left
    { target: 7, orderIndex: 2 },  // center
    { target: 1, orderIndex: 3 },  // left2, turn last
  ],
  // Fake dial group near (3, 1) — 4 decoy dials
  fakeDials: [
    { target: 5 },
    { target: 2 },
    { target: 9 },
    { target: 4 },
  ],
  door: { id: 'dial-door', position: [2, 0, 0.08] as [number, number, number] },
  winCondition: { type: 'dials', required: 4 },
  messageBudget: 8,
};
