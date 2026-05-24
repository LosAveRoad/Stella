export const level1 = {
  name: 'The Awakening',
  room: { cols: 4, rows: 3 },
  stella: { gridX: 1, gridY: 1 },
  switches: [
    // Single power switch - Stella must find it in the dark
    { id: 'power-switch', position: [0.5, 0, 2.5] as [number, number, number] },
  ],
  door: { id: 'iron-door', position: [2, 0, 0.08] as [number, number, number] },
  winCondition: { type: 'switches', required: 1 },
};
