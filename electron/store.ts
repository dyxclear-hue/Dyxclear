import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

export interface HubItem {
  id: string;
  name: string;
  kind: 'web' | 'app';
  /** URL for web apps, or executable path for local apps */
  target: string;
  /** Optional custom emoji or 1-2 letter abbreviation */
  icon?: string;
  /** Local cached favicon URL via omnihub-media://app-icon/... */
  iconUrl?: string;
  /** Accent color hex */
  color?: string;
  /** Isolated session partition for multi-account login */
  isolatedSession?: boolean;
  /** Subdirectory inside OmniHub's apps/ folder where this app is installed */
  installDir?: string;
}

export interface WallpaperConfig {
  mode: 'preset' | 'image';
  presetId: string;
  imagePath?: string;
  blur: number; // 0 - 30 px
  dim: number;  // 0 - 85 %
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

export interface SavedConversation {
  id: string;
  title: string;
  providerId: string;
  model: string;
  updatedAt: number;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    reasoning?: string;
    toolsUsed?: string[];
    error?: boolean;
  }>;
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

const DEFAULT_ITEMS: HubItem[] = [
  {
    id: 'google',
    name: 'Google',
    kind: 'web',
    target: 'https://www.google.com',
    icon: 'G',
    color: '#4285f4',
    isolatedSession: false,
  },
  {
    id: 'youtube',
    name: 'YouTube',
    kind: 'web',
    target: 'https://www.youtube.com',
    icon: 'YT',
    color: '#ef4444',
    isolatedSession: false,
  },
  {
    id: 'x',
    name: 'X',
    kind: 'web',
    target: 'https://x.com',
    icon: 'X',
    color: '#e4e4e7',
    isolatedSession: false,
  },
  {
    id: 'bilibili',
    name: 'Bilibili',
    kind: 'web',
    target: 'https://www.bilibili.com',
    icon: 'B',
    color: '#38bdf8',
    isolatedSession: false,
  },
  {
    id: 'github',
    name: 'GitHub',
    kind: 'web',
    target: 'https://github.com',
    icon: 'GH',
    color: '#a78bfa',
    isolatedSession: false,
  },
];

const DEFAULT_PROVIDERS: AiProviderPreset[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    activeModel: 'deepseek-chat',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    models: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
    activeModel: 'gpt-4o-mini',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    apiKey: '',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    activeModel: 'gemini-2.5-flash',
  },
  {
    id: 'claude',
    name: 'Claude (兼容)',
    baseUrl: 'https://api.anthropic.com/v1',
    apiKey: '',
    models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest'],
    activeModel: 'claude-sonnet-4-20250514',
  },
  {
    id: 'ollama',
    name: 'Ollama (本地)',
    baseUrl: 'http://localhost:11434/v1',
    apiKey: 'ollama',
    models: ['deepseek-r1:8b', 'qwen2.5:7b', 'llama3.2'],
    activeModel: 'deepseek-r1:8b',
  },
];

const DEFAULT_SETTINGS: AppSettings = {
  sidebarPosition: 'left',
  wallpaper: {
    mode: 'preset',
    presetId: 'obsidian-mist',
    imagePath: '',
    blur: 14,
    dim: 42,
  },
  ai: {
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    model: 'deepseek-chat',
    systemPrompt:
      '你是 OmniHub 桌面端内置的智能 AI Agent。风格简洁、直接、有用。你可以调用工具读取用户当前打开的网页内容（如 YouTube 视频信息、X 推文）、切换或打开应用、开启分屏模式。回答优先使用中文，排版清晰。',
    activeProviderId: 'deepseek',
    providers: DEFAULT_PROVIDERS,
  },
};

export class AppStore {
  private filePath: string;
  private data: StoreData;

  constructor() {
    const userData = app.getPath('userData');
    this.filePath = path.join(userData, 'omnihub-store.json');
    this.data = this.load();
  }

  private load(): StoreData {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<StoreData>;
        const loadedProviders =
          Array.isArray(parsed.settings?.ai?.providers) &&
          parsed.settings!.ai!.providers.length > 0
            ? parsed.settings!.ai!.providers
            : structuredClone(DEFAULT_PROVIDERS);
        const loadedItems: HubItem[] = Array.isArray(parsed.items)
          ? [...parsed.items]
          : [...DEFAULT_ITEMS];

        // Ensure Google built-in browser is present
        if (!loadedItems.some((i) => i.id === 'google')) {
          loadedItems.unshift({
            id: 'google',
            name: 'Google',
            kind: 'web',
            target: 'https://www.google.com',
            icon: 'G',
            color: '#4285f4',
            isolatedSession: false,
          });
        }

        // Remove auto-injected antigravity dock item if user doesn't want window-alignment
        const cleanedItems = loadedItems.filter((i) => i.id !== 'antigravity');

        return {
          items: cleanedItems,
          conversations: Array.isArray(parsed.conversations)
            ? parsed.conversations
            : [],
          settings: {
            sidebarPosition: parsed.settings?.sidebarPosition === 'right' ? 'right' : 'left',
            wallpaper: {
              ...DEFAULT_SETTINGS.wallpaper,
              ...(parsed.settings?.wallpaper ?? {}),
            },
            ai: {
              ...DEFAULT_SETTINGS.ai,
              ...(parsed.settings?.ai ?? {}),
              providers: loadedProviders,
            },
          },
        };
      }
    } catch (err) {
      console.error('[Store] Failed to load store, using defaults:', err);
    }
    return {
      items: [...DEFAULT_ITEMS],
      conversations: [],
      settings: structuredClone(DEFAULT_SETTINGS),
    };
  }

  private save(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[Store] Failed to save store:', err);
    }
  }

  getAll(): StoreData {
    return this.data;
  }

  getItems(): HubItem[] {
    return this.data.items;
  }

  setItems(items: HubItem[]): HubItem[] {
    this.data.items = items;
    this.save();
    return this.data.items;
  }

  addItem(item: HubItem): HubItem[] {
    this.data.items = [...this.data.items, item];
    this.save();
    return this.data.items;
  }

  updateItem(item: HubItem): HubItem[] {
    this.data.items = this.data.items.map((existing) =>
      existing.id === item.id ? item : existing
    );
    this.save();
    return this.data.items;
  }

  deleteItem(id: string): HubItem[] {
    this.data.items = this.data.items.filter((item) => item.id !== id);
    this.save();
    return this.data.items;
  }

  getSettings(): AppSettings {
    return this.data.settings;
  }

  updateSettings(partial: Partial<AppSettings>): AppSettings {
    this.data.settings = {
      sidebarPosition: partial.sidebarPosition ?? this.data.settings.sidebarPosition,
      wallpaper: {
        ...this.data.settings.wallpaper,
        ...(partial.wallpaper ?? {}),
      },
      ai: {
        ...this.data.settings.ai,
        ...(partial.ai ?? {}),
      },
    };
    this.save();
    return this.data.settings;
  }

  saveConversations(conversations: SavedConversation[]): SavedConversation[] {
    this.data.conversations = conversations;
    this.save();
    return this.data.conversations;
  }
}
