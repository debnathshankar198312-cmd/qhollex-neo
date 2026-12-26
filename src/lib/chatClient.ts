import { executeWorkspaceTool, extractFirstCodeArtifact } from './workspaceTools';
import type {
  AppSettings,
  ChatMessage,
  SourceCitation,
  ToolExecutionRecord,
  TrackStep,
} from '../types';

export interface StreamChatOptions {
  settings: AppSettings;
  systemInstruction: string;
  messages: ChatMessage[];
  signal: AbortSignal;
  onDelta: (accumulated: string) => void;
  onSources: (sources: SourceCitation[]) => void;
}

export interface StreamChatResult {
  text: string;
  sources: SourceCitation[];
}

export async function streamChatCompletion({
  settings,
  systemInstruction,
  messages,
  signal,
  onDelta,
  onSources,
}: StreamChatOptions): Promise<StreamChatResult> {
  const res = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      model: settings.model,
      customModel: settings.customModelIds?.[
        settings.model === 'gemini-helium' ||
        settings.model === 'gemini-4-hydrogen' ||
        settings.model === 'gemini-3.5-flash-lite'
          ? 'gemini'
          : settings.model
      ],
      thinkingLevel: settings.thinkingLevel,
      enableSearch: settings.enableSearch,
      systemInstruction,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
        ...(m.role === 'user' && m.images && m.images.length > 0
          ? { images: m.images.map((img) => ({ mimeType: img.mimeType, data: img.data })) }
          : {}),
      })),
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }

  if (!res.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let sources: SourceCitation[] = [];

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() || '';

    for (const chunk of chunks) {
      const eventLine = chunk.split('\n').find((l) => l.startsWith('event: '));
      const dataLine = chunk.split('\n').find((l) => l.startsWith('data: '));
      if (!eventLine || !dataLine) continue;
      const eventName = eventLine.slice(7).trim();
      const data = JSON.parse(dataLine.slice(6));

      if (eventName === 'delta' && typeof data.text === 'string') {
        accumulated += data.text;
        onDelta(accumulated);
      } else if (eventName === 'sources' && Array.isArray(data.sources)) {
        sources = data.sources;
        onSources(sources);
      } else if (eventName === 'error') {
        throw new Error(data.message || 'Model error.');
      }
    }
  }

  return { text: accumulated, sources };
}

export interface RunCodeLoopOptions {
  settings: AppSettings;
  systemInstruction: string;
  history: ChatMessage[];
  userText: string;
  signal: AbortSignal;
  getFiles: () => Record<string, string>;
  writeFile: (path: string, content: string, openPreview?: boolean) => void;
  notify: (msg: string) => void;
  onPhase: (phase: string) => void;
  onProgress: (tools: ToolExecutionRecord[], track: TrackStep[]) => void;
  onRanCheck: () => void;
}

export interface RunCodeLoopResult {
  text: string;
  tools: ToolExecutionRecord[];
  track: TrackStep[];
  sources: SourceCitation[];
}

export async function runCodeToolLoop({
  settings,
  systemInstruction,
  history,
  userText,
  signal,
  getFiles,
  writeFile,
  notify,
  onPhase,
  onProgress,
  onRanCheck,
}: RunCodeLoopOptions): Promise<RunCodeLoopResult> {
  const steps: unknown[] = history.slice(-16).map((m) =>
    m.role === 'user'
      ? { type: 'user_input', content: [{ type: 'text', text: m.content }] }
      : { type: 'model_output', content: [{ type: 'text', text: m.content }] }
  );

  const toolRecords: ToolExecutionRecord[] = [];
  const trackSteps: TrackStep[] = [];
  let collectedSources: SourceCitation[] = [];
  let finalText = '';

  for (let stepIdx = 0; stepIdx < 10; stepIdx++) {
    const tStep = Date.now();
    onPhase(stepIdx === 0 ? 'Thinking through workspace...' : `Planning step ${stepIdx + 1}...`);

    const res = await fetch('/api/code/step', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        model: settings.model,
        thinkingLevel: settings.thinkingLevel,
        enableSearch: settings.enableSearch,
        systemInstruction,
        steps,
      }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
      throw new Error(errBody.error || `Request failed (${res.status})`);
    }

    const data = (await res.json()) as {
      text?: string;
      steps?: unknown[];
      functionCalls?: Array<{ id: string; name: string; arguments: Record<string, unknown> }>;
      sources?: SourceCitation[];
    };

    if (Array.isArray(data.sources) && data.sources.length > 0) {
      collectedSources = data.sources;
    }
    if (Array.isArray(data.steps)) {
      steps.push(...data.steps);
    }

    const calls = data.functionCalls || [];
    if (calls.length === 0) {
      finalText = data.text || 'Done.';
      trackSteps.push({
        label: 'Composed response',
        durationMs: Date.now() - tStep,
        kind: 'think',
      });

      const artifact = extractFirstCodeArtifact(finalText, userText);
      if (artifact && /\.(html?|svg)$/i.test(artifact.path) && !(artifact.path in getFiles())) {
        writeFile(artifact.path, artifact.content, true);
      }
      break;
    }

    for (const call of calls) {
      const callStart = Date.now();
      const label =
        typeof call.arguments?.path === 'string'
          ? `${call.name}(${call.arguments.path})`
          : typeof call.arguments?.command === 'string'
            ? `${call.name}(${call.arguments.command})`
            : call.name;

      onPhase(`Running ${label}`);

      const result = await executeWorkspaceTool(call.name, call.arguments || {}, {
        getFiles,
        writeFile,
        notify,
      });
      const durationMs = Date.now() - callStart;

      if (call.name === 'run_tests') {
        onRanCheck();
      }

      toolRecords.push({
        id: call.id,
        name: call.name,
        args: call.arguments || {},
        result,
        durationMs,
      });
      trackSteps.push({
        label: call.name === 'run_tests' ? 'Ran checks' : call.name,
        detail:
          typeof call.arguments?.path === 'string'
            ? call.arguments.path
            : typeof call.arguments?.command === 'string'
              ? call.arguments.command
              : undefined,
        durationMs,
        kind: call.name === 'run_tests' ? 'command' : 'tool',
      });

      steps.push({
        type: 'function_result',
        call_id: call.id,
        name: call.name,
        result: JSON.stringify(result),
      });

      onProgress([...toolRecords], [...trackSteps]);
    }
  }

  return { text: finalText, tools: toolRecords, track: trackSteps, sources: collectedSources };
}

export async function requestAutoTitle(userText: string, assistantText: string): Promise<string | null> {
  try {
    const res = await fetch('/api/chat/title', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userText: userText.slice(0, 800),
        assistantText: assistantText.slice(0, 800),
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string };
    const clean = typeof data.title === 'string' ? data.title.trim() : '';
    return clean.length > 0 ? clean : null;
  } catch {
    return null;
  }
}

