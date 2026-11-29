import React, { useState } from 'react';
import { Globe, X } from 'lucide-react';
import { HubItem } from '../types';
import { ACCENT_COLORS } from '../presets';

interface AddItemModalProps {
  onClose: () => void;
  onAdd: (item: HubItem) => void;
}

export const AddItemModal: React.FC<AddItemModalProps> = ({ onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [color, setColor] = useState(ACCENT_COLORS[0]);
  const [isolatedSession, setIsolatedSession] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    let cleanTarget = target.trim();
    if (!cleanName || !cleanTarget) return;

    if (!/^https?:\/\//i.test(cleanTarget)) {
      cleanTarget = `https://${cleanTarget}`;
    }

    onAdd({
      id: `web-${Date.now()}`,
      name: cleanName,
      kind: 'web',
      target: cleanTarget,
      icon: cleanName.slice(0, 2).toUpperCase(),
      color,
      isolatedSession,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
      <div className="w-full max-w-md rounded-2xl bg-zinc-950/92 border border-white/12 shadow-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2 text-base font-medium text-white">
            <Globe className="w-4 h-4 text-zinc-300" />
            <span>添加自定义网站</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">名称</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：YouTube、X、斗鱼、虎牙、Reddit"
              className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder-zinc-500 outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">网址 (URL)</label>
            <input
              type="text"
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="https://www.youtube.com"
              className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder-zinc-500 outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">
              高亮主题色（图标自动匹配网站真实图标）
            </label>
            <div className="flex items-center gap-2 flex-wrap pt-1">
              {ACCENT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-5 h-5 rounded-full transition ${
                    color === c
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-950 scale-110'
                      : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isolatedSession}
              onChange={(e) => setIsolatedSession(e.target.checked)}
              className="rounded border-white/20 bg-white/10"
            />
            <span className="text-xs text-zinc-300">
              独立账号隔离（同一平台多开不同账号时勾选）
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs text-zinc-300 hover:bg-white/10 transition"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-white text-zinc-950 text-xs font-medium hover:bg-zinc-200 transition"
            >
              添加
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
