import React, { useState } from 'react';
import { Home, Plus, Settings, Store, Trash2 } from 'lucide-react';
import { HubItem } from '../types';
import { AppIcon } from './AppIcon';

interface SidebarProps {
  items: HubItem[];
  position: 'left' | 'right';
  showHome: boolean;
  primaryItemId: string | null;
  secondaryItemId: string | null;
  splitMode: boolean;
  onGoHome: () => void;
  onSelectItem: (item: HubItem) => void;
  onReorderItems: (reordered: HubItem[]) => void;
  onDeleteItem: (id: string) => void;
  onOpenStore: () => void;
  onOpenAdd: () => void;
  onOpenSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  items,
  position,
  showHome,
  primaryItemId,
  secondaryItemId,
  splitMode,
  onGoHome,
  onSelectItem,
  onReorderItems,
  onDeleteItem,
  onOpenStore,
  onOpenAdd,
  onOpenSettings,
}) => {
  const webItems = items.filter((i) => i.kind === 'web');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const handleDrop = (targetId: string) => {
    if (!draggingId || draggingId === targetId) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }

    const fromIndex = items.findIndex((i) => i.id === draggingId);
    const toIndex = items.findIndex((i) => i.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const next = [...items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onReorderItems(next);
    setDraggingId(null);
    setDragOverId(null);
  };

  const renderTile = (item: HubItem) => {
    const isPrimary = !showHome && primaryItemId === item.id;
    const isSecondary = !showHome && splitMode && secondaryItemId === item.id;
    const isActive = isPrimary || isSecondary;
    const isDragOver = dragOverId === item.id && draggingId !== item.id;

    return (
      <div
        key={item.id}
        draggable
        onDragStart={() => setDraggingId(item.id)}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverId(item.id);
        }}
        onDragLeave={() => setDragOverId((curr) => (curr === item.id ? null : curr))}
        onDrop={(e) => {
          e.preventDefault();
          handleDrop(item.id);
        }}
        onDragEnd={() => {
          setDraggingId(null);
          setDragOverId(null);
        }}
        className={`group relative flex items-center justify-center transition-transform ${
          isDragOver ? 'scale-110' : ''
        }`}
      >
        {isActive && (
          <span
            className={`absolute w-1 h-5 transition-all ${
              position === 'right'
                ? '-right-2.5 rounded-l-full'
                : '-left-2.5 rounded-r-full'
            }`}
            style={{ backgroundColor: item.color || '#ffffff' }}
          />
        )}
        <button
          onClick={() => onSelectItem(item)}
          title={`${item.name}（可上下拖动调整顺序）`}
          className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-150 border cursor-grab active:cursor-grabbing ${
            isActive
              ? 'bg-white/18 border-white/25 scale-100 shadow-lg'
              : isDragOver
                ? 'bg-white/20 border-white/40'
                : 'bg-white/[0.05] border-white/[0.06] hover:bg-white/[0.12] hover:scale-105'
          }`}
        >
          <AppIcon item={item} size={22} />
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onDeleteItem(item.id);
          }}
          title={`移除 ${item.name}`}
          className="opacity-0 group-hover:opacity-100 absolute -top-1 -right-1 w-4 h-4 rounded-full bg-zinc-900 border border-white/15 flex items-center justify-center text-zinc-400 hover:text-red-400 transition"
        >
          <Trash2 className="w-2.5 h-2.5" />
        </button>
      </div>
    );
  };

  return (
    <aside
      className={`w-[68px] shrink-0 flex flex-col items-center py-3 justify-between bg-zinc-950/40 backdrop-blur-xl z-20 ${
        position === 'right'
          ? 'border-l border-white/[0.06]'
          : 'border-r border-white/[0.06]'
      }`}
    >
      <div className="flex flex-col items-center gap-2.5 w-full overflow-y-auto px-2">
        <button
          onClick={onGoHome}
          title="主页"
          className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all border ${
            showHome
              ? 'bg-white text-zinc-950 border-white shadow-md'
              : 'bg-white/[0.05] border-white/[0.06] text-zinc-300 hover:bg-white/[0.12] hover:text-white'
          }`}
        >
          <Home className="w-4 h-4" />
        </button>

        <div className="w-6 h-px bg-white/10 my-0.5" />

        <div className="flex flex-col items-center gap-2.5">
          {webItems.map(renderTile)}
        </div>

        <button
          onClick={onOpenAdd}
          title="添加自定义网站"
          className="w-11 h-11 rounded-2xl flex items-center justify-center border border-dashed border-white/20 text-zinc-400 hover:text-white hover:border-white/40 hover:bg-white/[0.06] transition mt-1"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="pt-2 flex flex-col items-center gap-1.5">
        <button
          onClick={onOpenStore}
          title="应用中心"
          className="w-11 h-11 rounded-2xl flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition"
        >
          <Store className="w-4 h-4" />
        </button>
        <button
          onClick={onOpenSettings}
          title="设置（侧边栏位置 / 背景壁纸）"
          className="w-11 h-11 rounded-2xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};
