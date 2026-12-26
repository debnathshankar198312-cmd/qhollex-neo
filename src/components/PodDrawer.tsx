import { useMemo, useState } from 'react';
import { ArrowUp, Bot, Check, RotateCcw, Trash2, X } from 'lucide-react';
import { DEFAULT_POD_CONFIG } from '../lib/defaults';
import { classifyPodInput } from '../lib/podRouter';
import type { PodConfig, PodTask, ViewMode } from '../types';

interface PodDrawerProps {
  open: boolean;
  onClose: () => void;
  tasks: PodTask[];
  config: PodConfig;
  onAddTask: (text: string, tag?: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onClearDone: () => void;
  onSaveConfig: (cfg: PodConfig) => void;
  onRoutePrompt: (text: string, mode: ViewMode, autoSend: boolean) => void;
  onQuickAction: (action: 'theme' | 'studio' | 'settings' | 'feedback') => void;
}

type PodTab = 'assistant' | 'tasks' | 'rules';

interface PodMessage {
  id: string;
  role: 'user' | 'pod';
  text: string;
}

export function PodDrawer({
  open,
  onClose,
  tasks,
  config,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onClearDone,
  onSaveConfig,
  onRoutePrompt,
  onQuickAction,
}: PodDrawerProps) {
  const [tab, setTab] = useState<PodTab>('assistant');
  const [input, setInput] = useState('');
  const [override, setOverride] = useState<'auto' | 'chat' | 'code' | 'task'>('auto');
  const [newTaskText, setNewTaskText] = useState('');
  const [draftConfig, setDraftConfig] = useState<PodConfig>(config);
  const [feed, setFeed] = useState<PodMessage[]>([
    {
      id: 'welcome',
      role: 'pod',
      text: 'Type a task, a command (status, toggle theme, open studio), or any prompt — I will sort it into Tasks, Chat, or Code automatically.',
    },
  ]);

  const classify = (text: string): 'ready' | 'pod' | 'task' | 'code' | 'chat' => {
    const clean = text.trim().toLowerCase();
    if (!clean) return 'ready';
    if (/^(hi|hello|hey|help|status|list tasks|show tasks|clear done|open studio|open settings|open feedback|toggle theme|dark mode|light mode)\b/.test(clean)) {
      return 'pod';
    }
    return classifyPodInput(text, config);
  };

  const detectedRoute = useMemo(
    () => (override === 'auto' ? classify(input) : override),
    [input, override, config]
  );

  if (!open) return null;

  const pendingCount = tasks.filter((t) => !t.done).length;

  const pushPod = (text: string) => {
    setFeed((prev) => [...prev, { id: `p_${Date.now()}_${Math.random()}`, role: 'pod', text }]);
  };

  const handleSend = () => {
    const text = input.trim();
    if (!text) return;
    setFeed((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text }]);
    setInput('');

    const route = override === 'auto' ? classify(text) : override;
    const lower = text.toLowerCase();

    if (route === 'pod') {
      if (lower.startsWith('open studio')) {
        onQuickAction('studio');
        pushPod('Opened Developer Studio.');
      } else if (lower.startsWith('open settings')) {
        onQuickAction('settings');
        pushPod('Opened Settings.');
      } else if (lower.startsWith('open feedback')) {
        onQuickAction('feedback');
        pushPod('Opened Feedback.');
      } else if (lower.startsWith('toggle theme') || lower.startsWith('dark mode') || lower.startsWith('light mode')) {
        onQuickAction('theme');
        pushPod('Switched theme.');
      } else if (lower.startsWith('list tasks') || lower.startsWith('show tasks')) {
        setTab('tasks');
        pushPod(`Showing ${pendingCount} pending task${pendingCount === 1 ? '' : 's'}.`);
      } else if (lower.startsWith('clear done')) {
        onClearDone();
        pushPod('Cleared completed tasks.');
      } else if (lower.startsWith('status')) {
        pushPod(`${pendingCount} pending task${pendingCount === 1 ? '' : 's'} · ${navigator.onLine ? 'Online' : 'Offline'}.`);
      } else if (lower.startsWith('help')) {
        pushPod('Commands: status, list tasks, clear done, toggle theme, open studio, open settings, task: <item>.');
      } else {
        pushPod('Ready whenever you are. Try "task: write unit tests" or "build a timer app".');
      }
      return;
    }

    if (route === 'task') {
      const cleaned = text.replace(/^(task:|todo:|add task:?|remind me to:?|remember to:?)/i, '').trim() || text;
      onAddTask(cleaned, 'routed');
      pushPod(`Added to Tasks: "${cleaned}"`);
      return;
    }

    const targetMode: ViewMode = route === 'code' ? 'code' : 'chat';
    onRoutePrompt(text, targetMode, config.autoSend);
    pushPod(`Routed to ${targetMode === 'code' ? 'Code' : 'Chat'}.`);
  };

  const openRules = () => {
    setDraftConfig(config);
    setTab('rules');
  };

  const routeLabel: Record<string, string> = {
    ready: 'Auto-detect ready',
    pod: 'Pod command',
    task: 'Route to Tasks',
    code: 'Route to Code',
    chat: 'Route to Chat',
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[348px] max-w-[calc(100vw-2rem)] max-h-[75vh] flex flex-col rounded-xl bg-white/95 dark:bg-[#0E0E1A]/95 backdrop-blur-md border border-[#DFDCEB] dark:border-[#2B2848] shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#DFDCEB] dark:border-[#1F1E36] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-[#8B5CF6]/15 text-[#7C3AED] dark:text-[#A78BFA] flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-display font-semibold text-[#171625] dark:text-[#F1F0F8] flex items-center gap-1.5">
              <span>Pod</span>
              {pendingCount > 0 && (
                <span className="font-mono text-[11px] font-normal text-[#6D6985] tabular-nums">
                  · {pendingCount} open
                </span>
              )}
            </div>
            <div className="text-[11px] text-[#6D6985]">
              Task manager &amp; prompt router
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-md text-[#6D6985] hover:bg-[#EAE8F5] dark:hover:bg-[#1D1B33] hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
          aria-label="Close Pod"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-3 pt-2 pb-2 flex items-center gap-1 border-b border-[#DFDCEB] dark:border-[#1F1E36] bg-[#F5F4FB] dark:bg-[#0B0B14] shrink-0">
        {(['assistant', 'tasks', 'rules'] as PodTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => (t === 'rules' ? openRules() : setTab(t))}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
              tab === t
                ? 'bg-[#8B5CF6] text-white'
                : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#E3E0F2] dark:hover:bg-[#1A192E]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Body */}
      {tab === 'assistant' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[190px] max-h-[290px]">
            {feed.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] px-3 py-2 rounded-lg text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#8B5CF6] text-white font-medium'
                      : 'bg-[#ECE9F6] dark:bg-[#19182E] text-[#1D1B2F] dark:text-[#DDD9F0]'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 border-t border-[#DFDCEB] dark:border-[#1F1E36] space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#6D6985]">
              <span className="truncate">{routeLabel[detectedRoute]}</span>
              <select
                value={override}
                onChange={(e) => setOverride(e.target.value as 'auto' | 'chat' | 'code' | 'task')}
                className="rounded bg-[#ECE9F6] dark:bg-[#19182E] border border-[#DFDCEB] dark:border-[#2B2848] px-1.5 py-0.5 text-[11px] text-[#3C3854] dark:text-[#C9C6E0] focus:outline-none focus:border-[#8B5CF6]"
                aria-label="Route override"
              >
                <option value="auto">Auto</option>
                <option value="chat">Chat</option>
                <option value="code">Code</option>
                <option value="task">Task</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSend();
                }}
                placeholder="Ask Pod or add a task..."
                className="flex-1 px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-xs text-[#171625] dark:text-[#F1F0F8] placeholder:text-[#7B7894] focus:outline-none focus:border-[#8B5CF6]"
              />
              <button
                type="button"
                onClick={handleSend}
                className="w-8 h-8 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                aria-label="Send to Pod"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-3 border-b border-[#DFDCEB] dark:border-[#1F1E36] flex items-center gap-1.5 shrink-0">
            <input
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newTaskText.trim()) {
                  onAddTask(newTaskText.trim(), 'manual');
                  setNewTaskText('');
                }
              }}
              placeholder="Add a task..."
              className="flex-1 px-3 py-1.5 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-xs focus:outline-none focus:border-[#8B5CF6]"
            />
            <button
              type="button"
              onClick={() => {
                if (!newTaskText.trim()) return;
                onAddTask(newTaskText.trim(), 'manual');
                setNewTaskText('');
              }}
              className="px-3 py-1.5 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium cursor-pointer"
            >
              Add
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5 min-h-[190px] max-h-[260px]">
            {tasks.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#6D6985]">
                No tasks yet. Add one above or prefix a prompt with{' '}
                <span className="font-mono text-[#7C3AED] dark:text-[#A78BFA]">task:</span>.
              </div>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-2.5 px-2.5 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className={`mt-0.5 w-4 h-4 rounded-[3px] flex items-center justify-center border shrink-0 transition-colors cursor-pointer ${
                      task.done
                        ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
                        : 'border-[#C4BFE0] dark:border-[#3E3966] hover:border-[#8B5CF6]'
                    }`}
                    aria-label={task.done ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {task.done && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className={task.done ? 'line-through text-[#6D6985]' : 'text-[#1D1B2F] dark:text-[#DDD9F0]'}>
                      {task.text}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    className="p-0.5 text-[#6D6985] hover:text-rose-500 transition-colors cursor-pointer shrink-0"
                    aria-label="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="px-3.5 py-2 border-t border-[#DFDCEB] dark:border-[#1F1E36] flex items-center justify-between text-[11px] text-[#6D6985] shrink-0 tabular-nums">
            <span>{pendingCount} pending · {tasks.length} total</span>
            <button
              type="button"
              onClick={onClearDone}
              className="hover:text-[#7C3AED] dark:hover:text-[#A78BFA] transition-colors cursor-pointer"
            >
              Clear completed
            </button>
          </div>
        </div>
      )}

      {tab === 'rules' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs min-h-[220px] max-h-[340px]">
          <div>
            <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
              Default destination
            </label>
            <select
              value={draftConfig.defaultRoute ?? 'chat'}
              onChange={(e) => setDraftConfig({ ...draftConfig, defaultRoute: e.target.value as ViewMode })}
              className="w-full px-2.5 py-1.5 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
            >
              <option value="chat">Chat mode</option>
              <option value="code">Code mode</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
              Code keywords
            </label>
            <textarea
              rows={3}
              value={draftConfig.codeKeywords ?? ''}
              onChange={(e) => setDraftConfig({ ...draftConfig, codeKeywords: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6] resize-none font-mono text-[11px]"
            />
          </div>

          <div>
            <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
              Task keywords
            </label>
            <textarea
              rows={2}
              value={draftConfig.taskKeywords ?? ''}
              onChange={(e) => setDraftConfig({ ...draftConfig, taskKeywords: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6] resize-none font-mono text-[11px]"
            />
          </div>

          <label className="flex items-center justify-between cursor-pointer pt-1">
            <span className="text-[#3C3854] dark:text-[#C9C6E0]">Auto-send routed prompts</span>
            <input
              type="checkbox"
              checked={Boolean(draftConfig.autoSend)}
              onChange={(e) => setDraftConfig({ ...draftConfig, autoSend: e.target.checked })}
              className="w-4 h-4 accent-[#8B5CF6] rounded"
            />
          </label>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onSaveConfig(draftConfig);
                setTab('assistant');
              }}
              className="flex-1 py-2 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium cursor-pointer"
            >
              Save rules
            </button>
            <button
              type="button"
              onClick={() => setDraftConfig({ ...DEFAULT_POD_CONFIG })}
              className="px-3 py-2 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] text-[#3C3854] dark:text-[#C9C6E0] inline-flex items-center gap-1 cursor-pointer"
              title="Reset rules"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
