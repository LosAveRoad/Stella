import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { AIGameState } from '../prompt-builder';

import { parseAIResponse, buildChatMessages, chatWithStella, __setOpenAIClient } from '../chat';

describe('parseAIResponse', () => {
  it('parses valid JSON response with all fields', () => {
    const content = '{"reply": "我害怕...", "emotion": {"fear": 10, "trust": -5}, "action": "move_left"}';
    const result = parseAIResponse(content);
    expect(result.reply).toBe('我害怕...');
    expect(result.emotion.fear).toBe(10);
    expect(result.emotion.trust).toBe(-5);
    expect(result.action).toBe('move_left');
  });

  it('parses response with null action', () => {
    const content = '{"reply": "好的", "emotion": {"fear": 0, "trust": 5}, "action": null}';
    const result = parseAIResponse(content);
    expect(result.reply).toBe('好的');
    expect(result.action).toBeNull();
  });

  it('parses JSON embedded in other text', () => {
    const content = '好的，我明白了。{"reply": "好", "emotion": {"fear": -5, "trust": 10}, "action": null}';
    const result = parseAIResponse(content);
    expect(result.reply).toBe('好');
  });

  it('falls back to plain text when no JSON found', () => {
    const content = '我什么都看不见...好黑...';
    const result = parseAIResponse(content);
    expect(result.reply).toBe('我什么都看不见...好黑...');
    expect(result.emotion.fear).toBe(0);
    expect(result.emotion.trust).toBe(0);
    expect(result.action).toBeNull();
  });

  it('falls back when JSON is malformed', () => {
    const content = '{"reply": "broken", "emotion": {"fear":';
    const result = parseAIResponse(content);
    expect(result.reply).toBe('{"reply": "broken", "emotion": {"fear":');
  });

  it('clamps emotion values to [-30, 30] range', () => {
    const content = '{"reply": "test", "emotion": {"fear": 50, "trust": -50}, "action": null}';
    const result = parseAIResponse(content);
    expect(result.emotion.fear).toBe(30);
    expect(result.emotion.trust).toBe(-30);
  });

  it('defaults missing emotion fields to 0', () => {
    const content = '{"reply": "test"}';
    const result = parseAIResponse(content);
    expect(result.emotion.fear).toBe(0);
    expect(result.emotion.trust).toBe(0);
    expect(result.action).toBeNull();
  });
});

describe('buildChatMessages', () => {
  it('converts player role to user, stella role to assistant', () => {
    const history = [
      { role: 'player' as const, content: '你好', timestamp: 1000 },
      { role: 'stella' as const, content: '你是谁？', timestamp: 2000 },
    ];
    const result = buildChatMessages(history);
    expect(result).toEqual([
      { role: 'user', content: '你好' },
      { role: 'assistant', content: '你是谁？' },
    ]);
  });

  it('returns empty array for empty history', () => {
    expect(buildChatMessages([])).toEqual([]);
  });
});

describe('chatWithStella', () => {
  const mockCreate = vi.fn();

  beforeEach(() => {
    mockCreate.mockClear();
    // Inject mock OpenAI client
    __setOpenAIClient({
      chat: { completions: { create: mockCreate } },
    } as any);
  });

  const baseState: AIGameState = {
    currentLevel: 1,
    affinity: 50,
    trust: 50,
    level1State: { powerOn: false, doorUnlocked: false, messagesRemaining: 5 },
    switchStates: [
      { id: 'switch-1', isOn: false },
      { id: 'switch-2', isOn: false },
      { id: 'switch-3', isOn: false },
    ],
    chatHistory: [],
    stellaGridX: 1,
    stellaGridY: 1,
  };

  it('calls OpenAI with correct model and parameters', async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: '{"reply": "嗯", "emotion": {}, "action": null}' } }],
    });

    await chatWithStella(baseState, '你好');

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.model).toBe('deepseek-chat');
    expect(callArgs.temperature).toBe(0.8);
    expect(callArgs.max_tokens).toBe(1000);
  });

  it('includes system prompt and user message', async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: '{"reply": "嗯", "emotion": {}, "action": null}' } }],
    });

    await chatWithStella(baseState, '往前走');

    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.messages).toHaveLength(2); // system + user
    expect(callArgs.messages[0].role).toBe('system');
    expect(callArgs.messages[0].content).toContain('Stella');
    expect(callArgs.messages[1].role).toBe('user');
    expect(callArgs.messages[1].content).toBe('往前走');
  });

  it('includes chat history when present', async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: '{"reply": "好", "emotion": {}, "action": null}' } }],
    });

    const stateWithHistory = {
      ...baseState,
      chatHistory: [
        { role: 'player' as const, content: '你好', timestamp: 1000 },
        { role: 'stella' as const, content: '谁？', timestamp: 2000 },
      ],
    };

    await chatWithStella(stateWithHistory, '是我');

    const callArgs = mockCreate.mock.calls[0][0];
    // system + 2 history + 1 user = 4
    expect(callArgs.messages).toHaveLength(4);
  });

  it('parses and returns AI response with emotion changes', async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{
        message: {
          content: '{"reply": "我试试...", "emotion": {"fear": 15, "trust": -10}, "action": "move_left"}',
        },
      }],
    });

    const result = await chatWithStella(baseState, '往左走');

    expect(result.reply).toBe('我试试...');
    expect(result.emotion.fear).toBe(15);
    expect(result.emotion.trust).toBe(-10);
    expect(result.action).toBe('move_left');
  });

  it('handles API errors gracefully', async () => {
    mockCreate.mockRejectedValueOnce(new Error('Network error'));

    await expect(chatWithStella(baseState, '你好')).rejects.toThrow('Network error');
  });
});
