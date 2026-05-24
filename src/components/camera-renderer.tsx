import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';

/**
 * Fixed surveillance camera — top-down angled view, no user control.
 * Positioned high up looking down at the center of the room.
 */
export function CameraRenderer() {
  const { camera } = useThree();

  useEffect(() => {
    // Corner surveillance camera (south-east corner, near ceiling)
    camera.position.set(3.8, 2.6, 2.8);
    camera.lookAt(new THREE.Vector3(2, 0, 1.5));
    camera.updateProjectionMatrix();
  }, [camera]);

  return null;
}
