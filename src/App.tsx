import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivePageInfo, AppSettings, HubItem } from './types';
import { WALLPAPER_PRESETS } from './presets';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { AddItemModal } from './components/AddItemModal';
import { AppStoreModal } from './components/AppStoreModal';
import { SettingsModal } from './components/SettingsModal';

const SIDEBAR_WIDTH = 68;
const TITLEBAR_HEIGHT = 44;

export default function App() {
  const [items, setItems] = useState<HubItem[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  const [showHome, setShowHome] = useState(true);
  const [primaryItemId, setPrimaryItemId] = useState<string | null>(null);
  const [secondaryItemId, setSecondaryItemId] = useState<string | null>(null);
  const [splitMode, setSplitMode] = useState(false);
  const [focusedPane, setFocusedPane] = useState<'primary' | 'secondary'>('primary');

  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const [navInfoMap, setNavInfoMap] = useState<Record<string, ActivePageInfo>>({});
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2800);
  }, []);

  useEffect(() => {
    window.omnihub.getStore().then((data) => {
      setItems(data.items);
      setSettings(data.settings);
    });
  }, []);

  useEffect(() => {
    const offNav = window.omnihub.onNavState((info) => {
      setNavInfoMap((prev) => ({ ...prev, [info.itemId]: info }));
    });
    const offFocus = window.omnihub.onPaneFocused((pane) => {
      setFocusedPane(pane);
    });
    return () => {
      offNav();
      offFocus();
    };
  }, []);

  const webItems = useMemo(() => items.filter((i) => i.kind === 'web'), [items]);

  useEffect(() => {
    if (splitMode && (!secondaryItemId || secondaryItemId === primaryItemId)) {
      const other = webItems.find((w) => w.id !== primaryItemId);
      if (other) setSecondaryItemId(other.id);
    }
  }, [splitMode, primaryItemId, secondaryItemId, webItems]);

  const sidebarPosition = settings?.sidebarPosition || 'left';

  useEffect(() => {
    window.omnihub.syncLayout({
      sidebarWidth: SIDEBAR_WIDTH,
      sidebarPosition,
      titlebarHeight: TITLEBAR_HEIGHT,
      aiPanelWidth: 0,
      overlayOpen: storeModalOpen || addModalOpen || settingsModalOpen,
      showHome,
      splitMode,
      primaryItemId,
      secondaryItemId,
      focusedPane,
      activeAppId: null,
    });
  }, [
    sidebarPosition,
    storeModalOpen,
    addModalOpen,
    settingsModalOpen,
    showHome,
    splitMode,
    primaryItemId,
    secondaryItemId,
    focusedPane,
  ]);

  const handleSelectItem = (item: HubItem) => {
    setShowHome(false);
    if (splitMode && focusedPane === 'secondary' && item.id !== primaryItemId) {
      setSecondaryItemId(item.id);
    } else {
      setPrimaryItemId(item.id);
      setFocusedPane('primary');
    }
  };

  const handleAddItem = async (item: HubItem) => {
    const updated = await window.omnihub.addItem(item);
    setItems(updated);
    showToast(`已添加 ${item.name}`);
  };

  const handleDeleteItem = async (id: string) => {
    const updated = await window.omnihub.deleteItem(id);
    setItems(updated);
    if (primaryItemId === id) {
      setPrimaryItemId(null);
      setShowHome(true);
    }
    if (secondaryItemId === id) {
      setSecondaryItemId(null);
      setSplitMode(false);
    }
  };

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    const updated = await window.omnihub.updateSettings(partial);
    setSettings(updated);
  };

  const focusedItemId =
    splitMode && focusedPane === 'secondary' && secondaryItemId
      ? secondaryItemId
      : primaryItemId;

  const activeItem = items.find((i) => i.id === primaryItemId) || null;
  const secondaryItem = items.find((i) => i.id === secondaryItemId) || null;
  const activePageInfo = focusedItemId ? navInfoMap[focusedItemId] || null : null;

  const handleTogglePiP = async () => {
    if (!focusedItemId) return;
    const res = await window.omnihub.toggleVideoPiP(focusedItemId);
    if (res.ok) {
      showToast(res.mode === 'pip' ? '已开启视频置顶画中画，可自由拖动到游戏画面上' : '已退出视频画中画');
    } else {
      // Fallback: pop out an always-on-top mini window if no HTML5 video is currently playing
      window.omnihub.popOutView(focusedItemId, true);
      showToast('未检测到正在播放的视频，已为你弹出置顶小窗');
    }
  };

  const handlePurgeMemory = async () => {
    const res = await window.omnihub.purgeMemory();
    if (res.freedTabs > 0) {
      showToast(`已休眠 ${res.freedTabs} 个后台标签并清理缓存`);
    } else {
      showToast('已清理缓存，当前无多余后台标签');
    }
  };

  const wallpaper = settings?.wallpaper;
  const presetBg =
    WALLPAPER_PRESETS.find((p) => p.id === wallpaper?.presetId)?.background ||
    WALLPAPER_PRESETS[0].background;
  const showBackdrop = showHome || storeModalOpen || addModalOpen || settingsModalOpen;

  return (
    <div className="relative w-screen h-screen overflow-hidden flex flex-col bg-zinc-950 text-zinc-100">
      {/* Custom Background Layer (only rendered on Home/Modals to save GPU while watching video & gaming) */}
      {showBackdrop && (
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          {wallpaper?.mode === 'image' && wallpaper.imagePath ? (
            <div
              className="w-full h-full bg-cover bg-center scale-105 transition-all duration-300"
              style={{
                backgroundImage: `url("${wallpaper.imagePath}")`,
                filter: `blur(${wallpaper.blur}px)`,
              }}
            />
          ) : (
            <div
              className="w-full h-full transition-all duration-300"
              style={{ background: presetBg }}
            />
          )}
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              backgroundColor: `rgba(9, 9, 11, ${(wallpaper?.dim ?? 40) / 100})`,
            }}
          />
        </div>
      )}

      {/* Top Frameless TitleBar */}
      <TitleBar
        showHome={showHome}
        activeItem={activeItem}
        secondaryItem={secondaryItem}
        webItems={webItems}
        pageInfo={activePageInfo}
        splitMode={splitMode}
        onNavigate={(action) => {
          if (focusedItemId) window.omnihub.navigateView(focusedItemId, action);
        }}
        onLoadUrl={(url) => {
          if (focusedItemId) window.omnihub.loadUrl(focusedItemId, url);
        }}
        onToggleSplit={() => {
          if (webItems.length < 2) {
            showToast('至少需要 2 个应用才能开启分屏');
            return;
          }
          setSplitMode((v) => !v);
        }}
        onSelectSecondary={(id) => setSecondaryItemId(id)}
        onTogglePiP={handleTogglePiP}
        onPopOutMini={() => {
          if (focusedItemId) {
            window.omnihub.popOutView(focusedItemId, true);
            showToast('已弹出置顶小窗（可自由拖动缩放）');
          }
        }}
        onOpenExternal={() => {
          if (focusedItemId) window.omnihub.openExternal(focusedItemId);
        }}
        onPurgeMemory={handlePurgeMemory}
      />

      {/* Main Content Area */}
      <div
        className={`relative z-10 flex-1 flex min-h-0 ${
          sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        <Sidebar
          items={items}
          position={sidebarPosition}
          showHome={showHome}
          primaryItemId={primaryItemId}
          secondaryItemId={secondaryItemId}
          splitMode={splitMode}
          onGoHome={() => setShowHome(true)}
          onSelectItem={handleSelectItem}
          onReorderItems={async (reordered) => {
            setItems(reordered);
            await window.omnihub.setItems(reordered);
          }}
          onDeleteItem={handleDeleteItem}
          onOpenStore={() => setStoreModalOpen(true)}
          onOpenAdd={() => setAddModalOpen(true)}
          onOpenSettings={() => setSettingsModalOpen(true)}
        />

        <main className="flex-1 flex min-w-0 relative">
          {showHome ? (
            <HomeView
              items={items}
              onSelectItem={handleSelectItem}
              onOpenStore={() => setStoreModalOpen(true)}
              onOpenAdd={() => setAddModalOpen(true)}
              onOpenSettings={() => setSettingsModalOpen(true)}
            />
          ) : (
            <div className="flex-1" />
          )}
        </main>
      </div>

      {/* Modals */}
      {storeModalOpen && (
        <AppStoreModal
          installedItems={items}
          onInstalled={(nextItems, item, installDir) => {
            setItems(nextItems);
            showToast(
              installDir
                ? `已安装 ${item.name} 到 ${installDir}`
                : `已安装 ${item.name}`
            );
          }}
          onUninstall={(id) => {
            handleDeleteItem(id);
            showToast('已卸载并清理应用子目录');
          }}
          onOpenItem={handleSelectItem}
          onClose={() => setStoreModalOpen(false)}
        />
      )}

      {addModalOpen && (
        <AddItemModal
          onClose={() => setAddModalOpen(false)}
          onAdd={handleAddItem}
        />
      )}

      {settingsModalOpen && settings && (
        <SettingsModal
          settings={settings}
          onSave={handleUpdateSettings}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-900/90 border border-white/15 text-xs text-zinc-100 shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}
