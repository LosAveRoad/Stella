import { World } from 'koota';
import { Input, IsPlayer, IsStella } from '../traits';

export function pollInput(world: World) {
  // Reset input each frame
  world.query(IsPlayer, IsStella, Input).updateEach(([_stella, input]) => {
    input.forward = 0;
    input.strafe = 0;
  });
}
