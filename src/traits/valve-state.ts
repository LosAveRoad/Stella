import { trait } from 'koota';

export const ValveState = trait({
  value: 50,
  min: 0,
  max: 100,
  targetMin: 35,
  targetMax: 65,
});
