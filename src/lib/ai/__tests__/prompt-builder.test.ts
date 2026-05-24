import { describe, it, expect } from 'vitest';
import { buildSystemPrompt, buildLevel1Context } from '../prompt-builder';

// Define types inline until we create the types file
interface Level1State {
  powerOn: boolean;
  doorUnlocked: boolean;
  messagesRemaining: number;
}

interface AIGameState {
  currentLevel: number;
  affinity: number;
  trust: number;
  level1State: Level1State;
  switchStates: Array<{ id: string; isOn: boolean }>;
  chatHistory: Array<{ role: string; content: string }>;
  stellaGridX: number;
  stellaGridY: number;
}

describe('buildLevel1Context', () => {
  const baseState: AIGameState = {
    currentLevel: 1,
    affinity: 50,
    trust: 50,
    level1State: {
      powerOn: false,
      doorUnlocked: false,
      messagesRemaining: 5,
    },
    switchStates: [
      { id: 'power-switch', isOn: false },
    ],
    chatHistory: [],
    stellaGridX: 1,
    stellaGridY: 1,
  };

  it('includes level name and darkness description', () => {
    const ctx = buildLevel1Context(baseState);
    expect(ctx).toContain('第一关');
    expect(ctx).toMatch(/黑暗|漆黑/);
  });

  it('reports power state correctly', () => {
    const ctxOff = buildLevel1Context(baseState);
    expect(ctxOff).toContain('断电');

    const stateOn = {
      ...baseState,
      level1State: { ...baseState.level1State, powerOn: true },
    };
    const ctxOn = buildLevel1Context(stateOn);
    expect(ctxOn).toContain('已恢复');
  });

  it('reports door state correctly', () => {
    const ctx = buildLevel1Context(baseState);
    expect(ctx).toContain('锁定');

    const stateUnlocked = {
      ...baseState,
      level1State: { ...baseState.level1State, doorUnlocked: true },
    };
    const ctxUnlocked = buildLevel1Context(stateUnlocked);
    expect(ctxUnlocked).toContain('已解锁');
  });

  it('reports remaining messages', () => {
    const ctx = buildLevel1Context(baseState);
    expect(ctx).toContain('5');

    const stateLow = {
      ...baseState,
      level1State: { ...baseState.level1State, messagesRemaining: 2 },
    };
    const ctxLow = buildLevel1Context(stateLow);
    expect(ctxLow).toContain('2');
  });

  it('includes switch states', () => {
    const ctx = buildLevel1Context(baseState);
    expect(ctx).toContain('电闸');
    expect(ctx).toMatch(/电闸|开关/);
  });

  it('includes emotional guidance hints for comfort path', () => {
    const ctx = buildLevel1Context(baseState);
    expect(ctx).toMatch(/安抚|安慰|指令|摸索|信任/);
  });

  it('includes grid position information', () => {
    const ctx = buildLevel1Context(baseState);
    expect(ctx).toContain('4x3'); // grid size
    expect(ctx).toContain('(x=1, y=1)'); // current position
  });

  it('includes affinity and trust values', () => {
    const ctx = buildLevel1Context(baseState);
    expect(ctx).toContain('50');
  });

  it('includes available actions based on position', () => {
    const ctx = buildLevel1Context(baseState);
    // At (1,1) all directions should be available
    expect(ctx).toContain('move_left');
    expect(ctx).toContain('move_right');
    expect(ctx).toContain('move_up');
    expect(ctx).toContain('move_down');
  });

  it('does not include move_left when at x=0', () => {
    const state = { ...baseState, stellaGridX: 0 };
    const ctx = buildLevel1Context(state);
    expect(ctx).not.toContain('move_left');
    expect(ctx).toContain('move_right');
  });

  it('does not include move_right when at x=3', () => {
    const state = { ...baseState, stellaGridX: 3 };
    const ctx = buildLevel1Context(state);
    expect(ctx).not.toContain('move_right');
    expect(ctx).toContain('move_left');
  });

  it('includes pull_switch when adjacent to switch', () => {
    // Switch at (0,2), Stella at (0,1) = adjacent
    const state = { ...baseState, stellaGridX: 0, stellaGridY: 1 };
    const ctx = buildLevel1Context(state);
    expect(ctx).toContain('pull_switch');
  });

  it('does not include pull_switch when far from switch', () => {
    // Switch at (0,2), Stella at (1,1) = distance 2
    const ctx = buildLevel1Context(baseState);
    expect(ctx).not.toContain('pull_switch');
  });
});

describe('buildSystemPrompt', () => {
  const baseState: AIGameState = {
    currentLevel: 1,
    affinity: 50,
    trust: 50,
    level1State: {
      powerOn: false,
      doorUnlocked: false,
      messagesRemaining: 5,
    },
    switchStates: [
      { id: 'power-switch', isOn: false },
    ],
    chatHistory: [],
    stellaGridX: 1,
    stellaGridY: 1,
  };

  it('includes Stella persona definition', () => {
    const prompt = buildSystemPrompt(baseState);
    expect(prompt).toContain('Stella');
    expect(prompt).toContain('密室');
  });

  it('includes JSON response format instruction', () => {
    const prompt = buildSystemPrompt(baseState);
    expect(prompt).toContain('JSON');
    expect(prompt).toContain('reply');
    expect(prompt).toContain('emotion');
    expect(prompt).toContain('action');
  });

  it('includes level 1 context', () => {
    const prompt = buildSystemPrompt(baseState);
    expect(prompt).toContain('第一关');
    expect(prompt).toMatch(/黑暗|漆黑/);
  });

  it('includes 3D-specific action codes for switches and movement', () => {
    const prompt = buildSystemPrompt(baseState);
    expect(prompt).toMatch(/move_left|move_right|move_up|move_down/);
    expect(prompt).toContain('pull_switch');
  });

  it('supports multi-step action arrays', () => {
    const prompt = buildSystemPrompt(baseState);
    expect(prompt).toContain('数组');
    expect(prompt).toMatch(/\[.*move_left.*\]/s);
  });
});
