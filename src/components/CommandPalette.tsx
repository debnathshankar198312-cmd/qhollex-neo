import { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Code2,
  Download,
  FileCode2,
  MessageSquare,
  Moon,
  PanelRight,
  Play,
  Search,
  Settings,
  Sparkles,
  SquarePen,
  Wrench,
} from 'lucide-react';
import type { ChatThread, ViewMode } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  chats: ChatThread[];
  files: string[];
  onSelectChat: (id: string, mode: ViewMode) => void;
  onSelectFile: (path: string) => void;
  onNewChat: () => void;
  onSwitchMode: (mode: ViewMode) => void;
  onToggleTheme: () => void;
  onToggleFestive: () => void;
  onTogglePreview: () => void;
  onRunChecks: () => void;
  onExportMarkdown: () => void;
  onOpenMuse: () => void;
  onOpenStudio: () => void;
  onOpenPod: () => void;
  onOpenSettings: () => void;
}

interface PaletteItem {
  id: string;
  label: string;
  meta: string;
  icon:
    | 'chat'
    | 'code'
    | 'file'
    | 'new'
    | 'theme'
    | 'studio'
    | 'pod'
    | 'settings'
    | 'sparkles'
    | 'preview'
    | 'check'
    | 'export';
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  chats,
  files,
  onSelectChat,
  onSelectFile,
  onNewChat,
  onSwitchMode,
  onToggleTheme,
  onToggleFestive,
  onTogglePreview,
  onRunChecks,
  onExportMarkdown,
  onOpenMuse,
  onOpenStudio,
  onOpenPod,
  onOpenSettings,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelected(0);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      { id: 'act-new', label: 'New conversation', meta: 'Action', icon: 'new', run: onNewChat },
      { id: 'act-chat', label: 'Switch to Chat mode', meta: 'Mode', icon: 'chat', run: () => onSwitchMode('chat') },
      { id: 'act-code', label: 'Switch to Code mode', meta: 'Mode', icon: 'code', run: () => onSwitchMode('code') },
      { id: 'act-preview', label: 'Toggle Preview / Code pane', meta: 'View', icon: 'preview', run: onTogglePreview },
      { id: 'act-check', label: 'Run workspace check', meta: 'Workspace', icon: 'check', run: onRunChecks },
      { id: 'act-muse', label: 'Open Muse Agent', meta: 'Agent', icon: 'sparkles', run: onOpenMuse },
      { id: 'act-studio', label: 'Open Developer Studio', meta: 'Tool', icon: 'studio', run: onOpenStudio },
      { id: 'act-pod', label: 'Toggle Pod assistant', meta: 'Tool', icon: 'pod', run: onOpenPod },
      { id: 'act-export', label: 'Export conversation (.md)', meta: 'Export', icon: 'export', run: onExportMarkdown },
      { id: 'act-festive', label: 'Toggle festive mode', meta: 'Appearance', icon: 'sparkles', run: onToggleFestive },
      { id: 'act-theme', label: 'Toggle light / dark theme', meta: 'Appearance', icon: 'theme', run: onToggleTheme },
      { id: 'act-settings', label: 'Open Settings & API Keys', meta: 'Preferences', icon: 'settings', run: onOpenSettings },
    ];
    const fileItems: PaletteItem[] = files.map((f) => ({
      id: `file-${f}`,
      label: f,
      meta: 'File',
      icon: 'file',
      run: () => onSelectFile(f),
    }));
    const chatItems: PaletteItem[] = chats.slice(0, 12).map((c) => ({
      id: `chat-${c.id}`,
      label: c.title,
      meta: c.mode === 'code' ? 'Code session' : 'Chat',
      icon: c.mode === 'code' ? 'code' : 'chat',
      run: () => onSelectChat(c.id, c.mode),
    }));
    const all = [...actions, ...fileItems, ...chatItems];
    const q = query.trim().toLowerCase();
    return q ? all.filter((i) => i.label.toLowerCase().includes(q) || i.meta.toLowerCase().includes(q)) : all;
  }, [
    query,
    files,
    chats,
    onNewChat,
    onSwitchMode,
    onTogglePreview,
    onRunChecks,
    onOpenMuse,
    onOpenStudio,
    onOpenPod,
    onExportMarkdown,
    onToggleFestive,
    onToggleTheme,
    onOpenSettings,
    onSelectFile,
    onSelectChat,
  ]);

  if (!open) return null;

  const renderIcon = (kind: PaletteItem['icon']) => {
    switch (kind) {
      case 'new': return <SquarePen className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />;
      case 'code': return <Code2 className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />;
      case 'file': return <FileCode2 className="w-4 h-4 text-[#6D6985] dark:text-[#9D9AB5]" />;
      case 'studio': return <Wrench className="w-4 h-4 text-[#6D6985] dark:text-[#9D9AB5]" />;
      case 'pod': return <Bot className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />;
      case 'theme': return <Moon className="w-4 h-4 text-[#6D6985] dark:text-[#9D9AB5]" />;
      case 'sparkles': return <Sparkles className="w-4 h-4 text-amber-500 dark:text-[#FBBF24]" />;
      case 'preview': return <PanelRight className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />;
      case 'check': return <Play className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'export': return <Download className="w-4 h-4 text-[#6D6985] dark:text-[#9D9AB5]" />;
      case 'settings': return <Settings className="w-4 h-4 text-[#6D6985] dark:text-[#9D9AB5]" />;
      default: return <MessageSquare className="w-4 h-4 text-[#6D6985] dark:text-[#9D9AB5]" />;
    }
  };

  const execute = (item: PaletteItem) => {
    onClose();
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060F]/70 backdrop-blur-sm flex items-start justify-center pt-[14vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white dark:bg-[#0E0E1A]/95 border border-[#DFDCEB] dark:border-[#2B2848] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#DFDCEB] dark:border-[#1F1E36] flex items-center gap-2.5">
          <Search className="w-4 h-4 text-[#6D6985] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelected((s) => Math.min(items.length - 1, s + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelected((s) => Math.max(0, s - 1));
              } else if (e.key === 'Enter' && items[selected]) {
                e.preventDefault();
                execute(items[selected]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="Jump to chats, files, or actions..."
            className="w-full bg-transparent text-sm text-[#171625] dark:text-[#F1F0F8] placeholder:text-[#7B7894] focus:outline-none"
          />
          <kbd className="text-[11px] font-mono text-[#6D6985] shrink-0">ESC</kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6D6985]">No matching results.</div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setSelected(idx)}
                onClick={() => execute(item)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-md text-left text-xs transition-colors cursor-pointer ${
                  idx === selected
                    ? 'bg-[#8B5CF6]/18 text-[#171625] dark:text-[#F1F0F8]'
                    : 'text-[#3C3854] dark:text-[#C9C6E0] hover:bg-[#EAE8F5] dark:hover:bg-[#19182E]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {renderIcon(item.icon)}
                  <span className="truncate font-medium">{item.label}</span>
                </span>
                <span className="text-[11px] text-[#6D6985] shrink-0">{item.meta}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
