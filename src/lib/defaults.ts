import type { AppSettings, ExtensionItem, OnboardingChecklist, PodConfig, SkillItem, ViewMode } from '../types';

export const DEFAULT_WORKSPACE: Record<string, string> = {
  'app.py': `from utils import format_currency

def calculate_total(items, discount_pct=0):
    """Return total order price after optional percentage discount."""
    subtotal = sum(item["price"] * item["qty"] for item in items)
    # BUG: subtracts flat discount_pct instead of percentage
    total = subtotal - discount_pct
    return round(max(0.0, total), 2)

def checkout(items, discount_pct=0):
    total = calculate_total(items, discount_pct)
    return f"Order total: {format_currency(total)}"
`,
  'utils.py': `import re

def format_currency(amount, symbol="$"):
    return f"{symbol}{amount:,.2f}"

def slugify(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
`,
  'test_app.py': `from app import calculate_total

def test_no_discount():
    items = [{"price": 20.0, "qty": 2}]
    assert calculate_total(items) == 40.0

def test_percentage_discount():
    items = [{"price": 50.0, "qty": 2}]
    assert calculate_total(items, discount_pct=10) == 90.0
`,
  'README.md': `# Qholax Neo Workspace

A modular AI workspace combining live **Chat**, **Code & Preview**, **Developer Studio**, and multi-provider server-side routing.

## Starter Code
- \`app.py\` — Order total calculation and checkout formatting (includes an intentional bug to practice fixing)
- \`utils.py\` — Currency and slug helpers
- \`test_app.py\` — Unit tests verifying discount behavior

## Documentation (\`.md\`)
- \`ARCHITECTURE.md\` — Modular frontend & server layout
- \`SKILLS.md\` — How built-in & custom Markdown skills work
- \`SECURITY.md\` — Server-side secret protection, failover & input guards
- \`API_PROVIDERS.md\` — Supported AI providers and secret slot names
- \`PROMPT_TEMPLATES.md\` — Reusable prompts for coding, reviews & writing
- \`CHANGELOG.md\` — Recent workspace updates
`,
  'ARCHITECTURE.md': `# Architecture Overview

Qholax Neo separates browser UI from server-side provider routes so credentials never reach the client bundle.

## Server (\`server/\`)
- \`server.ts\` — Slim Express + Vite entry point
- \`server/config.ts\` — Model allowlists, limits, and workspace tool schemas
- \`server/security.ts\` — Headers, rate limiters, same-origin check, SSRF guard & secret redaction
- \`server/failover.ts\` — Numbered secret slot tracking (\`_2\`, \`_3\`) with 429/401 auto-failover
- \`server/providers.ts\` — Gemini, Claude, OpenAI-compatible, and \`v1beta\` audio clients
- \`server/routes/\` — \`meta.ts\`, \`chat.ts\`, and \`media.ts\` (TTS, Transcribe, Embeddings)

## Client (\`src/\`)
- \`src/App.tsx\` — Lightweight workspace orchestrator
- \`src/components/\` — Focused UI components (\`AppRail\`, \`Sidebar\`, \`TopBar\`, \`ChatFeed\`, \`Composer\`, \`CodePane\`, \`SettingsModal\`, \`ProviderConsoleTab\`, \`SkillsManager\`, \`DevStudioModal\`, \`StudioAiTools\`)
- \`src/hooks/\` — \`useSpeech\`, \`useSplitPane\`
- \`src/lib/\` — \`chatClient.ts\`, \`workspaceTools.ts\`, \`defaults.ts\`, \`storage.ts\`, \`exporters.ts\`
`,
  'SKILLS.md': `# Skills Guide

Skills inject focused instructions into the assistant's system prompt so you can toggle specialized workflows on and off without rewriting prompts.

## Built-in Skills
- **Senior Code Reviewer** — Bugs, edge cases, and maintainability checks
- **Interface Craft** — Accessible typography, spacing, and responsive layouts
- **Security Auditor** — Input validation, secret handling, and threat checks
- **Test Engineer** — Unit, integration, and edge-case test generation
- **Technical Writer** — Crisp docs, READMEs, and structured guides
- **Refactor & Clean Code** — Reduce duplication and clarify module boundaries
- **Root-Cause Debugger** — Methodical diagnosis before patching
- **API & Backend Architect** — REST/SSE schemas, validation, and resilience
- **Performance Optimizer** — Bottleneck profiling and lean bundle/runtime habits
- **Product & Prompt Strategist** — Clear specs, checklists, and structured prompts
- **Step-by-Step Tutor** — Progressive learning with concise examples
- **Concise Replies** — Minimal filler, direct answers

## Creating a Custom Skill from Markdown
Open **Settings > Skills & Plugins > Add custom skill** and either type your instructions or click **Import .md** using this template:

\`\`\`markdown
# My Custom Skill
Short one-line description of what this skill focuses on.

Always structure database migrations safely with clear rollback steps and concise notes.
\`\`\`
`,
  'SECURITY.md': `# Security Safeguards

- **Server-only secrets**: API keys live solely in environment secrets (\`process.env\`) and are never exposed in client code or \`localStorage\`.
- **Same-origin protection**: State-changing \`/api/*\` endpoints verify request origin headers.
- **Per-route rate limiting**: Protects chat streaming, code loops, media synthesis, and connection tests.
- **Secret redaction**: Error logs and upstream messages strip common API key patterns before returning.
- **Secret-paste guard**: Flags pasted keys in the chat composer before they are transmitted.
- **SSRF protection**: Custom endpoints must use HTTPS and cannot target private/local IP ranges.
- **Path sanitization**: Workspace tools normalize relative paths and block traversal attempts.
- **Failover resilience**: HTTP \`429\` or \`401\` responses drop the affected slot and route to the next standby secret.

> Note: Modularizing browser files improves maintainability and clarity; real security always lives on the server.
`,
  'API_PROVIDERS.md': `# Supported AI Providers

Configure any provider below in the platform **Secrets** panel using its variable name. Add optional \`_2\` and \`_3\` suffixes (e.g., \`GROQ_API_KEY_2\`) to enable automatic failover on HTTP \`429\` or \`401\`.

| Provider | Primary Key Env | Optional Model Env | Default Model |
| --- | --- | --- | --- |
| Google Gemini | \`GEMINI_API_KEY\` | — | \`gemini-helium\`, \`gemini-4-hydrogen\`, \`gemini-3.5-flash-lite\` |
| Anthropic (Claude) | \`ANTHROPIC_API_KEY\` | \`ANTHROPIC_MODEL\` | \`claude-3-5-sonnet-latest\` |
| OpenAI (ChatGPT) | \`OPENAI_API_KEY\` | \`OPENAI_MODEL\` | \`gpt-4o-mini\` |
| Groq | \`GROQ_API_KEY\` | \`GROQ_MODEL\` | \`llama-3.3-70b-versatile\` |
| DeepSeek | \`DEEPSEEK_API_KEY\` | \`DEEPSEEK_MODEL\` | \`deepseek-chat\` |
| Mistral | \`MISTRAL_API_KEY\` | \`MISTRAL_MODEL\` | \`mistral-small-latest\` |
| OpenRouter | \`OPENROUTER_API_KEY\` | \`OPENROUTER_MODEL\` | \`meta-llama/llama-3.3-70b-instruct\` |
| xAI (Grok) | \`XAI_API_KEY\` | \`XAI_MODEL\` | \`grok-2-latest\` |
| Together AI | \`TOGETHER_API_KEY\` | \`TOGETHER_MODEL\` | \`meta-llama/Llama-3.3-70B-Instruct-Turbo\` |
| Fireworks AI | \`FIREWORKS_API_KEY\` | \`FIREWORKS_MODEL\` | \`accounts/fireworks/models/llama-v3p3-70b-instruct\` |
| Cohere | \`COHERE_API_KEY\` | \`COHERE_MODEL\` | \`command-a-03-2025\` |
| Perplexity | \`PERPLEXITY_API_KEY\` | \`PERPLEXITY_MODEL\` | \`sonar-pro\` |
| Hugging Face | \`HF_API_KEY\` | \`HF_MODEL\` | \`meta-llama/Llama-3.3-70B-Instruct\` |
| NVIDIA NIM | \`NVIDIA_API_KEY\` | \`NVIDIA_MODEL\` | \`meta/llama-3.3-70b-instruct\` |
| Cerebras | \`CEREBRAS_API_KEY\` | \`CEREBRAS_MODEL\` | \`llama-3.3-70b\` |
| SambaNova | \`SAMBANOVA_API_KEY\` | \`SAMBANOVA_MODEL\` | \`Meta-Llama-3.3-70B-Instruct\` |
| Custom OpenAI-Compatible | \`CUSTOM_API_KEY\` | \`CUSTOM_API_BASE_URL\`, \`CUSTOM_API_MODEL\` | User-defined |

## Free-Tier Studio Tools (Gemini)
- \`gemini-3.8-flash-lite-tts\` — Fast text-to-speech WAV synthesis
- \`gemini-3.8-flash-tts\` — Expressive voice synthesis
- \`gemini-3.5-transcribe\` — Audio-to-text transcription
- \`gemini-embedding-2\` — Semantic text embeddings & similarity
`,
  'PROMPT_TEMPLATES.md': `# Prompt Templates

## Code Review
> Review \`app.py\` for logic bugs, missing edge cases, and readability improvements. Explain each issue in one line before applying a minimal fix.

## Test Coverage
> Inspect \`utils.py\` and write thorough unit tests covering normal inputs, boundary values, empty inputs, and invalid types.

## Architecture Spec
> Outline a modular folder structure, API contract, and security checklist for [feature name]. Keep each section concise.

## Bug Investigation
> Reproduce the failure mentally, list the top 3 likely root causes in order of probability, and verify the root cause before editing code.
`,
  'CHANGELOG.md': `# Changelog

## Workspace Updates
- Expanded **Skills** library to 12 built-in presets with custom skill & plugin creation, \`.md\` import, and save-to-workspace export.
- Added starter Markdown guides: \`ARCHITECTURE.md\`, \`SKILLS.md\`, \`SECURITY.md\`, \`API_PROVIDERS.md\`, \`PROMPT_TEMPLATES.md\`, and \`CHANGELOG.md\`.
- Added **Providers & Security** console with multi-provider routing (Gemini, Claude, ChatGPT, Groq, DeepSeek, Mistral, OpenRouter, xAI, Custom) and server-side auto-failover slots.
- Added free-tier **Gemini 4 Hydrogen**, **Voice (TTS)**, **Transcribe**, and **Embeddings** tools inside Developer Studio.
- Split backend and frontend into focused modular files under \`server/\` and \`src/\`.
`,
};

export const DEFAULT_SKILLS: SkillItem[] = [
  {
    id: 'reviewer',
    name: 'Senior Code Reviewer',
    category: 'Code',
    description: 'Catch subtle bugs, edge cases, and maintainability issues early.',
    prompt: 'Review code carefully for bugs, edge cases, and clean structure.',
    enabled: true,
  },
  {
    id: 'ui_craft',
    name: 'Interface Craft',
    category: 'Design',
    description: 'Prioritize accessible typography, spacing, and responsive layouts.',
    prompt: 'When generating HTML/UI, produce polished, responsive, accessible layouts with crisp visual hierarchy.',
    enabled: true,
  },
  {
    id: 'security_auditor',
    name: 'Security Auditor',
    category: 'Security',
    description: 'Check input validation, auth boundaries, injection risks, and secret hygiene.',
    prompt: 'Audit code for security vulnerabilities: validate untrusted inputs, avoid raw HTML injection, never hardcode secrets, and check authorization.',
    enabled: false,
  },
  {
    id: 'test_engineer',
    name: 'Test Engineer',
    category: 'Code',
    description: 'Write thorough unit and edge-case tests alongside code changes.',
    prompt: 'Think like a QA engineer: cover happy paths, boundary conditions, empty inputs, and error cases with clean automated tests.',
    enabled: false,
  },
  {
    id: 'debug_detective',
    name: 'Root-Cause Debugger',
    category: 'Code',
    description: 'Trace symptoms to the exact root cause before making minimal patches.',
    prompt: 'Diagnose bugs methodically by isolating the root cause first, explaining it clearly, and applying the smallest safe fix.',
    enabled: false,
  },
  {
    id: 'refactor_pro',
    name: 'Refactor & Clean Code',
    category: 'Code',
    description: 'Improve modularity, naming, and readability without breaking behavior.',
    prompt: 'Keep modules focused, eliminate unnecessary duplication, use clear naming, and preserve existing behavior during refactors.',
    enabled: false,
  },
  {
    id: 'api_architect',
    name: 'API & Backend Architect',
    category: 'Backend',
    description: 'Design resilient REST/SSE APIs with strict schemas and clear error contracts.',
    prompt: 'Design APIs with clear contracts, consistent status codes, strict request validation, timeouts, and graceful error handling.',
    enabled: false,
  },
  {
    id: 'perf_tuner',
    name: 'Performance Optimizer',
    category: 'Backend',
    description: 'Identify hot paths, unnecessary re-renders, and memory/network waste.',
    prompt: 'Flag performance bottlenecks, algorithmic complexity issues, redundant network calls, and unnecessary renders with concrete fixes.',
    enabled: false,
  },
  {
    id: 'doc_writer',
    name: 'Technical Writer',
    category: 'Docs',
    description: 'Draft scannable READMEs, guides, and structured Markdown documentation.',
    prompt: 'Write crisp, well-structured Markdown documentation with clear headings, concise examples, and zero fluff.',
    enabled: false,
  },
  {
    id: 'prompt_designer',
    name: 'Product & Prompt Strategist',
    category: 'Planning',
    description: 'Break vague goals into concrete specs, checklists, and clear prompts.',
    prompt: 'Turn broad goals into structured action plans with clear scope, assumptions, trade-offs, and crisp acceptance criteria.',
    enabled: false,
  },
  {
    id: 'tutor',
    name: 'Step-by-Step Tutor',
    category: 'Learning',
    description: 'Break unfamiliar concepts down into clear progressive examples.',
    prompt: 'Explain concepts step by step with short practical examples.',
    enabled: false,
  },
  {
    id: 'concise',
    name: 'Concise Replies',
    category: 'Style',
    description: 'Keep explanations direct, crisp, and free of filler.',
    prompt: 'Keep answers concise and direct.',
    enabled: false,
  },
];

export const DEFAULT_PLUGINS: ExtensionItem[] = [
  {
    id: 'slash',
    name: 'Slash Commands',
    description: 'Enable /new, /code, /chat, /studio, /pod, /theme, and /export.',
    enabled: true,
  },
  {
    id: 'track',
    name: 'Execution Timeline',
    description: 'Display collapsible tool calls and elapsed durations on replies.',
    enabled: true,
  },
  {
    id: 'voice',
    name: 'Voice Input & Speech',
    description: 'Enable microphone dictation and read-aloud playback.',
    enabled: true,
  },
];

export const DEFAULT_CHECKLIST: OnboardingChecklist = {
  sentFirstMessage: false,
  openedCodeMode: false,
  openedStudio: false,
  ranCheck: false,
};

export const DEFAULT_SETTINGS: AppSettings = {
  profileName: 'Workspace User',
  model: 'gemini-helium',
  thinkingLevel: 'medium',
  enableSearch: false,
  autoSwitchCode: true,
  autoSpeak: false,
  ambientSnow: true,
  voiceLang: 'en-US',
  customBehavior: '',
  theme: 'dark',
  codeTheme: 'carbon',
  previewPaneWidth: 44,
  editorFontSize: 13,
  editorWordWrap: false,
};

export const DEFAULT_POD_CONFIG: PodConfig = {
  defaultRoute: 'chat',
  autoSend: true,
  codeKeywords:
    'code, build, html, css, js, javascript, python, script, app, bug, fix, api, function, component, website, ui, database, sql, svg, debug, refactor, react, game, calculator, page, form, typescript',
  taskKeywords: 'task:, todo:, add task, remind me, remember to, checklist, schedule',
};

export const STARTER_PROMPTS: Record<ViewMode, Array<{ title: string; subtitle: string; prompt: string }>> = {
  chat: [
    {
      title: 'Plan a full-stack project',
      subtitle: 'Architecture, folder structure, and milestones',
      prompt: 'Help me design a clean architecture for a personal bookmark manager web app.',
    },
    {
      title: 'Explain an algorithm simply',
      subtitle: 'Clear intuition with a short code walkthrough',
      prompt: 'Explain how binary search works and when it beats a hash map lookup.',
    },
    {
      title: 'Debug a tricky concept',
      subtitle: 'Clarify React hooks, closures, or async flows',
      prompt: 'Why do stale closures happen in React useEffect hooks, and how do I prevent them?',
    },
    {
      title: 'Draft crisp documentation',
      subtitle: 'Turn rough notes into structured Markdown',
      prompt: 'Write a concise README template for a TypeScript CLI tool with usage examples.',
    },
  ],
  code: [
    {
      title: 'Find & fix the bug',
      subtitle: 'Inspect app.py, patch the discount bug, run tests',
      prompt: 'Find and fix the bug in app.py, then run the tests to verify it passes.',
    },
    {
      title: 'Build an interactive calculator',
      subtitle: 'Create calculator.html with live preview',
      prompt: 'Build a sleek interactive calculator app in calculator.html with keyboard support.',
    },
    {
      title: 'Add edge-case unit tests',
      subtitle: 'Expand test_app.py with empty cart & 100% discount',
      prompt: 'Add edge-case unit tests to test_app.py for empty carts, 0% discount, and 100% discount.',
    },
    {
      title: 'Design an SVG geometric logo',
      subtitle: 'Generate logo.svg and preview it instantly',
      prompt: 'Create a minimalist geometric vector logo for Qholax Neo in logo.svg.',
    },
  ],
};

export function createChatId(): string {
  return `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.max(1, Math.round(ms))}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}
