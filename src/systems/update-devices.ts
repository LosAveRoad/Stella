import { World } from 'koota';
import { Interactable, SwitchState, DoorState, Transform, IsStella, IsPlayer, TimerState, LightState, Time } from '../traits';

const INTERACT_DISTANCE = 1.5;

export function updateDevices(world: World) {
  const delta = world.get(Time)?.delta ?? 0.016;

  const stella = world.queryFirst(IsStella, IsPlayer, Transform);
  if (stella) {
    const stellaPos = stella.get(Transform)!.position;

    // Process switches
    world.query(Interactable, SwitchState, Transform).updateEach(
      ([interactable, switchState, transform]) => {
        const dist = stellaPos.distanceTo(transform.position);
        interactable.isActive = dist < INTERACT_DISTANCE;
      }
    );
  }

  // Process doors (including exits)
  world.query(Interactable, DoorState, Transform).updateEach(
    ([interactable, doorState, _]) => {
      if (doorState.isUnlocked && doorState.openProgress < 1) {
        doorState.openProgress = Math.min(1, doorState.openProgress + 0.02);
        interactable.progress = doorState.openProgress;
      }
    }
  );

  // Process timers (Level 4 countdown)
  world.query(TimerState).updateEach(([timerState]) => {
    if (timerState.isRunning && !timerState.isExpired) {
      timerState.timeRemaining = Math.max(0, timerState.timeRemaining - delta);
      if (timerState.timeRemaining <= 0) {
        timerState.isExpired = true;
        timerState.isRunning = false;
      }
    }
  });

  // Carried lights follow Stella (Level 3)
  if (stella) {
    const stellaPos = stella.get(Transform)!.position;
    world.query(LightState, Transform).forEach((entity) => {
      const ls = entity.get(LightState)!;
      const t = entity.get(Transform)!;
      if (ls.isCarried) {
        t.position.copy(stellaPos);
        t.position.y = 0.5;
        entity.set(Transform, t);
      }
    });
  }
}
