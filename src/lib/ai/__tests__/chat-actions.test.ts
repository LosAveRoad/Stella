import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildGameStateForAI, sendChatMessage } from '../chat-actions';
import type { GameStateConfig, ChatCallbacks } from '../chat-actions';

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

describe('buildGameStateForAI', () => {
  it('builds game state with level 1 state', () => {
    const switchStates = [
      { id: 'switch-1', isOn: false },
      { id: 'switch-2', isOn: true },
      { id: 'switch-3', isOn: false },
    ];

    const result = buildGameStateForAI({
      currentLevel: 1,
      affinity: 60,
      trust: 40,
      chatHistory: [{ role: 'player', content: '你好', timestamp: 1000 }],
      messagesRemaining: 4,
      switchStates,
      doorUnlocked: false,
      powerOn: false,
      stellaGridX: 1,
      stellaGridY: 1,
    });

    expect(result.currentLevel).toBe(1);
    expect(result.affinity).toBe(60);
    expect(result.trust).toBe(40);
    expect(result.chatHistory).toHaveLength(1);
    expect(result.level1State.powerOn).toBe(false);
    expect(result.level1State.doorUnlocked).toBe(false);
    expect(result.level1State.messagesRemaining).toBe(4);
    expect(result.switchStates).toEqual(switchStates);
  });
});

function createCallbacks(overrides = {}): ChatCallbacks {
  return {
    setSending: vi.fn(),
    addChatHistory: vi.fn(),
    addMessage: vi.fn(),
    updateEmotion: vi.fn(),
    setMessagesRemaining: vi.fn(),
    getMessagesRemaining: () => 5,
    ...overrides,
  };
}

const baseConfig: GameStateConfig = {
  currentLevel: 1,
  affinity: 50,
  trust: 50,
  chatHistory: [],
  messagesRemaining: 5,
  switchStates: [
    { id: 'power-switch', isOn: false },
  ],
  doorUnlocked: false,
  powerOn: false,
  stellaGridX: 1,
  stellaGridY: 1,
};

describe('sendChatMessage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends message to API and processes response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        reply: '我试试往左走...',
        emotion: { fear: 10, trust: -5 },
        action: 'move_left',
      }),
    });

    const cbs = createCallbacks();
    const onAction = vi.fn();

    await sendChatMessage('往左走', onAction, baseConfig, cbs);

    // Should set sending state
    expect(cbs.setSending).toHaveBeenCalledWith(true);
    expect(cbs.setSending).toHaveBeenCalledWith(false);

    // Should call fetch with correct params
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe('/api/chat');
    expect(options.method).toBe('POST');
    const body = JSON.parse(options.body);
    expect(body.message).toBe('往左走');
    expect(body.gameState.currentLevel).toBe(1);

    // Should add player message
    expect(cbs.addChatHistory).toHaveBeenCalledWith('player', '往左走');
    // Should add stella message
    expect(cbs.addChatHistory).toHaveBeenCalledWith('stella', '我试试往左走...');
    // Should update emotion
    expect(cbs.updateEmotion).toHaveBeenCalledWith(10, -5);
    // Should call onAction with action and reply
    expect(onAction).toHaveBeenCalledWith('move_left', '我试试往左走...');
    // Should decrement messages
    expect(cbs.setMessagesRemaining).toHaveBeenCalledWith(4);
  });

  it('handles null action', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        reply: '好的...',
        emotion: { fear: -5, trust: 10 },
        action: null,
      }),
    });

    const cbs = createCallbacks();
    const onAction = vi.fn();

    await sendChatMessage('别怕', onAction, baseConfig, cbs);

    // Should NOT call onAction for null action
    expect(onAction).not.toHaveBeenCalled();
  });

  it('handles API error gracefully', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const cbs = createCallbacks();
    const onAction = vi.fn();

    await sendChatMessage('你好', onAction, baseConfig, cbs);

    // Should add fallback message
    expect(cbs.addChatHistory).toHaveBeenCalledWith(
      'stella',
      expect.stringContaining('干扰')
    );
    // Should still set sending to false
    expect(cbs.setSending).toHaveBeenCalledWith(false);
  });

  it('does not send when no messages remaining', async () => {
    const cbs = createCallbacks({ getMessagesRemaining: () => 0 });
    const onAction = vi.fn();

    await sendChatMessage('你好', onAction, baseConfig, cbs);

    // Should not call fetch
    expect(mockFetch).not.toHaveBeenCalled();
    // Should not add messages
    expect(cbs.addChatHistory).not.toHaveBeenCalled();
  });
});
