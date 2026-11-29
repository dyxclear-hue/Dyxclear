import { app, BrowserWindow, dialog, ipcMain, net, protocol } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AppStore, AppSettings, HubItem, SavedConversation } from './store';
import { LayoutMetrics, ViewManager } from './viewManager';
import { AgentChatMessage, DesktopAgent } from './agent';
import { AppDockManager, StageDipRect } from './appDock';
import {
  STORE_CATALOG,
  getAppsRootDir,
  installCatalogApp,
  uninstallAppDir,
} from './appStore';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'omnihub-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      bypassCSP: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
let store: AppStore;
let viewManager: ViewManager;
let appDock: AppDockManager;
let desktopAgent: DesktopAgent;

const devServerUrl = process.env.VITE_DEV_SERVER_URL;

app.setName('Dyxclear');
app.userAgentFallback =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function computeStageRect(layout: Partial<LayoutMetrics>): StageDipRect {
  const [winW, winH] = mainWindow ? mainWindow.getContentSize() : [1420, 880];
  const sidebarW = layout.sidebarWidth ?? 68;
  const titlebarH = layout.titlebarHeight ?? 44;
  const aiW = layout.aiPanelWidth ?? 0;
  const pad = 8;
  return {
    x: sidebarW + pad,
    y: titlebarH + pad,
    width: Math.max(240, winW - sidebarW - aiW - pad * 2),
    height: Math.max(200, winH - titlebarH - pad * 2),
  };
}

let lastLayout: Partial<LayoutMetrics> & { activeAppId?: string | null } = {
  sidebarWidth: 68,
  titlebarHeight: 44,
  aiPanelWidth: 0,
  overlayOpen: false,
  showHome: true,
  activeAppId: null,
};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1420,
    height: 880,
    minWidth: 960,
    minHeight: 620,
    title: 'Dyxclear',
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#09090b',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  store = new AppStore();
  viewManager = new ViewManager(mainWindow);
  appDock = new AppDockManager(mainWindow);

  desktopAgent = new DesktopAgent(store, viewManager, mainWindow, {
    openItemInUi: (itemId, pane) => {
      mainWindow?.webContents.send('agent:ui-action', {
        type: 'open-item',
        itemId,
        pane,
      });
    },
    setSplitModeInUi: (enabled) => {
      mainWindow?.webContents.send('agent:ui-action', {
        type: 'set-split',
        enabled,
      });
    },
    launchLocalApp: async (item) => {
      mainWindow?.webContents.send('agent:ui-action', {
        type: 'open-item',
        itemId: item.id,
      });
      return { ok: true };
    },
  });

  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl).catch(() => {});
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html')).catch(() => {});
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

app.whenReady().then(() => {
  protocol.handle('omnihub-media', (request) => {
    const url = new URL(request.url);
    if (url.hostname === 'app-icon') {
      const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      if (parts.length >= 2) {
        const iconPath = path.join(getAppsRootDir(), path.basename(parts[0]), path.basename(parts[1]));
        return net.fetch(pathToFileURL(iconPath).toString());
      }
    }
    const fileName = decodeURIComponent(path.basename(url.pathname));
    const wallpaperDir = path.join(app.getPath('userData'), 'wallpapers');
    const fullPath = path.join(wallpaperDir, fileName);
    return net.fetch(pathToFileURL(fullPath).toString());
  });

  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  appDock?.releaseAll().catch(() => {});
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function registerIpcHandlers() {
  ipcMain.handle('store:get', () => store.getAll());
  ipcMain.handle('store:set-items', (_, items: HubItem[]) => store.setItems(items));
  ipcMain.handle('store:add-item', (_, item: HubItem) => store.addItem(item));
  ipcMain.handle('store:update-item', (_, item: HubItem) => store.updateItem(item));
  ipcMain.handle('store:delete-item', (_, id: string) => {
    viewManager.destroyView(id);
    uninstallAppDir(id);
    return store.deleteItem(id);
  });

  // Built-in App Store (installs directly into OmniHub's own apps/ subdirectory)
  ipcMain.handle('appstore:catalog', () => ({
    appsRootDir: getAppsRootDir(),
    catalog: STORE_CATALOG,
  }));

  ipcMain.handle('appstore:install', async (_, catalogId: string) => {
    const entry = STORE_CATALOG.find((c) => c.id === catalogId);
    if (!entry) return { ok: false, error: '未找到该应用' };

    const result = await installCatalogApp(entry);
    if (!result.ok || !result.item) {
      return { ok: false, error: result.error || '安装失败' };
    }

    const exists = store.getItems().some((i) => i.id === result.item!.id);
    const items = exists
      ? store.updateItem(result.item)
      : store.addItem(result.item);

    return {
      ok: true,
      items,
      item: result.item,
      installDir: result.installDir,
    };
  });
  ipcMain.handle('store:update-settings', (_, partial: Partial<AppSettings>) =>
    store.updateSettings(partial)
  );
  ipcMain.handle('store:save-conversations', (_, convs: SavedConversation[]) =>
    store.saveConversations(convs)
  );

  ipcMain.handle('dialog:pick-exe', async () => {
    if (!mainWindow) return { ok: false };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择本地程序',
      properties: ['openFile'],
      filters: [
        { name: '应用程序', extensions: ['exe', 'lnk', 'bat', 'cmd'] },
        { name: '所有文件', extensions: ['*'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) return { ok: false };
    const selectedPath = result.filePaths[0];
    const name = path.basename(selectedPath, path.extname(selectedPath));
    let iconUrl: string | undefined;
    try {
      const nativeIcon = await app.getFileIcon(selectedPath, { size: 'normal' });
      if (!nativeIcon.isEmpty()) {
        iconUrl = nativeIcon.toDataURL();
      }
    } catch {
      // ignore if icon extraction fails
    }
    return { ok: true, path: selectedPath, name, iconUrl };
  });

  ipcMain.handle('dialog:pick-wallpaper', async () => {
    if (!mainWindow) return { ok: false };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择自定义背景图片',
      properties: ['openFile'],
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
    });
    if (result.canceled || result.filePaths.length === 0) return { ok: false };

    const src = result.filePaths[0];
    const wallpaperDir = path.join(app.getPath('userData'), 'wallpapers');
    if (!fs.existsSync(wallpaperDir)) {
      fs.mkdirSync(wallpaperDir, { recursive: true });
    }
    const ext = path.extname(src);
    const destName = `bg-${Date.now()}${ext}`;
    const destPath = path.join(wallpaperDir, destName);
    fs.copyFileSync(src, destPath);

    return { ok: true, path: `omnihub-media://wallpaper/${encodeURIComponent(destName)}` };
  });

  ipcMain.handle('app:scan-installed', async () => {
    return AppDockManager.scanInstalledApps();
  });

  ipcMain.handle('app:dock', async (_, id: string) => {
    const item = store.getItems().find((i) => i.id === id && i.kind === 'app');
    if (!item) return { ok: false, error: '未找到该本地程序' };
    const rect = computeStageRect(lastLayout);
    return appDock.dockItem(item, rect);
  });

  ipcMain.handle('app:undock', async () => {
    await appDock.undockActive();
  });

  ipcMain.handle(
    'view:sync-layout',
    async (_, layout: Partial<LayoutMetrics> & { activeAppId?: string | null }) => {
      lastLayout = { ...lastLayout, ...layout };
      const showingLocalApp = Boolean(
        lastLayout.activeAppId && !lastLayout.showHome && !lastLayout.overlayOpen
      );

      // Hide WebContentsViews whenever showing Home, a Modal, or a docked Local App
      viewManager.updateLayout(
        {
          ...layout,
          overlayOpen: Boolean(lastLayout.overlayOpen || showingLocalApp),
        },
        store.getItems()
      );

      if (showingLocalApp) {
        appDock.updateStageRect(computeStageRect(lastLayout));
      } else {
        await appDock.hideActive();
      }
    }
  );

  ipcMain.handle(
    'view:navigate',
    (_, itemId: string, action: 'back' | 'forward' | 'reload' | 'home') => {
      const item = store.getItems().find((i) => i.id === itemId);
      viewManager.navigate(itemId, action, item?.target);
    }
  );

  ipcMain.handle('view:load-url', (_, itemId: string, url: string) => {
    viewManager.loadUrl(itemId, url);
  });

  ipcMain.handle('view:popout', (_, itemId: string, alwaysOnTop = false) => {
    const item = store.getItems().find((i) => i.id === itemId);
    if (item && item.kind === 'web') {
      viewManager.popOut(item, { alwaysOnTop: Boolean(alwaysOnTop) });
    }
  });

  ipcMain.handle('view:pip', async (_, itemId: string) => {
    const item = store.getItems().find((i) => i.id === itemId && i.kind === 'web');
    if (!item) return { ok: false, error: '未找到当前网页' };
    return viewManager.toggleVideoPiP(item);
  });

  ipcMain.handle('view:open-external', (_, itemId: string) => {
    viewManager.openExternal(itemId);
  });

  ipcMain.handle('window:control', (_, action: 'minimize' | 'maximize' | 'close') => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    else if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    } else if (action === 'close') {
      mainWindow.close();
    }
  });

  ipcMain.handle(
    'agent:fetch-models',
    async (_, baseUrl: string, apiKey: string): Promise<{ ok: boolean; models?: string[]; error?: string }> => {
      try {
        const endpoint = `${baseUrl.replace(/\/+$/, '')}/models`;
        const res = await fetch(endpoint, {
          headers: {
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          },
        });
        if (!res.ok) {
          return { ok: false, error: `获取失败 (${res.status})` };
        }
        const json = (await res.json()) as { data?: Array<{ id?: string }> };
        const ids = (json.data || [])
          .map((m) => m.id)
          .filter((id): id is string => Boolean(id))
          .sort();
        return { ok: true, models: ids };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
    }
  );

  ipcMain.handle(
    'agent:chat',
    async (
      _,
      history: AgentChatMessage[],
      options?: { autoReadPage?: boolean; providerId?: string; model?: string }
    ) => {
      return desktopAgent.run(history, options);
    }
  );
}
