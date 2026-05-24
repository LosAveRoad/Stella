import type { AIGameState } from './prompt-builder';
import type { AIResponse } from './chat';

/** Configuration for building the AI game state snapshot */
export interface GameStateConfig {
  currentLevel: number;
  affinity: number;
  trust: number;
  chatHistory: Array<{ role: string; content: string; timestamp?: number }>;
  messagesRemaining: number;
  switchStates: Array<{ id: string; isOn: boolean }>;
  doorUnlocked: boolean;
  powerOn: boolean;
  stellaGridX: number;
  stellaGridY: number;
  // Level 2
  level2DialStates?: Array<{
    groupIndex: number;
    value: number;
    target: number;
    isReal: boolean;
    position: string;
  }>;
  // Level 3
  level3LightStates?: Array<{
    color: string;
    gridX: number;
    gridY: number;
    brightness: number;
    isCarried: boolean;
    targetGridX: number;
    targetGridY: number;
    targetBrightness: number;
  }>;
  // Level 4
  memoryLog?: string[];
}

/** Callbacks that sendChatMessage calls to update the store/systems */
export interface ChatCallbacks {
  setSending: (v: boolean) => void;
  addChatHistory: (role: 'player' | 'stella', content: string) => void;
  addMessage: (speaker: string, text: string) => void;
  updateEmotion: (fearDelta: number, trustDelta: number) => void;
  setMessagesRemaining: (v: number) => void;
  getMessagesRemaining: () => number;
}

/**
 * Build the AIGameState snapshot from current config.
 */
export function buildGameStateForAI(config: GameStateConfig): AIGameState {
  const result: AIGameState = {
    currentLevel: config.currentLevel,
    affinity: config.affinity,
    trust: config.trust,
    chatHistory: config.chatHistory.map((m) => ({
      role: m.role as string,
      content: m.content,
    })),
    level1State: {
      powerOn: config.powerOn,
      doorUnlocked: config.doorUnlocked,
      messagesRemaining: config.messagesRemaining,
    },
    switchStates: config.switchStates,
    stellaGridX: config.stellaGridX,
    stellaGridY: config.stellaGridY,
  };

  if (config.currentLevel === 2 && config.level2DialStates) {
    result.level2State = {
      dialStates: config.level2DialStates,
      completedCount: config.level2DialStates.filter(d => d.isReal && d.value === d.target).length,
      alarmCount: 0,
    };
  }

  if (config.currentLevel === 3 && config.level3LightStates) {
    result.level3State = {
      lights: config.level3LightStates,
    };
  }

  if (config.currentLevel === 4) {
    result.level4State = {
      memoryLog: config.memoryLog ?? [],
      isClone: false,
    };
  }

  return result;
}

/**
 * Send a chat message to Stella via the API and process the response.
 * Calls the provided callbacks to update store state.
 */
export async function sendChatMessage(
  text: string,
  onAction: (action: string | string[], reply: string) => void,
  config: GameStateConfig,
  callbacks: ChatCallbacks
): Promise<string | null> {
  if (callbacks.getMessagesRemaining() <= 0) return null;

  callbacks.setSending(true);

  // Add player message
  callbacks.addChatHistory('player', text);
  callbacks.addMessage('你', text);

  try {
    const gameState = buildGameStateForAI(config);

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, gameState }),
    });

    const aiResponse: AIResponse = await response.json();

    // Add Stella's reply
    callbacks.addChatHistory('stella', aiResponse.reply);
    callbacks.addMessage('Stella', aiResponse.reply);

    // Update emotions
    callbacks.updateEmotion(aiResponse.emotion.fear, aiResponse.emotion.trust);

    // Decrement messages
    callbacks.setMessagesRemaining(config.messagesRemaining - 1);

    // Handle action (pass reply for fallback detection)
    if (aiResponse.action) {
      onAction(aiResponse.action, aiResponse.reply);
    }

    return aiResponse.reply;
  } catch {
    // Signal interference fallback
    callbacks.addChatHistory('stella', '...信号...干扰...听不清...');
    callbacks.addMessage('Stella', '...信号...干扰...听不清...');
    callbacks.updateEmotion(5, 0);
    callbacks.setMessagesRemaining(config.messagesRemaining - 1);
    return null;
  } finally {
    callbacks.setSending(false);
  }
}

/**
 * Send a chat message to both real and fake Stella for Level 4.
 * Returns both replies simultaneously. Goes through server-side API route.
 */
export async function sendSplitMessage(
  text: string,
  config: GameStateConfig,
  callbacks: ChatCallbacks
): Promise<{ replyA: string | null; replyB: string | null }> {
  callbacks.addChatHistory('player', text);

  // Build state for real Stella (with memory log)
  const realState = buildGameStateForAI(config);
  realState.level4State = { memoryLog: config.memoryLog ?? [], isClone: false };

  // Build state for fake Stella (without memory log)
  const fakeConfig = { ...config, memoryLog: [] };
  const fakeState = buildGameStateForAI(fakeConfig);
  fakeState.level4State = { memoryLog: [], isClone: true };

  try {
    const response = await fetch('/api/chat-split', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, realState, fakeState }),
    });

    const { replyA, replyB } = await response.json();

    if (replyA) callbacks.addChatHistory('stella', `[A] ${replyA}`);
    if (replyB) callbacks.addChatHistory('stella', `[B] ${replyB}`);

    return { replyA, replyB };
  } catch {
    return { replyA: null, replyB: null };
  }
}
