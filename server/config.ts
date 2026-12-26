export const IS_PROD = process.env.NODE_ENV === 'production';
export const PORT = IS_PROD ? (Number(process.env.PORT) || 3000) : 3000;

export const ALLOWED_MODELS = new Set([
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'openai',
  'anthropic',
  'groq',
  'deepseek',
  'mistral',
  'openrouter',
  'xai',
  'together',
  'fireworks',
  'cohere',
  'perplexity',
  'huggingface',
  'nvidia',
  'cerebras',
  'sambanova',
  'custom',
]);

export const FREE_TIER_TTS_MODELS = new Set([
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
]);

export const FREE_TIER_SPECIALIZED_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
  'gemini-3.5-transcribe',
  'gemini-embedding-2',
];

export const ALLOWED_THINKING_LEVELS = new Set(['minimal', 'low', 'medium', 'high']);

export const MAX_BODY_SIZE = '8mb';
export const MAX_AUDIO_BODY_SIZE = '15mb';
export const MAX_CHAT_MESSAGES = 24;
export const MAX_MESSAGE_CHARS = 24_000;
export const MAX_IMAGES_PER_MESSAGE = 4;
export const MAX_IMAGE_BASE64_CHARS = 5_500_000;
export const MAX_SYSTEM_CHARS = 4_000;
export const MAX_CODE_STEPS = 48;
export const MAX_TTS_CHARS = 4_000;
export const MAX_EMBED_TEXTS = 16;
export const REQUEST_TIMEOUT_MS = 60_000;

export const RATE_WINDOW_MS = 60_000;
export const CHAT_RATE_LIMIT = 30;
export const CODE_RATE_LIMIT = 60;
export const MEDIA_RATE_LIMIT = 20;

export const WORKSPACE_TOOLS = [
  {
    type: 'function' as const,
    name: 'list_files',
    description: 'List all files currently in the workspace.',
    parameters: { type: 'object', properties: {} },
  },
  {
    type: 'function' as const,
    name: 'read_file',
    description: 'Read numbered lines from a file in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Relative workspace file path (e.g. app.py)' },
        start_line: { type: 'integer', description: 'First line to read (1-indexed)' },
        end_line: { type: 'integer', description: 'Last line to read (1-indexed)' },
      },
      required: ['path'],
    },
  },
  {
    type: 'function' as const,
    name: 'write_file',
    description:
      'Create or overwrite a file in the workspace. HTML and SVG files automatically render in the live preview pane.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File name with extension (e.g. index.html, app.py, styles.css)' },
        content: { type: 'string', description: 'Complete file contents' },
      },
      required: ['path', 'content'],
    },
  },
  {
    type: 'function' as const,
    name: 'edit_file',
    description: 'Replace an exact unique occurrence of old_text with new_text in an existing file.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Target file path' },
        old_text: { type: 'string', description: 'Exact existing snippet to replace' },
        new_text: { type: 'string', description: 'Replacement snippet' },
      },
      required: ['path', 'old_text', 'new_text'],
    },
  },
  {
    type: 'function' as const,
    name: 'search_files',
    description: 'Search across workspace files using a regex pattern.',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Regular expression pattern' },
      },
      required: ['pattern'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_svg',
    description: 'Create a clean vector SVG graphic/logo/illustration file in the workspace and preview it live.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Filename ending in .svg' },
        svg: { type: 'string', description: 'Complete valid SVG markup' },
      },
      required: ['path', 'svg'],
    },
  },
  {
    type: 'function' as const,
    name: 'run_tests',
    description: 'Run workspace checks/tests (e.g. pytest test_app.py or inspect JavaScript syntax).',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Test command to execute' },
      },
      required: ['command'],
    },
  },
  {
    type: 'function' as const,
    name: 'export_pdf',
    description: 'Generate and download a formatted PDF document from a title and body text.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Document title' },
        content: { type: 'string', description: 'Plain text or markdown body' },
      },
      required: ['title', 'content'],
    },
  },
];
