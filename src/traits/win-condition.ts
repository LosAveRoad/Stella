import { trait } from 'koota';

export const WinCondition = trait({
  type: 'switches', // 'switches' | 'tiles' | 'valves'
  progress: 0,
  required: 3,
  isComplete: false,
});
