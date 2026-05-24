interface ElectronAPI {
  deepseekChat: (messages: Array<{ role: string; content: string }>) => Promise<{ content: string }>;
}

interface Window {
  electronAPI?: ElectronAPI;
}
