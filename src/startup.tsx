import { useActions, useWorld } from 'koota/react';
import { useEffect } from 'react';
import { actions } from './actions';
import { level1 } from './lib/levels/level1';
import { level2 } from './lib/levels/level2';
import { level3 } from './lib/levels/level3';
import { level4 } from './lib/levels/level4';
import { useGameStore } from './lib/store';

const LEVELS: Record<number, any> = { 1: level1, 2: level2, 3: level3, 4: level4 };

export function Startup({
  initialCameraPosition = [1.5, 8, 6],
}: {
  initialCameraPosition?: [number, number, number];
}) {
  const {
    spawnCamera, spawnRoom, spawnStella, spawnSwitch, spawnDoor,
    spawnWinCondition, spawnDial, spawnLight, spawnBlocker,
    spawnTimer,
  } = useActions(actions);
  const world = useWorld();
  const currentLevel = useGameStore((s) => s.currentLevel);

  useEffect(() => {
    spawnCamera(initialCameraPosition);

    const level = LEVELS[currentLevel] ?? level1;

    // Spawn room
    spawnRoom(level.room.cols, level.room.rows);

    // Spawn Stella
    spawnStella(level.stella.gridX, level.stella.gridY);

    if (currentLevel === 1) {
      // Level 1: switches + door
      for (const sw of level.switches) {
        spawnSwitch(sw.id, sw.position);
      }
      spawnDoor(level.door.id, level.door.position);
    } else if (currentLevel === 2) {
      // Level 2: dial groups + door
      // Real dials: top row (y≈0), one per column, ground level
      for (let i = 0; i < level.realDials.length; i++) {
        const d = level.realDials[i];
        spawnDial(`real-dial-${i}`, [i + 0.5, 0, 0.4], i, d.target, true);
      }
      // Fake dials: middle row (y≈1), one per column, ground level
      for (let i = 0; i < level.fakeDials.length; i++) {
        const d = level.fakeDials[i];
        spawnDial(`fake-dial-${i}`, [i + 0.5, 0, 1.5], i, d.target, false);
      }
      spawnDoor(level.door.id, level.door.position);
    } else if (currentLevel === 3) {
      // Level 3: spawn lights at floor grid positions for now
      for (const l of level.lights) {
        spawnLight(
          `light-${l.color}`,
          [l.startX + 0.5, 0, l.startY + 0.5],
          l.color, 0, 0, 3,
        );
      }
      spawnDoor(level.door.id, level.door.position);
    } else if (currentLevel === 4) {
      // Level 4: clone Stella + timer + barricade blockers
      spawnStella(level.stellaClone.gridX, level.stellaClone.gridY, true);
      spawnTimer('interrogation-timer', level.timerPosition, level.timerDuration);
      // Blocker cells along the barricade line (x=2, all y)
      for (let y = 0; y < level.room.rows; y++) {
        spawnBlocker(level.barricade.x, y);
      }
    }

    // Spawn win condition
    spawnWinCondition(level.winCondition.type, level.winCondition.required);
  }, [spawnCamera, spawnRoom, spawnStella, spawnSwitch, spawnDoor,
    spawnWinCondition, spawnDial, spawnLight, spawnBlocker,
    spawnTimer, initialCameraPosition, currentLevel]);

  return null;
}
