import OpenAI from 'openai';
import type { AIGameState } from './prompt-builder';
import { buildSystemPrompt, buildFakeStellaPrompt } from './prompt-builder';

export interface AIResponse {
  reply: string;
  emotion: {
    fear: number;
    trust: number;
  };
  action: string | string[] | null;
}

// API Key: browsers use import.meta.env, Node.js (Vite middleware) uses process.env
function getDeepSeekKey(): string {
  try {
    if (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_DEEPSEEK_API_KEY) {
      return (import.meta as any).env.VITE_DEEPSEEK_API_KEY;
    }
  } catch {}
  try {
    if (typeof process !== 'undefined' && process.env?.VITE_DEEPSEEK_API_KEY) {
      return process.env.VITE_DEEPSEEK_API_KEY;
    }
  } catch {}
  return '';
}

// OpenAI client - created lazily to avoid issues in test environment
let _openai: OpenAI | null = null;

function getOpenAI(): OpenAI {
  if (!_openai) {
    _openai = new OpenAI({
      apiKey: getDeepSeekKey(),
      baseURL: 'https://api.deepseek.com',
    });
  }
  return _openai;
}

// For testing - allows injection of mock client
export function __setOpenAIClient(client: OpenAI): void {
  _openai = client;
}

/**
 * Parse AI response from raw text content.
 * Extracts JSON from anywhere in the text, clamps emotion values.
 */
export function parseAIResponse(content: string): AIResponse {
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      // action can be string, array of strings, or null
      let action: string | string[] | null = null;
      if (Array.isArray(parsed.action)) {
        action = parsed.action.filter((a: any) => typeof a === 'string');
      } else if (typeof parsed.action === 'string' && parsed.action !== 'null') {
        action = parsed.action;
      }
      return {
        reply: parsed.reply || '...',
        emotion: {
          fear: Math.max(-30, Math.min(30, parsed.emotion?.fear ?? 0)),
          trust: Math.max(-30, Math.min(30, parsed.emotion?.trust ?? 0)),
        },
        action,
      };
    }
  } catch {
    // Fallback to plain text
  }

  return {
    reply: content,
    emotion: { fear: 0, trust: 0 },
    action: null,
  };
}

/**
 * Convert internal chat history to OpenAI message format.
 */
export function buildChatMessages(
  chatHistory: Array<{ role: string; content: string; timestamp?: number }>
): Array<{ role: 'user' | 'assistant'; content: string }> {
  return chatHistory.map((msg) => ({
    role: msg.role === 'player' ? ('user' as const) : ('assistant' as const),
    content: msg.content,
  }));
}

/**
 * Call DeepSeek API — via Electron IPC if available, otherwise direct.
 */
async function callDeepSeek(messages: Array<{ role: string; content: string }>): Promise<string> {
  // Electron: use IPC so API key stays in main process
  if (typeof window !== 'undefined' && window.electronAPI) {
    const result = await window.electronAPI.deepseekChat(messages);
    return result.content;
  }

  // Web: direct API call
  const client = getOpenAI();
  const response = await client.chat.completions.create({
    model: 'deepseek-chat',
    messages: messages as any,
    temperature: 0.8,
    max_tokens: 1000,
  });
  return response.choices[0]?.message?.content || '';
}

/**
 * Send a message to Stella via DeepSeek API and get her response.
 */
export async function chatWithStella(
  state: AIGameState,
  playerMessage: string
): Promise<AIResponse> {
  const systemPrompt = buildSystemPrompt(state);
  const history = buildChatMessages(state.chatHistory);

  const content = await callDeepSeek([
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: playerMessage },
  ]);

  return parseAIResponse(content);
}

/**
 * Send a message to the fake Stella (clone) for Level 4.
 * Uses a different system prompt that lacks specific memories.
 */
export async function chatWithFakeStella(
  state: AIGameState,
  playerMessage: string
): Promise<AIResponse> {
  const systemPrompt = buildFakeStellaPrompt(state);
  const history = buildChatMessages(state.chatHistory);

  const content = await callDeepSeek([
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: playerMessage },
  ]);

  return parseAIResponse(content);
}
