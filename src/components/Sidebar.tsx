import React, { useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  FileCode2,
  FilePlus2,
  FolderOpen,
  MessageSquareHeart,
  Pencil,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SquarePen,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import type { ChatThread, OnboardingChecklist, ViewMode } from '../types';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  viewMode: ViewMode;
  chats: ChatThread[];
  activeChatId: string;
  isGenerating: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onRenameChat: (id: string, nextTitle: string) => void;
  onTogglePinChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  workspace: Record<string, string>;
  activeFile: string | null;
  onSelectFile: (path: string) => void;
  onCreateFile: () => void;
  onDeleteFile: (path: string) => void;
  onUploadFile: () => void;
  onResetWorkspace: () => void;
  pendingTaskCount: number;
  onOpenPod: () => void;
  onOpenStudio: () => void;
  onOpenSecurity: () => void;
  onOpenSettings: () => void;
  onOpenFeedback: () => void;
  onSwitchToCode: () => void;
  checklist: OnboardingChecklist;
}

export function Sidebar({
  open,
  onCloseMobile,
  viewMode,
  chats,
  activeChatId,
  isGenerating,
  searchQuery,
  onSearchChange,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onTogglePinChat,
  onDeleteChat,
  workspace,
  activeFile,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onUploadFile,
  onResetWorkspace,
  pendingTaskCount,
  onOpenPod,
  onOpenStudio,
  onOpenSecurity,
  onOpenSettings,
  onOpenFeedback,
  onSwitchToCode,
  checklist,
}: SidebarProps) {
  const [showAll, setShowAll] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(true);
  const [workingOpen, setWorkingOpen] = useState(true);
  const [settledOpen, setSettledOpen] = useState(true);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [fileFilter, setFileFilter] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const modeChats = chats.filter((c) => c.mode === viewMode);
  const q = searchQuery.trim().toLowerCase();
  const filtered = modeChats.filter((c) => !q || c.title.toLowerCase().includes(q));

  const workingChats = filtered.filter(
    (c) => (isGenerating && c.id === activeChatId) || c.messages.some((m) => m.pending)
  );
  const pinnedChats = filtered.filter(
    (c) => Boolean(c.pinned) && !workingChats.some((w) => w.id === c.id)
  );
  const settledChats = filtered.filter(
    (c) => !c.pinned && !workingChats.some((w) => w.id === c.id)
  );
  const visibleSettled = showAll || q ? settledChats : settledChats.slice(0, 8);
  const hiddenCount = Math.max(0, settledChats.length - 8);

  const fq = fileFilter.trim().toLowerCase();
  const fileList = Object.keys(workspace)
    .sort((a, b) => a.localeCompare(b))
    .filter((f) => !fq || f.toLowerCase().includes(fq));

  const checklistItems = [
    {
      id: 'msg',
      label: 'Send your first message',
      done: checklist.sentFirstMessage,
      action: undefined,
    },
    {
      id: 'code',
      label: 'Open Code mode',
      done: checklist.openedCodeMode,
      action: onSwitchToCode,
    },
    {
      id: 'studio',
      label: 'Open Developer Studio',
      done: checklist.openedStudio,
      action: onOpenStudio,
    },
    {
      id: 'check',
      label: 'Run a workspace check',
      done: checklist.ranCheck,
      action: onSwitchToCode,
    },
  ];
  const doneCount = checklistItems.filter((item) => item.done).length;
  const pct = Math.round((doneCount / checklistItems.length) * 100);

  const startRename = (chat: ChatThread) => {
    setEditingId(chat.id);
    setEditingTitle(chat.title);
  };

  const commitRename = () => {
    if (editingId && editingTitle.trim()) {
      onRenameChat(editingId, editingTitle.trim());
    }
    setEditingId(null);
  };

  const renderChatRow = (chat: ChatThread) => {
    const isActive = chat.id === activeChatId;
    const isEditing = editingId === chat.id;
    return (
      <div
        key={chat.id}
        className={`group flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-lg text-[12.5px] transition-colors ${
          isActive
            ? 'bg-[#E3E0F2] dark:bg-[#222138] text-[#171625] dark:text-[#F4F3FA] font-medium'
            : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#19182D] hover:text-[#171625] dark:hover:text-[#ECEBF6]'
        }`}
      >
        {isEditing ? (
          <input
            autoFocus
            type="text"
            value={editingTitle}
            onChange={(e) => setEditingTitle(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setEditingId(null);
            }}
            className="w-full bg-white dark:bg-[#0D0D1A] px-2 py-1 rounded border border-[#8B5CF6] text-xs focus:outline-none"
          />
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                onSelectChat(chat.id);
                onCloseMobile();
              }}
              className="flex-1 min-w-0 flex items-center gap-1.5 px-1.5 py-1 text-left cursor-pointer"
            >
              {chat.pinned && <Pin className="w-3 h-3 text-[#7C3AED] dark:text-[#A78BFA] shrink-0" />}
              <span className="truncate">{chat.title}</span>
            </button>
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
              <button
                type="button"
                onClick={() => onTogglePinChat(chat.id)}
                className="p-1 rounded hover:text-[#7C3AED] dark:hover:text-[#A78BFA] transition-colors cursor-pointer"
                aria-label={chat.pinned ? 'Unpin conversation' : 'Pin conversation'}
                title={chat.pinned ? 'Unpin' : 'Pin'}
              >
                {chat.pinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={() => startRename(chat)}
                className="p-1 rounded hover:text-[#7C3AED] dark:hover:text-[#A78BFA] transition-colors cursor-pointer"
                aria-label="Rename conversation"
                title="Rename"
              >
                <Pencil className="w-3 h-3" />
              </button>
              {modeChats.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteChat(chat.id)}
                  className="p-1 rounded hover:text-rose-500 transition-colors cursor-pointer"
                  aria-label="Delete conversation"
                  title="Delete"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/65 z-30 md:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-[256px] shrink-0 flex flex-col border-r border-[#DFDCEB] dark:border-[#1F1E36] bg-[#EFEDF8]/95 dark:bg-[#0E0E1A]/92 backdrop-blur-md transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full md:hidden'
        }`}
      >
        <div className="px-3 pt-3 pb-2.5 space-y-2.5 border-b border-[#DFDCEB]/80 dark:border-[#1F1E36]/80">
          <div className="flex items-center justify-between md:hidden pb-0.5">
            <div className="flex items-center gap-2">
              <img
                src="/assets/aistudio/image_863acf9_fa16ccdf.jpg"
                alt="Qholax Neo"
                className="w-6 h-6 rounded-md object-cover border border-[#8B5CF6]/35 bg-[#0B0D14] shrink-0"
              />
              <span className="font-display font-semibold text-sm text-[#171625] dark:text-[#F1F0F8]">
                Qholax Neo
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1 rounded text-[#716E88] hover:bg-[#E3E0F2] dark:hover:bg-[#1F1E36]"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-[13px] font-medium text-[#171625] dark:text-[#F1F0F8] hover:bg-[#E3E0F2] dark:hover:bg-[#1B1A2F] transition-colors cursor-pointer"
          >
            <SquarePen className="w-4 h-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
            <span>{viewMode === 'code' ? 'New code session' : 'New chat'}</span>
          </button>

          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#7B7894] dark:text-[#6E6A8E] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search chats..."
              aria-label="Search chats"
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-white/85 dark:bg-[#161527]/90 border border-[#D7D3E8] dark:border-[#292746] focus:border-[#8B5CF6] text-xs text-[#171625] dark:text-[#F1F0F8] placeholder:text-[#7B7894] dark:placeholder:text-[#6C688A] focus:outline-none transition-colors"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => {
                onOpenPod();
                onCloseMobile();
              }}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md bg-white/75 dark:bg-[#18172B] hover:bg-[#E3E0F2] dark:hover:bg-[#232140] border border-[#D7D3E8] dark:border-[#2B2848] text-[11px] font-medium text-[#3C3854] dark:text-[#C9C6E0] transition-colors cursor-pointer"
              title="Pod tasks & prompt router"
            >
              <Bot className="w-3 h-3 text-[#7C3AED] dark:text-[#A78BFA] shrink-0" />
              <span className="truncate">Pod</span>
              {pendingTaskCount > 0 && (
                <span className="font-mono text-[10px] tabular-nums text-[#7C3AED] dark:text-[#C4B5FD]">
                  {pendingTaskCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenStudio();
                onCloseMobile();
              }}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md bg-white/75 dark:bg-[#18172B] hover:bg-[#E3E0F2] dark:hover:bg-[#232140] border border-[#D7D3E8] dark:border-[#2B2848] text-[11px] font-medium text-[#3C3854] dark:text-[#C9C6E0] transition-colors cursor-pointer"
              title="Developer Studio"
            >
              <Wrench className="w-3 h-3 text-[#7C3AED] dark:text-[#A78BFA] shrink-0" />
              <span className="truncate">Studio</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenSecurity();
                onCloseMobile();
              }}
              className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md bg-white/75 dark:bg-[#18172B] hover:bg-[#E3E0F2] dark:hover:bg-[#232140] border border-[#D7D3E8] dark:border-[#2B2848] text-[11px] font-medium text-[#3C3854] dark:text-[#C9C6E0] transition-colors cursor-pointer"
              title="API Security Status"
            >
              <ShieldCheck className="w-3 h-3 text-[#7C3AED] dark:text-[#A78BFA] shrink-0" />
              <span className="truncate">Safe</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {workingChats.length > 0 && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setWorkingOpen((o) => !o)}
                className="w-full px-2 py-0.5 flex items-center justify-between text-[11.5px] font-medium text-[#5E5A76] dark:text-[#8E8BA8] cursor-pointer hover:text-[#171625] dark:hover:text-[#F1F0F8]"
              >
                <span>Working</span>
                <span className="font-mono text-[11px] tabular-nums text-[#7C3AED] dark:text-[#C4B5FD]">
                  {workingChats.length}
                </span>
              </button>
              {workingOpen && <div className="space-y-0.5">{workingChats.map(renderChatRow)}</div>}
            </div>
          )}

          {pinnedChats.length > 0 && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setPinnedOpen((o) => !o)}
                className="w-full px-2 py-0.5 flex items-center justify-between text-[11.5px] font-medium text-[#5E5A76] dark:text-[#8E8BA8] cursor-pointer hover:text-[#171625] dark:hover:text-[#F1F0F8]"
              >
                <span>Pinned</span>
                <span className="font-mono text-[11px] tabular-nums opacity-75">
                  {pinnedChats.length}
                </span>
              </button>
              {pinnedOpen && <div className="space-y-0.5">{pinnedChats.map(renderChatRow)}</div>}
            </div>
          )}

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSettledOpen((o) => !o)}
              className="w-full px-2 py-0.5 flex items-center justify-between text-[11.5px] font-medium text-[#5E5A76] dark:text-[#8E8BA8] cursor-pointer hover:text-[#171625] dark:hover:text-[#F1F0F8]"
            >
              <span>{viewMode === 'code' ? 'Sessions' : 'Conversations'}</span>
              <span className="font-mono text-[11px] tabular-nums opacity-75">
                {settledChats.length}
              </span>
            </button>

            {settledOpen && (
              <div className="space-y-0.5">
                {visibleSettled.map(renderChatRow)}
                {filtered.length === 0 && (
                  <div className="px-2.5 py-2.5 text-xs text-[#716E88]">
                    No matching conversations.
                  </div>
                )}
              </div>
            )}

            {settledOpen && hiddenCount > 0 && !q && (
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="mt-0.5 px-2.5 py-1 text-[11.5px] font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:underline cursor-pointer"
              >
                {showAll ? 'Show less' : `Show ${hiddenCount} more`}
              </button>
            )}
          </div>

          {viewMode === 'code' && (
            <div className="space-y-1.5 pt-2 border-t border-[#DFDCEB]/80 dark:border-[#1F1E36]/80">
              <div className="px-2 flex items-center justify-between gap-2 text-[11.5px] font-medium text-[#5E5A76] dark:text-[#8E8BA8]">
                <span className="flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#A78BFA]" />
                  <span>Workspace</span>
                  <span className="font-mono tabular-nums text-[10.5px] opacity-75">
                    {Object.keys(workspace).length}
                  </span>
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={onCreateFile}
                    className="p-1 rounded hover:bg-[#E3E0F2] dark:hover:bg-[#1F1E36] hover:text-[#7C3AED] dark:hover:text-[#A78BFA] transition-colors cursor-pointer"
                    title="New file"
                    aria-label="New file"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onUploadFile}
                    className="p-1 rounded hover:bg-[#E3E0F2] dark:hover:bg-[#1F1E36] hover:text-[#7C3AED] dark:hover:text-[#A78BFA] transition-colors cursor-pointer"
                    title="Upload file"
                    aria-label="Upload file"
                  >
                    <Upload className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onResetWorkspace}
                    className="p-1 rounded hover:bg-[#E3E0F2] dark:hover:bg-[#1F1E36] hover:text-[#7C3AED] dark:hover:text-[#A78BFA] transition-colors cursor-pointer"
                    title="Reset starter files"
                    aria-label="Reset starter files"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="px-1">
                <input
                  type="text"
                  value={fileFilter}
                  onChange={(e) => setFileFilter(e.target.value)}
                  placeholder="Filter files..."
                  aria-label="Filter workspace files"
                  className="w-full px-2.5 py-1 rounded-md bg-white/75 dark:bg-[#161527]/90 border border-[#D7D3E8] dark:border-[#292746] focus:border-[#8B5CF6] text-[11px] text-[#171625] dark:text-[#F1F0F8] placeholder:text-[#7B7894] focus:outline-none"
                />
              </div>

              <div className="space-y-0.5">
                {fileList.map((path) => {
                  const isActive = activeFile === path;
                  return (
                    <div
                      key={path}
                      className={`group flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-lg text-xs transition-colors ${
                        isActive
                          ? 'bg-[#8B5CF6]/18 text-[#5B21B6] dark:text-[#DDD6FE] font-medium'
                          : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#19182D] hover:text-[#171625] dark:hover:text-[#ECEBF6]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectFile(path);
                          onCloseMobile();
                        }}
                        className="flex-1 min-w-0 flex items-center gap-2 px-1 py-1 text-left cursor-pointer"
                      >
                        <FileCode2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-[#7C3AED] dark:text-[#A78BFA]' : 'opacity-65'
                          }`}
                        />
                        <span className="truncate font-mono text-[11.5px]">{path}</span>
                      </button>
                      {Object.keys(workspace).length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteFile(path)}
                          className="p-1 rounded opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-rose-500 transition-opacity cursor-pointer shrink-0"
                          aria-label={`Delete ${path}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
                {fileList.length === 0 && (
                  <div className="px-2.5 py-2 text-[11px] text-[#716E88]">No matching files.</div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="p-2.5 border-t border-[#DFDCEB]/80 dark:border-[#1F1E36]/80 space-y-2">
          <div className="rounded-xl bg-white/80 dark:bg-[#141425]/85 border border-[#D7D3E8] dark:border-[#282644] p-2.5 space-y-2">
            <button
              type="button"
              onClick={() => setChecklistOpen((o) => !o)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="text-[12px] font-medium text-[#171625] dark:text-[#ECEBF6]">
                Get started
              </span>
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-medium text-[#6D28D9] dark:text-[#C4B5FD] tabular-nums">
                  {doneCount}/{checklistItems.length}
                </span>
                {checklistOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[#716E88]" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5 text-[#716E88]" />
                )}
              </span>
            </button>

            <div className="h-1.5 w-full rounded-full bg-[#E3E0F2] dark:bg-[#23213D] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#8B5CF6] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>

            {checklistOpen && (
              <div className="space-y-1 pt-0.5">
                {checklistItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!item.done && item.action) {
                        item.action();
                        onCloseMobile();
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-1 py-0.5 rounded text-left text-[11px] transition-colors ${
                      item.done
                        ? 'text-[#7B7894] line-through cursor-default'
                        : item.action
                          ? 'text-[#3C3854] dark:text-[#C9C6E0] hover:bg-[#EAE8F5] dark:hover:bg-[#1E1D36] cursor-pointer'
                          : 'text-[#3C3854] dark:text-[#C9C6E0] cursor-default'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-[4px] flex items-center justify-center border shrink-0 ${
                        item.done
                          ? 'bg-[#8B5CF6] border-[#8B5CF6] text-white'
                          : 'border-[#C4BFE0] dark:border-[#3A375D]'
                      }`}
                    >
                      {item.done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              className="w-full py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenFeedback();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-center gap-1.5 py-1 rounded-md text-[11px] text-[#6D6985] dark:text-[#8E8BA8] hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
          >
            <MessageSquareHeart className="w-3 h-3" />
            <span>Feedback</span>
          </button>
        </div>
      </aside>
    </>
  );
}
