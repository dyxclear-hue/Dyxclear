import { BrowserWindow } from 'electron';
import { AppStore, HubItem } from './store';
import { ViewManager } from './viewManager';

export interface AgentChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentContextCallbacks {
  openItemInUi: (itemId: string, pane?: 'primary' | 'secondary') => void;
  setSplitModeInUi: (enabled: boolean) => void;
  launchLocalApp: (item: HubItem) => Promise<{ ok: boolean; error?: string }>;
}

interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: {
      name: string;
      arguments: string;
    };
  }>;
}

const AGENT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_current_page_content',
      description:
        '读取用户当前正在浏览的网页内容（包括标题、URL、选中文本，以及 YouTube 视频简介/评论或 X 推文正文）。当用户要求总结、翻译、解释、回复当前页面/视频/推文时调用此工具。',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_workspace_items',
      description: '列出 OmniHub 中用户配置的所有网页应用和本地程序，返回它们的 id、名称、类型和地址/路径。',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_workspace_item',
      description: '打开或切换到指定的网页应用，或者启动指定的本地程序。',
      parameters: {
        type: 'object',
        properties: {
          item_id: {
            type: 'string',
            description: '目标项目的 id（可先通过 list_workspace_items 获取）',
          },
          pane: {
            type: 'string',
            enum: ['primary', 'secondary'],
            description: '仅对网页应用有效：primary 为主屏/左屏，secondary 为分屏右屏',
          },
        },
        required: ['item_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_split_screen',
      description: '开启或关闭左右双屏分屏模式。',
      parameters: {
        type: 'object',
        properties: {
          enabled: {
            type: 'boolean',
            description: 'true 开启分屏，false 切回单屏',
          },
        },
        required: ['enabled'],
      },
    },
  },
];

export class DesktopAgent {
  private store: AppStore;
  private viewManager: ViewManager;
  private mainWindow: BrowserWindow;
  private callbacks: AgentContextCallbacks;

  constructor(
    store: AppStore,
    viewManager: ViewManager,
    mainWindow: BrowserWindow,
    callbacks: AgentContextCallbacks
  ) {
    this.store = store;
    this.viewManager = viewManager;
    this.mainWindow = mainWindow;
    this.callbacks = callbacks;
  }

  private emitStatus(status: { type: 'tool' | 'clear'; text?: string }) {
    if (!this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('agent:status', status);
    }
  }

  private async executeTool(name: string, rawArgs: string): Promise<string> {
    let args: Record<string, unknown> = {};
    try {
      args = rawArgs ? (JSON.parse(rawArgs) as Record<string, unknown>) : {};
    } catch {
      args = {};
    }

    if (name === 'get_current_page_content') {
      this.emitStatus({ type: 'tool', text: '正在读取当前页面内容...' });
      const res = await this.viewManager.extractActivePageContent();
      return JSON.stringify(res);
    }

    if (name === 'list_workspace_items') {
      this.emitStatus({ type: 'tool', text: '正在查看工作台项目列表...' });
      const items = this.store.getItems();
      return JSON.stringify(
        items.map((i) => ({ id: i.id, name: i.name, kind: i.kind, target: i.target }))
      );
    }

    if (name === 'open_workspace_item') {
      const itemId = String(args.item_id || '');
      const pane = args.pane === 'secondary' ? 'secondary' : 'primary';
      const item = this.store.getItems().find((i) => i.id === itemId);
      if (!item) {
        return JSON.stringify({ ok: false, error: `未找到 id 为 ${itemId} 的项目` });
      }
      if (item.kind === 'app') {
        this.emitStatus({ type: 'tool', text: `正在启动本地程序 ${item.name}...` });
        const result = await this.callbacks.launchLocalApp(item);
        return JSON.stringify(result);
      }
      this.emitStatus({ type: 'tool', text: `正在打开 ${item.name}...` });
      this.callbacks.openItemInUi(item.id, pane);
      return JSON.stringify({ ok: true, opened: item.name, pane });
    }

    if (name === 'set_split_screen') {
      const enabled = Boolean(args.enabled);
      this.emitStatus({
        type: 'tool',
        text: enabled ? '正在开启分屏模式...' : '正在切回单屏模式...',
      });
      this.callbacks.setSplitModeInUi(enabled);
      return JSON.stringify({ ok: true, splitMode: enabled });
    }

    return JSON.stringify({ ok: false, error: `未知工具: ${name}` });
  }

  async run(
    history: AgentChatMessage[],
    options?: {
      autoReadPage?: boolean;
      providerId?: string;
      model?: string;
    }
  ): Promise<{
    ok: boolean;
    reply?: string;
    reasoning?: string;
    toolsUsed?: string[];
    error?: string;
  }> {
    const aiConfig = this.store.getSettings().ai;
    const provider =
      aiConfig.providers?.find(
        (p) => p.id === (options?.providerId || aiConfig.activeProviderId)
      ) || null;

    const baseUrl = provider?.baseUrl || aiConfig.baseUrl;
    const apiKey = provider?.apiKey || aiConfig.apiKey;
    const model = options?.model || provider?.activeModel || aiConfig.model;
    const providerName = provider?.name || 'AI';

    if (!apiKey && !/localhost|127\.0\.0\.1/i.test(baseUrl)) {
      return {
        ok: false,
        error: `请先填入 ${providerName} 的 API Key（在上方或设置中直接粘贴保存即可使用）。`,
      };
    }

    const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const toolsUsed: string[] = [];
    const isReasonerModel = /reasoner|r1|o1|o3/i.test(model);

    const messages: OpenAIMessage[] = [
      { role: 'system', content: aiConfig.systemPrompt },
    ];

    if (options?.autoReadPage) {
      this.emitStatus({ type: 'tool', text: '正在提取当前页面上下文...' });
      const page = await this.viewManager.extractActivePageContent();
      if (page.ok && page.content) {
        toolsUsed.push('读取当前页面');
        messages.push({
          role: 'system',
          content: `以下是用户当前打开的网页上下文：\n标题：${page.title}\n网址：${page.url}\n内容：\n${page.content}`,
        });
      }
    }

    for (const msg of history) {
      messages.push({ role: msg.role, content: msg.content });
    }

    try {
      for (let round = 0; round < 4; round++) {
        const bodyPayload: Record<string, unknown> = {
          model,
          messages,
        };
        if (!isReasonerModel) {
          bodyPayload.tools = AGENT_TOOLS;
          bodyPayload.tool_choice = 'auto';
          bodyPayload.temperature = 0.5;
        }

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          },
          body: JSON.stringify(bodyPayload),
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          this.emitStatus({ type: 'clear' });
          return {
            ok: false,
            error: `${providerName} API 请求失败 (${response.status}): ${errText.slice(0, 280) || response.statusText}`,
          };
        }

        const data = (await response.json()) as {
          choices?: Array<{
            message?: {
              content?: string | null;
              reasoning_content?: string | null;
              tool_calls?: Array<{
                id: string;
                type: 'function';
                function: { name: string; arguments: string };
              }>;
            };
          }>;
        };

        const assistantMsg = data.choices?.[0]?.message;
        if (!assistantMsg) {
          this.emitStatus({ type: 'clear' });
          return { ok: false, error: '模型返回为空，请检查模型名称或 API Key。' };
        }

        if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
          messages.push({
            role: 'assistant',
            content: assistantMsg.content ?? null,
            tool_calls: assistantMsg.tool_calls,
          });

          for (const call of assistantMsg.tool_calls) {
            const labelMap: Record<string, string> = {
              get_current_page_content: '读取当前页面',
              list_workspace_items: '查看应用列表',
              open_workspace_item: '打开应用',
              set_split_screen: '切换分屏',
            };
            toolsUsed.push(labelMap[call.function.name] || call.function.name);
            const toolOutput = await this.executeTool(
              call.function.name,
              call.function.arguments
            );
            messages.push({
              role: 'tool',
              tool_call_id: call.id,
              content: toolOutput,
            });
          }
          continue;
        }

        this.emitStatus({ type: 'clear' });
        return {
          ok: true,
          reply: assistantMsg.content?.trim() || '（无回复内容）',
          reasoning: assistantMsg.reasoning_content?.trim() || undefined,
          toolsUsed: Array.from(new Set(toolsUsed)),
        };
      }

      this.emitStatus({ type: 'clear' });
      return { ok: false, error: 'Agent 工具调用轮次超过上限。' };
    } catch (err) {
      this.emitStatus({ type: 'clear' });
      return {
        ok: false,
        error: `网络或请求错误: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }
}
