import { useFrame } from '@react-three/fiber';
import { useWorld } from 'koota/react';
import { syncView } from './systems/sync-view';
import { updateTime } from './systems/update-time';
import { pollInput } from './systems/poll-input';
import { moveStella } from './systems/move-stella';
import { updateDevices } from './systems/update-devices';
import { checkWin } from './systems/check-win';
import { updateEmotion } from './systems/update-emotion';

export function GameLoop() {
  const world = useWorld();

  useFrame(() => {
    // 1. Update delta time
    updateTime(world);

    // 2. Poll keyboard input
    pollInput(world);

    // 3. Move Stella (grid-based lerp)
    moveStella(world);

    // 4. Update devices (switches, doors)
    updateDevices(world);

    // 5. Check win condition
    checkWin(world);

    // 6. Update emotion decay
    updateEmotion(world);

    // 7. Sync ECS state to R3F refs
    syncView(world);
  });

  return null;
}
