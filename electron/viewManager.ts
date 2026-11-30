import { BrowserWindow, Session, WebContentsView, session, shell } from 'electron';
import { HubItem } from './store';
import { getAppSessionDir, getSharedSessionDir } from './appStore';

export interface LayoutMetrics {
  sidebarWidth: number;
  sidebarPosition: 'left' | 'right';
  titlebarHeight: number;
  aiPanelWidth: number;
  overlayOpen: boolean;
  showHome: boolean;
  splitMode: boolean;
  primaryItemId: string | null;
  secondaryItemId: string | null;
  focusedPane: 'primary' | 'secondary';
}

export interface ActivePageInfo {
  itemId: string;
  title: string;
  url: string;
  canGoBack: boolean;
  canGoForward: boolean;
  isLoading: boolean;
}

const CLEAN_CHROME_UA =
  `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome || '132.0.0.0'} Safari/537.36`;

const GOOGLE_AUTH_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

const GOOGLE_AUTH_REGEX = /^https:\/\/(accounts|myaccount)\.(google|youtube)\./i;

const configuredSessions = new WeakSet<Session>();

function configureSessionHeaders(ses: Session): void {
  if (configuredSessions.has(ses)) return;
  configuredSessions.add(ses);

  ses.setUserAgent(CLEAN_CHROME_UA);

  ses.webRequest.onBeforeSendHeaders((details, callback) => {
    const headers = { ...details.requestHeaders };
    const isGoogleAuth = GOOGLE_AUTH_REGEX.test(details.url);

    if (isGoogleAuth) {
      headers['User-Agent'] = GOOGLE_AUTH_UA;
      for (const key of Object.keys(headers)) {
        if (/^sec-ch-ua/i.test(key)) {
          delete headers[key];
        }
      }
    } else if (headers['User-Agent']?.includes('Electron')) {
      headers['User-Agent'] = CLEAN_CHROME_UA;
    }

    callback({ requestHeaders: headers });
  });
}

export class ViewManager {
  private mainWindow: BrowserWindow;
  private views = new Map<string, WebContentsView>();
  private attachedIds = new Set<string>();
  private lastActiveAt = new Map<string, number>();
  private hibernatedUrls = new Map<string, string>();
  private hibernationTimer: NodeJS.Timeout | null = null;
  private pipState: {
    itemId: string;
    win: BrowserWindow;
    cssKey: string;
  } | null = null;
  private htmlFullscreenItemId: string | null = null;
  private lastItems: HubItem[] = [];
  private layout: LayoutMetrics = {
    sidebarWidth: 68,
    sidebarPosition: 'left',
    titlebarHeight: 44,
    aiPanelWidth: 0,
    overlayOpen: false,
    showHome: true,
    splitMode: false,
    primaryItemId: null,
    secondaryItemId: null,
    focusedPane: 'primary',
  };

  // Auto-hibernate non-visible, non-audible background tabs after 3 minutes of inactivity
  private static readonly IDLE_HIBERNATE_MS = 3 * 60 * 1000;

  constructor(mainWindow: BrowserWindow) {
    this.mainWindow = mainWindow;
    this.mainWindow.on('resize', () => this.syncBounds());
    this.mainWindow.on('maximize', () => setTimeout(() => this.syncBounds(), 50));
    this.mainWindow.on('unmaximize', () => setTimeout(() => this.syncBounds(), 50));
    this.mainWindow.on('show', () => {
      if (this.lastItems.length > 0) {
        this.updateLayout({}, this.lastItems);
      }
    });
    this.mainWindow.on('restore', () => {
      if (this.lastItems.length > 0) {
        this.updateLayout({}, this.lastItems);
      }
    });
    this.mainWindow.on('hide', () => {
      // When minimized to tray, hibernate non-audible, non-PiP tabs after 30s to save RAM
      setTimeout(() => {
        if (!this.mainWindow.isDestroyed() && !this.mainWindow.isVisible()) {
          this.hibernateInactiveViews(true);
        }
      }, 30 * 1000);
    });

    // Periodic background memory cleanup (every 60s)
    this.hibernationTimer = setInterval(() => {
      this.hibernateInactiveViews(false);
    }, 60 * 1000);
    this.mainWindow.on('closed', () => {
      if (this.hibernationTimer) {
        clearInterval(this.hibernationTimer);
        this.hibernationTimer = null;
      }
    });
  }

  private getSessionForItem(item: HubItem): Session {
    // Share Google / YouTube / X login cookies by default in OmniHub's apps/_shared/session/
    // Only isolate into apps/<id>/session/ when the user explicitly enabled multi-account isolation
    const sessionPath = item.isolatedSession
      ? getAppSessionDir(item.id)
      : getSharedSessionDir();
    const ses = session.fromPath(sessionPath);
    configureSessionHeaders(ses);
    return ses;
  }

  ensureView(item: HubItem): WebContentsView {
    const existing = this.views.get(item.id);
    if (existing) {
      return existing;
    }

    const ses = this.getSessionForItem(item);

    const view = new WebContentsView({
      webPreferences: {
        session: ses,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: true,
      },
    });

    view.webContents.setUserAgent(CLEAN_CHROME_UA);

    const applyUaForUrl = (wc: Electron.WebContents, url: string) => {
      if (GOOGLE_AUTH_REGEX.test(url)) {
        wc.setUserAgent(GOOGLE_AUTH_UA);
      } else {
        wc.setUserAgent(CLEAN_CHROME_UA);
      }
    };

    view.webContents.on('will-navigate', (_, url) => {
      applyUaForUrl(view.webContents, url);
    });

    view.webContents.on('did-start-navigation', (_, url, isInPlace, isMainFrame) => {
      if (!isMainFrame || isInPlace) return;
      applyUaForUrl(view.webContents, url);
    });

    view.webContents.on('did-create-window', (childWin, details) => {
      applyUaForUrl(childWin.webContents, details.url);
      childWin.webContents.on('will-navigate', (_, url) => {
        applyUaForUrl(childWin.webContents, url);
      });
    });

    // Handle OAuth popups (Google, X, GitHub login) cleanly in a child window sharing the same session
    view.webContents.setWindowOpenHandler(({ url }) => {
      const isAuthPopup =
        /accounts\.google\.com|oauth|login|signin|auth|appleid\.apple\.com|x\.com\/i\/flow/i.test(
          url
        );

      if (isAuthPopup) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            autoHideMenuBar: true,
            title: '登录验证',
            webPreferences: {
              session: ses,
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
            },
          },
        };
      }

      // Navigate inside the same view for standard target="_blank" links
      view.webContents.loadURL(url).catch(() => {});
      return { action: 'deny' };
    });

    const emitNavState = () => {
      if (this.mainWindow.isDestroyed()) return;
      this.mainWindow.webContents.send('view:nav-state', {
        itemId: item.id,
        title: view.webContents.getTitle() || item.name,
        url: view.webContents.getURL() || item.target,
        canGoBack: view.webContents.navigationHistory.canGoBack(),
        canGoForward: view.webContents.navigationHistory.canGoForward(),
        isLoading: view.webContents.isLoading(),
      } satisfies ActivePageInfo);
    };

    view.webContents.on('did-start-loading', emitNavState);
    view.webContents.on('did-stop-loading', emitNavState);
    view.webContents.on('did-navigate', emitNavState);
    view.webContents.on('did-navigate-in-page', emitNavState);
    view.webContents.on('page-title-updated', emitNavState);

    view.webContents.on('enter-html-full-screen', () => {
      if (this.pipState?.itemId === item.id) return;
      this.htmlFullscreenItemId = item.id;
      this.syncBounds();
      setTimeout(() => this.syncBounds(), 60);
    });

    view.webContents.on('leave-html-full-screen', () => {
      if (this.htmlFullscreenItemId === item.id) {
        this.htmlFullscreenItemId = null;
        this.syncBounds();
        setTimeout(() => this.syncBounds(), 60);
      }
    });

    view.webContents.on('focus', () => {
      if (item.id === this.layout.primaryItemId) {
        this.layout.focusedPane = 'primary';
      } else if (item.id === this.layout.secondaryItemId) {
        this.layout.focusedPane = 'secondary';
      }
      if (!this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send('view:pane-focused', this.layout.focusedPane);
      }
    });

    const initialUrl = this.hibernatedUrls.get(item.id) || item.target;
    this.hibernatedUrls.delete(item.id);
    this.lastActiveAt.set(item.id, Date.now());

    view.webContents.loadURL(initialUrl).catch((err) => {
      console.error(`[ViewManager] Failed to load ${initialUrl}:`, err);
    });

    this.views.set(item.id, view);
    return view;
  }

  updateLayout(partial: Partial<LayoutMetrics>, items: HubItem[]): void {
    this.lastItems = items;
    this.layout = { ...this.layout, ...partial };

    if (!this.layout.showHome && !this.layout.overlayOpen) {
      if (this.layout.primaryItemId) {
        const primaryItem = items.find(
          (i) => i.id === this.layout.primaryItemId && i.kind === 'web'
        );
        if (primaryItem) this.ensureView(primaryItem);
      }
      if (this.layout.splitMode && this.layout.secondaryItemId) {
        const secondaryItem = items.find(
          (i) => i.id === this.layout.secondaryItemId && i.kind === 'web'
        );
        if (secondaryItem) this.ensureView(secondaryItem);
      }
    }

    this.syncBounds();
  }

  syncBounds(): void {
    if (this.mainWindow.isDestroyed()) return;

    const shouldHideAll = this.layout.showHome || this.layout.overlayOpen;
    const visibleIds = new Set<string>();

    if (!shouldHideAll) {
      if (
        this.layout.primaryItemId &&
        this.layout.primaryItemId !== this.pipState?.itemId &&
        this.views.has(this.layout.primaryItemId)
      ) {
        visibleIds.add(this.layout.primaryItemId);
      }
      if (
        this.layout.splitMode &&
        this.layout.secondaryItemId &&
        this.layout.secondaryItemId !== this.layout.primaryItemId &&
        this.layout.secondaryItemId !== this.pipState?.itemId &&
        this.views.has(this.layout.secondaryItemId)
      ) {
        visibleIds.add(this.layout.secondaryItemId);
      }
    }

    // Detach any view that shouldn't be visible right now
    for (const id of Array.from(this.attachedIds)) {
      if (!visibleIds.has(id)) {
        const view = this.views.get(id);
        if (view) {
          try {
            this.mainWindow.contentView.removeChildView(view);
          } catch {
            // ignore if already removed
          }
        }
        this.attachedIds.delete(id);
      }
    }

    if (visibleIds.size === 0) return;

    const now = Date.now();
    for (const id of visibleIds) {
      this.lastActiveAt.set(id, now);
    }

    const [winWidth, winHeight] = this.mainWindow.getContentSize();

    // True 100% fullscreen mode: hide titlebar & sidebar completely under the fullscreen video view
    if (this.htmlFullscreenItemId && visibleIds.has(this.htmlFullscreenItemId)) {
      for (const id of Array.from(this.attachedIds)) {
        if (id !== this.htmlFullscreenItemId) {
          const other = this.views.get(id);
          if (other) {
            try {
              this.mainWindow.contentView.removeChildView(other);
            } catch {
              // ignore
            }
          }
          this.attachedIds.delete(id);
        }
      }
      const fsView = this.views.get(this.htmlFullscreenItemId);
      if (fsView) {
        if (!this.attachedIds.has(this.htmlFullscreenItemId)) {
          this.mainWindow.contentView.addChildView(fsView);
          this.attachedIds.add(this.htmlFullscreenItemId);
        }
        fsView.setBounds({ x: 0, y: 0, width: winWidth, height: winHeight });
        fsView.setBorderRadius(0);
      }
      return;
    }

    const pad = 8;
    const x = this.layout.sidebarPosition === 'right' ? pad : this.layout.sidebarWidth + pad;
    const y = this.layout.titlebarHeight + pad;
    const totalW = Math.max(200, winWidth - this.layout.sidebarWidth - this.layout.aiPanelWidth - pad * 2);
    const totalH = Math.max(200, winHeight - this.layout.titlebarHeight - pad * 2);

    const attach = (id: string) => {
      if (id === this.pipState?.itemId) return null;
      const view = this.views.get(id);
      if (!view) return null;
      if (!this.attachedIds.has(id)) {
        this.mainWindow.contentView.addChildView(view);
        this.attachedIds.add(id);
      }
      return view;
    };

    if (
      this.layout.splitMode &&
      this.layout.primaryItemId &&
      this.layout.secondaryItemId &&
      this.layout.primaryItemId !== this.layout.secondaryItemId
    ) {
      const gap = 8;
      const halfW = Math.floor((totalW - gap) / 2);

      const leftView = attach(this.layout.primaryItemId);
      if (leftView) {
        leftView.setBounds({ x, y, width: halfW, height: totalH });
        leftView.setBorderRadius(12);
      }

      const rightView = attach(this.layout.secondaryItemId);
      if (rightView) {
        rightView.setBounds({
          x: x + halfW + gap,
          y,
          width: totalW - halfW - gap,
          height: totalH,
        });
        rightView.setBorderRadius(12);
      }
    } else if (this.layout.primaryItemId) {
      const mainView = attach(this.layout.primaryItemId);
      if (mainView) {
        mainView.setBounds({ x, y, width: totalW, height: totalH });
        mainView.setBorderRadius(12);
      }
    }
  }

  getFocusedItemId(): string | null {
    if (this.layout.showHome) return null;
    if (
      this.layout.splitMode &&
      this.layout.focusedPane === 'secondary' &&
      this.layout.secondaryItemId
    ) {
      return this.layout.secondaryItemId;
    }
    return this.layout.primaryItemId;
  }

  navigate(itemId: string, action: 'back' | 'forward' | 'reload' | 'home', fallbackUrl?: string): void {
    const view = this.views.get(itemId);
    if (!view) return;
    if (action === 'back' && view.webContents.navigationHistory.canGoBack()) {
      view.webContents.navigationHistory.goBack();
    } else if (action === 'forward' && view.webContents.navigationHistory.canGoForward()) {
      view.webContents.navigationHistory.goForward();
    } else if (action === 'reload') {
      view.webContents.reload();
    } else if (action === 'home' && fallbackUrl) {
      view.webContents.loadURL(fallbackUrl).catch(() => {});
    }
  }

  loadUrl(itemId: string, url: string): void {
    const view = this.views.get(itemId);
    if (!view) return;
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    view.webContents.loadURL(normalized).catch(() => {});
  }

  popOut(item: HubItem, options?: { alwaysOnTop?: boolean }): void {
    const ses = this.getSessionForItem(item);
    const currentView = this.views.get(item.id);
    const targetUrl = currentView?.webContents.getURL() || item.target;
    const isMini = Boolean(options?.alwaysOnTop);

    const popup = new BrowserWindow({
      width: isMini ? 560 : 1180,
      height: isMini ? 340 : 780,
      minWidth: 320,
      minHeight: 200,
      title: isMini ? `${item.name} · 置顶小窗` : item.name,
      autoHideMenuBar: true,
      alwaysOnTop: isMini,
      backgroundColor: '#09090b',
      webPreferences: {
        session: ses,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    if (isMini) {
      popup.setAlwaysOnTop(true, 'screen-saver');
    }
    popup.webContents.setUserAgent(CLEAN_CHROME_UA);
    popup.loadURL(targetUrl).catch(() => {});
  }

  /**
   * True LIVE Picture-in-Picture: reparents the EXACT SAME WebContentsView from mainWindow
   * into a frameless always-on-top mini window with a dedicated 28px native drag/close bar.
   * Zero reload, 100% synced playback, always draggable & closable, seamlessly returns to mainWindow on close.
   */
  async exitVideoPiP(): Promise<void> {
    if (!this.pipState) return;
    const { itemId, win, cssKey } = this.pipState;
    this.pipState = null;

    const view = this.views.get(itemId);
    if (view) {
      try {
        if (!win.isDestroyed()) {
          win.contentView.removeChildView(view);
        }
      } catch {
        // ignore
      }
      try {
        if (cssKey) {
          await view.webContents.removeInsertedCSS(cssKey);
        }
      } catch {
        // ignore
      }
    }

    if (!win.isDestroyed()) {
      win.destroy();
    }

    this.syncBounds();

    // Force YouTube/Bilibili player to recalculate full layout immediately after bounds restore
    if (view) {
      const triggerReflow = () => {
        if (this.mainWindow.isDestroyed()) return;
        this.syncBounds();
        view.webContents
          .executeJavaScript(`
            (() => {
              const p = document.querySelector('#movie_player');
              if (p) { p.style.width = ''; p.style.height = ''; }
              window.dispatchEvent(new Event('resize'));
            })()
          `)
          .catch(() => {});
      };
      setTimeout(triggerReflow, 40);
      setTimeout(triggerReflow, 180);
    }
  }

  async toggleVideoPiP(
    item: HubItem
  ): Promise<{ ok: boolean; mode?: 'pip' | 'exited'; error?: string }> {
    if (this.pipState?.itemId === item.id) {
      await this.exitVideoPiP();
      return { ok: true, mode: 'exited' };
    }

    if (this.pipState) {
      await this.exitVideoPiP();
    }

    const view = this.views.get(item.id);
    if (!view) return { ok: false, error: '当前没有打开的网页' };

    const hasVideo = await view.webContents
      .executeJavaScript(
        `Array.from(document.querySelectorAll('video')).some(v => v.readyState >= 1 && v.videoWidth > 0)`
      )
      .catch(() => false);

    if (!hasVideo) {
      return { ok: false, error: '当前页面未检测到正在播放的视频' };
    }

    // 1. Detach live view from mainWindow (does NOT reload or pause!)
    if (this.attachedIds.has(item.id)) {
      try {
        this.mainWindow.contentView.removeChildView(view);
      } catch {
        // ignore
      }
      this.attachedIds.delete(item.id);
    }

    // 2. Inject pure-video CSS into the live view (cleanly removable on exit)
    const cssKey = await view.webContents
      .insertCSS(`
        html, body {
          overflow: hidden !important;
          background: #000 !important;
        }
        ytd-masthead, #masthead-container, #secondary, #below, #related,
        ytd-mini-guide-renderer, tp-yt-app-drawer, #guide, #chat-container,
        .ytp-miniplayer-ui {
          display: none !important;
        }
        #movie_player, .html5-video-player {
          position: fixed !important;
          inset: 0 !important;
          width: 100vw !important;
          height: 100vh !important;
          max-width: 100vw !important;
          max-height: 100vh !important;
          z-index: 9999 !important;
          background: #000 !important;
        }
        #movie_player video, .html5-main-video {
          width: 100vw !important;
          height: 100vh !important;
          left: 0 !important;
          top: 0 !important;
          object-fit: contain !important;
        }
        .bili-header, .right-container, .left-container-under-player, #commentapp {
          display: none !important;
        }
        .bpx-player-container, #bilibili-player {
          position: fixed !important;
          inset: 0 !important;
          width: 100vw !important;
          height: 100vh !important;
          z-index: 9999 !important;
        }
      `)
      .catch(() => '');

    // 3. Create sleek Telegram/Edge-style minimal always-on-top PiP window (zero text, pure black 20px drag strip + minimal ×)
    const BAR_H = 20;
    const pipWin = new BrowserWindow({
      width: 528,
      height: 297 + BAR_H,
      minWidth: 320,
      minHeight: 180 + BAR_H,
      frame: false,
      alwaysOnTop: true,
      resizable: true,
      backgroundColor: '#000000',
      title: `${item.name} · PiP`,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    pipWin.setAlwaysOnTop(true, 'screen-saver');

    const barHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #000000; user-select: none; }
  .bar {
    height: ${BAR_H}px;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    background: #000000;
    -webkit-app-region: drag;
  }
  .grip {
    width: 30px;
    height: 3px;
    border-radius: 999px;
    background: rgba(255,255,255,0.22);
    transition: background 0.15s ease;
  }
  .bar:hover .grip {
    background: rgba(255,255,255,0.55);
  }
  .close {
    position: absolute;
    right: 4px;
    top: 2px;
    width: 16px;
    height: 16px;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: rgba(255,255,255,0.45);
    font-size: 13px;
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    -webkit-app-region: no-drag;
    transition: all 0.15s ease;
  }
  .close:hover {
    background: rgba(255,255,255,0.18);
    color: #ffffff;
  }
</style>
</head>
<body>
  <div class="bar">
    <div class="grip"></div>
    <button class="close" title="回到主窗口" onclick="document.title='__CLOSE_PIP__'">×</button>
  </div>
</body>
</html>`;

    pipWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(barHtml)}`).catch(() => {});

    this.pipState = { itemId: item.id, win: pipWin, cssKey };

    const syncPipBounds = () => {
      if (pipWin.isDestroyed()) return;
      const [w, h] = pipWin.getContentSize();
      view.setBounds({ x: 0, y: BAR_H, width: w, height: Math.max(100, h - BAR_H) });
      view.setBorderRadius(0);
    };

    pipWin.contentView.addChildView(view);
    syncPipBounds();
    view.webContents
      .executeJavaScript('window.dispatchEvent(new Event("resize"))')
      .catch(() => {});

    pipWin.on('resize', syncPipBounds);
    pipWin.webContents.on('page-title-updated', (_, title) => {
      if (title === '__CLOSE_PIP__') {
        this.exitVideoPiP().catch(() => {});
      }
    });
    pipWin.on('close', (e) => {
      if (this.pipState?.win === pipWin) {
        e.preventDefault();
        this.exitVideoPiP().catch(() => {});
      }
    });

    // Gaming optimization: immediately hibernate all other non-visible, non-audible background tabs
    // so only this PiP video stays in RAM while playing games
    this.hibernateInactiveViews(true);

    return { ok: true, mode: 'pip' };
  }

  /**
   * Hibernates non-visible, non-PiP, non-audible background views to immediately free Chromium RAM & GPU memory.
   * Saves each tab's current URL so clicking it again seamlessly restores the exact page.
   */
  hibernateInactiveViews(immediate = false): number {
    const now = Date.now();
    const isMainHidden =
      this.mainWindow.isDestroyed() ||
      !this.mainWindow.isVisible() ||
      this.mainWindow.isMinimized();
    let freed = 0;

    for (const [id, view] of Array.from(this.views.entries())) {
      // Never hibernate the active PiP video
      if (this.pipState?.itemId === id) continue;

      // Never hibernate a currently visible view while mainWindow is visible
      const isVisibleOnScreen = !isMainHidden && this.attachedIds.has(id);
      if (isVisibleOnScreen) {
        this.lastActiveAt.set(id, now);
        continue;
      }

      // Never hibernate a tab that is actively playing audio (e.g. background music/video)
      try {
        if (!view.webContents.isDestroyed() && view.webContents.isCurrentlyAudible()) {
          this.lastActiveAt.set(id, now);
          continue;
        }
      } catch {
        // ignore
      }

      const lastActive = this.lastActiveAt.get(id) ?? 0;
      if (!immediate && now - lastActive < ViewManager.IDLE_HIBERNATE_MS) {
        continue;
      }

      // Save current URL for seamless restoration next time user clicks this tab
      try {
        if (!view.webContents.isDestroyed()) {
          const currentUrl = view.webContents.getURL();
          if (currentUrl && /^https?:\/\//i.test(currentUrl)) {
            this.hibernatedUrls.set(id, currentUrl);
          }
        }
      } catch {
        // ignore
      }

      if (this.attachedIds.has(id)) {
        try {
          this.mainWindow.contentView.removeChildView(view);
        } catch {
          // ignore
        }
        this.attachedIds.delete(id);
      }

      try {
        if (!view.webContents.isDestroyed()) {
          view.webContents.close();
        }
      } catch {
        // ignore
      }
      this.views.delete(id);
      this.lastActiveAt.delete(id);
      freed++;
    }

    return freed;
  }

  /**
   * One-click memory cleanup: hibernates all inactive/non-audible tabs and clears HTTP cache
   * (preserves cookies & login sessions!).
   */
  async purgeMemory(): Promise<{ freedTabs: number; activeTabs: number }> {
    const freedTabs = this.hibernateInactiveViews(true);
    try {
      const sharedSes = session.fromPath(getSharedSessionDir());
      await sharedSes.clearCache();
    } catch {
      // ignore
    }
    return {
      freedTabs,
      activeTabs: this.views.size,
    };
  }

  openExternal(itemId: string): void {
    const view = this.views.get(itemId);
    if (view) {
      shell.openExternal(view.webContents.getURL()).catch(() => {});
    }
  }

  destroyView(itemId: string): void {
    this.hibernatedUrls.delete(itemId);
    this.lastActiveAt.delete(itemId);
    const view = this.views.get(itemId);
    if (!view) return;
    if (this.attachedIds.has(itemId)) {
      try {
        this.mainWindow.contentView.removeChildView(view);
      } catch {
        // ignore
      }
      this.attachedIds.delete(itemId);
    }
    view.webContents.close();
    this.views.delete(itemId);
  }

  /**
   * Extract readable text and metadata from the currently focused WebContentsView
   * so the native desktop AI Agent can summarize videos, translate tweets, etc.
   */
  async extractActivePageContent(targetItemId?: string): Promise<{
    ok: boolean;
    itemId?: string;
    title?: string;
    url?: string;
    content?: string;
    error?: string;
  }> {
    const id = targetItemId || this.getFocusedItemId();
    if (!id) {
      return { ok: false, error: '当前处于主页，没有打开的网页视图。' };
    }
    const view = this.views.get(id);
    if (!view) {
      return { ok: false, error: '未找到对应的网页视图。' };
    }

    try {
      const result = await view.webContents.executeJavaScript(`
        (() => {
          const url = location.href;
          const title = document.title;
          const selection = window.getSelection ? String(window.getSelection()).trim() : '';

          // Special extraction for YouTube
          if (location.hostname.includes('youtube.com')) {
            const videoTitle = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1.title')?.textContent?.trim() || title;
            const channel = document.querySelector('#channel-name a, ytd-channel-name a')?.textContent?.trim() || '';
            const desc = document.querySelector('#description-inline-expander, #description')?.textContent?.trim()?.slice(0, 2500) || '';
            const captions = Array.from(document.querySelectorAll('.ytp-caption-segment')).map(el => el.textContent).join(' ');
            const comments = Array.from(document.querySelectorAll('#content-text')).slice(0, 8).map(el => el.textContent?.trim()).filter(Boolean).join('\\n- ');
            return {
              title: videoTitle,
              url,
              content: [
                selection ? '【用户选中的文本】\\n' + selection : '',
                channel ? '频道: ' + channel : '',
                desc ? '简介:\\n' + desc : '',
                captions ? '当前字幕:\\n' + captions : '',
                comments ? '热门评论:\\n- ' + comments : '',
                (!desc && !comments) ? (document.body.innerText || '').slice(0, 6000) : ''
              ].filter(Boolean).join('\\n\\n')
            };
          }

          // Special extraction for X / Twitter
          if (location.hostname === 'x.com' || location.hostname.includes('twitter.com')) {
            const tweets = Array.from(document.querySelectorAll('article[data-testid="tweet"]'))
              .slice(0, 12)
              .map(article => article.innerText.replace(/\\n{3,}/g, '\\n').trim());
            return {
              title,
              url,
              content: [
                selection ? '【用户选中的文本】\\n' + selection : '',
                tweets.length > 0 ? tweets.join('\\n\\n---\\n\\n') : (document.body.innerText || '').slice(0, 6000)
              ].filter(Boolean).join('\\n\\n')
            };
          }

          // General webpage extraction
          const mainEl = document.querySelector('main, article') || document.body;
          const text = (mainEl.innerText || '').replace(/\\n{3,}/g, '\\n\\n').trim().slice(0, 7000);
          return {
            title,
            url,
            content: selection ? ('【用户选中的文本】\\n' + selection + '\\n\\n【页面正文】\\n' + text) : text
          };
        })()
      `);

      return {
        ok: true,
        itemId: id,
        title: result.title,
        url: result.url,
        content: result.content,
      };
    } catch (err) {
      return {
        ok: false,
        error: `读取页面内容失败: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }
}
