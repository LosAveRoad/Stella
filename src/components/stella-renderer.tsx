import { useQueryFirst, useWorld } from 'koota/react';
import { IsPlayer, IsStella, Transform } from '../traits';
import { Entity } from 'koota';
import { useRef, MutableRefObject, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Group, Bone } from 'three';
import { useGLTF } from '@react-three/drei';
import { useGameStore } from '../lib/store';

// All bones we animate during walk
const WALK_BONES = [
  'Hips', 'Spine', 'Spine1', 'Spine2',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
  'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightArm', 'RightForeArm', 'RightHand',
  'Neck', 'Head',
] as const;

function StellaModel({ isMoving, scene: sceneProp, isClone }: { isMoving: boolean; scene?: THREE.Group; isClone: boolean }) {
  const { scene: gltfScene, animations } = useGLTF('/models/Stella.glb');
  const scene = sceneProp ?? gltfScene;
  const groupRef = useRef<Group>(null) as MutableRefObject<Group>;
  const walkPhaseRef = useRef(0);
  const idlePhaseRef = useRef(0);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const walkActionRef = useRef<THREE.AnimationAction | null>(null);
  const hasAnimations = animations && animations.length > 0;

  useEffect(() => {
    scene.traverse((child) => {
      if ((child as any).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [scene]);

  const bonesRef = useRef<Map<string, Bone>>(new Map());
  const restRotationsRef = useRef<Map<string, { x: number; y: number; z: number }>>(new Map());
  useEffect(() => {
    const map = new Map<string, Bone>();
    const restMap = new Map<string, { x: number; y: number; z: number }>();
    scene.traverse((child) => {
      if ((child as any).isBone) {
        const bone = child as Bone;
        map.set(bone.name, bone);
        restMap.set(bone.name, { x: bone.rotation.x, y: bone.rotation.y, z: bone.rotation.z });
      }
    });
    bonesRef.current = map;
    restRotationsRef.current = restMap;
  }, [scene]);

  useEffect(() => {
    if (!hasAnimations || animations.length === 0) return;
    const mixer = new THREE.AnimationMixer(scene);
    mixerRef.current = mixer;
    const walkClip = animations.find(
      (clip) => clip.name.toLowerCase().includes('walk') || clip.name.toLowerCase().includes('run')
    );
    if (walkClip) {
      const action = mixer.clipAction(walkClip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      walkActionRef.current = action;
    }
  }, [scene, animations, hasAnimations]);

  useFrame((_state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    if (mixerRef.current) mixerRef.current.update(dt);
    const bones = bonesRef.current;

    if (isMoving) {
      const useProcedural = !walkActionRef.current;
      if (walkActionRef.current && !walkActionRef.current.isRunning()) walkActionRef.current.play();

      if (useProcedural) {
        walkPhaseRef.current += dt * 9;
        const t = walkPhaseRef.current;
        const restMap = restRotationsRef.current;
        groupRef.current.position.y = Math.abs(Math.sin(t * 2)) * 0.03;
        groupRef.current.rotation.x = 0.04;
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
            case 'LeftArm': bone.rotation.x = rx + -Math.sin(t + Math.PI) * armSwing; break;
            case 'LeftForeArm': bone.rotation.x = rx + Math.max(0, -Math.sin(t + Math.PI)) * elbowBend; break;
            case 'RightArm': bone.rotation.x = rx + -Math.sin(t) * armSwing; break;
            case 'RightForeArm': bone.rotation.x = rx + Math.max(0, -Math.sin(t)) * elbowBend; break;
            case 'Hips': bone.rotation.z = rz + Math.sin(t) * hipSway; break;
            case 'Spine':
            case 'Spine1': bone.rotation.z = rz + -Math.sin(t) * hipSway * 0.5; break;
            case 'Neck': bone.rotation.z = rz + -Math.sin(t) * 0.01; break;
          }
        }
      }
    } else {
      if (walkActionRef.current && walkActionRef.current.isRunning()) walkActionRef.current.stop();
      const returnSpeed = 0.12;
      groupRef.current.position.y += (0 - groupRef.current.position.y) * returnSpeed;
      groupRef.current.rotation.x += (0 - groupRef.current.rotation.x) * returnSpeed;
      groupRef.current.rotation.z += (0 - groupRef.current.rotation.z) * returnSpeed;
      idlePhaseRef.current += dt * 2;
      const breathe = Math.sin(idlePhaseRef.current) * 0.008;
      const restMap = restRotationsRef.current;
      for (const [name, bone] of bones) {
        if (WALK_BONES.includes(name as any)) {
          const rest = restMap.get(name);
          if (rest) {
            bone.rotation.x += (rest.x - bone.rotation.x) * returnSpeed;
            bone.rotation.z += (rest.z - bone.rotation.z) * returnSpeed;
          }
        }
        if (name === 'Spine1' || name === 'Spine2') {
          bone.rotation.x += (breathe - bone.rotation.x) * 0.1;
        }
      }
      walkPhaseRef.current = 0;
    }
  });

  return (
    <group ref={groupRef} scale={[1.2, 1.2, 1.2]}>
      <primitive object={scene} />
      {/* Indicator sphere: teal for real, pink for clone */}
      <mesh position={[0, 1.8, 0]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial
          color={isClone ? '#cc44aa' : '#44ccaa'}
          emissive={isClone ? '#cc44aa' : '#44ccaa'}
          emissiveIntensity={2.0}
        />
      </mesh>
    </group>
  );
}

// ---- Per-Entity position/rotation handler ----

function StellaEntity({ entity, scene }: { entity: Entity; scene?: THREE.Group }) {
  const groupRef = useRef<Group>(null) as MutableRefObject<Group>;
  const [stellaState, setStellaState] = useState({ isMoving: false, moveDirX: 0, moveDirY: 0 });
  const prevStateRef = useRef({ isMoving: false, moveDirX: 0, moveDirY: 0 });
  const currentAngleRef = useRef(0);
  const targetAngleRef = useRef(0);
  const visualPosRef = useRef(new THREE.Vector3(1.5, 0, 1.5));

  const stella = entity.get(IsStella);
  const isClone = stella?.isClone ?? false;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const transform = entity.get(Transform);
    const stellaData = entity.get(IsStella);

    if (stellaData) {
      if (stellaData.isMoving && (stellaData.moveDirX !== 0 || stellaData.moveDirY !== 0)) {
        targetAngleRef.current = Math.atan2(stellaData.moveDirX, stellaData.moveDirY);
      }
      if (groupRef.current) {
        const current = currentAngleRef.current;
        let diff = targetAngleRef.current - current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const newAngle = current + diff * Math.min(1, dt * 10);
        groupRef.current.rotation.y = newAngle;
        currentAngleRef.current = newAngle;
        const facingReady = Math.abs(diff) < 0.26;
        if (transform && facingReady) {
          visualPosRef.current.lerp(transform.position, Math.min(1, dt * 5));
        } else if (transform) {
          visualPosRef.current.y = transform.position.y;
        }
        groupRef.current.position.copy(visualPosRef.current);
      }
      const prev = prevStateRef.current;
      if (stellaData.isMoving !== prev.isMoving || stellaData.moveDirX !== prev.moveDirX || stellaData.moveDirY !== prev.moveDirY) {
        prevStateRef.current = { isMoving: stellaData.isMoving, moveDirX: stellaData.moveDirX, moveDirY: stellaData.moveDirY };
        setStellaState(prevStateRef.current);
      }
    } else if (transform && groupRef.current) {
      groupRef.current.position.copy(transform.position);
      visualPosRef.current.copy(transform.position);
    }
  });

  return (
    <group ref={groupRef}>
      <StellaModel isMoving={stellaState.isMoving} isClone={isClone} scene={scene} />
    </group>
  );
}

// ---- Clone Renderer (L4 only) ----
// Loads a separate GLB file (FakeStella.glb = copy of Stella.glb) to avoid SkinnedMesh clone issues

function CloneModel({ isMoving }: { isMoving: boolean }) {
  // Uses the same StellaModel but with the fake GLB — handled via scene prop
  const { scene, animations } = useGLTF('/models/FakeStella.glb');
  const groupRef = useRef<Group>(null) as MutableRefObject<Group>;
  const walkPhaseRef = useRef(0);
  const idlePhaseRef = useRef(0);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const walkActionRef = useRef<THREE.AnimationAction | null>(null);
  const hasAnimations = animations && animations.length > 0;

  useEffect(() => {
    scene.traverse((child) => {
      if ((child as any).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [scene]);

  const bonesRef = useRef<Map<string, Bone>>(new Map());
  const restRotationsRef = useRef<Map<string, { x: number; y: number; z: number }>>(new Map());
  useEffect(() => {
    const map = new Map<string, Bone>();
    const restMap = new Map<string, { x: number; y: number; z: number }>();
    scene.traverse((child) => {
      if ((child as any).isBone) {
        const bone = child as Bone;
        map.set(bone.name, bone);
        restMap.set(bone.name, { x: bone.rotation.x, y: bone.rotation.y, z: bone.rotation.z });
      }
    });
    bonesRef.current = map;
    restRotationsRef.current = restMap;
  }, [scene]);

  useEffect(() => {
    if (!hasAnimations || animations.length === 0) return;
    const mixer = new THREE.AnimationMixer(scene);
    mixerRef.current = mixer;
    const walkClip = animations.find(
      (clip) => clip.name.toLowerCase().includes('walk') || clip.name.toLowerCase().includes('run')
    );
    if (walkClip) {
      const action = mixer.clipAction(walkClip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      walkActionRef.current = action;
    }
  }, [scene, animations, hasAnimations]);

  useFrame((_state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    if (mixerRef.current) mixerRef.current.update(dt);
    const bones = bonesRef.current;

    if (isMoving) {
      if (walkActionRef.current && !walkActionRef.current.isRunning()) walkActionRef.current.play();
      if (!walkActionRef.current) {
        walkPhaseRef.current += dt * 9;
        const t = walkPhaseRef.current;
        const restMap = restRotationsRef.current;
        groupRef.current.position.y = Math.abs(Math.sin(t * 2)) * 0.03;
        groupRef.current.rotation.x = 0.04;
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
            case 'LeftArm': bone.rotation.x = rx + -Math.sin(t + Math.PI) * armSwing; break;
            case 'LeftForeArm': bone.rotation.x = rx + Math.max(0, -Math.sin(t + Math.PI)) * elbowBend; break;
            case 'RightArm': bone.rotation.x = rx + -Math.sin(t) * armSwing; break;
            case 'RightForeArm': bone.rotation.x = rx + Math.max(0, -Math.sin(t)) * elbowBend; break;
            case 'Hips': bone.rotation.z = rz + Math.sin(t) * hipSway; break;
            case 'Spine':
            case 'Spine1': bone.rotation.z = rz + -Math.sin(t) * hipSway * 0.5; break;
            case 'Neck': bone.rotation.z = rz + -Math.sin(t) * 0.01; break;
          }
        }
      }
    } else {
      if (walkActionRef.current && walkActionRef.current.isRunning()) walkActionRef.current.stop();
      const returnSpeed = 0.12;
      groupRef.current.position.y += (0 - groupRef.current.position.y) * returnSpeed;
      groupRef.current.rotation.x += (0 - groupRef.current.rotation.x) * returnSpeed;
      groupRef.current.rotation.z += (0 - groupRef.current.rotation.z) * returnSpeed;
      idlePhaseRef.current += dt * 2;
      const breathe = Math.sin(idlePhaseRef.current) * 0.008;
      const restMap = restRotationsRef.current;
      for (const [name, bone] of bones) {
        if (WALK_BONES.includes(name as any)) {
          const rest = restMap.get(name);
          if (rest) {
            bone.rotation.x += (rest.x - bone.rotation.x) * returnSpeed;
            bone.rotation.z += (rest.z - bone.rotation.z) * returnSpeed;
          }
        }
        if (name === 'Spine1' || name === 'Spine2') {
          bone.rotation.x += (breathe - bone.rotation.x) * 0.1;
        }
      }
      walkPhaseRef.current = 0;
    }
  });

  return (
    <group ref={groupRef} scale={[1.2, 1.2, 1.2]}>
      <primitive object={scene} />
      {/* Pink indicator for clone */}
      <mesh position={[0, 1.8, 0]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial color="#cc44aa" emissive="#cc44aa" emissiveIntensity={2.0} />
      </mesh>
    </group>
  );
}

function CloneEntity({ entity }: { entity: Entity }) {
  const groupRef = useRef<Group>(null) as MutableRefObject<Group>;
  const [stellaState, setStellaState] = useState({ isMoving: false });
  const prevStateRef = useRef(false);

  useFrame(() => {
    const transform = entity.get(Transform);
    const stellaData = entity.get(IsStella);
    if (transform && groupRef.current) {
      groupRef.current.position.copy(transform.position);
    }
    if (stellaData && stellaData.isMoving !== prevStateRef.current) {
      prevStateRef.current = stellaData.isMoving;
      setStellaState({ isMoving: stellaData.isMoving });
    }
  });

  return (
    <group ref={groupRef}>
      <CloneModel isMoving={stellaState.isMoving} />
    </group>
  );
}

function CloneRenderer() {
  const world = useWorld();
  useQueryFirst(IsPlayer, IsStella, Transform);

  const clones: Entity[] = [];
  world.query(IsStella, Transform).forEach((entity) => {
    const s = entity.get(IsStella);
    if (s?.isClone) clones.push(entity);
  });

  return (
    <>
      {clones.map((entity, i) => (
        <CloneEntity key={`clone-${i}`} entity={entity} />
      ))}
    </>
  );
}

// ---- Main Renderer ----

export function StellaRenderer() {
  const player = useQueryFirst(IsPlayer, IsStella, Transform);
  const currentLevel = useGameStore((s) => s.currentLevel);

  return (
    <>
      {player && <StellaEntity key="player" entity={player} />}
      {currentLevel === 4 && <CloneRenderer />}
    </>
  );
}

useGLTF.preload('/models/Stella.glb');
useGLTF.preload('/models/FakeStella.glb');
