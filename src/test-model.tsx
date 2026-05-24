import { Canvas } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Suspense } from 'react';

function Model() {
  const { scene } = useGLTF('/models/Stella.glb');
  console.log('[TEST] Model loaded, scene:', scene.type, 'children:', scene.children.length);
  scene.traverse((child) => {
    console.log('[TEST] child:', child.type, child.name);
  });
  return <primitive object={scene} scale={[1.2, 1.2, 1.2]} />;
}

function Loading() {
  return (
    <mesh>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="red" wireframe />
    </mesh>
  );
}

export default function TestModel() {
  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <Canvas camera={{ position: [0, 1.5, 3], fov: 50 }}>
        <ambientLight intensity={1} />
        <directionalLight position={[5, 5, 5]} intensity={1} />
        <Suspense fallback={<Loading />}>
          <Model />
        </Suspense>
        {/* Ground reference */}
        <gridHelper args={[10, 10, '#888888', '#444444']} />
        <axesHelper args={[2]} />
      </Canvas>
      <div style={{ position: 'absolute', top: 10, left: 10, color: 'white', background: 'black', padding: 8 }}>
        模型测试页 - 检查控制台日志
      </div>
    </div>
  );
}
