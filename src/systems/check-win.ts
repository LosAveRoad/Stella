import { World } from 'koota';
import { WinCondition, SwitchState, DoorState, DialState, LightState, Transform } from '../traits';

export function checkWin(world: World) {
  const winCondEntity = world.queryFirst(WinCondition);
  if (!winCondEntity) return;

  const winCond = winCondEntity.get(WinCondition)!;
  if (winCond.isComplete) return;

  if (winCond.type === 'switches') {
    let onCount = 0;
    world.query(SwitchState).forEach((entity) => {
      const sw = entity.get(SwitchState)!;
      if (sw.isOn) onCount++;
    });

    if (onCount !== winCond.progress) {
      winCond.progress = onCount;
      winCondEntity.set(WinCondition, winCond);
    }

    if (onCount >= winCond.required) {
      winCond.isComplete = true;
      winCondEntity.set(WinCondition, winCond);

      // Unlock all doors
      world.query(DoorState).forEach((entity) => {
        const door = entity.get(DoorState)!;
        door.isUnlocked = true;
        entity.set(DoorState, door);
      });
    }
  }

  if (winCond.type === 'dials') {
    const realDials: Array<{ groupIndex: number; value: number; target: number; orderIndex: number; isSet: boolean }> = [];
    world.query(DialState).forEach((entity) => {
      const d = entity.get(DialState)!;
      if (d.isReal) {
        // order mapping from level2 config
        const orderMap = [0, 1, 2, 3]; // groupIndex -> orderIndex
        realDials.push({
          groupIndex: d.groupIndex,
          value: d.value,
          target: d.target,
          orderIndex: orderMap[d.groupIndex] ?? d.groupIndex,
          isSet: d.isSet,
        });
      }
    });

    // Count dials with correct value
    let correctCount = 0;
    realDials.forEach(d => {
      if (d.value === d.target) correctCount++;
    });

    if (correctCount !== winCond.progress) {
      winCond.progress = correctCount;
      winCondEntity.set(WinCondition, winCond);
    }

    if (correctCount >= winCond.required) {
      winCond.isComplete = true;
      winCondEntity.set(WinCondition, winCond);
      // Unlock door
      world.query(DoorState).forEach((entity) => {
        const door = entity.get(DoorState)!;
        door.isUnlocked = true;
        entity.set(DoorState, door);
      });
    }
  }

  if (winCond.type === 'lights' || winCond.type === 'lights_on') {
    let countGoodOn = 0;
    let redIsOn = false;
    world.query(LightState, Transform).forEach((entity) => {
      const ls = entity.get(LightState)!;
      if (ls.brightness >= 2 && !ls.isCarried) {
        if (ls.color === 'red') {
          redIsOn = true;
        } else {
          countGoodOn++;
        }
      }
    });

    const progress = redIsOn ? 0 : countGoodOn;

    if (progress !== winCond.progress) {
      winCond.progress = progress;
      winCondEntity.set(WinCondition, winCond);
    }

    if (progress >= winCond.required) {
      winCond.isComplete = true;
      winCondEntity.set(WinCondition, winCond);
      world.query(DoorState).forEach((entity) => {
        const door = entity.get(DoorState)!;
        door.isUnlocked = true;
        entity.set(DoorState, door);
      });
    }
  }
}
