import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Languages,
  Loader2,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { ChatMessage } from '../types';

interface AiAgentPanelProps {
  open: boolean;
  showHome: boolean;
  messages: ChatMessage[];
  busy: boolean;
  toolStatus: string | null;
  onSend: (text: string, autoReadPage?: boolean) => void;
  onClear: () => void;
  onClose: () => void;
  onOpenSettings: () => void;
}

export const AiAgentPanel: React.FC<AiAgentPanelProps> = ({
  open,
  showHome,
  messages,
  busy,
  toolStatus,
  onSend,
  onClear,
  onClose,
  onOpenSettings,
}) => {
  const [input, setInput] = useState('');
  const [autoReadPage, setAutoReadPage] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, toolStatus]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    onSend(trimmed, autoReadPage);
    setInput('');
  };

  return (
    <aside className="w-[360px] shrink-0 h-full flex flex-col border-l border-white/[0.08] bg-zinc-950/65 backdrop-blur-2xl z-20">
      {/* Header */}
      <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.06] shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-white" />
          <span className="text-sm font-medium text-white">AI Agent</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onOpenSettings}
            title="配置模型 / API"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClear}
            title="清空对话"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            title="收起"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="w-10 h-10 rounded-2xl bg-white/[0.07] border border-white/10 flex items-center justify-center mb-3">
              <Sparkles className="w-5 h-5 text-zinc-200" />
            </div>
            <div className="text-sm font-medium text-zinc-200 mb-1">
              桌面端智能 Agent
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed mb-5">
              我可以读取你当前正在看的 YouTube / X 页面内容，也可以直接帮你切换应用或开启分屏。
            </p>
            <div className="w-full space-y-2">
              <button
                onClick={() => onSend('总结一下当前页面的核心内容', true)}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-xs text-zinc-300 transition"
              >
                “总结一下当前页面的核心内容”
              </button>
              <button
                onClick={() => onSend('帮我打开 YouTube 并和 X 开启左右分屏')}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-xs text-zinc-300 transition"
              >
                “帮我打开 YouTube 并和 X 开启左右分屏”
              </button>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap mb-1.5">
                  {msg.toolsUsed.map((tool) => (
                    <span
                      key={tool}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[10px] text-zinc-400"
                    >
                      <Wrench className="w-2.5 h-2.5" />
                      {tool}
                    </span>
                  ))}
                </div>
              )}
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap select-text ${
                  msg.role === 'user'
                    ? 'bg-white text-zinc-950 font-medium'
                    : msg.error
                      ? 'bg-red-500/15 border border-red-500/30 text-red-200'
                      : 'bg-white/[0.07] border border-white/[0.08] text-zinc-100'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))
        )}

        {busy && (
          <div className="flex items-center gap-2 text-xs text-zinc-400 px-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
            <span>{toolStatus || '思考中...'}</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Actions */}
      {!showHome && (
        <div className="px-4 pb-2 flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            disabled={busy}
            onClick={() => onSend('请总结当前页面的核心要点', true)}
            className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[11px] text-zinc-300 transition disabled:opacity-40"
          >
            <FileText className="w-3 h-3" />
            <span>总结当前页</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSend('请把当前页面的主要内容翻译成自然流畅的中文', true)}
            className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[11px] text-zinc-300 transition disabled:opacity-40"
          >
            <Languages className="w-3 h-3" />
            <span>翻译当前页</span>
          </button>
        </div>
      )}

      {/* Input Box */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-white/[0.06]">
        <div className="rounded-2xl bg-white/[0.05] border border-white/10 focus-within:border-white/25 transition p-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="输入指令或提问（Enter 发送）..."
            className="w-full bg-transparent px-1.5 text-xs text-white placeholder-zinc-500 outline-none resize-none"
          />
          <div className="flex items-center justify-between pt-1 px-1">
            <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-zinc-400 hover:text-zinc-200">
              <input
                type="checkbox"
                checked={autoReadPage}
                onChange={(e) => setAutoReadPage(e.target.checked)}
                className="rounded border-white/20 bg-white/10"
              />
              <span>附带当前页内容</span>
            </label>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="p-1.5 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-35 transition"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
};
