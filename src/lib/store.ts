import { create } from 'zustand';

export interface ChatMessage {
  role: 'player' | 'stella';
  content: string;
  timestamp: number;
}

export interface AIAction {
  type: string;
  executed: boolean;
}

// --- Level transition persistence ---

const SAVE_KEY = 'blind-room-save';

interface SaveData {
  currentLevel: number;
  affinity: number;
  trust: number;
  memoryLog: string[];
}

function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    localStorage.removeItem(SAVE_KEY);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// --- Store ---

interface GameState {
  affinity: number;
  trust: number;
  currentLevel: number;
  deviceUpdateCounter: number;
  dialogMessages: Array<{ speaker: string; text: string }>;
  isDialogOpen: boolean;
  isSending: boolean;
  messagesRemaining: number;
  chatHistory: ChatMessage[];
  pendingAction: AIAction | null;
  // Level system
  endingType: 'good' | 'bad' | null;
  memoryLog: string[];
  isLevelTransitioning: boolean;
  level4Choice: 'left' | 'right' | null;
  // Actions
  setAffinity: (v: number) => void;
  setTrust: (v: number) => void;
  setCurrentLevel: (v: number) => void;
  triggerDeviceUpdate: () => void;
  addMessage: (speaker: string, text: string) => void;
  toggleDialog: () => void;
  clearMessages: () => void;
  updateEmotion: (fearDelta: number, trustDelta: number) => void;
  addChatHistory: (role: 'player' | 'stella', content: string) => void;
  setSending: (v: boolean) => void;
  setMessagesRemaining: (v: number) => void;
  setPendingAction: (action: AIAction | null) => void;
  startLevel1: () => void;
  completeLevel: () => void;
  addMemoryLog: (event: string) => void;
  setEndingType: (type: 'good' | 'bad') => void;
  setLevel4Choice: (choice: 'left' | 'right') => void;
  resetForLevel: (level: number, messageBudget: number) => void;
}

const LEVEL_MESSAGE_BUDGETS: Record<number, number> = {
  1: 5,
  2: 8,
  3: 8,
  4: 999,
};

// Hydrate from saved state (after page reload)
const saved = loadSave();

export const useGameStore = create<GameState>((set, get) => ({
  affinity: saved?.affinity ?? 50,
  trust: saved?.trust ?? 50,
  currentLevel: saved?.currentLevel ?? 1,
  deviceUpdateCounter: 0,
  dialogMessages: [],
  isDialogOpen: false,
  isSending: false,
  messagesRemaining: LEVEL_MESSAGE_BUDGETS[saved?.currentLevel ?? 1] ?? 5,
  chatHistory: [],
  pendingAction: null,
  endingType: null,
  memoryLog: saved?.memoryLog ?? [],
  isLevelTransitioning: false,
  level4Choice: null,
  setAffinity: (v) => set({ affinity: Math.max(0, Math.min(100, v)) }),
  setTrust: (v) => set({ trust: Math.max(0, Math.min(100, v)) }),
  setCurrentLevel: (v) => set({ currentLevel: v }),
  triggerDeviceUpdate: () => set((s) => ({ deviceUpdateCounter: s.deviceUpdateCounter + 1 })),
  addMessage: (speaker, text) =>
    set((s) => ({ dialogMessages: [...s.dialogMessages, { speaker, text }] })),
  toggleDialog: () => set((s) => ({ isDialogOpen: !s.isDialogOpen })),
  clearMessages: () => set({ dialogMessages: [] }),
  updateEmotion: (_fearDelta, trustDelta) =>
    set((s) => ({
      trust: Math.max(0, Math.min(100, s.trust + trustDelta)),
    })),
  addChatHistory: (role, content) =>
    set((s) => ({
      chatHistory: [...s.chatHistory.slice(-19), { role, content, timestamp: Date.now() }],
    })),
  setSending: (v) => set({ isSending: v }),
  setMessagesRemaining: (v) => set({ messagesRemaining: v }),
  setPendingAction: (action) => set({ pendingAction: action }),
  startLevel1: () =>
    set({
      currentLevel: 1,
      messagesRemaining: 5,
      chatHistory: [],
      dialogMessages: [],
      pendingAction: null,
      isSending: false,
      endingType: null,
      memoryLog: [],
      level4Choice: null,
    }),
  completeLevel: () => {
    const s = get();
    const nextLevel = s.currentLevel + 1;
    if (nextLevel > 4) return;
    // Save persistent state and reload the page — guarantees clean ECS world
    const saveData: SaveData = {
      currentLevel: nextLevel,
      affinity: s.affinity,
      trust: s.trust,
      memoryLog: [...s.memoryLog],
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    window.location.reload();
  },
  addMemoryLog: (event) =>
    set((s) => ({ memoryLog: [...s.memoryLog, event] })),
  setEndingType: (type) => set({ endingType: type }),
  setLevel4Choice: (choice) => set({ level4Choice: choice }),
  resetForLevel: (level, messageBudget) =>
    set({
      currentLevel: level,
      messagesRemaining: messageBudget,
      chatHistory: [],
      dialogMessages: [],
      pendingAction: null,
      isSending: false,
      isDialogOpen: false,
      isLevelTransitioning: true,
    }),
}));
