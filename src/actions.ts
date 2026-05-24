import { createActions } from 'koota';
import * as THREE from 'three';
import {
  IsPlayer, Transform, IsCamera, IsStella, IsRoom,
  Interactable, Emotion, TileState, DoorState,
  SwitchState, ValveState, WinCondition, Ref, Input,
  DialState, LightState, TimerState, BlockerState,
} from './traits';

export const actions = createActions((world) => ({
  spawnCamera: (position: [number, number, number]) =>
    world.spawn(
      Transform({ position: new THREE.Vector3(...position) }),
      IsCamera
    ),

  spawnRoom: (cols: number, rows: number) =>
    world.spawn(
      IsRoom({ gridCols: cols, gridRows: rows, darkness: 0.7 }),
      Transform({ position: new THREE.Vector3(cols / 2 - 0.5, 0, rows / 2 - 0.5) }),
    ),

  spawnStella: (gridX: number, gridY: number, isClone = false) =>
    world.spawn(
      IsStella({ gridX, gridY, isClone }),
      ...(isClone ? [] : [IsPlayer, Input]),
      Emotion({ fear: 0, trust: 50 }),
      Transform({
        position: new THREE.Vector3(gridX + 0.5, 0, gridY + 0.5),
        scale: new THREE.Vector3(1, 1, 1),
      }),
    ),

  spawnSwitch: (deviceId: string, position: [number, number, number]) =>
    world.spawn(
      Interactable({ deviceId, deviceType: 'switch', isActive: false }),
      SwitchState({ isOn: false }),
      Transform({ position: new THREE.Vector3(...position) }),
    ),

  spawnDoor: (deviceId: string, position: [number, number, number]) =>
    world.spawn(
      Interactable({ deviceId, deviceType: 'door', isActive: false, progress: 0 }),
      DoorState({ isUnlocked: false, openProgress: 0 }),
      Transform({ position: new THREE.Vector3(...position) }),
    ),

  spawnTile: (gridX: number, gridY: number, isSafe: boolean) =>
    world.spawn(
      TileState({ gridX, gridY, isSafe, isStepped: false }),
      Transform({ position: new THREE.Vector3(gridX, -0.01, gridY) }),
    ),

  spawnValve: (deviceId: string, position: [number, number, number], min: number, max: number) =>
    world.spawn(
      Interactable({ deviceId, deviceType: 'valve', isActive: false, progress: 50 }),
      ValveState({ value: 50, min, max, targetMin: 35, targetMax: 65 }),
      Transform({ position: new THREE.Vector3(...position) }),
    ),

  spawnWinCondition: (type: string, required: number) =>
    world.spawn(
      WinCondition({ type, progress: 0, required, isComplete: false }),
    ),

  spawnDial: (deviceId: string, position: [number, number, number], groupIndex: number, target: number, isReal: boolean) =>
    world.spawn(
      Interactable({ deviceId, deviceType: 'dial', isActive: false }),
      DialState({ value: 0, target, groupIndex, isReal, isSet: false }),
      Transform({ position: new THREE.Vector3(...position) }),
    ),

  spawnLight: (deviceId: string, position: [number, number, number], color: string, targetGridX: number, targetGridY: number, targetBrightness: number) =>
    world.spawn(
      Interactable({ deviceId, deviceType: 'light', isActive: false }),
      LightState({ color, brightness: 1, targetGridX, targetGridY, targetBrightness, isCarried: false }),
      Transform({ position: new THREE.Vector3(...position) }),
    ),

  spawnTimer: (deviceId: string, position: [number, number, number], duration: number) =>
    world.spawn(
      Interactable({ deviceId, deviceType: 'timer', isActive: false }),
      TimerState({ timeRemaining: duration, isRunning: false, isExpired: false }),
      Transform({ position: new THREE.Vector3(...position) }),
    ),

  spawnBlocker: (gridX: number, gridY: number) =>
    world.spawn(
      BlockerState({ gridX, gridY, isActive: true }),
      Transform({ position: new THREE.Vector3(gridX + 0.5, 0, gridY + 0.5) }),
    ),
}));
