import { Canvas } from '@react-three/fiber';
import { CameraRenderer } from './components/camera-renderer';
import { StellaRenderer } from './components/stella-renderer';
import { RoomRenderer } from './components/room-renderer';
import { DeviceRenderer } from './components/device-renderer';
import { HUD } from './components/hud';
import { DialogOverlay } from './components/dialog-overlay';
import { SplitDialogOverlay } from './components/split-dialog-overlay';
import { EndingOverlay } from './components/ending-overlay';
import { AudioManager } from './components/audio-manager';
import { GameLoop } from './frameloop';
import { Startup } from './startup';
import { useGameStore } from './lib/store';
import { Color } from 'three';

export function App() {
  const currentLevel = useGameStore((s) => s.currentLevel);
  const endingType = useGameStore((s) => s.endingType);

  return (
    <>
      <Canvas
        style={{ background: '#0a0a12' }}
        camera={{
          fov: 55,
          near: 0.1,
          far: 30,
          position: [2, 5, 5.5],
        }}
      >
        <color attach="background" args={[new Color('#0a0a12')]} />

        <Startup initialCameraPosition={[2, 5, 5.5]} />
        <GameLoop />

        <CameraRenderer />
        <RoomRenderer />
        <StellaRenderer />
        <DeviceRenderer />

        {/* Atmospheric lighting */}
        <ambientLight intensity={0.55} color="#aabbcc" />
        <directionalLight position={[3, 5, -2]} intensity={0.6} color="#ddeeff" castShadow />
        <pointLight position={[2, 2.3, 1.5]} intensity={1.5} color="#ffddaa" distance={8} decay={2} />
      </Canvas>

      <HUD />
      <AudioManager />

      {/* Dialog: normal for L1-L3, split for L4 */}
      {!endingType && currentLevel < 4 && <DialogOverlay />}
      {!endingType && currentLevel === 4 && <SplitDialogOverlay />}

      {/* Ending overlay */}
      {endingType && <EndingOverlay />}
    </>
  );
}
