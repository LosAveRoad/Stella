import { trait } from 'koota';

export const TileState = trait({
  gridX: 0,
  gridY: 0,
  isSafe: true,
  isStepped: false,
});
