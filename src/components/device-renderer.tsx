import { useWorld } from 'koota/react';
import { Interactable, SwitchState, DoorState, DialState, LightState, BlockerState, Transform, IsStella, IsPlayer, IsRoom } from '../traits';
import { useQueryFirst } from 'koota/react';
import { useGameStore } from '../lib/store';
import * as THREE from 'three';
import { useMemo } from 'react';

export function DeviceRenderer() {
  // Re-render whenever stella moves (for proximity updates)
  useQueryFirst(IsStella, IsPlayer, Transform);
  // Re-render when switch state changes (via store trigger)
  useGameStore((s) => s.deviceUpdateCounter);
  const world = useWorld();

  const devices = world.query(Interactable, Transform);
  const elements: JSX.Element[] = [];

  devices.forEach((entity) => {
    const interactable = entity.get(Interactable)!;
    const transform = entity.get(Transform)!;

    if (interactable.deviceType === 'switch') {
      const switchState = entity.get(SwitchState);
      if (switchState) {
        elements.push(
          <Switch3D
            key={interactable.deviceId}
            position={transform.position}
            isOn={switchState.isOn}
            isActive={interactable.isActive}
          />
        );
      }
    } else if (interactable.deviceType === 'door') {
      const doorState = entity.get(DoorState);
      if (doorState) {
        elements.push(
          <Door3D
            key={interactable.deviceId}
            position={transform.position}
            openProgress={doorState.openProgress}
            isUnlocked={doorState.isUnlocked}
          />
        );
      }
    } else if (interactable.deviceType === 'dial') {
      const dialState = entity.get(DialState);
      if (dialState) {
        elements.push(
          <Dial3D
            key={interactable.deviceId}
            position={transform.position}
            value={dialState.value}
            target={dialState.target}
            isReal={dialState.isReal}
            isSet={dialState.isSet}
            groupIndex={dialState.groupIndex}
          />
        );
      }
    } else if (interactable.deviceType === 'light') {
      const lightState = entity.get(LightState);
      if (lightState) {
        console.warn('LIGHT:', interactable.deviceId, 'pos=', transform.position.toArray(), 'y=', transform.position.y, 'wall=', transform.position.y > 1.0, 'color=', lightState.color, 'bri=', lightState.brightness);
        const gx = Math.round(transform.position.x - 0.5);
        const gy = Math.round(transform.position.z - 0.5);
        const isAtTarget = gx === lightState.targetGridX && gy === lightState.targetGridY && lightState.brightness === lightState.targetBrightness && !lightState.isCarried;
        elements.push(
          <Light3D
            key={interactable.deviceId}
            position={transform.position}
            color={lightState.color}
            brightness={lightState.brightness}
            isCarried={lightState.isCarried}
            isAtTarget={isAtTarget}
          />
        );
      }
    }
  });

  // Render blockers separately (they don't have Interactable)
  const currentLevel = useGameStore((s) => s.currentLevel);
  world.query(BlockerState).forEach((entity, idx) => {
    const blocker = entity.get(BlockerState)!;
    if (blocker.isActive) {
      // In L4, barricade blockers are rendered by Barricade3D instead
      if (currentLevel === 4) return;
      elements.push(
        <Blocker3D
          key={`blocker-${idx}`}
          gridX={blocker.gridX}
          gridY={blocker.gridY}
        />
      );
    }
  });

  // L4 barricade
  if (currentLevel === 4) {
    const roomEntity = world.queryFirst(IsRoom);
    const rows = roomEntity ? roomEntity.get(IsRoom)!.gridRows : 3;
    elements.push(
      <Barricade3D key="barricade" x={2} rows={rows} />
    );
  }

  return <>{elements}</>;
}

function Switch3D({
  position,
  isOn,
  isActive,
}: {
  position: THREE.Vector3;
  isOn: boolean;
  isActive: boolean;
}) {
  const baseColor = isOn ? '#33cc55' : '#cc4444';
  const glowIntensity = isActive ? 3.0 : 1.5;

  return (
    <group position={[position.x, position.y, position.z]}>
      {/* Floor pedestal base */}
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.35, 0.4, 0.35]} />
        <meshStandardMaterial color="#888899" roughness={0.3} metalness={0.8} />
      </mesh>
      {/* Pillar */}
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.5, 8]} />
        <meshStandardMaterial color="#777788" roughness={0.3} metalness={0.7} />
      </mesh>
      {/* Large glowing indicator sphere - the main visible element */}
      <mesh position={[0, 1.1, 0]}>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshStandardMaterial
          color={baseColor}
          emissive={baseColor}
          emissiveIntensity={glowIntensity}
          roughness={0.2}
          metalness={0.1}
        />
      </mesh>
      {/* Lever */}
      <mesh
        position={[0, 1.25, 0]}
        rotation={[isOn ? Math.PI / 4 : -Math.PI / 4, 0, 0]}
      >
        <capsuleGeometry args={[0.04, 0.2, 4, 8]} />
        <meshStandardMaterial color="#ccccdd" roughness={0.2} metalness={0.9} />
      </mesh>
    </group>
  );
}

function Door3D({
  position,
  openProgress,
  isUnlocked,
}: {
  position: THREE.Vector3;
  openProgress: number;
  isUnlocked: boolean;
}) {
  const panelWidth = 0.55;
  const doorHeight = 2.2;
  const doorDepth = 0.08;
  const frameWidth = 1.3;
  const frameHeight = 2.6;

  // Swing angle: 0 = closed, PI/2 = fully open (outward)
  const swingAngle = openProgress * Math.PI / 2;

  const silverMat = { color: '#c0c0c0', roughness: 0.2, metalness: 1.0 };
  const silverDark = { color: '#a8a8a8', roughness: 0.25, metalness: 1.0 };

  return (
    <group position={[position.x, position.y, position.z]}>
      {/* Silver door frame - left pillar */}
      <mesh position={[-frameWidth / 2 + 0.1, frameHeight / 2, 0]} castShadow>
        <boxGeometry args={[0.2, frameHeight, 0.25]} />
        <meshStandardMaterial {...silverMat} />
      </mesh>
      {/* Silver door frame - right pillar */}
      <mesh position={[frameWidth / 2 - 0.1, frameHeight / 2, 0]} castShadow>
        <boxGeometry args={[0.2, frameHeight, 0.25]} />
        <meshStandardMaterial {...silverMat} />
      </mesh>
      {/* Silver lintel (top beam) */}
      <mesh position={[0, frameHeight - 0.15, 0]} castShadow>
        <boxGeometry args={[frameWidth + 0.1, 0.3, 0.25]} />
        <meshStandardMaterial {...silverMat} />
      </mesh>
      {/* Arch top (half cylinder) */}
      <mesh position={[0, frameHeight + 0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.15, 0.15, frameWidth + 0.1, 16, 1, false, 0, Math.PI]} />
        <meshStandardMaterial {...silverMat} />
      </mesh>

      {/* Left door panel - hinge on left edge, swings outward (negative Z) */}
      <group position={[-panelWidth, 0, 0]}>
        <group rotation={[0, -swingAngle, 0]}>
          {/* Panel body — silver plate */}
          <mesh position={[panelWidth / 2, doorHeight / 2, 0]} castShadow>
            <boxGeometry args={[panelWidth, doorHeight, doorDepth]} />
            <meshStandardMaterial {...silverDark} />
          </mesh>
          {/* Silver bands */}
          {[0.4, 1.1, 1.8].map((y, i) => (
            <mesh key={`lb-${i}`} position={[panelWidth / 2, y, doorDepth / 2 + 0.01]}>
              <boxGeometry args={[panelWidth + 0.02, 0.06, 0.02]} />
              <meshStandardMaterial {...silverMat} />
            </mesh>
          ))}
          {/* Silver rivets */}
          {[0.15, panelWidth - 0.15].flatMap((x) =>
            [0.4, 1.1, 1.8].map((y, i) => (
              <mesh key={`lr-${x}-${i}`} position={[x, y, doorDepth / 2 + 0.02]}>
                <sphereGeometry args={[0.025, 6, 6]} />
                <meshStandardMaterial color="#d8d8d8" roughness={0.15} metalness={1.0} />
              </mesh>
            ))
          )}
        </group>
      </group>

      {/* Right door panel - hinge on right edge, swings outward (negative Z) */}
      <group position={[panelWidth, 0, 0]}>
        <group rotation={[0, swingAngle, 0]}>
          {/* Panel body — silver plate */}
          <mesh position={[-panelWidth / 2, doorHeight / 2, 0]} castShadow>
            <boxGeometry args={[panelWidth, doorHeight, doorDepth]} />
            <meshStandardMaterial {...silverDark} />
          </mesh>
          {/* Silver bands */}
          {[0.4, 1.1, 1.8].map((y, i) => (
            <mesh key={`rb-${i}`} position={[-panelWidth / 2, y, doorDepth / 2 + 0.01]}>
              <boxGeometry args={[panelWidth + 0.02, 0.06, 0.02]} />
              <meshStandardMaterial {...silverMat} />
            </mesh>
          ))}
          {/* Silver rivets */}
          {[-0.15, -(panelWidth - 0.15)].flatMap((x) =>
            [0.4, 1.1, 1.8].map((y, i) => (
              <mesh key={`rr-${x}-${i}`} position={[x, y, doorDepth / 2 + 0.02]}>
                <sphereGeometry args={[0.025, 6, 6]} />
                <meshStandardMaterial color="#d8d8d8" roughness={0.15} metalness={1.0} />
              </mesh>
            ))
          )}
          {/* Silver ring handle */}
          <mesh position={[-0.08, 1.1, doorDepth / 2 + 0.03]}>
            <torusGeometry args={[0.06, 0.015, 8, 16]} />
            <meshStandardMaterial {...silverMat} />
          </mesh>
        </group>
      </group>

      {/* Lock indicator */}
      <mesh position={[0, 1.1, 0.18]}>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial
          color={isUnlocked ? '#33ff55' : '#ff3333'}
          emissive={isUnlocked ? '#33ff55' : '#ff3333'}
          emissiveIntensity={1.5}
        />
      </mesh>
    </group>
  );
}

function Dial3D({
  position,
  value,
  target,
  isReal,
  isSet,
  groupIndex,
}: {
  position: THREE.Vector3;
  value: number;
  target: number;
  isSet: boolean;
  isReal: boolean;
  groupIndex: number;
}) {
  const isCorrect = value === target;
  const rotationAngle = (value / 10) * Math.PI * 2;

  // Bronze for real locks, painted gray for fake
  const baseColor = isReal ? '#cd7f32' : '#888899';
  const pedestalColor = isReal ? '#8b6914' : '#6a6a7a';

  // Glow green when correct value is set
  const indicatorColor = isCorrect ? '#33ff55' : '#cc4444';
  const indicatorEmissive = isCorrect ? '#33ff55' : '#cc4444';

  // Generate label texture with dial number
  const labelTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    // Background
    ctx.fillStyle = '#333344';
    ctx.fillRect(0, 0, 128, 64);
    // Border
    ctx.strokeStyle = isReal ? '#cd7f32' : '#888899';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 124, 60);
    // Number text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${groupIndex + 1}`, 64, 32);
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }, [groupIndex, isReal]);

  // Current value texture
  const valueTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#111118';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = isCorrect ? '#33ff55' : '#ffcc44';
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${value}`, 32, 32);
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  }, [value, isCorrect]);

  return (
    <group position={[position.x, position.y, position.z]}>
      {/* Pedestal base */}
      <mesh position={[0, 0.15, 0]} castShadow>
        <boxGeometry args={[0.3, 0.3, 0.3]} />
        <meshStandardMaterial color={pedestalColor} roughness={0.2} metalness={0.9} />
      </mesh>
      {/* Dial cylinder */}
      <group position={[0, 0.55, 0]} rotation={[rotationAngle, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.12, 0.12, 0.25, 16]} />
          <meshStandardMaterial color={baseColor} roughness={0.3} metalness={0.8} />
        </mesh>
        {/* Dial pointer/marker */}
        <mesh position={[0, 0.13, 0]}>
          <boxGeometry args={[0.02, 0.02, 0.13]} />
          <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.5} />
        </mesh>
      </group>
      {/* Current value display */}
      <mesh position={[0, 0.78, 0]}>
        <planeGeometry args={[0.18, 0.18]} />
        <meshStandardMaterial map={valueTex} emissive={isCorrect ? '#33ff55' : '#000000'} emissiveIntensity={isCorrect ? 1.0 : 0} />
      </mesh>
      {/* Status indicator */}
      <mesh position={[0, 0.78, -0.1]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial
          color={indicatorColor}
          emissive={indicatorEmissive}
          emissiveIntensity={isCorrect ? 2.0 : 0.8}
        />
      </mesh>
      {/* Number label on front face */}
      <mesh position={[0, 0.02, 0.16]}>
        <planeGeometry args={[0.28, 0.14]} />
        <meshStandardMaterial map={labelTex} />
      </mesh>
    </group>
  );
}

function Light3D({
  position,
  color,
  brightness,
  isCarried,
  isAtTarget,
}: {
  position: THREE.Vector3;
  color: string;
  brightness: number;
  isCarried: boolean;
  isAtTarget: boolean;
}) {
  // Color map (same pattern as Switch3D baseColor)
  const colorMap: Record<string, string> = {
    red: '#ff3333',
    yellow: '#ffcc00',
    blue: '#4488ff',
  };
  const orbColor = colorMap[color] || '#ffffff';

  // Emissive intensity (same pattern as Switch3D glowIntensity)
  const intensityByBrightness: Record<number, number> = {
    1: 3.0,
    2: 6.0,
    3: 10.0,
  };
  const glowIntensity = intensityByBrightness[brightness] ?? 3.0;

  // Wall-mounted sconce (y > 1.0 means on wall, L3)
  const isWallMounted = position.y > 1.0;

  if (isWallMounted) {
    return (
      <group position={[position.x, position.y, position.z]}>
        {/* Wall bracket */}
        <mesh position={[0, 0, 0.06]}>
          <boxGeometry args={[0.30, 0.30, 0.12]} />
          <meshStandardMaterial color="#6a6a72" roughness={0.3} metalness={0.8} />
        </mesh>
        {/* Arm extending into room */}
        <mesh position={[0, 0, 0.2]}>
          <boxGeometry args={[0.08, 0.08, 0.2]} />
          <meshStandardMaterial color="#5a5a62" roughness={0.3} metalness={0.8} />
        </mesh>
        {/* Glowing orb — EXACT same pattern as Switch3D sphere */}
        <mesh position={[0, 0, 0.38]}>
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshStandardMaterial
            color={orbColor}
            emissive={orbColor}
            emissiveIntensity={glowIntensity}
            roughness={0.2}
            metalness={0.1}
          />
        </mesh>
        {/* Point light to illuminate room */}
        <pointLight
          color={orbColor}
          intensity={brightness * 1.2}
          distance={8}
          decay={2}
          position={[0, 0, 0.5]}
        />
      </group>
    );
  }

  // Floor pedestal mode
  return (
    <group position={[position.x, position.y, position.z]}>
      {/* Pedestal base — polished silver */}
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.35, 0.4, 0.35]} />
        <meshStandardMaterial color="#c0c0c0" roughness={0.2} metalness={1.0} />
      </mesh>
      {/* Pillar — polished silver */}
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.5, 8]} />
        <meshStandardMaterial color="#c0c0c0" roughness={0.2} metalness={1.0} />
      </mesh>
      {/* Glowing orb */}
      <mesh position={[0, 1.1, 0]}>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshStandardMaterial
          color={orbColor}
          emissive={orbColor}
          emissiveIntensity={glowIntensity}
          roughness={0.2}
          metalness={0.1}
        />
      </mesh>
      {/* Target ring */}
      {isAtTarget && !isCarried && (
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.2, 0.25, 32]} />
          <meshStandardMaterial
            color="#33ff55"
            emissive="#33ff55"
            emissiveIntensity={1.5}
          />
        </mesh>
      )}
    </group>
  );
}

function Blocker3D({ gridX, gridY }: { gridX: number; gridY: number }) {
  return (
    <group position={[gridX + 0.5, 0.5, gridY + 0.5]}>
      <mesh castShadow>
        <boxGeometry args={[1.0, 1.0, 1.0]} />
        <meshStandardMaterial color="#555566" roughness={0.85} metalness={0.1} />
      </mesh>
    </group>
  );
}

function Barricade3D({ x, rows }: { x: number; rows: number }) {
  const wallHeight = 2.5;
  const barRadius = 0.03;
  const barMaterial = <meshStandardMaterial color="#3a3a42" roughness={0.3} metalness={0.9} />;

  // Vertical posts: doubled density (9 posts for 3m span)
  const postCount = 9;
  const posts: number[] = [];
  for (let i = 0; i < postCount; i++) {
    posts.push((i / (postCount - 1)) * rows);
  }

  return (
    <group position={[x, 0, 0]}>
      {/* Vertical posts */}
      {posts.map((z, i) => (
        <mesh key={`post-${i}`} position={[0, wallHeight / 2, z]} castShadow>
          <cylinderGeometry args={[barRadius, barRadius, wallHeight, 6]} />
          {barMaterial}
        </mesh>
      ))}
      {/* Top spikes */}
      {posts.map((z, i) => (
        <mesh key={`spike-${i}`} position={[0, wallHeight + 0.05, z]}>
          <coneGeometry args={[0.02, 0.1, 4]} />
          <meshStandardMaterial color="#2a2a32" roughness={0.2} metalness={0.95} />
        </mesh>
      ))}
    </group>
  );
}
