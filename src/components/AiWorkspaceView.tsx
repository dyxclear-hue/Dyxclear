import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  KeyRound,
  Loader2,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { AiConfig, AiProviderPreset, ChatMessage, SavedConversation } from '../types';
import { AppIcon } from './AppIcon';

interface AiWorkspaceViewProps {
  aiConfig: AiConfig;
  conversations: SavedConversation[];
  toolStatus: string | null;
  onUpdateAiConfig: (nextAi: AiConfig) => Promise<void>;
  onSaveConversations: (next: SavedConversation[]) => Promise<void>;
}

export const AiWorkspaceView: React.FC<AiWorkspaceViewProps> = ({
  aiConfig,
  conversations,
  toolStatus,
  onUpdateAiConfig,
  onSaveConversations,
}) => {
  const providers = aiConfig.providers || [];
  const activeProvider =
    providers.find((p) => p.id === aiConfig.activeProviderId) || providers[0];

  const [activeConvId, setActiveConvId] = useState<string | null>(
    conversations[0]?.id || null
  );
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  const [editingKey, setEditingKey] = useState(false);
  const [keyDraft, setKeyDraft] = useState(activeProvider?.apiKey || '');
  const [baseUrlDraft, setBaseUrlDraft] = useState(activeProvider?.baseUrl || '');
  const [customModelDraft, setCustomModelDraft] = useState('');
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchHint, setFetchHint] = useState<string | null>(null);

  // Add custom provider mini-form
  const [addingProvider, setAddingProvider] = useState(false);
  const [newProvName, setNewProvName] = useState('');
  const [newProvUrl, setNewProvUrl] = useState('https://');
  const [newProvKey, setNewProvKey] = useState('');
  const [newProvModel, setNewProvModel] = useState('');

  const [expandedReasoning, setExpandedReasoning] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setKeyDraft(activeProvider?.apiKey || '');
    setBaseUrlDraft(activeProvider?.baseUrl || '');
    setFetchHint(null);
  }, [activeProvider?.id, activeProvider?.apiKey, activeProvider?.baseUrl]);

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;
  const messages: ChatMessage[] = activeConv?.messages || [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, busy]);

  const updateProvider = async (providerId: string, patch: Partial<AiProviderPreset>) => {
    const nextProviders = providers.map((p) =>
      p.id === providerId ? { ...p, ...patch } : p
    );
    const updatedActive =
      nextProviders.find((p) => p.id === providerId) || nextProviders[0];
    await onUpdateAiConfig({
      ...aiConfig,
      activeProviderId: updatedActive.id,
      baseUrl: updatedActive.baseUrl,
      apiKey: updatedActive.apiKey,
      model: updatedActive.activeModel,
      providers: nextProviders,
    });
  };

  const switchProvider = async (provider: AiProviderPreset) => {
    setEditingKey(false);
    setAddingProvider(false);
    await onUpdateAiConfig({
      ...aiConfig,
      activeProviderId: provider.id,
      baseUrl: provider.baseUrl,
      apiKey: provider.apiKey,
      model: provider.activeModel,
    });
  };

  // Switch provider + model directly from the bottom chat box dropdown!
  const handleInlineModelChange = async (value: string) => {
    const sepIndex = value.indexOf('::');
    if (sepIndex === -1) return;
    const provId = value.slice(0, sepIndex);
    const modelId = value.slice(sepIndex + 2);
    await updateProvider(provId, { activeModel: modelId });
  };

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProvider) return;
    const nextModels = [...activeProvider.models];
    const trimmedCustom = customModelDraft.trim();
    if (trimmedCustom && !nextModels.includes(trimmedCustom)) {
      nextModels.unshift(trimmedCustom);
    }
    await updateProvider(activeProvider.id, {
      apiKey: keyDraft.trim(),
      baseUrl: baseUrlDraft.trim() || activeProvider.baseUrl,
      models: nextModels,
      activeModel: trimmedCustom || activeProvider.activeModel,
    });
    setCustomModelDraft('');
    setEditingKey(false);
  };

  const handleFetchModels = async () => {
    if (!activeProvider) return;
    setFetchingModels(true);
    setFetchHint(null);
    const res = await window.omnihub.fetchProviderModels(
      baseUrlDraft.trim() || activeProvider.baseUrl,
      keyDraft.trim() || activeProvider.apiKey
    );
    setFetchingModels(false);
    if (res.ok && res.models && res.models.length > 0) {
      const merged = Array.from(new Set([...activeProvider.models, ...res.models]));
      await updateProvider(activeProvider.id, {
        apiKey: keyDraft.trim() || activeProvider.apiKey,
        baseUrl: baseUrlDraft.trim() || activeProvider.baseUrl,
        models: merged,
      });
      setFetchHint(`已拉取 ${res.models.length} 个模型`);
    } else {
      setFetchHint(res.error || '未能拉取模型列表，可直接手动输入模型名');
    }
  };

  const handleAddCustomProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newProvName.trim();
    const baseUrl = newProvUrl.trim();
    const model = newProvModel.trim();
    if (!name || !baseUrl || !model) return;

    const newProvider: AiProviderPreset = {
      id: `custom-${Date.now()}`,
      name,
      baseUrl,
      apiKey: newProvKey.trim(),
      models: [model],
      activeModel: model,
    };

    const nextProviders = [...providers, newProvider];
    await onUpdateAiConfig({
      ...aiConfig,
      activeProviderId: newProvider.id,
      baseUrl: newProvider.baseUrl,
      apiKey: newProvider.apiKey,
      model: newProvider.activeModel,
      providers: nextProviders,
    });

    setNewProvName('');
    setNewProvUrl('https://');
    setNewProvKey('');
    setNewProvModel('');
    setAddingProvider(false);
  };

  const handleNewChat = () => {
    setActiveConvId(null);
  };

  const handleDeleteConv = async (id: string) => {
    const next = conversations.filter((c) => c.id !== id);
    await onSaveConversations(next);
    if (activeConvId === id) {
      setActiveConvId(next[0]?.id || null);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy || !activeProvider) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };

    let convId = activeConvId;
    let nextConvs: SavedConversation[];

    if (!convId || !conversations.some((c) => c.id === convId)) {
      convId = `conv-${Date.now()}`;
      const newConv: SavedConversation = {
        id: convId,
        title: text.slice(0, 22),
        providerId: activeProvider.id,
        model: activeProvider.activeModel,
        updatedAt: Date.now(),
        messages: [userMsg],
      };
      nextConvs = [newConv, ...conversations];
      setActiveConvId(convId);
    } else {
      nextConvs = conversations.map((c) =>
        c.id === convId
          ? {
              ...c,
              providerId: activeProvider.id,
              model: activeProvider.activeModel,
              updatedAt: Date.now(),
              messages: [...c.messages, userMsg],
            }
          : c
      );
    }

    setInput('');
    await onSaveConversations(nextConvs);
    setBusy(true);

    const currentHistory = nextConvs
      .find((c) => c.id === convId)!
      .messages.map((m) => ({ role: m.role, content: m.content }));

    const res = await window.omnihub.chatWithAgent(currentHistory, {
      providerId: activeProvider.id,
      model: activeProvider.activeModel,
    });

    setBusy(false);

    const botMsg: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      content: res.ok ? res.reply || '' : res.error || '请求失败',
      reasoning: res.reasoning,
      toolsUsed: res.toolsUsed,
      error: !res.ok,
    };

    const finalConvs = nextConvs.map((c) =>
      c.id === convId
        ? {
            ...c,
            updatedAt: Date.now(),
            messages: [...c.messages, botMsg],
          }
        : c
    );
    await onSaveConversations(finalConvs);
  };

  const needsKey =
    activeProvider &&
    !activeProvider.apiKey &&
    !/localhost|127\.0\.0\.1/i.test(activeProvider.baseUrl);

  const inlineValue = activeProvider
    ? `${activeProvider.id}::${activeProvider.activeModel}`
    : '';

  return (
    <div className="flex-1 flex min-w-0 min-h-0 bg-zinc-950/35 backdrop-blur-xl">
      {/* Left Conversation History */}
      <div className="w-56 shrink-0 border-r border-white/[0.06] bg-zinc-950/35 flex flex-col p-3">
        <button
          onClick={handleNewChat}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white text-zinc-950 text-xs font-medium hover:bg-zinc-200 transition mb-3"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>新建对话</span>
        </button>

        <div className="flex-1 overflow-y-auto space-y-1">
          {conversations.length === 0 ? (
            <div className="text-[11px] text-zinc-500 text-center py-8">
              暂无历史对话
            </div>
          ) : (
            conversations.map((conv) => {
              const active = conv.id === activeConvId;
              return (
                <div
                  key={conv.id}
                  onClick={() => setActiveConvId(conv.id)}
                  className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer text-xs transition ${
                    active
                      ? 'bg-white/12 text-white font-medium'
                      : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200'
                  }`}
                >
                  <span className="truncate">{conv.title}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteConv(conv.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-zinc-400 hover:text-red-400 transition shrink-0"
                    title="删除对话"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Main Chat Stage */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Provider Bar */}
        <div className="px-5 py-3 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {providers.map((p) => {
              const active = p.id === activeProvider?.id;
              const configured = Boolean(p.apiKey) || /localhost|127\.0\.0\.1/i.test(p.baseUrl);
              return (
                <button
                  key={p.id}
                  onClick={() => switchProvider(p)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs transition border ${
                    active
                      ? 'bg-white/15 border-white/25 text-white font-medium'
                      : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <AppIcon
                    item={{ id: p.id, name: p.name, kind: 'web', target: p.baseUrl }}
                    size={15}
                  />
                  <span>{p.name}</span>
                  {configured && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="已配置 API" />
                  )}
                </button>
              );
            })}

            <button
              onClick={() => {
                setAddingProvider((v) => !v);
                setEditingKey(false);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs border border-dashed border-white/15 text-zinc-400 hover:text-white hover:border-white/35 transition"
              title="添加自定义 OpenAI 兼容 API（如 OpenRouter、硅基流动等）"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>自定义 API</span>
            </button>
          </div>

          {activeProvider && (
            <button
              onClick={() => {
                setEditingKey((v) => !v);
                setAddingProvider(false);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs transition border ${
                needsKey
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                  : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{needsKey ? `配置 ${activeProvider.name} Key` : '管理 API / 模型'}</span>
            </button>
          )}
        </div>

        {/* Add Custom Provider Form */}
        {addingProvider && (
          <form
            onSubmit={handleAddCustomProvider}
            className="px-5 py-3 border-b border-white/[0.06] bg-white/[0.03] flex flex-wrap items-center gap-2 shrink-0"
          >
            <input
              type="text"
              required
              value={newProvName}
              onChange={(e) => setNewProvName(e.target.value)}
              placeholder="名称（如 OpenRouter / 硅基流动）"
              className="w-40 px-3 py-1.5 rounded-xl bg-zinc-950/70 border border-white/12 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/35"
            />
            <input
              type="text"
              required
              value={newProvUrl}
              onChange={(e) => setNewProvUrl(e.target.value)}
              placeholder="Base URL (如 https://.../v1)"
              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-zinc-950/70 border border-white/12 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/35"
            />
            <input
              type="password"
              value={newProvKey}
              onChange={(e) => setNewProvKey(e.target.value)}
              placeholder="API Key"
              className="w-44 px-3 py-1.5 rounded-xl bg-zinc-950/70 border border-white/12 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/35"
            />
            <input
              type="text"
              required
              value={newProvModel}
              onChange={(e) => setNewProvModel(e.target.value)}
              placeholder="模型名 (如 deepseek-ai/DeepSeek-V3)"
              className="w-52 px-3 py-1.5 rounded-xl bg-zinc-950/70 border border-white/12 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/35"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-xl bg-white text-zinc-950 text-xs font-medium hover:bg-zinc-200 transition"
            >
              添加
            </button>
          </form>
        )}

        {/* Inline API Key & Model Manager Bar */}
        {!addingProvider && (editingKey || needsKey) && activeProvider && (
          <form
            onSubmit={handleSaveKey}
            className="px-5 py-3 border-b border-white/[0.06] bg-white/[0.03] flex flex-wrap items-center gap-2 shrink-0"
          >
            <input
              type="password"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder={`输入 ${activeProvider.name} API Key (sk-...)`}
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-zinc-950/70 border border-white/12 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/35"
            />
            <input
              type="text"
              value={baseUrlDraft}
              onChange={(e) => setBaseUrlDraft(e.target.value)}
              placeholder="Base URL"
              className="w-56 px-3 py-1.5 rounded-xl bg-zinc-950/70 border border-white/12 text-xs text-zinc-300 placeholder-zinc-500 outline-none focus:border-white/35"
            />
            <input
              type="text"
              value={customModelDraft}
              onChange={(e) => setCustomModelDraft(e.target.value)}
              placeholder="新增模型名（可选）"
              className="w-40 px-3 py-1.5 rounded-xl bg-zinc-950/70 border border-white/12 text-xs text-zinc-300 placeholder-zinc-500 outline-none focus:border-white/35"
            />
            <button
              type="button"
              onClick={handleFetchModels}
              disabled={fetchingModels}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-zinc-200 transition disabled:opacity-50"
              title="自动从 API 拉取可用模型列表"
            >
              <RefreshCw className={`w-3 h-3 ${fetchingModels ? 'animate-spin' : ''}`} />
              <span>拉取模型</span>
            </button>
            <button
              type="submit"
              className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-white text-zinc-950 text-xs font-medium hover:bg-zinc-200 transition"
            >
              <Check className="w-3.5 h-3.5" />
              <span>保存</span>
            </button>
            {fetchHint && (
              <span className="text-[11px] text-zinc-400 w-full">{fetchHint}</span>
            )}
          </form>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.length === 0 ? (
              <div className="py-16 flex flex-col items-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.07] border border-white/10 flex items-center justify-center mb-4">
                  {activeProvider ? (
                    <AppIcon
                      item={{
                        id: activeProvider.id,
                        name: activeProvider.name,
                        kind: 'web',
                        target: activeProvider.baseUrl,
                      }}
                      size={26}
                    />
                  ) : (
                    <Sparkles className="w-6 h-6 text-white" />
                  )}
                </div>
                <h3 className="text-base font-medium text-white mb-1.5">
                  {activeProvider?.name || 'AI'} · {activeProvider?.activeModel}
                </h3>
                <p className="text-xs text-zinc-400 max-w-md leading-relaxed">
                  填入 API Key 后，可以直接在下方输入框左下角随时切换任意厂商和模型（支持 DeepSeek V3/R1、OpenAI、Gemini、Claude 及自定义中转 API）。
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const showReason = expandedReasoning[msg.id] ?? true;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                      <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                        {msg.toolsUsed.map((t) => (
                          <span
                            key={t}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[10px] text-zinc-400"
                          >
                            <Wrench className="w-2.5 h-2.5" />
                            {t}
                          </span>
                        ))}
                      </div>
                    )}

                    {msg.reasoning && (
                      <div className="max-w-[85%] mb-2 rounded-xl bg-white/[0.04] border border-white/[0.08] overflow-hidden">
                        <button
                          onClick={() =>
                            setExpandedReasoning((prev) => ({
                              ...prev,
                              [msg.id]: !showReason,
                            }))
                          }
                          className="w-full px-3 py-1.5 flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-zinc-200 transition"
                        >
                          <Brain className="w-3 h-3" />
                          <span>深度思考过程</span>
                          {showReason ? (
                            <ChevronDown className="w-3 h-3 ml-auto" />
                          ) : (
                            <ChevronRight className="w-3 h-3 ml-auto" />
                          )}
                        </button>
                        {showReason && (
                          <div className="px-3 pb-2.5 text-xs text-zinc-400 whitespace-pre-wrap leading-relaxed border-t border-white/[0.05] pt-2 select-text">
                            {msg.reasoning}
                          </div>
                        )}
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap select-text ${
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
                );
              })
            )}

            {busy && (
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>{toolStatus || `${activeProvider?.activeModel || 'AI'} 正在思考...`}</span>
              </div>
            )}
            <div ref={endRef} />
          </div>
        </div>

        {/* Bottom Input with Direct Inline Model Switcher */}
        <form onSubmit={handleSend} className="px-6 pb-5 pt-2 shrink-0">
          <div className="max-w-3xl mx-auto rounded-2xl bg-zinc-950/70 border border-white/12 focus-within:border-white/30 transition shadow-xl p-2.5">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              placeholder="输入消息（Enter 发送，Shift+Enter 换行）..."
              className="w-full bg-transparent px-2 py-1 text-sm text-white placeholder-zinc-500 outline-none resize-none"
            />

            <div className="flex items-center justify-between pt-1.5 px-1 border-t border-white/[0.06] mt-1">
              {/* Inline Model Switcher right inside the chat box */}
              <div className="flex items-center gap-2">
                <select
                  value={inlineValue}
                  onChange={(e) => handleInlineModelChange(e.target.value)}
                  className="bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 rounded-xl px-2.5 py-1 text-xs text-zinc-200 outline-none focus:border-white/30 max-w-[260px] transition cursor-pointer"
                  title="随时切换模型"
                >
                  {providers.map((p) => {
                    const ready = Boolean(p.apiKey) || /localhost|127\.0\.0\.1/i.test(p.baseUrl);
                    return (
                      <optgroup
                        key={p.id}
                        label={`${ready ? '● ' : '○ '}${p.name}`}
                        className="bg-zinc-900 text-zinc-400"
                      >
                        {p.models.map((m) => (
                          <option
                            key={`${p.id}::${m}`}
                            value={`${p.id}::${m}`}
                            className="bg-zinc-900 text-zinc-100"
                          >
                            {p.name} / {m}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>

              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-zinc-950 text-xs font-medium hover:bg-zinc-200 disabled:opacity-35 transition shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>发送</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
