import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { HubItem } from './store';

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

export const STORE_CATALOG: StoreCatalogApp[] = [
  // Media
  {
    id: 'youtube',
    name: 'YouTube',
    category: 'media',
    description: '全球视频与直播平台',
    url: 'https://www.youtube.com',
    iconText: 'YT',
    color: '#ef4444',
    faviconUrl: 'https://www.youtube.com/favicon.ico',
  },
  {
    id: 'bilibili',
    name: 'Bilibili',
    category: 'media',
    description: 'B站视频与番剧社区',
    url: 'https://www.bilibili.com',
    iconText: 'B',
    color: '#38bdf8',
    faviconUrl: 'https://www.bilibili.com/favicon.ico',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    category: 'media',
    description: '在线音乐与播客播放器',
    url: 'https://open.spotify.com',
    iconText: 'SP',
    color: '#22c55e',
    faviconUrl: 'https://open.spotify.com/favicon.ico',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    category: 'media',
    description: '游戏与互动直播平台',
    url: 'https://www.twitch.tv',
    iconText: 'TW',
    color: '#a855f7',
    faviconUrl: 'https://www.twitch.tv/favicon.ico',
  },

  // Social
  {
    id: 'x',
    name: 'X',
    category: 'social',
    description: '实时资讯与社交广场',
    url: 'https://x.com',
    iconText: 'X',
    color: '#e4e4e7',
    faviconUrl: 'https://abs.twimg.com/favicons/twitter.3.ico',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    category: 'social',
    description: '即时通讯与频道群组',
    url: 'https://web.telegram.org',
    iconText: 'TG',
    color: '#38bdf8',
    faviconUrl: 'https://web.telegram.org/favicon.ico',
  },
  {
    id: 'discord',
    name: 'Discord',
    category: 'social',
    description: '语音与社区聊天工具',
    url: 'https://discord.com/app',
    iconText: 'DC',
    color: '#818cf8',
    faviconUrl: 'https://discord.com/assets/favicon.ico',
  },
  {
    id: 'reddit',
    name: 'Reddit',
    category: 'social',
    description: '兴趣社区与讨论论坛',
    url: 'https://www.reddit.com',
    iconText: 'RD',
    color: '#f97316',
    faviconUrl: 'https://www.reddit.com/favicon.ico',
  },

  // Productivity
  {
    id: 'github',
    name: 'GitHub',
    category: 'productivity',
    description: '代码托管与开源协作',
    url: 'https://github.com',
    iconText: 'GH',
    color: '#a78bfa',
    faviconUrl: 'https://github.com/favicon.ico',
  },
  {
    id: 'notion',
    name: 'Notion',
    category: 'productivity',
    description: '全能笔记与知识库',
    url: 'https://www.notion.so',
    iconText: 'NT',
    color: '#e4e4e7',
    faviconUrl: 'https://www.notion.so/images/favicon.ico',
  },
  {
    id: 'figma',
    name: 'Figma',
    category: 'productivity',
    description: '在线 UI 设计与原型协作',
    url: 'https://www.figma.com',
    iconText: 'FG',
    color: '#f472b6',
    faviconUrl: 'https://static.figma.com/app/icon/1/favicon.png',
  },
];

export function getAppsRootDir(): string {
  const preferredBase = app.isPackaged ? path.dirname(app.getPath('exe')) : process.cwd();
  const preferredDir = path.join(preferredBase, 'apps');
  try {
    if (!fs.existsSync(preferredDir)) {
      fs.mkdirSync(preferredDir, { recursive: true });
    }
    fs.accessSync(preferredDir, fs.constants.W_OK);
    return preferredDir;
  } catch {
    const fallbackDir = path.join(app.getPath('userData'), 'apps');
    if (!fs.existsSync(fallbackDir)) {
      fs.mkdirSync(fallbackDir, { recursive: true });
    }
    return fallbackDir;
  }
}

export function getAppInstallDir(appId: string): string {
  return path.join(getAppsRootDir(), appId);
}

export function getSessionsRootDir(): string {
  // Always store login cookies/sessions in userData (%APPDATA%\Dyxclear\sessions)
  // so reinstalling or upgrading the app NEVER wipes the user's logged-in accounts!
  const dir = path.join(app.getPath('userData'), 'sessions');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function getSharedSessionDir(): string {
  const dir = path.join(getSessionsRootDir(), 'shared');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    // One-time migration from legacy install-dir apps/_shared/session if present
    try {
      const legacyDir = path.join(getAppsRootDir(), '_shared', 'session');
      if (fs.existsSync(legacyDir) && fs.readdirSync(legacyDir).length > 0) {
        fs.cpSync(legacyDir, dir, { recursive: true });
      }
    } catch {
      // ignore migration errors
    }
  }
  return dir;
}

export function getAppSessionDir(appId: string): string {
  const dir = path.join(getSessionsRootDir(), 'isolated', appId);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Install an app from the built-in catalog directly into OmniHub's own `apps/<id>/` subdirectory:
 * creates its manifest.json, dedicated `session/` data directory, and downloads its icon locally.
 */
export async function installCatalogApp(
  catalogApp: StoreCatalogApp
): Promise<{ ok: boolean; item?: HubItem; installDir?: string; error?: string }> {
  try {
    const installDir = getAppInstallDir(catalogApp.id);
    const sessionDir = getAppSessionDir(catalogApp.id);
    fs.mkdirSync(installDir, { recursive: true });
    fs.mkdirSync(sessionDir, { recursive: true });

    let localIconUrl: string | undefined;

    // Download favicon locally into apps/<id>/icon.*
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(catalogApp.faviconUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        const ext = contentType.includes('svg')
          ? '.svg'
          : contentType.includes('png')
            ? '.png'
            : '.ico';
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 0 && buf.length < 512 * 1024) {
          const iconFile = `icon${ext}`;
          fs.writeFileSync(path.join(installDir, iconFile), buf);
          localIconUrl = `omnihub-media://app-icon/${encodeURIComponent(catalogApp.id)}/${encodeURIComponent(iconFile)}`;
        }
      }
    } catch {
      // Fallback to crisp text icon if offline or blocked
    }

    const manifest = {
      id: catalogApp.id,
      name: catalogApp.name,
      url: catalogApp.url,
      installedAt: new Date().toISOString(),
      installDir,
      sessionDir,
      iconUrl: localIconUrl,
    };

    fs.writeFileSync(
      path.join(installDir, 'manifest.json'),
      JSON.stringify(manifest, null, 2),
      'utf-8'
    );

    const item: HubItem = {
      id: catalogApp.id,
      name: catalogApp.name,
      kind: 'web',
      target: catalogApp.url,
      icon: catalogApp.iconText,
      iconUrl: localIconUrl,
      color: catalogApp.color,
      isolatedSession: false,
      installDir,
    };

    return { ok: true, item, installDir };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function uninstallAppDir(appId: string): void {
  const dir = getAppInstallDir(appId);
  try {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch (err) {
    console.error(`[AppStore] Failed to remove ${dir}:`, err);
  }
}
