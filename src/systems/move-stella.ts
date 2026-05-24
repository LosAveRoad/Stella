import { World } from 'koota';
import { IsStella, IsPlayer, Transform, IsRoom, Time, BlockerState } from '../traits';
import * as THREE from 'three';

const MOVE_SPEED = 3.0; // units per second

/** Direction name → dx, dy */
const DIR_MAP: Record<string, { dx: number; dy: number; dirX: number; dirY: number }> = {
  move_left:  { dx: -1, dy: 0,  dirX: -1, dirY: 0 },
  move_right: { dx: 1,  dy: 0,  dirX: 1,  dirY: 0 },
  move_up:    { dx: 0,  dy: -1, dirX: 0,  dirY: -1 },
  move_down:  { dx: 0,  dy: 1,  dirX: 0,  dirY: 1 },
};

export function moveStella(world: World) {
  const delta = world.get(Time)?.delta ?? 0.016;
  const room = world.queryFirst(IsRoom);
  if (!room) return;

  const roomData = room.get(IsRoom)!;
  const cols = roomData.gridCols;
  const rows = roomData.gridRows;

  world.query(IsStella, IsPlayer, Transform).updateEach(([stella, transform], entity) => {
    // If not moving, try to start next queued move
    if (!stella.isMoving && stella.moveQueue.length > 0) {
      const nextAction = stella.moveQueue.shift()!;
      const dir = DIR_MAP[nextAction];
      if (dir) {
        const newX = stella.gridX + dir.dx;
        const newY = stella.gridY + dir.dy;
        // Boundary check
        if (newX >= 0 && newX < cols && newY >= 0 && newY < rows) {
          // Check blocker collision
          const blocked = world.query(BlockerState).some((blockerEntity) => {
            const blocker = blockerEntity.get(BlockerState)!;
            return blocker.isActive && blocker.gridX === newX && blocker.gridY === newY;
          });
          if (blocked) {
            // Can't move there, skip this action
            entity.set(IsStella, stella);
            return;
          }
          stella.targetGridX = newX;
          stella.targetGridY = newY;
          stella.isMoving = true;
          stella.moveDirX = dir.dirX;
          stella.moveDirY = dir.dirY;
        }
      }
    }

    if (!stella.isMoving) {
      // Clear queue if stuck (shouldn't happen normally)
      if (stella.moveQueue.length > 0) {
        stella.moveQueue = [];
      }
      entity.set(IsStella, stella);
      return;
    }

    // Move toward target
    const target = new THREE.Vector3(stella.targetGridX + 0.5, 0, stella.targetGridY + 0.5);
    const dist = transform.position.distanceTo(target);

    if (dist < 0.02) {
      // Snap to target
      transform.position.copy(target);
      stella.gridX = stella.targetGridX;
      stella.gridY = stella.targetGridY;
      stella.isMoving = false;
      stella.moveDirX = 0;
      stella.moveDirY = 0;
    } else {
      const step = Math.min(MOVE_SPEED * delta, dist);
      const dir = target.clone().sub(transform.position).normalize();
      transform.position.add(dir.multiplyScalar(step));
    }

    entity.set(IsStella, stella);
    entity.set(Transform, transform);
  });
}
