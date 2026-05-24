import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, OrbitControls } from '@react-three/drei';
import { Suspense, useState, useRef, useEffect } from 'react';
import { Group, Bone } from 'three';
import * as THREE from 'three';

// Grid-to-world: grid(x,y) → world(x+0.5, 0, y+0.5)
// 前(Forward) = 南(+Z, 屏幕下方)
// 后(Back)    = 北(-Z, 屏幕上方)
// 左(Left)    = 西(-X, 屏幕左方)
// 右(Right)   = 东(+X, 屏幕右方)
const COLS = 4, ROWS = 3;

const WALK_BONES = [
  'Hips', 'Spine', 'Spine1', 'Spine2',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
  'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightArm', 'RightForeArm', 'RightHand',
  'Neck', 'Head',
] as const;

function StellaTestSimple({ gridX, gridY }: { gridX: number; gridY: number }) {
  const { scene } = useGLTF('/models/Stella.glb');
  const groupRef = useRef<Group>(null);
  const restRotationsRef = useRef<Map<string, { x: number; y: number; z: number }>>(new Map());
  const bonesRef = useRef<Map<string, Bone>>(new Map());
  const walkPhaseRef = useRef(0);
  // Default facing: south (+Z) since "前=南"
  const angleRef = useRef(0);
  // Target angle for current movement direction
  const targetAngleRef = useRef(0);
  const targetPos = new THREE.Vector3(gridX + 0.5, 0, gridY + 0.5);

  useEffect(() => {
    const bones = new Map<string, Bone>();
    const rest = new Map<string, { x: number; y: number; z: number }>();
    scene.traverse((child) => {
      if ((child as any).isBone) {
        const bone = child as Bone;
        bones.set(bone.name, bone);
        rest.set(bone.name, { x: bone.rotation.x, y: bone.rotation.y, z: bone.rotation.z });
      }
    });
    bonesRef.current = bones;
    restRotationsRef.current = rest;
  }, [scene]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const bones = bonesRef.current;
    const restMap = restRotationsRef.current;

    // Calculate target angle from movement direction
    const dx = targetPos.x - groupRef.current.position.x;
    const dz = targetPos.z - groupRef.current.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    if (dist > 0.02) {
      const moveTargetAngle = Math.atan2(dx, dz);
      targetAngleRef.current = moveTargetAngle;
    }

    // Rotate toward target angle first
    let angleDiff = targetAngleRef.current - angleRef.current;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    angleRef.current += angleDiff * Math.min(1, dt * 10);
    groupRef.current.rotation.y = angleRef.current;

    // Only move when mostly facing the target direction (within ~15°)
    const facingReady = Math.abs(angleDiff) < 0.26;
    const moving = dist > 0.02 && facingReady;

    if (moving) {
      groupRef.current.position.lerp(targetPos, Math.min(1, dt * 5));

      walkPhaseRef.current += dt * 9;
      const t = walkPhaseRef.current;
      groupRef.current.position.y = Math.abs(Math.sin(t * 2)) * 0.03;

      const stride = 0.5, kneeBend = 0.5, armSwing = 0.35, elbowBend = 0.3, hipSway = 0.025;
      for (const [name, bone] of bones) {
        const rest = restMap.get(name);
        const rx = rest?.x ?? 0, rz = rest?.z ?? 0;
        switch (name) {
          case 'LeftUpLeg': bone.rotation.x = rx + Math.sin(t) * stride; break;
          case 'LeftLeg': bone.rotation.x = rx + Math.max(0, -Math.sin(t - 0.6)) * kneeBend; break;
          case 'LeftFoot': bone.rotation.x = rx + Math.sin(t + 0.3) * 0.15; break;
          case 'RightUpLeg': bone.rotation.x = rx + Math.sin(t + Math.PI) * stride; break;
          case 'RightLeg': bone.rotation.x = rx + Math.max(0, -Math.sin(t + Math.PI - 0.6)) * kneeBend; break;
          case 'RightFoot': bone.rotation.x = rx + Math.sin(t + Math.PI + 0.3) * 0.15; break;
          case 'LeftArm': bone.rotation.x = rx - Math.sin(t + Math.PI) * armSwing; break;
          case 'LeftForeArm': bone.rotation.x = rx + Math.max(0, -Math.sin(t + Math.PI)) * elbowBend; break;
          case 'RightArm': bone.rotation.x = rx - Math.sin(t) * armSwing; break;
          case 'RightForeArm': bone.rotation.x = rx + Math.max(0, -Math.sin(t)) * elbowBend; break;
          case 'Hips': bone.rotation.z = rz + Math.sin(t) * hipSway; break;
          case 'Spine': case 'Spine1': bone.rotation.z = rz - Math.sin(t) * hipSway * 0.5; break;
          case 'Neck': bone.rotation.z = rz - Math.sin(t) * 0.01; break;
        }
      }
    } else {
      groupRef.current.position.y += (0 - groupRef.current.position.y) * 0.12;
      for (const [name, bone] of bones) {
        if (WALK_BONES.includes(name as any)) {
          const rest = restMap.get(name);
          if (rest) {
            bone.rotation.x += (rest.x - bone.rotation.x) * 0.12;
            bone.rotation.z += (rest.z - bone.rotation.z) * 0.12;
          }
        }
      }
      walkPhaseRef.current = 0;
    }
  });

  return (
    <group ref={groupRef} scale={[1.2, 1.2, 1.2]} position={[1.5, 0, 1.5]}>
      <primitive object={scene} />
    </group>
  );
}

function Room() {
  return (
    <group>
      <mesh position={[COLS / 2, 0, ROWS / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[COLS, ROWS]} />
        <meshStandardMaterial color="#5a4a3a" roughness={0.8} />
      </mesh>
      {Array.from({ length: COLS + 1 }).map((_, i) => (
        <group key={`gx-${i}`}>
          <line>
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" array={new Float32Array([i, 0.005, 0, i, 0.005, ROWS])} count={2} itemSize={3} />
            </bufferGeometry>
            <lineBasicMaterial color="#8899bb" transparent opacity={0.4} />
          </line>
        </group>
      ))}
      {Array.from({ length: ROWS + 1 }).map((_, i) => (
        <group key={`gz-${i}`}>
          <line>
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" array={new Float32Array([0, 0.005, i, COLS, 0.005, i])} count={2} itemSize={3} />
            </bufferGeometry>
            <lineBasicMaterial color="#8899bb" transparent opacity={0.4} />
          </line>
        </group>
      ))}
      <axesHelper args={[2]} />
    </group>
  );
}

const btnStyle = (color: string): React.CSSProperties => ({
  background: '#333',
  color,
  border: `2px solid ${color}`,
  padding: '10px 4px',
  borderRadius: 4,
  cursor: 'pointer',
  fontFamily: 'monospace',
  fontSize: 12,
  fontWeight: 'bold',
});

export default function TestMovement() {
  const [gridX, setGridX] = useState(1);
  const [gridY, setGridY] = useState(1);

  // 前=+Z(south), 后=-Z(north), 左=-X(west), 右=+X(east)
  const move = (dir: 'forward' | 'backward' | 'left' | 'right') => {
    switch (dir) {
      case 'forward':  setGridY(prev => Math.min(ROWS - 1, prev + 1)); break; // +Z south
      case 'backward': setGridY(prev => Math.max(0, prev - 1)); break;        // -Z north
      case 'left':     setGridX(prev => Math.max(0, prev - 1)); break;        // -X west
      case 'right':    setGridX(prev => Math.min(COLS - 1, prev + 1)); break; // +X east
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <Canvas camera={{ fov: 55, near: 0.1, far: 30, position: [2, 5, 5.5] }}>
        <ambientLight intensity={2.5} />
        <directionalLight position={[3, 5, -2]} intensity={1.5} />
        <pointLight position={[2, 2, 1.5]} intensity={2} />
        <Suspense fallback={null}>
          <Room />
          <StellaTestSimple gridX={gridX} gridY={gridY} />
        </Suspense>
        <OrbitControls target={[2, 1.0, 1.5]} maxPolarAngle={Math.PI / 2.2} enablePan={false} />
      </Canvas>

      <div style={{
        position: 'absolute', top: 10, left: 10,
        background: 'rgba(0,0,0,0.9)', color: 'white',
        padding: 16, borderRadius: 8, fontFamily: 'monospace', fontSize: 13
      }}>
        <div style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8 }}>移动测试 (前=南)</div>
        <div style={{ marginBottom: 8, color: '#aaa' }}>
          网格: ({gridX}, {gridY}) → 世界: ({gridX + 0.5}, 0, {gridY + 0.5})
        </div>
        <div style={{ color: '#ff6666', marginBottom: 8, fontSize: 11 }}>
          前=南(+Z↓) 后=北(-Z↑) 左=西(-X) 右=东(+X)
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4, width: 200 }}>
          <div />
          <button onClick={() => move('backward')} style={btnStyle('#ff8844')}>↑ 后(北)</button>
          <div />
          <button onClick={() => move('left')} style={btnStyle('#4444ff')}>← 左(西)</button>
          <div style={{ background: '#222', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, fontSize: 11, color: '#666' }}>
            ({gridX},{gridY})
          </div>
          <button onClick={() => move('right')} style={btnStyle('#44ff44')}>右(东) →</button>
          <div />
          <button onClick={() => move('forward')} style={btnStyle('#ff4444')}>↓ 前(南)</button>
          <div />
        </div>

        <div style={{ marginTop: 12, padding: 8, background: '#222', borderRadius: 4, fontSize: 11 }}>
          键盘 WASD 也可用
        </div>
      </div>

      {/* Keyboard controls */}
      <KeyboardHandler onMove={move} />
    </div>
  );
}

function KeyboardHandler({ onMove }: { onMove: (dir: 'forward' | 'backward' | 'left' | 'right') => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      switch (e.key.toLowerCase()) {
        case 'w': case 'arrowup': onMove('forward'); break;
        case 's': case 'arrowdown': onMove('backward'); break;
        case 'a': case 'arrowleft': onMove('left'); break;
        case 'd': case 'arrowright': onMove('right'); break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onMove]);
  return null;
}
