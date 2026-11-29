import React, { useState } from 'react';
import { Image as ImageIcon, Upload, X } from 'lucide-react';
import { AppSettings } from '../types';
import { WALLPAPER_PRESETS } from '../presets';

interface SettingsModalProps {
  settings: AppSettings;
  onSave: (partial: Partial<AppSettings>) => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onSave,
  onClose,
}) => {
  const [wallpaper, setWallpaper] = useState(settings.wallpaper);
  const [sidebarPosition, setSidebarPosition] = useState<'left' | 'right'>(
    settings.sidebarPosition || 'left'
  );

  const handleSidebarPos = async (pos: 'left' | 'right') => {
    setSidebarPosition(pos);
    await onSave({ sidebarPosition: pos });
  };

  const handlePickWallpaper = async () => {
    const res = await window.omnihub.pickWallpaper();
    if (res.ok && res.path) {
      const next = { ...wallpaper, mode: 'image' as const, imagePath: res.path };
      setWallpaper(next);
      await onSave({ wallpaper: next });
    }
  };

  const handlePresetSelect = async (presetId: string) => {
    const next = { ...wallpaper, mode: 'preset' as const, presetId };
    setWallpaper(next);
    await onSave({ wallpaper: next });
  };

  const handleWallpaperSlider = async (key: 'blur' | 'dim', value: number) => {
    const next = { ...wallpaper, [key]: value };
    setWallpaper(next);
    await onSave({ wallpaper: next });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
      <div className="w-full max-w-lg rounded-2xl bg-zinc-950/92 border border-white/12 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2 text-sm font-medium text-white">
            <ImageIcon className="w-4 h-4" />
            <span>背景与外观</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <div className="text-xs text-zinc-400 mb-2.5">侧边栏位置（图标也支持直接上下拖动排序）</div>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/[0.05]">
              <button
                type="button"
                onClick={() => handleSidebarPos('left')}
                className={`py-2 rounded-lg text-xs font-medium transition ${
                  sidebarPosition === 'left'
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                靠左显示
              </button>
              <button
                type="button"
                onClick={() => handleSidebarPos('right')}
                className={`py-2 rounded-lg text-xs font-medium transition ${
                  sidebarPosition === 'right'
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                靠右显示
              </button>
            </div>
          </div>

          <div>
            <div className="text-xs text-zinc-400 mb-2.5">自定义本地背景图片</div>
            <button
              type="button"
              onClick={handlePickWallpaper}
              className="w-full py-3.5 px-4 rounded-xl border border-dashed border-white/20 hover:border-white/40 bg-white/[0.03] hover:bg-white/[0.07] flex items-center justify-center gap-2 text-xs text-zinc-200 transition"
            >
              <Upload className="w-4 h-4" />
              <span>从电脑选择壁纸图片（支持 PNG / JPG / WebP / GIF）</span>
            </button>
          </div>

          <div>
            <div className="text-xs text-zinc-400 mb-2.5">简约预设背景</div>
            <div className="grid grid-cols-5 gap-2.5">
              {WALLPAPER_PRESETS.map((preset) => {
                const active =
                  wallpaper.mode === 'preset' && wallpaper.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetSelect(preset.id)}
                    className="group flex flex-col items-center gap-1.5"
                  >
                    <div
                      className={`w-full h-12 rounded-xl border transition ${
                        active
                          ? 'border-white ring-2 ring-white/40 scale-105'
                          : 'border-white/12 group-hover:border-white/30'
                      }`}
                      style={{ background: preset.background }}
                    />
                    <span className="text-[11px] text-zinc-400">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 pt-1">
            <div>
              <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
                <span>背景模糊度</span>
                <span className="text-zinc-200">{wallpaper.blur}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                value={wallpaper.blur}
                onChange={(e) => handleWallpaperSlider('blur', Number(e.target.value))}
                className="w-full accent-white"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-zinc-400 mb-1.5">
                <span>遮罩暗度（让文字更清晰）</span>
                <span className="text-zinc-200">{wallpaper.dim}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={85}
                value={wallpaper.dim}
                onChange={(e) => handleWallpaperSlider('dim', Number(e.target.value))}
                className="w-full accent-white"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
