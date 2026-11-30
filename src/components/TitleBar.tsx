import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Columns2,
  ExternalLink,
  Minus,
  PictureInPicture2,
  Pin,
  RotateCw,
  Square,
  X,
  Zap,
} from 'lucide-react';
import { ActivePageInfo, HubItem } from '../types';

interface TitleBarProps {
  showHome: boolean;
  activeItem: HubItem | null;
  secondaryItem: HubItem | null;
  webItems: HubItem[];
  pageInfo: ActivePageInfo | null;
  splitMode: boolean;
  onNavigate: (action: 'back' | 'forward' | 'reload' | 'home') => void;
  onLoadUrl: (urlOrQuery: string) => void;
  onToggleSplit: () => void;
  onSelectSecondary: (id: string) => void;
  onTogglePiP: () => void;
  onPopOutMini: () => void;
  onOpenExternal: () => void;
  onPurgeMemory: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  showHome,
  activeItem,
  secondaryItem,
  webItems,
  pageInfo,
  splitMode,
  onNavigate,
  onLoadUrl,
  onToggleSplit,
  onSelectSecondary,
  onTogglePiP,
  onPopOutMini,
  onOpenExternal,
  onPurgeMemory,
}) => {
  const [address, setAddress] = useState('');
  const [editingAddress, setEditingAddress] = useState(false);

  useEffect(() => {
    if (!editingAddress) {
      setAddress(pageInfo?.url || activeItem?.target || '');
    }
  }, [pageInfo?.url, activeItem?.target, editingAddress]);

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = address.trim();
    if (!raw) return;
    const isUrl =
      /^https?:\/\//i.test(raw) || (/^[^\s]+\.[^\s]{2,}$/.test(raw) && !raw.includes(' '));
    const targetUrl = isUrl
      ? /^https?:\/\//i.test(raw)
        ? raw
        : `https://${raw}`
      : `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
    onLoadUrl(targetUrl);
    setEditingAddress(false);
  };

  return (
    <header className="titlebar-drag h-11 flex items-center justify-between px-3 border-b border-white/[0.06] bg-zinc-950/45 backdrop-blur-xl z-20 shrink-0">
      {/* Left: Brand & Page Navigation */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-2 pr-2">
          <div className="w-2.5 h-2.5 rounded-full bg-white/80 shadow-[0_0_10px_rgba(255,255,255,0.45)]" />
          <span className="text-xs font-medium tracking-wider text-zinc-300">
            DYXCLEAR
          </span>
        </div>

        {!showHome && activeItem && (
          <div className="titlebar-no-drag flex items-center gap-1 ml-1">
            <button
              onClick={() => onNavigate('back')}
              disabled={!pageInfo?.canGoBack}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-30 transition"
              title="后退"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onNavigate('forward')}
              disabled={!pageInfo?.canGoForward}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-30 transition"
              title="前进"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onNavigate('reload')}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
              title="刷新"
            >
              <RotateCw
                className={`w-3.5 h-3.5 ${pageInfo?.isLoading ? 'animate-spin text-white' : ''}`}
              />
            </button>

            <form onSubmit={handleAddressSubmit} className="ml-2">
              <input
                type="text"
                value={editingAddress ? address : pageInfo?.title || activeItem.name}
                onFocus={() => {
                  setAddress(pageInfo?.url || activeItem.target || '');
                  setEditingAddress(true);
                }}
                onBlur={() => setEditingAddress(false)}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="输入网址或 Google 搜索..."
                className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.1] focus:bg-zinc-900/90 border border-white/[0.08] focus:border-white/30 text-xs text-zinc-200 w-[260px] focus:w-[340px] outline-none transition-all truncate"
              />
            </form>

            {splitMode && (
              <div className="flex items-center gap-1.5 ml-1">
                <span className="text-[11px] text-zinc-500">右屏</span>
                <select
                  value={secondaryItem?.id || ''}
                  onChange={(e) => onSelectSecondary(e.target.value)}
                  className="bg-zinc-900/80 border border-white/10 rounded-lg px-2 py-1 text-xs text-zinc-200 outline-none focus:border-white/30"
                >
                  {webItems
                    .filter((w) => w.id !== activeItem.id)
                    .map((w) => (
                      <option key={w.id} value={w.id} className="bg-zinc-900 text-zinc-100">
                        {w.name}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Video PiP, Always-on-top Mini Window, Split, Window Controls */}
      <div className="titlebar-no-drag flex items-center gap-1">
        {!showHome && activeItem && (
          <>
            <button
              onClick={onTogglePiP}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs bg-white/[0.08] hover:bg-white text-zinc-100 hover:text-zinc-950 font-medium transition"
              title="将正在播放的 YouTube / B站视频弹出为纯视频置顶悬浮画中画（边玩游戏边看）"
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
              <span>视频画中画</span>
            </button>

            <button
              onClick={onPopOutMini}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white hover:bg-white/10 transition"
              title="将当前页面弹出为独立置顶小窗（可自由拖动缩放，悬浮在游戏上层）"
            >
              <Pin className="w-3.5 h-3.5" />
              <span>置顶小窗</span>
            </button>

            <button
              onClick={onToggleSplit}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition ${
                splitMode
                  ? 'bg-white text-zinc-950 font-medium'
                  : 'text-zinc-300 hover:text-white hover:bg-white/10'
              }`}
              title="左右分屏"
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>分屏</span>
            </button>

            <button
              onClick={onOpenExternal}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
              title="在系统默认浏览器中打开"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        <button
          onClick={onPurgeMemory}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-emerald-300 hover:bg-white/10 transition"
          title="清理后台内存（休眠闲置网页并清理缓存，不影响登录状态）"
        >
          <Zap className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-white/10 mx-2" />

        <button
          onClick={() => window.omnihub.windowControl('minimize')}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          title="最小化"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => window.omnihub.windowControl('maximize')}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          title="最大化 / 还原"
        >
          <Square className="w-3 h-3" />
        </button>
        <button
          onClick={() => window.omnihub.windowControl('close')}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-red-500/80 transition"
          title="缩小到右下角托盘"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
