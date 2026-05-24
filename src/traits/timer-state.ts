import { trait } from 'koota';

export const TimerState = trait({
  timeRemaining: 30,
  isRunning: false,
  isExpired: false,
});
