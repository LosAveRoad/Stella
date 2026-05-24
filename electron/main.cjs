const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Load .env file for API key
function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
          const key = trimmed.slice(0, eqIdx).trim();
          const value = trimmed.slice(eqIdx + 1).trim();
          if (!process.env[key]) {
            process.env[key] = value;
          }
        }
      }
    }
  }
}

loadEnv();

const DEEPSEEK_API_KEY = process.env.VITE_DEEPSEEK_API_KEY || '';

// Lazy-load OpenAI client (dynamic import because openai v6 is ESM-only)
let _openai = null;
async function getOpenAI() {
  if (!_openai) {
    const { default: OpenAI } = await import('openai');
    _openai = new OpenAI({
      apiKey: DEEPSEEK_API_KEY,
      baseURL: 'https://api.deepseek.com',
    });
  }
  return _openai;
}

// Determine if we're in development
const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'Blind Room: Mind Link',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  win.setMenuBarVisibility(false);
}

// ---- IPC Handlers ----
// Renderer sends pre-built messages array, main process just calls DeepSeek.
// This keeps all game logic (prompt building, response parsing) in the renderer.

ipcMain.handle('deepseek-chat', async (_event, { messages }) => {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { content: '' };
  }

  try {
    const openai = await getOpenAI();
    const response = await openai.chat.completions.create({
      model: 'deepseek-chat',
      messages,
      temperature: 0.8,
      max_tokens: 1000,
    });
    return { content: response.choices[0]?.message?.content || '' };
  } catch (err) {
    console.error('[ipc:deepseek-chat] Error:', err?.message || err);
    return { content: '' };
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
