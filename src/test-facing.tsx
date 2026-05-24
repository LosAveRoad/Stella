import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Suspense, useState, useRef } from 'react';
import { Group } from 'three';
import * as THREE from 'three';

// Direction labels in Chinese for the 4 movement directions
const DIRECTIONS = [
  { label: '向前(move_up)',    angle: Math.atan2(0, -1)   , moveDirX: 0,  moveDirY: -1, color: '#ff4444', desc: 'y减小, 向-Z方向' },
  { label: '向后(move_down)',  angle: Math.atan2(0, 1)    , moveDirX: 0,  moveDirY: 1,  color: '#44ff44', desc: 'y增大, 向+Z方向' },
  { label: '向左(move_left)',  angle: Math.atan2(-1, 0)   , moveDirX: -1, moveDirY: 0,  color: '#4444ff', desc: 'x减小, 向-X方向' },
  { label: '向右(move_right)', angle: Math.atan2(1, 0)    , moveDirX: 1,  moveDirY: 0,  color: '#ffff44', desc: 'x增大, 向+X方向' },
];

function StellaRotating({ targetAngle }: { targetAngle: number }) {
  const { scene } = useGLTF('/models/Stella.glb');
  const groupRef = useRef<Group>(null);
  const currentAngleRef = useRef(targetAngle);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const current = currentAngleRef.current;
    let diff = targetAngle - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const newAngle = current + diff * Math.min(1, dt * 8);
    groupRef.current.rotation.y = newAngle;
    currentAngleRef.current = newAngle;
  });

  return (
    <group ref={groupRef} scale={[1.2, 1.2, 1.2]}>
      <primitive object={scene} />
    </group>
  );
}

// Arrow pointing in -Z direction (the direction the model should face at rotation=0)
function ReferenceArrow() {
  return (
    <group position={[0, 0.05, 0]}>
      {/* Shaft pointing in -Z */}
      <mesh position={[0, 0, -0.5]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 1, 8]} />
        <meshBasicMaterial color="#ff0000" />
      </mesh>
      {/* Arrowhead at -Z tip */}
      <mesh position={[0, 0, -1.05]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.06, 0.15, 8]} />
        <meshBasicMaterial color="#ff0000" />
      </mesh>
    </group>
  );
}

// Floor grid with axis labels
function FloorLabels() {
  return (
    <group>
      <gridHelper args={[6, 6, '#888888', '#444444']} />
      <axesHelper args={[3]} />
      {/* -Z label (North/Forward) */}
      <mesh position={[0, 0.01, -2]}>
        <planeGeometry args={[0.8, 0.3]} />
        <meshBasicMaterial color="red" opacity={0.5} transparent />
      </mesh>
    </group>
  );
}

function Scene({ targetAngle }: { targetAngle: number }) {
  return (
    <>
      <ambientLight intensity={2.5} />
      <directionalLight position={[3, 5, -2]} intensity={1.5} />
      <pointLight position={[0, 2, 1.5]} intensity={2} />

      <FloorLabels />
      <ReferenceArrow />
      <StellaRotating targetAngle={targetAngle} />
    </>
  );
}

export default function TestFacing() {
  const [targetAngle, setTargetAngle] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  const handleDirection = (idx: number) => {
    setSelectedIndex(idx);
    setTargetAngle(DIRECTIONS[idx].angle);
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <Canvas
        camera={{
          fov: 55,
          near: 0.1,
          far: 30,
          position: [0, 4, 4],
        }}
      >
        <Suspense fallback={null}>
          <Scene targetAngle={targetAngle} />
        </Suspense>
      </Canvas>

      {/* Control panel */}
      <div style={{
        position: 'absolute', top: 10, left: 10,
        background: 'rgba(0,0,0,0.9)', color: 'white',
        padding: 16, borderRadius: 8, fontFamily: 'monospace',
        fontSize: 13, lineHeight: 1.8, minWidth: 300
      }}>
        <div style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8 }}>
          Stella 朝向测试
        </div>
        <div style={{ marginBottom: 8, color: '#aaa' }}>
          点击按钮 → 观察模型面朝方向 → 告诉我结果
        </div>
        <div style={{ marginBottom: 8, color: '#ff6666' }}>
          红色箭头 = rotation=0 时模型应该面朝的方向(-Z)
        </div>
        <div style={{ marginBottom: 8, color: '#aaa' }}>
          当前 rotation.y = {targetAngle.toFixed(3)} rad ({(targetAngle * 180 / Math.PI).toFixed(1)}°)
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {DIRECTIONS.map((dir, idx) => (
            <button
              key={idx}
              onClick={() => handleDirection(idx)}
              style={{
                background: selectedIndex === idx ? dir.color : '#333',
                color: selectedIndex === idx ? '#000' : '#fff',
                border: `2px solid ${dir.color}`,
                padding: '6px 12px',
                borderRadius: 4,
                cursor: 'pointer',
                textAlign: 'left',
                fontFamily: 'monospace',
                fontSize: 12,
              }}
            >
              {dir.label} — angle={dir.angle.toFixed(2)} ({(dir.angle * 180 / Math.PI).toFixed(0)}°)
              <br />
              <span style={{ fontSize: 10, opacity: 0.7 }}>{dir.desc}</span>
            </button>
          ))}
        </div>

        <div style={{ marginTop: 12, padding: '8px', background: '#222', borderRadius: 4 }}>
          <div style={{ color: '#aaa', fontSize: 11 }}>坐标系参考：</div>
          <div style={{ color: '#ff4444' }}>红轴 X(→) 蓝轴 Z(↑在3D里是-Z)</div>
          <div style={{ color: '#aaa', fontSize: 10 }}>
            -Z = 北(门的方向) / +Z = 南<br/>
            -X = 西(开关的方向) / +X = 东
          </div>
        </div>

        <div style={{ marginTop: 12, color: '#888', fontSize: 11 }}>
          公式: atan2(moveDirX, moveDirY) — model faces +Z at rot=0
        </div>
      </div>
    </div>
  );
}
