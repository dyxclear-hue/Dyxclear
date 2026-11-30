export interface HubItem {
  id: string;
  name: string;
  kind: 'web' | 'app';
  target: string;
  icon?: string;
  iconUrl?: string;
  color?: string;
  isolatedSession?: boolean;
  installDir?: string;
}

export interface StoreCatalogApp {
  id: string;
  name: string;
  category: 'ai' | 'media' | 'social' | 'productivity';
  description: string;
  url: string;
  iconText: string;
  color: string;
  faviconUrl: string;
}

export interface InstalledAppEntry {
  name: string;
  appId: string;
  target: string;
}

export interface WallpaperConfig {
  mode: 'preset' | 'image';
  presetId: string;
  imagePath?: string;
  blur: number;
  dim: number;
}

export interface AiProviderPreset {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  models: string[];
  activeModel: string;
}

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  activeProviderId: string;
  providers: AiProviderPreset[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  reasoning?: string;
  toolsUsed?: string[];
  error?: boolean;
}

export interface SavedConversation {
  id: string;
  title: string;
  providerId: string;
  model: string;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface AppSettings {
  sidebarPosition: 'left' | 'right';
  wallpaper: WallpaperConfig;
  ai: AiConfig;
}

export interface StoreData {
  items: HubItem[];
  settings: AppSettings;
  conversations: SavedConversation[];
}

export interface ActivePageInfo {
  itemId: string;
  title: string;
  url: string;
  canGoBack: boolean;
  canGoForward: boolean;
  isLoading: boolean;
}

declare global {
  interface Window {
    omnihub: {
      getStore: () => Promise<StoreData>;
      setItems: (items: HubItem[]) => Promise<HubItem[]>;
      addItem: (item: HubItem) => Promise<HubItem[]>;
      updateItem: (item: HubItem) => Promise<HubItem[]>;
      deleteItem: (id: string) => Promise<HubItem[]>;
      updateSettings: (partial: Partial<AppSettings>) => Promise<AppSettings>;
      saveConversations: (convs: SavedConversation[]) => Promise<SavedConversation[]>;
      pickExecutable: () => Promise<{ ok: boolean; path?: string; name?: string; iconUrl?: string }>;
      pickWallpaper: () => Promise<{ ok: boolean; path?: string }>;
      scanInstalledApps: () => Promise<InstalledAppEntry[]>;
      getAppStoreCatalog: () => Promise<{
        appsRootDir: string;
        catalog: StoreCatalogApp[];
      }>;
      installCatalogApp: (catalogId: string) => Promise<{
        ok: boolean;
        items?: HubItem[];
        item?: HubItem;
        installDir?: string;
        error?: string;
      }>;
      dockApp: (id: string) => Promise<{ ok: boolean; docked?: boolean; error?: string }>;
      undockApp: () => Promise<void>;
      syncLayout: (layout: {
        sidebarWidth?: number;
        sidebarPosition?: 'left' | 'right';
        titlebarHeight?: number;
        aiPanelWidth?: number;
        overlayOpen?: boolean;
        showHome?: boolean;
        splitMode?: boolean;
        primaryItemId?: string | null;
        secondaryItemId?: string | null;
        focusedPane?: 'primary' | 'secondary';
        activeAppId?: string | null;
      }) => Promise<void>;
      navigateView: (
        itemId: string,
        action: 'back' | 'forward' | 'reload' | 'home'
      ) => Promise<void>;
      loadUrl: (itemId: string, url: string) => Promise<void>;
      popOutView: (itemId: string, alwaysOnTop?: boolean) => Promise<void>;
      toggleVideoPiP: (
        itemId: string
      ) => Promise<{ ok: boolean; mode?: 'pip' | 'exited'; error?: string }>;
      openExternal: (itemId: string) => Promise<void>;
      purgeMemory: () => Promise<{ freedTabs: number; activeTabs: number }>;
      windowControl: (action: 'minimize' | 'maximize' | 'close') => Promise<void>;
      fetchProviderModels: (
        baseUrl: string,
        apiKey: string
      ) => Promise<{ ok: boolean; models?: string[]; error?: string }>;
      chatWithAgent: (
        history: Array<{ role: 'user' | 'assistant'; content: string }>,
        options?: { autoReadPage?: boolean; providerId?: string; model?: string }
      ) => Promise<{
        ok: boolean;
        reply?: string;
        reasoning?: string;
        toolsUsed?: string[];
        error?: string;
      }>;
      onNavState: (cb: (info: ActivePageInfo) => void) => () => void;
      onPaneFocused: (cb: (pane: 'primary' | 'secondary') => void) => () => void;
      onAgentStatus: (
        cb: (status: { type: 'tool' | 'clear'; text?: string }) => void
      ) => () => void;
      onAgentAction: (
        cb: (action: {
          type: 'open-item' | 'set-split';
          itemId?: string;
          pane?: 'primary' | 'secondary';
          enabled?: boolean;
        }) => void
      ) => () => void;
    };
  }
}
