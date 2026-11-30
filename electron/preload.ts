import { contextBridge, ipcRenderer } from 'electron';
import type { AppSettings, HubItem, SavedConversation, StoreData } from './store';
import type { ActivePageInfo, LayoutMetrics } from './viewManager';
import type { AgentChatMessage } from './agent';
import type { InstalledAppEntry } from './appDock';
import type { StoreCatalogApp } from './appStore';

const api = {
  // Store & Items
  getStore: (): Promise<StoreData> => ipcRenderer.invoke('store:get'),
  setItems: (items: HubItem[]): Promise<HubItem[]> => ipcRenderer.invoke('store:set-items', items),
  addItem: (item: HubItem): Promise<HubItem[]> => ipcRenderer.invoke('store:add-item', item),
  updateItem: (item: HubItem): Promise<HubItem[]> => ipcRenderer.invoke('store:update-item', item),
  deleteItem: (id: string): Promise<HubItem[]> => ipcRenderer.invoke('store:delete-item', id),
  updateSettings: (partial: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke('store:update-settings', partial),
  saveConversations: (convs: SavedConversation[]): Promise<SavedConversation[]> =>
    ipcRenderer.invoke('store:save-conversations', convs),

  // Pickers & Installed Apps Scanner
  pickExecutable: (): Promise<{ ok: boolean; path?: string; name?: string; iconUrl?: string }> =>
    ipcRenderer.invoke('dialog:pick-exe'),
  pickWallpaper: (): Promise<{ ok: boolean; path?: string }> =>
    ipcRenderer.invoke('dialog:pick-wallpaper'),
  scanInstalledApps: (): Promise<InstalledAppEntry[]> =>
    ipcRenderer.invoke('app:scan-installed'),

  // Built-in App Store (installs into OmniHub's apps/ subdirectory)
  getAppStoreCatalog: (): Promise<{
    appsRootDir: string;
    catalog: StoreCatalogApp[];
  }> => ipcRenderer.invoke('appstore:catalog'),
  installCatalogApp: (
    catalogId: string
  ): Promise<{
    ok: boolean;
    items?: HubItem[];
    item?: HubItem;
    installDir?: string;
    error?: string;
  }> => ipcRenderer.invoke('appstore:install', catalogId),

  // Local App Docking (embedded seamlessly inside OmniHub stage)
  dockApp: (id: string): Promise<{ ok: boolean; docked?: boolean; error?: string }> =>
    ipcRenderer.invoke('app:dock', id),
  undockApp: (): Promise<void> => ipcRenderer.invoke('app:undock'),

  // Web View & Stage Layout Management
  syncLayout: (
    layout: Partial<LayoutMetrics> & { activeAppId?: string | null }
  ): Promise<void> => ipcRenderer.invoke('view:sync-layout', layout),
  navigateView: (
    itemId: string,
    action: 'back' | 'forward' | 'reload' | 'home'
  ): Promise<void> => ipcRenderer.invoke('view:navigate', itemId, action),
  loadUrl: (itemId: string, url: string): Promise<void> =>
    ipcRenderer.invoke('view:load-url', itemId, url),
  popOutView: (itemId: string, alwaysOnTop = false): Promise<void> =>
    ipcRenderer.invoke('view:popout', itemId, alwaysOnTop),
  toggleVideoPiP: (
    itemId: string
  ): Promise<{ ok: boolean; mode?: 'pip' | 'exited'; error?: string }> =>
    ipcRenderer.invoke('view:pip', itemId),
  openExternal: (itemId: string): Promise<void> =>
    ipcRenderer.invoke('view:open-external', itemId),
  purgeMemory: (): Promise<{ freedTabs: number; activeTabs: number }> =>
    ipcRenderer.invoke('view:purge-memory'),

  // Window Controls
  windowControl: (action: 'minimize' | 'maximize' | 'close'): Promise<void> =>
    ipcRenderer.invoke('window:control', action),

  // AI Agent
  fetchProviderModels: (
    baseUrl: string,
    apiKey: string
  ): Promise<{ ok: boolean; models?: string[]; error?: string }> =>
    ipcRenderer.invoke('agent:fetch-models', baseUrl, apiKey),
  chatWithAgent: (
    history: AgentChatMessage[],
    options?: { autoReadPage?: boolean; providerId?: string; model?: string }
  ): Promise<{
    ok: boolean;
    reply?: string;
    reasoning?: string;
    toolsUsed?: string[];
    error?: string;
  }> => ipcRenderer.invoke('agent:chat', history, options),

  // Events from Main
  onNavState: (cb: (info: ActivePageInfo) => void) => {
    const listener = (_: Electron.IpcRendererEvent, info: ActivePageInfo) => cb(info);
    ipcRenderer.on('view:nav-state', listener);
    return () => ipcRenderer.removeListener('view:nav-state', listener);
  },
  onPaneFocused: (cb: (pane: 'primary' | 'secondary') => void) => {
    const listener = (_: Electron.IpcRendererEvent, pane: 'primary' | 'secondary') => cb(pane);
    ipcRenderer.on('view:pane-focused', listener);
    return () => ipcRenderer.removeListener('view:pane-focused', listener);
  },
  onAgentStatus: (cb: (status: { type: 'tool' | 'clear'; text?: string }) => void) => {
    const listener = (
      _: Electron.IpcRendererEvent,
      status: { type: 'tool' | 'clear'; text?: string }
    ) => cb(status);
    ipcRenderer.on('agent:status', listener);
    return () => ipcRenderer.removeListener('agent:status', listener);
  },
  onAgentAction: (
    cb: (action: {
      type: 'open-item' | 'set-split';
      itemId?: string;
      pane?: 'primary' | 'secondary';
      enabled?: boolean;
    }) => void
  ) => {
    const listener = (
      _: Electron.IpcRendererEvent,
      action: {
        type: 'open-item' | 'set-split';
        itemId?: string;
        pane?: 'primary' | 'secondary';
        enabled?: boolean;
      }
    ) => cb(action);
    ipcRenderer.on('agent:ui-action', listener);
    return () => ipcRenderer.removeListener('agent:ui-action', listener);
  },
};

contextBridge.exposeInMainWorld('omnihub', api);

export type OmniHubApi = typeof api;
