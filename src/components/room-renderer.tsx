import { useQueryFirst } from 'koota/react';
import { IsRoom, Transform } from '../traits';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

export function RoomRenderer() {
  const room = useQueryFirst(IsRoom, Transform);

  // Load image textures (must be before any early returns - Rules of Hooks)
  const floorTex = useTexture('/textures/floor.jpg');
  const wall1Tex = useTexture('/textures/wall1.jpg');
  const wall2Tex = useTexture('/textures/wall2.jpg');

  // Configure tiling
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(4, 3);
  wall1Tex.wrapS = wall1Tex.wrapT = THREE.RepeatWrapping;
  wall2Tex.wrapS = wall2Tex.wrapT = THREE.RepeatWrapping;

  if (!room) return null;

  const roomData = room.get(IsRoom)!;
  const cols = roomData.gridCols;
  const rows = roomData.gridRows;

  const wallHeight = 2.5;
  const wallThickness = 0.15;
  const doorWidth = 1.2;
  const doorCenterX = cols / 2;

  // North wall: left of door, right of door, and lintel above door
  const leftWidth = doorCenterX - doorWidth / 2;
  const rightWidth = cols - doorCenterX - doorWidth / 2;

  return (
    <group>
      {/* Floor */}
      <mesh position={[cols / 2, 0, rows / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[cols + wallThickness * 2, rows + wallThickness * 2]} />
        <meshStandardMaterial map={floorTex} roughness={0.7} metalness={0.05} />
      </mesh>

      {/* Ceiling */}
      <mesh position={[cols / 2, wallHeight, rows / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[cols + wallThickness * 2, rows + wallThickness * 2]} />
        <meshStandardMaterial map={wall1Tex} roughness={0.9} metalness={0.05} />
      </mesh>

      {/* North wall (z=0) - left of door */}
      <mesh position={[leftWidth / 2, wallHeight / 2, 0]} castShadow>
        <boxGeometry args={[leftWidth, wallHeight, wallThickness]} />
        <meshStandardMaterial map={wall1Tex} roughness={0.85} metalness={0.1} />
      </mesh>
      {/* North wall - right of door */}
      <mesh position={[doorCenterX + doorWidth / 2 + rightWidth / 2, wallHeight / 2, 0]} castShadow>
        <boxGeometry args={[rightWidth, wallHeight, wallThickness]} />
        <meshStandardMaterial map={wall1Tex} roughness={0.85} metalness={0.1} />
      </mesh>
      {/* North wall - lintel above door */}
      <mesh position={[doorCenterX, wallHeight - 0.3, 0]}>
        <boxGeometry args={[doorWidth + 0.2, 0.6, wallThickness]} />
        <meshStandardMaterial map={wall1Tex} roughness={0.85} metalness={0.1} />
      </mesh>

      {/* South wall (z=rows) - full height */}
      <mesh position={[cols / 2, wallHeight / 2, rows]} castShadow>
        <boxGeometry args={[cols + wallThickness * 2, wallHeight, wallThickness]} />
        <meshStandardMaterial map={wall2Tex} roughness={0.85} metalness={0.1} />
      </mesh>

      {/* West wall (x=0) */}
      <mesh position={[0, wallHeight / 2, rows / 2]} castShadow>
        <boxGeometry args={[wallThickness, wallHeight, rows]} />
        <meshStandardMaterial map={wall2Tex} roughness={0.85} metalness={0.1} />
      </mesh>

      {/* East wall (x=cols) */}
      <mesh position={[cols, wallHeight / 2, rows / 2]} castShadow>
        <boxGeometry args={[wallThickness, wallHeight, rows]} />
        <meshStandardMaterial map={wall2Tex} roughness={0.85} metalness={0.1} />
      </mesh>

      {/* Grid lines on floor */}
      {Array.from({ length: cols + 1 }).map((_, i) => (
        <group key={`grid-x-${i}`}>
          <line>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                array={new Float32Array([i, 0.005, 0, i, 0.005, rows])}
                count={2}
                itemSize={3}
              />
            </bufferGeometry>
            <lineBasicMaterial color="#8899bb" transparent opacity={0.3} />
          </line>
        </group>
      ))}
      {Array.from({ length: rows + 1 }).map((_, i) => (
        <group key={`grid-z-${i}`}>
          <line>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                array={new Float32Array([0, 0.005, i, cols, 0.005, i])}
                count={2}
                itemSize={3}
              />
            </bufferGeometry>
            <lineBasicMaterial color="#8899bb" transparent opacity={0.3} />
          </line>
        </group>
      ))}
    </group>
  );
}
