import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  Folder,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { HubItem, StoreCatalogApp } from '../types';
import { AppIcon } from './AppIcon';

interface AppStoreModalProps {
  installedItems: HubItem[];
  onInstalled: (items: HubItem[], item: HubItem, installDir?: string) => void;
  onUninstall: (id: string) => void;
  onOpenItem: (item: HubItem) => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: 'all' | StoreCatalogApp['category']; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'media', label: '影音' },
  { id: 'social', label: '社交' },
  { id: 'productivity', label: '效率开发' },
];

export const AppStoreModal: React.FC<AppStoreModalProps> = ({
  installedItems,
  onInstalled,
  onUninstall,
  onOpenItem,
  onClose,
}) => {
  const [catalog, setCatalog] = useState<StoreCatalogApp[]>([]);
  const [appsRootDir, setAppsRootDir] = useState('');
  const [category, setCategory] = useState<'all' | StoreCatalogApp['category']>('all');
  const [query, setQuery] = useState('');
  const [installingId, setInstallingId] = useState<string | null>(null);

  useEffect(() => {
    window.omnihub.getAppStoreCatalog().then((res) => {
      setCatalog(res.catalog);
      setAppsRootDir(res.appsRootDir);
    });
  }, []);

  const installedMap = useMemo(() => {
    const map = new Map<string, HubItem>();
    for (const item of installedItems) {
      map.set(item.id, item);
    }
    return map;
  }, [installedItems]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((app) => {
      if (category !== 'all' && app.category !== category) return false;
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q)
      );
    });
  }, [catalog, category, query]);

  const handleInstall = async (entry: StoreCatalogApp) => {
    setInstallingId(entry.id);
    const res = await window.omnihub.installCatalogApp(entry.id);
    setInstallingId(null);
    if (res.ok && res.items && res.item) {
      onInstalled(res.items, res.item, res.installDir);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-zinc-950/92 border border-white/12 shadow-2xl overflow-hidden flex flex-col max-h-[84vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-medium text-white">应用中心</h2>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 mt-0.5">
              <Folder className="w-3 h-3" />
              <span className="truncate max-w-[440px]">
                安装位置：{appsRootDir || 'apps/'}（全部在 OmniHub 内部独立运行）
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-6 py-3 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs transition ${
                  category === cat.id
                    ? 'bg-white text-zinc-950 font-medium'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.07]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 w-52">
            <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索 DeepSeek、YT..."
              className="flex-1 bg-transparent text-xs text-white placeholder-zinc-500 outline-none"
            />
          </div>
        </div>

        {/* Grid */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((entry) => {
            const installed = installedMap.get(entry.id);
            const busy = installingId === entry.id;

            return (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.07] hover:border-white/15 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white/[0.07] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden">
                    <AppIcon
                      item={{
                        id: entry.id,
                        name: entry.name,
                        kind: 'web',
                        target: entry.url,
                        iconUrl: installed?.iconUrl,
                        color: entry.color,
                      }}
                      size={22}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-white truncate">
                        {entry.name}
                      </span>
                      {installed && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                      {entry.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {installed ? (
                    <>
                      <button
                        onClick={() => {
                          onOpenItem(installed);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white text-zinc-950 text-xs font-medium hover:bg-zinc-200 transition"
                      >
                        打开
                      </button>
                      <button
                        onClick={() => onUninstall(entry.id)}
                        title="卸载并清理子目录数据"
                        className="p-1.5 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-white/10 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      disabled={busy}
                      onClick={() => handleInstall(entry)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.1] hover:bg-white text-zinc-100 hover:text-zinc-950 text-xs font-medium transition disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{busy ? '安装中' : '安装'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
