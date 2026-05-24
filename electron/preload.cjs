const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  /**
   * Call DeepSeek chat API via Electron IPC.
   * @param {Array<{role: string, content: string}>} messages
   * @returns {Promise<{content: string}>}
   */
  deepseekChat: (messages) => ipcRenderer.invoke('deepseek-chat', { messages }),
});
