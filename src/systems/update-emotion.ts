import { World } from 'koota';
import { Emotion, IsStella, Time } from '../traits';

export function updateEmotion(world: World) {
  const delta = world.get(Time)?.delta ?? 0.016;

  world.query(IsStella, Emotion).updateEach(([, emotion]) => {
    // Fear decays toward 0 over time (10% per second)
    if (emotion.fear > 0) {
      emotion.fear = Math.max(0, emotion.fear - 10 * delta);
    }
    // Trust drifts toward 50 (neutral) very slowly
    if (emotion.trust > 50) {
      emotion.trust = Math.max(50, emotion.trust - 1 * delta);
    } else if (emotion.trust < 50) {
      emotion.trust = Math.min(50, emotion.trust + 1 * delta);
    }
  });
}
