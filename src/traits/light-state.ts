import { trait } from 'koota';

export const LightState = trait({
  color: 'red' as string,
  brightness: 1,
  targetGridX: 0,
  targetGridY: 0,
  targetBrightness: 2,
  isCarried: false,
});
