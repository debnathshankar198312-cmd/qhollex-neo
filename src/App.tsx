import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { AppRail } from './components/AppRail';
import { ChatFeed } from './components/ChatFeed';
import { CodePane, type FileCheckResult } from './components/CodePane';
import { CommandPalette } from './components/CommandPalette';
import { Composer, type SecretWarningState } from './components/Composer';
import { DevStudioModal } from './components/DevStudioModal';
import { FeedbackModal } from './components/FeedbackModal';
import { MuseAgentModal } from './components/MuseAgentModal';
import { NewFileModal } from './components/NewFileModal';
import { PodDrawer } from './components/PodDrawer';
import { SettingsModal, type SettingsTab } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { SnowCanvas } from './components/SnowCanvas';
import { TopBar } from './components/TopBar';
import { useSpeech } from './hooks/useSpeech';
import { useSplitPane } from './hooks/useSplitPane';
import { requestAutoTitle, runCodeToolLoop, streamChatCompletion } from './lib/chatClient';
import {
  DEFAULT_WORKSPACE,
  createChatId,
  createMessageId,
} from './lib/defaults';
import { copyToClipboard, exportContentAsFile, exportProjectJson } from './lib/exporters';
import {
  clearWorkspaceState,
  getDefaultState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './lib/storage';
import {
  detectSensitiveSecret,
  executeWorkspaceTool,
  sanitizeWorkspacePath,
} from './lib/workspaceTools';
import type {
  AppSettings,
  ChatImageAttachment,
  ChatMessage,
  ChatThread,
  ExportFormat,
  FeedbackEntry,
  FileHistoryBucket,
  PaneTab,
  PodConfig,
  ProviderStatus,
  ViewMode,
  WorkspaceState,
} from './types';

export default function App() {
  const [store, setStore] = useState<WorkspaceState>(() => loadWorkspaceState());
  const [viewMode, setViewMode] = useState<ViewMode>('chat');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [showCodePane, setShowCodePane] = useState(false);
  const [paneTab, setPaneTab] = useState<PaneTab>('code');
  const [activeFile, setActiveFile] = useState<string | null>('app.py');
  const [openTabs, setOpenTabs] = useState<string[]>(['app.py']);
  const [draftContent, setDraftContent] = useState<string>('');
  const [fileHistory, setFileHistory] = useState<Record<string, FileHistoryBucket>>({});
  const [checkResult, setCheckResult] = useState<FileCheckResult | null>(null);

  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<ChatImageAttachment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsedTicker, setElapsedTicker] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('general');
  const [studioOpen, setStudioOpen] = useState(false);
  const [podOpen, setPodOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [museOpen, setMuseOpen] = useState(false);
  const [museGoal, setMuseGoal] = useState<string | undefined>(undefined);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [secretWarning, setSecretWarning] = useState<SecretWarningState | null>(null);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const workspaceRef = useRef(store.workspace);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setStore((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const { isListening, speakingMsgId, speakText, toggleVoiceInput } = useSpeech(
    store.settings.voiceLang,
    notify
  );

  const splitPane = useSplitPane((widthPct) => updateSettings({ previewPaneWidth: widthPct }));

  useEffect(() => {
    workspaceRef.current = store.workspace;
  }, [store.workspace]);

  useEffect(() => {
    saveWorkspaceState(store);
  }, [store]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', store.settings.theme === 'dark');
  }, [store.settings.theme]);

  useEffect(() => {
    let active = true;
    fetch('/api/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { providers?: ProviderStatus[] } | null) => {
        if (active && data && Array.isArray(data.providers)) {
          setProviders(data.providers);
        }
      })
      .catch(() => {
        // Leave defaults silently when offline
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (activeFile && activeFile in store.workspace) {
      setDraftContent(store.workspace[activeFile]);
    } else if (activeFile) {
      const first = Object.keys(store.workspace)[0] || null;
      setActiveFile(first);
      setDraftContent(first ? store.workspace[first] : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFile]);

  useEffect(() => {
    if (!isGenerating) return;
    const start = Date.now();
    setElapsedTicker(0);
    const id = window.setInterval(() => setElapsedTicker(Date.now() - start), 100);
    return () => window.clearInterval(id);
  }, [isGenerating]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setSettingsOpen(false);
        setStudioOpen(false);
        setFeedbackOpen(false);
        setNewFileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeChat = useMemo<ChatThread>(() => {
    const modeChats = store.chats.filter((c) => c.mode === viewMode);
    return modeChats.find((c) => c.id === store.activeChatId) || modeChats[0] || store.chats[0];
  }, [store.chats, store.activeChatId, viewMode]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeChat.id, activeChat.messages.length, isGenerating]);

  const switchMode = useCallback(
    (nextMode: ViewMode) => {
      setViewMode(nextMode);
      setStore((prev) => {
        const nextChecklist =
          nextMode === 'code' && !prev.checklist.openedCodeMode
            ? { ...prev.checklist, openedCodeMode: true }
            : prev.checklist;
        const existing = prev.chats.filter((c) => c.mode === nextMode);
        if (existing.length > 0) {
          const keeps = existing.some((c) => c.id === prev.activeChatId);
          return {
            ...prev,
            checklist: nextChecklist,
            activeChatId: keeps ? prev.activeChatId : existing[0].id,
          };
        }
        const created: ChatThread = {
          id: createChatId(),
          mode: nextMode,
          title: nextMode === 'code' ? 'New code session' : 'New chat',
          messages: [],
          updatedAt: Date.now(),
        };
        return {
          ...prev,
          checklist: nextChecklist,
          chats: [created, ...prev.chats],
          activeChatId: created.id,
        };
      });
      if (nextMode === 'code') {
        setShowCodePane(true);
        const first =
          activeFile && activeFile in workspaceRef.current
            ? activeFile
            : Object.keys(workspaceRef.current)[0] || null;
        if (first) {
          setActiveFile(first);
          setDraftContent(workspaceRef.current[first]);
        }
      } else {
        setShowCodePane(false);
      }
    },
    [activeFile]
  );

  const createNewChat = useCallback(
    (mode: ViewMode = viewMode) => {
      const created: ChatThread = {
        id: createChatId(),
        mode,
        title: mode === 'code' ? 'New code session' : 'New chat',
        messages: [],
        updatedAt: Date.now(),
      };
      setStore((prev) => ({
        ...prev,
        chats: [created, ...prev.chats],
        activeChatId: created.id,
      }));
      if (mode !== viewMode) setViewMode(mode);
    },
    [viewMode]
  );

  const writeWorkspaceFile = useCallback((path: string, content: string, openPreview = false) => {
    setStore((prev) => {
      const previous = prev.workspace[path];
      if (previous !== undefined && previous !== content) {
        setFileHistory((h) => {
          const bucket = h[path] || { undo: [], redo: [] };
          return {
            ...h,
            [path]: { undo: [...bucket.undo.slice(-39), previous], redo: [] },
          };
        });
      }
      const nextWs = { ...prev.workspace, [path]: content };
      workspaceRef.current = nextWs;
      return { ...prev, workspace: nextWs };
    });
    setActiveFile(path);
    setOpenTabs((tabs) => (tabs.includes(path) ? tabs : [...tabs, path].slice(-10)));
    setDraftContent(content);
    setShowCodePane(true);
    if (openPreview) setPaneTab('preview');
  }, []);

  const selectWorkspaceFile = useCallback(
    (path: string, ensureOpen = true) => {
      setActiveFile(path);
      setOpenTabs((tabs) => (tabs.includes(path) ? tabs : [...tabs, path].slice(-10)));
      setDraftContent(workspaceRef.current[path] ?? store.workspace[path] ?? '');
      setCheckResult(null);
      if (ensureOpen) setShowCodePane(true);
    },
    [store.workspace]
  );

  const closeFileTab = useCallback(
    (path: string) => {
      setOpenTabs((prev) => {
        const next = prev.filter((p) => p !== path);
        if (activeFile === path) {
          const fallback = next[next.length - 1] || null;
          setActiveFile(fallback);
          setDraftContent(fallback ? workspaceRef.current[fallback] ?? '' : '');
          setCheckResult(null);
        }
        return next;
      });
    },
    [activeFile]
  );

  const handleEditorChange = (next: string) => {
    setDraftContent(next);
    if (!activeFile) return;

    const fileKey = activeFile;
    const savedBefore = store.workspace[fileKey];
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      if (savedBefore !== undefined && savedBefore !== next) {
        setFileHistory((h) => {
          const bucket = h[fileKey] || { undo: [], redo: [] };
          if (bucket.undo[bucket.undo.length - 1] === savedBefore) return h;
          return {
            ...h,
            [fileKey]: { undo: [...bucket.undo.slice(-39), savedBefore], redo: [] },
          };
        });
      }
      setStore((prev) => {
        const nextWs = { ...prev.workspace, [fileKey]: next };
        workspaceRef.current = nextWs;
        return { ...prev, workspace: nextWs };
      });
    }, 350);
  };

  const handleSaveEditor = () => {
    if (!activeFile) return;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setStore((prev) => {
      const nextWs = { ...prev.workspace, [activeFile]: draftContent };
      workspaceRef.current = nextWs;
      return { ...prev, workspace: nextWs };
    });
    notify(`Saved ${activeFile}`);
  };

  const handleUndo = () => {
    if (!activeFile) return;
    const bucket = fileHistory[activeFile];
    if (!bucket || bucket.undo.length === 0) return;
    const previous = bucket.undo[bucket.undo.length - 1];
    setFileHistory((h) => ({
      ...h,
      [activeFile]: {
        undo: bucket.undo.slice(0, -1),
        redo: [...bucket.redo, draftContent],
      },
    }));
    setDraftContent(previous);
    setStore((prev) => ({ ...prev, workspace: { ...prev.workspace, [activeFile]: previous } }));
  };

  const handleRedo = () => {
    if (!activeFile) return;
    const bucket = fileHistory[activeFile];
    if (!bucket || bucket.redo.length === 0) return;
    const restored = bucket.redo[bucket.redo.length - 1];
    setFileHistory((h) => ({
      ...h,
      [activeFile]: {
        undo: [...bucket.undo, draftContent],
        redo: bucket.redo.slice(0, -1),
      },
    }));
    setDraftContent(restored);
    setStore((prev) => ({ ...prev, workspace: { ...prev.workspace, [activeFile]: restored } }));
  };

  const handleCreateFile = (rawName: string) => {
    const name = sanitizeWorkspacePath(rawName);
    if (!name) {
      notify('Please enter a valid relative filename.');
      return;
    }
    const starter = /\.html?$/i.test(name)
      ? `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>${name}</title>\n  <style>\n    body { margin: 0; font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 100vh; background: #0e0e1a; color: #f1f0f8; }\n  </style>\n</head>\n<body>\n  <h1>Hello from Qholax Neo</h1>\n</body>\n</html>\n`
      : /\.svg$/i.test(name)
        ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" width="320" height="200">\n  <rect width="320" height="200" rx="16" fill="#19182e"/>\n  <circle cx="160" cy="100" r="46" fill="#8b5cf6"/>\n</svg>\n`
        : `# ${name}\n`;
    const content = name in store.workspace ? store.workspace[name] : starter;
    writeWorkspaceFile(name, content, /\.html?|\.svg$/i.test(name));
    notify(`Opened ${name}`);
  };

  const handleDeleteFile = (path: string) => {
    setStore((prev) => {
      const next = { ...prev.workspace };
      delete next[path];
      workspaceRef.current = next;
      return { ...prev, workspace: next };
    });
    if (activeFile === path) {
      const remaining = Object.keys(store.workspace)
        .filter((k) => k !== path)
        .sort();
      setOpenTabs((prev) => prev.filter((p) => p !== path));
      const nextFile = remaining[0] || null;
      setActiveFile(nextFile);
      setDraftContent(nextFile ? store.workspace[nextFile] : '');
    } else {
      setOpenTabs((prev) => prev.filter((p) => p !== path));
    }
    notify(`Deleted ${path}`);
  };

  const handleRunWorkspaceCheck = useCallback(async () => {
    const target = activeFile || Object.keys(workspaceRef.current)[0] || '';
    if (!target) {
      notify('No file available to check');
      return;
    }
    const isPy = /\.py$/i.test(target);
    const command = isPy ? 'pytest' : target;
    const res = await executeWorkspaceTool(
      'run_tests',
      { command },
      {
        getFiles: () => workspaceRef.current,
        writeFile: writeWorkspaceFile,
        notify,
      }
    );
    const ok = Number(res.exit_code) === 0;
    const stdout = typeof res.stdout === 'string' ? res.stdout : '';
    const stderr = typeof res.stderr === 'string' ? res.stderr : '';
    setCheckResult({
      ok,
      summary: ok ? `Checks passed (${target})` : `Checks failed (${target})`,
      detail: [stdout, stderr].filter(Boolean).join('\n'),
    });
    setStore((prev) =>
      prev.checklist.ranCheck ? prev : { ...prev, checklist: { ...prev.checklist, ranCheck: true } }
    );
    setShowCodePane(true);
  }, [activeFile, notify, writeWorkspaceFile]);

  const importLocalFile = (file: File) => {
    if (file.type.startsWith('image/') && ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      if (file.size > 4 * 1024 * 1024) {
        notify(`${file.name} exceeds 4 MB image limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const base64 = dataUrl.split(',')[1] || '';
        if (base64) {
          setAttachments((prev) => [
            ...prev.slice(0, 3),
            {
              id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              name: file.name,
              mimeType: file.type,
              data: base64,
            },
          ]);
          notify(`Attached ${file.name}`);
        }
      };
      reader.readAsDataURL(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      writeWorkspaceFile(file.name, text, /\.(html?|svg|md)$/i.test(file.name));
      setViewMode('code');
      notify(`Loaded ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleExportActiveFile = async (format: ExportFormat) => {
    if (!activeFile) return;
    try {
      const savedName = await exportContentAsFile(activeFile, draftContent, format);
      notify(`Exported ${savedName}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const buildTranscriptMarkdown = useCallback(() => {
    return (
      activeChat.messages
        .map((m) => `## ${m.role === 'user' ? 'User' : 'Qholax Neo'}\n\n${m.content}`)
        .join('\n\n---\n\n') || '# Empty conversation'
    );
  }, [activeChat.messages]);

  const handleExportConversation = useCallback(() => {
    const slug =
      activeChat.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || 'conversation';
    void exportContentAsFile(slug, buildTranscriptMarkdown(), 'md').then((name) => {
      notify(`Exported ${name}`);
    });
  }, [activeChat.title, buildTranscriptMarkdown, notify]);

  const handleCopyTranscript = useCallback(() => {
    copyToClipboard(buildTranscriptMarkdown());
    notify('Conversation copied to clipboard');
  }, [buildTranscriptMarkdown, notify]);

  const buildSystemInstruction = useCallback(
    (mode: ViewMode): string => {
      const activeSkills = store.skills
        .filter((s) => s.enabled && s.prompt)
        .map((s) => s.prompt)
        .join(' ');
      const custom = store.settings.customBehavior.trim();
      const base =
        mode === 'code'
          ? 'You are Qholax Neo, a sharp coding assistant inside a live browser workspace. Use the provided workspace tools (list_files, read_file, write_file, edit_file, search_files, create_svg, run_tests, export_pdf) to inspect, create, edit, and verify code directly so changes appear live in the editor and preview pane. Keep responses clear and concise.'
          : 'You are Qholax Neo, a helpful, clear AI assistant for software engineering, writing, planning, and everyday questions. Format responses cleanly in Markdown with code blocks when useful.';
      return [base, activeSkills, custom].filter(Boolean).join(' ');
    },
    [store.skills, store.settings.customBehavior]
  );

  const updateAssistantMessage = useCallback(
    (chatId: string, msgId: string, updater: (msg: ChatMessage) => ChatMessage) => {
      setStore((prev) => ({
        ...prev,
        chats: prev.chats.map((chat) =>
          chat.id !== chatId
            ? chat
            : {
                ...chat,
                updatedAt: Date.now(),
                messages: chat.messages.map((m) => (m.id === msgId ? updater(m) : m)),
              }
        ),
      }));
    },
    []
  );

  const openStudio = useCallback(() => {
    setStudioOpen(true);
    setStore((prev) =>
      prev.checklist.openedStudio
        ? prev
        : { ...prev, checklist: { ...prev.checklist, openedStudio: true } }
    );
  }, []);

  const openSettings = useCallback((tab: SettingsTab = 'general') => {
    setSettingsInitialTab(tab);
    setSettingsOpen(true);
  }, []);

  const stopGeneration = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const sendMessage = useCallback(
    async (overrideText?: string, forceMode?: ViewMode, skipSecretCheck = false) => {
      if (isGenerating) return;
      const text = (overrideText ?? prompt).trim();
      const outgoingImages = overrideText ? [] : attachments;
      if (!text && outgoingImages.length === 0) return;

      if (!skipSecretCheck && !text.startsWith('/')) {
        const detection = detectSensitiveSecret(text);
        if (detection.found) {
          setSecretWarning({ label: detection.label, redacted: detection.redacted, forceMode });
          return;
        }
      }
      setSecretWarning(null);
      if (skipSecretCheck) setPrompt('');

      const slashEnabled = store.plugins.find((p) => p.id === 'slash')?.enabled ?? true;
      if (slashEnabled && text.startsWith('/')) {
        const cmd = text.toLowerCase();
        const handled =
          cmd === '/new' ||
          cmd === '/clear' ||
          cmd === '/code' ||
          cmd === '/chat' ||
          cmd === '/files' ||
          cmd === '/help' ||
          cmd === '/studio' ||
          cmd === '/muse' ||
          cmd === '/festive' ||
          cmd === '/pod' ||
          cmd === '/settings' ||
          cmd === '/security' ||
          cmd === '/theme' ||
          cmd === '/export';

        if (handled) {
          setPrompt('');
          if (cmd === '/new' || cmd === '/clear') createNewChat(forceMode ?? viewMode);
          else if (cmd === '/code') switchMode('code');
          else if (cmd === '/chat') switchMode('chat');
          else if (cmd === '/files') setShowCodePane((s) => !s);
          else if (cmd === '/help') {
            notify('Commands: /new /code /chat /files /muse /studio /pod /theme /export /settings');
          } else if (cmd === '/studio') openStudio();
          else if (cmd === '/muse') {
            setMuseGoal(undefined);
            setMuseOpen(true);
          } else if (cmd === '/festive') {
            const next = !(store.settings.festiveMode ?? true);
            updateSettings({ festiveMode: next });
            notify(next ? 'Festive mode enabled' : 'Minimal twilight mode enabled');
          } else if (cmd === '/pod') setPodOpen((o) => !o);
          else if (cmd === '/settings') openSettings('general');
          else if (cmd === '/security') openSettings('security');
          else if (cmd === '/theme') {
            updateSettings({ theme: store.settings.theme === 'dark' ? 'light' : 'dark' });
          } else if (cmd === '/export') {
            handleExportConversation();
          }
          return;
        }
      }

      let targetMode: ViewMode = forceMode ?? viewMode;
      if (!forceMode && store.settings.autoSwitchCode && targetMode === 'chat') {
        const looksLikeCodeTask =
          /\b(build|create|make|write|fix|edit|update|refactor|debug|generate)\b.*\b(app|website|page|html|svg|logo|calculator|file|app\.py|utils\.py|test_app\.py|script|component|pdf)\b/i.test(
            text
          );
        if (looksLikeCodeTask) {
          targetMode = 'code';
          setViewMode('code');
          setShowCodePane(true);
          notify('Switched to Code mode');
        }
      }

      let targetChatId = activeChat.id;
      let priorMessages: ChatMessage[] = activeChat.messages;

      if (activeChat.mode !== targetMode) {
        const found = store.chats.find((c) => c.mode === targetMode);
        if (found) {
          targetChatId = found.id;
          priorMessages = found.messages;
        } else {
          const fresh: ChatThread = {
            id: createChatId(),
            mode: targetMode,
            title: text.length > 36 ? `${text.slice(0, 36)}…` : text,
            messages: [],
            updatedAt: Date.now(),
          };
          targetChatId = fresh.id;
          priorMessages = [];
          setStore((prev) => ({ ...prev, chats: [fresh, ...prev.chats], activeChatId: fresh.id }));
        }
      }

      const wasEmptyThread = priorMessages.length === 0;
      const userMsg: ChatMessage = {
        id: createMessageId(),
        role: 'user',
        content: text,
        createdAt: Date.now(),
        ...(outgoingImages.length > 0 ? { images: outgoingImages } : {}),
      };
      const assistantMsgId = createMessageId();
      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        pending: true,
        phase: targetMode === 'code' ? 'Inspecting workspace...' : 'Thinking...',
        tools: [],
        track: [],
        sources: [],
      };

      setStore((prev) => ({
        ...prev,
        activeChatId: targetChatId,
        checklist: {
          ...prev.checklist,
          sentFirstMessage: true,
          openedCodeMode: prev.checklist.openedCodeMode || targetMode === 'code',
        },
        chats: prev.chats.map((c) => {
          if (c.id !== targetChatId) return c;
          const nextTitle =
            c.messages.length === 0 ? (text.length > 38 ? `${text.slice(0, 38)}…` : text) : c.title;
          return {
            ...c,
            title: nextTitle,
            updatedAt: Date.now(),
            messages: [...c.messages, userMsg, assistantMsg],
          };
        }),
      }));

      if (!overrideText) {
        setPrompt('');
        setAttachments([]);
      }
      if (textareaRef.current) textareaRef.current.style.height = 'auto';

      const controller = new AbortController();
      abortRef.current = controller;
      setIsGenerating(true);
      const startedAt = Date.now();
      const systemInstruction = buildSystemInstruction(targetMode);
      let finalText = '';

      try {
        if (targetMode === 'chat') {
          const result = await streamChatCompletion({
            settings: store.settings,
            systemInstruction,
            messages: [...priorMessages, userMsg],
            signal: controller.signal,
            onDelta: (accumulated) => {
              finalText = accumulated;
              updateAssistantMessage(targetChatId, assistantMsgId, (m) => ({
                ...m,
                content: accumulated,
                phase: undefined,
              }));
            },
            onSources: (sources) => {
              updateAssistantMessage(targetChatId, assistantMsgId, (m) => ({ ...m, sources }));
            },
          });

          const elapsedMs = Date.now() - startedAt;
          updateAssistantMessage(targetChatId, assistantMsgId, (m) => ({
            ...m,
            pending: false,
            elapsedMs,
            sources: result.sources,
            track: store.settings.enableSearch
              ? [
                  {
                    label: 'Web grounding',
                    detail: `${result.sources.length} source${result.sources.length === 1 ? '' : 's'}`,
                    kind: 'search',
                    durationMs: elapsedMs,
                  },
                ]
              : [],
          }));
        } else {
          const result = await runCodeToolLoop({
            settings: store.settings,
            systemInstruction,
            history: [...priorMessages, userMsg],
            userText: text,
            signal: controller.signal,
            getFiles: () => workspaceRef.current,
            writeFile: writeWorkspaceFile,
            notify,
            onPhase: (phase) => {
              updateAssistantMessage(targetChatId, assistantMsgId, (m) => ({ ...m, phase }));
            },
            onProgress: (tools, track) => {
              updateAssistantMessage(targetChatId, assistantMsgId, (m) => ({
                ...m,
                tools,
                track,
              }));
            },
            onRanCheck: () => {
              setStore((prev) =>
                prev.checklist.ranCheck
                  ? prev
                  : { ...prev, checklist: { ...prev.checklist, ranCheck: true } }
              );
            },
          });

          finalText = result.text;
          updateAssistantMessage(targetChatId, assistantMsgId, (m) => ({
            ...m,
            content: result.text,
            pending: false,
            phase: undefined,
            elapsedMs: Date.now() - startedAt,
            tools: result.tools,
            track: result.track,
            sources: result.sources,
          }));
        }
      } catch (err) {
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        const message = isAbort
          ? 'Stopped.'
          : err instanceof Error
            ? err.message
            : 'Request failed. Please try again.';
        updateAssistantMessage(targetChatId, assistantMsgId, (m) => ({
          ...m,
          pending: false,
          phase: undefined,
          elapsedMs: Date.now() - startedAt,
          error: isAbort ? undefined : message,
          content: m.content || (isAbort ? '_Generation stopped._' : ''),
        }));
      } finally {
        abortRef.current = null;
        setIsGenerating(false);
        if (wasEmptyThread && finalText && text) {
          void requestAutoTitle(text, finalText).then((title) => {
            if (!title) return;
            setStore((prev) => ({
              ...prev,
              chats: prev.chats.map((c) => (c.id === targetChatId ? { ...c, title } : c)),
            }));
          });
        }
        if (store.settings.autoSpeak && finalText) {
          speakText(assistantMsgId, finalText);
        }
      }
    },
    [
      isGenerating,
      prompt,
      attachments,
      store.plugins,
      store.settings,
      store.chats,
      viewMode,
      activeChat,
      createNewChat,
      switchMode,
      openStudio,
      openSettings,
      updateSettings,
      handleExportConversation,
      buildSystemInstruction,
      updateAssistantMessage,
      writeWorkspaceFile,
      notify,
      speakText,
    ]
  );

  const handleOpenCodeFromMarkdown = (code: string, lang: string) => {
    const extMap: Record<string, string> = {
      html: 'html',
      htm: 'html',
      svg: 'svg',
      py: 'py',
      python: 'py',
      js: 'js',
      javascript: 'js',
      ts: 'ts',
      typescript: 'ts',
      css: 'css',
      json: 'json',
      md: 'md',
      csv: 'csv',
    };
    const ext = extMap[lang.toLowerCase()] || 'txt';
    const filename =
      ext === 'html' ? 'preview.html' : ext === 'svg' ? 'graphic.svg' : `snippet.${ext}`;
    writeWorkspaceFile(filename, code, /\.(html?|svg|md)$/i.test(filename));
    setViewMode('code');
    notify(`Opened ${filename} in Code pane`);
  };

  const handleRetryMessage = (assistantMsgId: string, previousUserText: string) => {
    setStore((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id !== activeChat.id
          ? c
          : { ...c, messages: c.messages.filter((m) => m.id !== assistantMsgId) }
      ),
    }));
    void sendMessage(previousUserText);
  };

  const handleEditUserMessage = (msgId: string, nextText: string) => {
    setStore((prev) => ({
      ...prev,
      chats: prev.chats.map((c) => {
        if (c.id !== activeChat.id) return c;
        const idx = c.messages.findIndex((m) => m.id === msgId);
        if (idx === -1) return c;
        return { ...c, messages: c.messages.slice(0, idx) };
      }),
    }));
    setTimeout(() => {
      void sendMessage(nextText);
    }, 0);
  };

  const handleDeleteMessage = (msgId: string) => {
    setStore((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id !== activeChat.id
          ? c
          : { ...c, messages: c.messages.filter((m) => m.id !== msgId) }
      ),
    }));
    notify('Message removed');
  };

  const pendingTaskCount = store.podTasks.filter((t) => !t.done).length;
  const activeBucket = activeFile ? fileHistory[activeFile] : undefined;
  const isDirty = Boolean(activeFile && draftContent !== store.workspace[activeFile]);
  const voiceEnabled = store.plugins.find((p) => p.id === 'voice')?.enabled ?? true;
  const trackEnabled = store.plugins.find((p) => p.id === 'track')?.enabled ?? true;
  const userInitial = (store.settings.profileName.trim()[0] || 'Q').toUpperCase();
  const activePendingMsg = activeChat.messages.find((m) => m.pending);
  const externalProviders = providers.filter((p) => p.id !== 'gemini' && p.configured);

  return (
    <div
      className="h-screen w-screen overflow-hidden flex bg-[#F5F4FB] text-[#171625] dark:bg-[#0B0B14] dark:text-[#F1F0F8] relative"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setIsDraggingFile(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) importLocalFile(file);
      }}
    >
      <SnowCanvas
        enabled={store.settings.ambientSnow}
        theme={store.settings.theme}
        viewMode={viewMode}
        codeTheme={store.settings.codeTheme ?? 'carbon'}
        festiveMode={store.settings.festiveMode ?? true}
      />

      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-[#05060F]/80 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="px-8 py-6 rounded-xl border-2 border-dashed border-[#8B5CF6] text-[#F1F0F8] text-center space-y-2 bg-[#0E0E1A]/80">
            <Upload className="w-8 h-8 mx-auto text-[#A78BFA]" />
            <div className="font-display font-semibold text-base">
              Drop file to open in Workspace
            </div>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.py,.js,.ts,.tsx,.jsx,.html,.htm,.css,.json,.csv,.svg,.xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) importLocalFile(file);
          e.target.value = '';
        }}
      />

      <AppRail
        viewMode={viewMode}
        theme={store.settings.theme}
        userInitial={userInitial}
        profileName={store.settings.profileName}
        onSwitchMode={switchMode}
        onOpenMuse={() => setMuseOpen(true)}
        onOpenStudio={openStudio}
        onOpenSecurity={() => openSettings('security')}
        onOpenSettings={() => openSettings('general')}
        onToggleTheme={() =>
          updateSettings({ theme: store.settings.theme === 'dark' ? 'light' : 'dark' })
        }
      />

      <Sidebar
        open={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        viewMode={viewMode}
        chats={store.chats}
        activeChatId={activeChat.id}
        isGenerating={isGenerating}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewChat={() => createNewChat(viewMode)}
        onSelectChat={(id) => setStore((prev) => ({ ...prev, activeChatId: id }))}
        onRenameChat={(id, nextTitle) => {
          setStore((prev) => ({
            ...prev,
            chats: prev.chats.map((c) => (c.id === id ? { ...c, title: nextTitle } : c)),
          }));
        }}
        onTogglePinChat={(id) => {
          setStore((prev) => ({
            ...prev,
            chats: prev.chats.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
          }));
        }}
        onDeleteChat={(id) => {
          setStore((prev) => {
            const remaining = prev.chats.filter((c) => c.id !== id);
            const modeRemaining = remaining.filter((c) => c.mode === viewMode);
            return {
              ...prev,
              chats: remaining,
              activeChatId:
                prev.activeChatId === id
                  ? modeRemaining[0]?.id || remaining[0]?.id || prev.activeChatId
                  : prev.activeChatId,
            };
          });
        }}
        workspace={store.workspace}
        activeFile={activeFile}
        onSelectFile={(path) => selectWorkspaceFile(path, true)}
        onCreateFile={() => setNewFileOpen(true)}
        onDeleteFile={handleDeleteFile}
        onUploadFile={() => fileInputRef.current?.click()}
        onResetWorkspace={() => {
          setStore((prev) => ({ ...prev, workspace: { ...DEFAULT_WORKSPACE } }));
          workspaceRef.current = { ...DEFAULT_WORKSPACE };
          setActiveFile('app.py');
          setDraftContent(DEFAULT_WORKSPACE['app.py']);
          setFileHistory({});
          notify('Workspace reset to starter files');
        }}
        pendingTaskCount={pendingTaskCount}
        onOpenPod={() => setPodOpen((o) => !o)}
        onOpenStudio={openStudio}
        onOpenSecurity={() => openSettings('security')}
        onOpenSettings={() => openSettings('general')}
        onOpenFeedback={() => setFeedbackOpen(true)}
        onSwitchToCode={() => switchMode('code')}
        checklist={store.checklist}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full relative z-10 bg-transparent">
        <TopBar
          viewMode={viewMode}
          chatTitle={activeChat.title}
          podOpen={podOpen}
          showCodePane={showCodePane}
          festiveMode={store.settings.festiveMode ?? true}
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
          onSwitchMode={switchMode}
          onOpenPalette={() => setPaletteOpen(true)}
          onTogglePod={() => setPodOpen((o) => !o)}
          onOpenStudio={openStudio}
          onOpenSecurity={() => openSettings('security')}
          onToggleFestive={() => {
            const next = !(store.settings.festiveMode ?? true);
            updateSettings({ festiveMode: next });
            notify(next ? 'Festive mode on' : 'Festive mode off');
          }}
          onToggleCodePane={() => setShowCodePane((s) => !s)}
          onExportConversation={handleExportConversation}
          onExportWorkspaceJson={() => {
            exportProjectJson(store.workspace);
            notify('Downloaded workspace backup');
          }}
          onCopyTranscript={handleCopyTranscript}
        />

        <div ref={splitPane.splitRef} className="flex-1 flex min-h-0 overflow-hidden bg-transparent">
          <div
            className={`flex-1 flex flex-col min-w-0 h-full transition-colors duration-200 ${
              viewMode === 'code' && (store.settings.codeTheme ?? 'carbon') !== 'aurora'
                ? 'bg-transparent'
                : 'bg-[#F5F4FB]/42 dark:bg-[#070814]/38'
            }`}
          >
            <ChatFeed
              scrollRef={scrollRef}
              viewMode={viewMode}
              messages={activeChat.messages}
              elapsedTicker={elapsedTicker}
              trackEnabled={trackEnabled}
              voiceEnabled={voiceEnabled}
              speakingMsgId={speakingMsgId}
              onSelectStarter={(starter) => {
                setPrompt(starter);
                textareaRef.current?.focus();
              }}
              onOpenCode={handleOpenCodeFromMarkdown}
              onSpeak={speakText}
              onRetry={handleRetryMessage}
              onEditUserMessage={handleEditUserMessage}
              onDeleteMessage={handleDeleteMessage}
              onNotify={notify}
            />

            <Composer
              textareaRef={textareaRef}
              viewMode={viewMode}
              prompt={prompt}
              attachments={attachments}
              settings={store.settings}
              externalProviders={externalProviders}
              isGenerating={isGenerating}
              activePhase={activePendingMsg?.phase}
              voiceEnabled={voiceEnabled}
              isListening={isListening}
              secretWarning={secretWarning}
              onPromptChange={(value) => {
                setPrompt(value);
                if (secretWarning) setSecretWarning(null);
              }}
              onAddImages={(imgs) => setAttachments((prev) => [...prev, ...imgs].slice(0, 4))}
              onRemoveImage={(id) => setAttachments((prev) => prev.filter((i) => i.id !== id))}
              onSend={(override, forceMode, skipSecret) => {
                void sendMessage(override, forceMode, skipSecret);
              }}
              onStop={stopGeneration}
              onUploadClick={() => fileInputRef.current?.click()}
              onOpenMuse={(goal) => {
                setMuseGoal(goal);
                setMuseOpen(true);
              }}
              onUpdateSettings={updateSettings}
              onToggleVoice={() => toggleVoiceInput(prompt, setPrompt)}
              onDismissSecretWarning={() => setSecretWarning(null)}
              onNotify={notify}
            />
          </div>

          {showCodePane && (
            <div
              ref={splitPane.resizerRef}
              onPointerDown={splitPane.onPointerDown}
              onPointerMove={splitPane.onPointerMove}
              onPointerUp={splitPane.onPointerUp}
              onPointerCancel={splitPane.onPointerUp}
              onDoubleClick={() => updateSettings({ previewPaneWidth: 44 })}
              className="hidden lg:block w-1 cursor-col-resize hover:bg-[#8B5CF6]/55 transition-colors shrink-0"
              title="Drag to resize · Double-click to reset"
            />
          )}

          <CodePane
            visible={showCodePane}
            widthPct={store.settings.previewPaneWidth}
            activeFile={activeFile}
            openTabs={openTabs}
            content={draftContent}
            paneTab={paneTab}
            canUndo={Boolean(activeBucket && activeBucket.undo.length > 0)}
            canRedo={Boolean(activeBucket && activeBucket.redo.length > 0)}
            isDirty={isDirty}
            editorFontSize={store.settings.editorFontSize}
            editorWordWrap={store.settings.editorWordWrap}
            codeTheme={store.settings.codeTheme ?? 'carbon'}
            checkResult={checkResult}
            onSelectTab={(path) => selectWorkspaceFile(path, true)}
            onCloseTab={closeFileTab}
            onTabChange={setPaneTab}
            onChange={handleEditorChange}
            onSave={handleSaveEditor}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onExport={handleExportActiveFile}
            onCreateFile={() => setNewFileOpen(true)}
            onRunChecks={() => void handleRunWorkspaceCheck()}
            onDismissCheck={() => setCheckResult(null)}
            onClose={() => setShowCodePane(false)}
          />
        </div>
      </div>

      <PodDrawer
        open={podOpen}
        onClose={() => setPodOpen(false)}
        tasks={store.podTasks}
        config={store.podConfig}
        onAddTask={(text, tag = 'task') => {
          setStore((prev) => ({
            ...prev,
            podTasks: [
              {
                id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                text,
                tag,
                done: false,
                createdAt: Date.now(),
              },
              ...prev.podTasks,
            ],
          }));
          notify('Task added');
        }}
        onToggleTask={(id) => {
          setStore((prev) => ({
            ...prev,
            podTasks: prev.podTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
          }));
        }}
        onDeleteTask={(id) => {
          setStore((prev) => ({ ...prev, podTasks: prev.podTasks.filter((t) => t.id !== id) }));
        }}
        onClearDone={() => {
          setStore((prev) => ({ ...prev, podTasks: prev.podTasks.filter((t) => !t.done) }));
        }}
        onSaveConfig={(cfg: PodConfig) => {
          setStore((prev) => ({ ...prev, podConfig: cfg }));
          notify('Pod rules saved');
        }}
        onRoutePrompt={(text, mode, autoSend) => {
          switchMode(mode);
          if (autoSend) void sendMessage(text, mode);
          else setPrompt(text);
        }}
        onQuickAction={(action) => {
          if (action === 'theme') {
            updateSettings({ theme: store.settings.theme === 'dark' ? 'light' : 'dark' });
          } else if (action === 'studio') {
            openStudio();
          } else if (action === 'settings') {
            openSettings('general');
          } else if (action === 'feedback') {
            setFeedbackOpen(true);
          }
        }}
      />

      <DevStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        workspaceFiles={store.workspace}
        onNotify={notify}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        initialTab={settingsInitialTab}
        settings={store.settings}
        skills={store.skills}
        plugins={store.plugins}
        providers={providers}
        onProvidersRefresh={setProviders}
        onUpdateSettings={updateSettings}
        onToggleSkill={(id) => {
          setStore((prev) => ({
            ...prev,
            skills: prev.skills.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
          }));
        }}
        onAddSkill={(skill) => {
          const created = {
            ...skill,
            id: `skill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            enabled: true,
            custom: true,
          };
          setStore((prev) => ({
            ...prev,
            skills: [...prev.skills, created],
          }));
          notify(`Added skill: ${skill.name}`);
        }}
        onDeleteSkill={(id) => {
          setStore((prev) => ({
            ...prev,
            skills: prev.skills.filter((s) => s.id !== id),
          }));
          notify('Custom skill removed');
        }}
        onSaveSkillAsMd={(skill) => {
          const slug =
            skill.name
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '_')
              .replace(/^_+|_+$/g, '') || 'custom';
          const filename = `skill_${slug}.md`;
          const md = `# ${skill.name}\n\n${skill.description}\n\n## Instructions\n\n${skill.prompt}\n`;
          writeWorkspaceFile(filename, md, true);
          setActiveFile(filename);
          setDraftContent(md);
          setSettingsOpen(false);
          setViewMode('code');
          setShowCodePane(true);
          notify(`Saved ${filename} to workspace`);
        }}
        onTogglePlugin={(id) => {
          setStore((prev) => ({
            ...prev,
            plugins: prev.plugins.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)),
          }));
        }}
        onAddPlugin={(plugin) => {
          const created = {
            ...plugin,
            id: `plugin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            enabled: true,
            custom: true,
          };
          setStore((prev) => ({
            ...prev,
            plugins: [...prev.plugins, created],
          }));
          notify(`Added plugin: ${plugin.name}`);
        }}
        onDeletePlugin={(id) => {
          setStore((prev) => ({
            ...prev,
            plugins: prev.plugins.filter((p) => p.id !== id),
          }));
          notify('Custom plugin removed');
        }}
        onExportProject={() => {
          exportProjectJson(store.workspace);
          notify('Downloaded workspace backup');
        }}
        onImportProject={(files) => {
          const sanitized: Record<string, string> = {};
          for (const [rawPath, content] of Object.entries(files)) {
            const safe = sanitizeWorkspacePath(rawPath);
            if (safe) sanitized[safe] = content;
          }
          const count = Object.keys(sanitized).length;
          if (count === 0) {
            notify('Backup contained no valid workspace files.');
            return;
          }
          setStore((prev) => {
            const nextWs = { ...prev.workspace, ...sanitized };
            workspaceRef.current = nextWs;
            return { ...prev, workspace: nextWs };
          });
          const first = Object.keys(sanitized)[0];
          setActiveFile(first);
          setOpenTabs((tabs) => (tabs.includes(first) ? tabs : [...tabs, first].slice(-10)));
          setDraftContent(sanitized[first]);
          notify(`Imported ${count} file${count === 1 ? '' : 's'}`);
        }}
        onResetAllData={() => {
          clearWorkspaceState();
          const fresh = getDefaultState();
          setStore(fresh);
          workspaceRef.current = fresh.workspace;
          setActiveFile('app.py');
          setDraftContent(fresh.workspace['app.py']);
          setFileHistory({});
          notify('Workspace reset');
        }}
      />

      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        entries={store.feedback}
        onSubmit={(entry: Omit<FeedbackEntry, 'id' | 'date'>) => {
          setStore((prev) => ({
            ...prev,
            feedback: [
              { ...entry, id: `fb_${Date.now()}`, date: new Date().toLocaleDateString() },
              ...prev.feedback,
            ].slice(0, 20),
          }));
        }}
        onNotify={notify}
      />

      <NewFileModal
        open={newFileOpen}
        onClose={() => setNewFileOpen(false)}
        onCreate={handleCreateFile}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        chats={store.chats}
        files={Object.keys(store.workspace).sort()}
        onSelectChat={(id, mode) => {
          setViewMode(mode);
          setShowCodePane(mode === 'code');
          setStore((prev) => ({ ...prev, activeChatId: id }));
        }}
        onSelectFile={(path) => {
          setViewMode('code');
          selectWorkspaceFile(path, true);
        }}
        onNewChat={() => createNewChat(viewMode)}
        onSwitchMode={switchMode}
        onToggleTheme={() =>
          updateSettings({ theme: store.settings.theme === 'dark' ? 'light' : 'dark' })
        }
        onToggleFestive={() => {
          const next = !(store.settings.festiveMode ?? true);
          updateSettings({ festiveMode: next });
          notify(next ? 'Festive mode on' : 'Festive mode off');
        }}
        onTogglePreview={() => setShowCodePane((s) => !s)}
        onRunChecks={() => void handleRunWorkspaceCheck()}
        onExportMarkdown={handleExportConversation}
        onOpenMuse={() => {
          setMuseGoal(undefined);
          setMuseOpen(true);
        }}
        onOpenStudio={openStudio}
        onOpenPod={() => setPodOpen((o) => !o)}
        onOpenSettings={() => openSettings('general')}
      />

      <MuseAgentModal
        open={museOpen}
        onClose={() => setMuseOpen(false)}
        initialGoal={museGoal}
        settings={store.settings}
        workspace={store.workspace}
        onWriteWorkspaceFile={(path, content, openPreview) => {
          writeWorkspaceFile(path, content, openPreview);
          setActiveFile(path);
          setDraftContent(content);
          setViewMode('code');
          setShowCodePane(true);
        }}
        onOpenCodeFile={(path) => {
          setActiveFile(path);
          setDraftContent(store.workspace[path] ?? '');
          setViewMode('code');
          setShowCodePane(true);
        }}
        onNotify={notify}
      />

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-[#0E0E1A]/95 dark:bg-[#F1F0F8] text-[#F1F0F8] dark:text-[#0E0E1A] border border-[#2B2848] dark:border-transparent text-xs font-medium shadow-xl pointer-events-none backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}
