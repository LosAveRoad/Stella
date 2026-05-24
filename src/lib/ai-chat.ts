const API_URL = 'http://localhost:3000/api/chat';

interface ChatResponse {
  reply: string;
  emotion?: string;
  action?: string;
}

export async function chatWithStella(
  message: string,
  gameState: { affinity: number; trust: number; currentLevel: number }
): Promise<ChatResponse> {
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, gameState }),
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('AI chat unavailable:', err);
    return {
      reply: '... (Stella remains silent)',
      emotion: 'neutral',
    };
  }
}
