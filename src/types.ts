export type ViewMode = 'chat' | 'code';
export type PaneTab = 'code' | 'preview';
export type ThemeMode = 'dark' | 'light';
export type CodeThemeMode = 'carbon' | 'blueprint' | 'forest' | 'aurora';
export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';
export type ProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'deepseek'
  | 'mistral'
  | 'openrouter'
  | 'xai'
  | 'together'
  | 'fireworks'
  | 'cohere'
  | 'perplexity'
  | 'huggingface'
  | 'nvidia'
  | 'cerebras'
  | 'sambanova'
  | 'custom';

export type ModelId =
  | 'gemini-helium'
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'deepseek'
  | 'mistral'
  | 'openrouter'
  | 'xai'
  | 'together'
  | 'fireworks'
  | 'cohere'
  | 'perplexity'
  | 'huggingface'
  | 'nvidia'
  | 'cerebras'
  | 'sambanova'
  | 'custom';

export type SlotHealth = 'active' | 'standby' | 'dropped' | 'unconfigured';

export interface CredentialSlotPublic {
  index: number;
  envKey: string;
  masked: string;
  configured: boolean;
  status: SlotHealth;
  lastErrorCode?: number;
  lastUsedAt?: number;
}

export interface ProviderStatus {
  id: ProviderId;
  label: string;
  envKeys: string[];
  model: string;
  recommendedModels?: string[];
  endpoint?: string;
  configured: boolean;
  supportsCodeMode: boolean;
  supportsSearch: boolean;
  slots?: CredentialSlotPublic[];
}


export interface SourceCitation {
  url: string;
  title?: string;
}

export interface ToolExecutionRecord {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  durationMs: number;
}

export interface TrackStep {
  label: string;
  detail?: string;
  durationMs?: number;
  kind: 'think' | 'tool' | 'command' | 'search';
}

export interface ChatImageAttachment {
  id: string;
  name: string;
  mimeType: string;
  data: string; // raw base64 without data: prefix
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  elapsedMs?: number;
  pending?: boolean;
  error?: string;
  images?: ChatImageAttachment[];
  tools?: ToolExecutionRecord[];
  track?: TrackStep[];
  sources?: SourceCitation[];
  phase?: string;
  phaseDetail?: string;
}

export interface ChatThread {
  id: string;
  mode: ViewMode;
  title: string;
  pinned?: boolean;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface SkillItem {
  id: string;
  name: string;
  description: string;
  prompt: string;
  enabled: boolean;
  category?: string;
  custom?: boolean;
}

export interface ExtensionItem {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  custom?: boolean;
}

export interface PodTask {
  id: string;
  text: string;
  tag: string;
  done: boolean;
  createdAt: number;
}

export interface PodConfig {
  defaultRoute: ViewMode;
  autoSend: boolean;
  codeKeywords: string;
  taskKeywords: string;
}

export interface FeedbackEntry {
  id: string;
  category: string;
  rating: number;
  subject: string;
  message: string;
  date: string;
}

export interface FileHistoryBucket {
  undo: string[];
  redo: string[];
}

export interface AppSettings {
  profileName: string;
  model: ModelId;
  thinkingLevel: ThinkingLevel;
  enableSearch: boolean;
  autoSwitchCode: boolean;
  autoSpeak: boolean;
  ambientSnow: boolean;
  voiceLang: string;
  customBehavior: string;
  theme: ThemeMode;
  codeTheme?: CodeThemeMode;
  previewPaneWidth: number;
  customModelIds?: Partial<Record<ProviderId, string>>;
  festiveMode?: boolean;
  editorFontSize?: 12 | 13 | 14;
  editorWordWrap?: boolean;
}

export type ExportFormat = 'native' | 'pdf' | 'png' | 'svg' | 'doc' | 'txt' | 'md' | 'csv' | 'json';

export interface OnboardingChecklist {
  sentFirstMessage: boolean;
  openedCodeMode: boolean;
  openedStudio: boolean;
  ranCheck: boolean;
}

export interface WorkspaceState {
  chats: ChatThread[];
  activeChatId: string;
  workspace: Record<string, string>;
  skills: SkillItem[];
  plugins: ExtensionItem[];
  settings: AppSettings;
  podTasks: PodTask[];
  podConfig: PodConfig;
  feedback: FeedbackEntry[];
  checklist: OnboardingChecklist;
}
