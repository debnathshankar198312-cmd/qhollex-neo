import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  Copy,
  Download,
  FileJson,
  FileText,
  PanelLeft,
  PanelRight,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { ViewMode } from '../types';

interface TopBarProps {
  viewMode: ViewMode;
  chatTitle: string;
  podOpen: boolean;
  showCodePane: boolean;
  festiveMode: boolean;
  onToggleSidebar: () => void;
  onSwitchMode: (mode: ViewMode) => void;
  onOpenPalette: () => void;
  onTogglePod: () => void;
  onOpenStudio: () => void;
  onOpenSecurity: () => void;
  onToggleFestive: () => void;
  onToggleCodePane: () => void;
  onExportConversation: () => void;
  onExportWorkspaceJson: () => void;
  onCopyTranscript: () => void;
}

export function TopBar({
  viewMode,
  chatTitle,
  podOpen,
  showCodePane,
  festiveMode,
  onToggleSidebar,
  onSwitchMode,
  onOpenPalette,
  onTogglePod,
  onOpenStudio,
  onOpenSecurity,
  onToggleFestive,
  onToggleCodePane,
  onExportConversation,
  onExportWorkspaceJson,
  onCopyTranscript,
}: TopBarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [exportOpen]);

  return (
    <header className="h-11 px-3 sm:px-3.5 border-b border-[#DFDCEB]/70 dark:border-[#1F1E36]/75 bg-white/75 dark:bg-[#0B0C16]/78 backdrop-blur-xl flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="p-1.5 rounded-md text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#19182E] transition-colors cursor-pointer shrink-0"
          aria-label="Toggle sidebar"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <div className="inline-flex items-center p-0.5 rounded-md bg-[#ECE9F6] dark:bg-[#161527] border border-[#DFDCEB] dark:border-[#2B2848] shrink-0">
          <button
            type="button"
            onClick={() => onSwitchMode('code')}
            className={`px-2.5 py-1 rounded-[4px] text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'code'
                ? 'bg-[#8B5CF6] text-white shadow-xs'
                : 'text-[#55526B] dark:text-[#9D9AB5] hover:text-[#171625] dark:hover:text-[#F1F0F8]'
            }`}
          >
            Code
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('chat')}
            className={`px-2.5 py-1 rounded-[4px] text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'chat'
                ? 'bg-[#8B5CF6] text-white shadow-xs'
                : 'text-[#55526B] dark:text-[#9D9AB5] hover:text-[#171625] dark:hover:text-[#F1F0F8]'
            }`}
          >
            Chat
          </button>
        </div>

        <span className="hidden md:inline-flex items-center gap-1 ml-1 text-[12.5px] font-medium text-[#171625] dark:text-[#F1F0F8] truncate max-w-[260px]">
          <span className="truncate">{chatTitle}</span>
        </span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden lg:inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#19182E] text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="Command palette (Cmd/Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="font-mono text-[10.5px]">⌘K</span>
        </button>

        <button
          type="button"
          onClick={onTogglePod}
          className={`p-1.5 rounded-md transition-colors cursor-pointer shrink-0 ${
            podOpen
              ? 'bg-[#8B5CF6]/18 text-[#7C3AED] dark:text-[#A78BFA]'
              : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#19182E]'
          }`}
          aria-label="Toggle Pod assistant"
          title="Pod assistant & tasks"
        >
          <Bot className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenStudio}
          className="p-1.5 rounded-md text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#19182E] transition-colors cursor-pointer shrink-0"
          aria-label="Open Developer Studio"
          title="Developer Studio"
        >
          <Terminal className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSecurity}
          className="sm:hidden p-1.5 rounded-md text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#19182E] transition-colors cursor-pointer shrink-0"
          aria-label="API Keys & Security"
          title="API Keys & Security"
        >
          <ShieldCheck className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleCodePane}
          className={`inline-flex p-1.5 rounded-md transition-colors cursor-pointer shrink-0 ${
            showCodePane
              ? 'text-[#7C3AED] dark:text-[#A78BFA] bg-[#8B5CF6]/18'
              : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#19182E]'
          }`}
          aria-label="Toggle Preview pane"
          title="Toggle Preview / Code pane"
        >
          <PanelRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleFestive}
          className={`hidden sm:inline-flex p-1.5 rounded-md transition-colors cursor-pointer shrink-0 ${
            festiveMode
              ? 'text-amber-500 dark:text-[#FBBF24] bg-amber-500/12'
              : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#19182E]'
          }`}
          aria-label="Toggle festive mode"
          title={festiveMode ? 'Festive mode on' : 'Festive mode off'}
        >
          <Sparkles className="w-3.5 h-3.5" />
        </button>

        <div ref={menuRef} className="relative ml-1 shrink-0">
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            aria-label="Export options"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export</span>
            <ChevronDown className="w-3 h-3 opacity-85" />
          </button>

          {exportOpen && (
            <div className="absolute right-0 mt-1.5 w-48 rounded-lg bg-white dark:bg-[#161527] border border-[#D7D3E8] dark:border-[#2C2A4A] shadow-xl py-1 z-50 text-xs">
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExportConversation();
                }}
                className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#171625] dark:text-[#ECEBF6] hover:bg-[#EAE8F5] dark:hover:bg-[#232140] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#A78BFA]" />
                <span>Export chat (.md)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExportWorkspaceJson();
                }}
                className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#171625] dark:text-[#ECEBF6] hover:bg-[#EAE8F5] dark:hover:bg-[#232140] cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#A78BFA]" />
                <span>Workspace backup (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onCopyTranscript();
                }}
                className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#171625] dark:text-[#ECEBF6] hover:bg-[#EAE8F5] dark:hover:bg-[#232140] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#A78BFA]" />
                <span>Copy transcript</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
