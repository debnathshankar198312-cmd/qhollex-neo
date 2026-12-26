import { DEFAULT_CHECKLIST, DEFAULT_PLUGINS, DEFAULT_POD_CONFIG, DEFAULT_SETTINGS, DEFAULT_SKILLS, DEFAULT_WORKSPACE, createChatId } from './defaults';
import type { ChatThread, WorkspaceState } from '../types';

const STORAGE_KEY = 'qholax_neo_v2_state';

function createInitialChat(mode: 'chat' | 'code'): ChatThread {
  return {
    id: createChatId(),
    mode,
    title: mode === 'code' ? 'New code session' : 'New chat',
    messages: [],
    updatedAt: Date.now(),
  };
}

export function getDefaultState(): WorkspaceState {
  const initialChat = createInitialChat('chat');
  const initialCode = createInitialChat('code');
  return {
    chats: [initialChat, initialCode],
    activeChatId: initialChat.id,
    workspace: { ...DEFAULT_WORKSPACE },
    skills: DEFAULT_SKILLS.map((s) => ({ ...s })),
    plugins: DEFAULT_PLUGINS.map((p) => ({ ...p })),
    settings: { ...DEFAULT_SETTINGS },
    podTasks: [],
    podConfig: { ...DEFAULT_POD_CONFIG },
    feedback: [],
    checklist: { ...DEFAULT_CHECKLIST },
  };
}

export function loadWorkspaceState(): WorkspaceState {
  const fallback = getDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;

    const chats = Array.isArray(parsed.chats) && parsed.chats.length > 0
      ? parsed.chats.map((c) => ({
          ...c,
          mode: (c.mode === 'code' ? 'code' : 'chat') as 'chat' | 'code',
          title: typeof c.title === 'string' && c.title.trim() ? c.title : 'Untitled',
          messages: Array.isArray(c.messages)
            ? c.messages.map((m) => ({ ...m, pending: false }))
            : [],
          updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : Date.now(),
          pinned: Boolean(c.pinned),
        }))
      : fallback.chats;

    const validActive = chats.some((c) => c.id === parsed.activeChatId)
      ? (parsed.activeChatId as string)
      : chats[0].id;

    const storedSkills =
      Array.isArray(parsed.skills) && parsed.skills.length > 0 ? parsed.skills : [];
    const skillIds = new Set(storedSkills.map((s) => s.id));
    const mergedSkills =
      storedSkills.length > 0
        ? [
            ...storedSkills,
            ...DEFAULT_SKILLS.filter((d) => !skillIds.has(d.id)).map((d) => ({ ...d })),
          ]
        : fallback.skills;

    const storedWorkspace =
      parsed.workspace && typeof parsed.workspace === 'object' && Object.keys(parsed.workspace).length > 0
        ? { ...parsed.workspace }
        : { ...fallback.workspace };
    for (const [key, val] of Object.entries(DEFAULT_WORKSPACE)) {
      if (key.endsWith('.md') && !(key in storedWorkspace)) {
        storedWorkspace[key] = val;
      }
    }

    const rawSettings = (parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}) as Partial<WorkspaceState['settings']>;
    const normalizedSettings: WorkspaceState['settings'] = {
      profileName: typeof rawSettings.profileName === 'string' ? rawSettings.profileName : DEFAULT_SETTINGS.profileName,
      model: typeof rawSettings.model === 'string' ? rawSettings.model : DEFAULT_SETTINGS.model,
      thinkingLevel:
        typeof rawSettings.thinkingLevel === 'string'
          ? rawSettings.thinkingLevel
          : DEFAULT_SETTINGS.thinkingLevel,
      enableSearch:
        typeof rawSettings.enableSearch === 'boolean'
          ? rawSettings.enableSearch
          : DEFAULT_SETTINGS.enableSearch,
      autoSwitchCode:
        typeof rawSettings.autoSwitchCode === 'boolean'
          ? rawSettings.autoSwitchCode
          : DEFAULT_SETTINGS.autoSwitchCode,
      autoSpeak:
        typeof rawSettings.autoSpeak === 'boolean'
          ? rawSettings.autoSpeak
          : DEFAULT_SETTINGS.autoSpeak,
      ambientSnow:
        typeof rawSettings.ambientSnow === 'boolean'
          ? rawSettings.ambientSnow
          : DEFAULT_SETTINGS.ambientSnow,
      voiceLang:
        typeof rawSettings.voiceLang === 'string'
          ? rawSettings.voiceLang
          : DEFAULT_SETTINGS.voiceLang,
      customBehavior:
        typeof rawSettings.customBehavior === 'string'
          ? rawSettings.customBehavior
          : DEFAULT_SETTINGS.customBehavior,
      theme: rawSettings.theme === 'light' ? 'light' : 'dark',
      codeTheme:
        rawSettings.codeTheme === 'blueprint' ||
        rawSettings.codeTheme === 'forest' ||
        rawSettings.codeTheme === 'aurora' ||
        rawSettings.codeTheme === 'carbon'
          ? rawSettings.codeTheme
          : DEFAULT_SETTINGS.codeTheme,
      previewPaneWidth:
        typeof rawSettings.previewPaneWidth === 'number' && Number.isFinite(rawSettings.previewPaneWidth)
          ? rawSettings.previewPaneWidth
          : DEFAULT_SETTINGS.previewPaneWidth,
      customModelIds:
        rawSettings.customModelIds && typeof rawSettings.customModelIds === 'object'
          ? rawSettings.customModelIds
          : {},
      festiveMode:
        typeof rawSettings.festiveMode === 'boolean' ? rawSettings.festiveMode : true,
      editorFontSize:
        rawSettings.editorFontSize === 12 ||
        rawSettings.editorFontSize === 13 ||
        rawSettings.editorFontSize === 14
          ? rawSettings.editorFontSize
          : DEFAULT_SETTINGS.editorFontSize,
      editorWordWrap:
        typeof rawSettings.editorWordWrap === 'boolean'
          ? rawSettings.editorWordWrap
          : DEFAULT_SETTINGS.editorWordWrap,
    };

    const rawPod = (parsed.podConfig && typeof parsed.podConfig === 'object' ? parsed.podConfig : {}) as Partial<WorkspaceState['podConfig']>;
    const normalizedPodConfig: WorkspaceState['podConfig'] = {
      defaultRoute: rawPod.defaultRoute === 'code' ? 'code' : 'chat',
      autoSend: typeof rawPod.autoSend === 'boolean' ? rawPod.autoSend : DEFAULT_POD_CONFIG.autoSend,
      codeKeywords:
        typeof rawPod.codeKeywords === 'string'
          ? rawPod.codeKeywords
          : DEFAULT_POD_CONFIG.codeKeywords,
      taskKeywords:
        typeof rawPod.taskKeywords === 'string'
          ? rawPod.taskKeywords
          : DEFAULT_POD_CONFIG.taskKeywords,
    };

    const normalizedSkills = mergedSkills.map((s) => ({
      ...s,
      name: typeof s.name === 'string' ? s.name : 'Skill',
      description: typeof s.description === 'string' ? s.description : '',
      prompt: typeof s.prompt === 'string' ? s.prompt : '',
      enabled: Boolean(s.enabled),
    }));

    const basePlugins =
      Array.isArray(parsed.plugins) && parsed.plugins.length > 0 ? parsed.plugins : fallback.plugins;
    const normalizedPlugins = basePlugins.map((p) => ({
      ...p,
      name: typeof p.name === 'string' ? p.name : 'Plugin',
      description: typeof p.description === 'string' ? p.description : '',
      enabled: Boolean(p.enabled),
    }));

    return {
      chats,
      activeChatId: validActive,
      workspace: storedWorkspace,
      skills: normalizedSkills,
      plugins: normalizedPlugins,
      settings: normalizedSettings,
      podTasks: Array.isArray(parsed.podTasks) ? parsed.podTasks : [],
      podConfig: normalizedPodConfig,
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
      checklist: { ...DEFAULT_CHECKLIST, ...(parsed.checklist || {}) },
    };
  } catch {
    return fallback;
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    try {
      // Fallback: strip base64 image payloads if quota is exceeded so text history still persists
      const compact: WorkspaceState = {
        ...state,
        chats: state.chats.map((c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.images && m.images.length > 0 ? { ...m, images: undefined } : m
          ),
        })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors silently
    }
  }
}

export function clearWorkspaceState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
