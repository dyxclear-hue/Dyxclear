import React, { useEffect, useState } from 'react';
import { Image, Plus, Store } from 'lucide-react';
import { HubItem } from '../types';
import { AppIcon } from './AppIcon';

interface HomeViewProps {
  items: HubItem[];
  onSelectItem: (item: HubItem) => void;
  onOpenStore: () => void;
  onOpenAdd: () => void;
  onOpenSettings: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  items,
  onSelectItem,
  onOpenStore,
  onOpenAdd,
  onOpenSettings,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000 * 15);
    return () => clearInterval(timer);
  }, []);

  const timeStr = now.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const dateStr = now.toLocaleDateString('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });

  const webItems = items.filter((i) => i.kind === 'web');

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-8 py-10 overflow-y-auto">
      <div className="w-full max-w-2xl flex flex-col items-center">
        {/* Minimal Clock */}
        <div className="text-center mb-10">
          <div className="text-6xl font-light tracking-tight text-white/95 drop-shadow-sm">
            {timeStr}
          </div>
          <div className="text-sm text-zinc-300/80 mt-1.5 tracking-wide">{dateStr}</div>
        </div>

        {/* Pinned Web Apps Grid */}
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-3">
          {webItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelectItem(item)}
              className="group flex flex-col items-start p-4 rounded-2xl bg-zinc-950/45 hover:bg-zinc-900/65 border border-white/[0.08] hover:border-white/20 backdrop-blur-xl transition-all text-left"
            >
              <div className="w-10 h-10 rounded-xl bg-white/[0.07] flex items-center justify-center mb-3 group-hover:scale-105 transition">
                <AppIcon item={item} size={22} />
              </div>
              <div className="text-sm font-medium text-zinc-100 truncate w-full">
                {item.name}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5 truncate w-full">
                {item.target.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}
              </div>
            </button>
          ))}

          <button
            onClick={onOpenStore}
            className="flex flex-col items-center justify-center p-4 rounded-2xl border border-white/12 hover:border-white/30 bg-white/[0.05] hover:bg-white/[0.1] backdrop-blur-md transition text-zinc-200 hover:text-white min-h-[112px]"
          >
            <Store className="w-5 h-5 mb-1.5" />
            <span className="text-xs font-medium">应用中心</span>
            <span className="text-[10px] text-zinc-400 mt-0.5">一键安装</span>
          </button>

          <button
            onClick={onOpenAdd}
            className="flex flex-col items-center justify-center p-4 rounded-2xl border border-dashed border-white/15 hover:border-white/35 bg-white/[0.02] hover:bg-white/[0.06] backdrop-blur-md transition text-zinc-400 hover:text-white min-h-[112px]"
          >
            <Plus className="w-5 h-5 mb-1.5" />
            <span className="text-xs">添加网址</span>
          </button>
        </div>

        <button
          onClick={onOpenSettings}
          className="mt-8 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs text-zinc-300/80 hover:text-white bg-zinc-950/40 hover:bg-zinc-900/60 border border-white/[0.08] backdrop-blur-md transition"
        >
          <Image className="w-3.5 h-3.5" />
          <span>更换自定义背景</span>
        </button>
      </div>
    </div>
  );
};
