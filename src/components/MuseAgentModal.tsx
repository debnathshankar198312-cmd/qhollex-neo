import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  FileCode2,
  History,
  Loader2,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { streamChatCompletion } from '../lib/chatClient';
import { copyToClipboard } from '../lib/exporters';
import { sanitizeWorkspacePath } from '../lib/workspaceTools';
import type { AppSettings, ChatMessage } from '../types';

export type MuseStepKind = 'analyze' | 'draft' | 'write_file';
export type MuseStepStatus =
  | 'queued'
  | 'needs_approval'
  | 'running'
  | 'completed'
  | 'skipped'
  | 'failed';

export interface MuseStep {
  id: string;
  title: string;
  description: string;
  kind: MuseStepKind;
  targetFile?: string;
  requiresApproval: boolean;
  status: MuseStepStatus;
  output?: string;
  error?: string;
}

export interface MuseMission {
  id: string;
  goal: string;
  createdAt: number;
  status: 'planning' | 'running' | 'paused' | 'completed' | 'stopped';
  steps: MuseStep[];
}

interface MuseAgentModalProps {
  open: boolean;
  onClose: () => void;
  initialGoal?: string;
  settings: AppSettings;
  workspace: Record<string, string>;
  onWriteWorkspaceFile: (path: string, content: string, openPreview?: boolean) => void;
  onOpenCodeFile: (path: string) => void;
  onNotify: (msg: string) => void;
}

const STORAGE_KEY = 'qholax_muse_missions_v1';

const PLAYBOOKS: Array<{ title: string; subtitle: string; goal: string }> = [
  {
    title: 'Workspace Audit',
    subtitle: 'Review project files & suggest upgrades',
    goal: 'Inspect the current workspace files, identify security or quality improvements, and save an actionable AUDIT_REPORT.md summary.',
  },
  {
    title: 'Build Launch Page',
    subtitle: 'Draft copy & write a live HTML page',
    goal: 'Design a sleek single-page winter product launch website and save it as launch.html with interactive CTA buttons.',
  },
  {
    title: '7-Day Sprint Plan',
    subtitle: 'Break down milestones & export checklist',
    goal: 'Create a focused 7-day MVP shipping plan with daily goals, risks, and QA checks, then save it as SPRINT_PLAN.md.',
  },
  {
    title: 'Outreach Campaign',
    subtitle: 'Draft announcement email & social post',
    goal: 'Write a crisp product launch email and a short announcement post tailored for developers, ready to review before sending.',
  },
];

function loadMissions(): MuseMission[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 15) : [];
  } catch {
    return [];
  }
}

function saveMissions(missions: MuseMission[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(missions.slice(0, 15)));
  } catch {
    // Ignore storage quota issues
  }
}

function extractJsonPlan(raw: string): Array<{
  title: string;
  description: string;
  kind: MuseStepKind;
  targetFile?: string;
  requiresApproval: boolean;
}> | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();
  const start = candidate.indexOf('[');
  const end = candidate.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) return null;

  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1));
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.slice(0, 5).map((item, idx) => {
      const rec = item as Record<string, unknown>;
      const rawKind = String(rec.kind || 'draft');
      const kind: MuseStepKind =
        rawKind === 'analyze' || rawKind === 'write_file' ? rawKind : 'draft';
      const targetFile =
        kind === 'write_file' && typeof rec.targetFile === 'string' && rec.targetFile.trim()
          ? sanitizeWorkspacePath(rec.targetFile.trim()) ?? undefined
          : undefined;
      return {
        title: String(rec.title || `Step ${idx + 1}`).slice(0, 80),
        description: String(rec.description || 'Execute planned action.').slice(0, 240),
        kind,
        targetFile,
        requiresApproval: kind === 'write_file' ? true : Boolean(rec.requiresApproval),
      };
    });
  } catch {
    return null;
  }
}

function buildWorkspaceSnapshot(workspace: Record<string, string>): string {
  const names = Object.keys(workspace).sort();
  if (names.length === 0) return 'Workspace is currently empty.';
  const previews = names.slice(0, 8).map((name) => {
    const snippet = workspace[name].slice(0, 280).replace(/\s+/g, ' ');
    return `- ${name} (${workspace[name].length} chars): ${snippet}`;
  });
  return `Workspace files (${names.length}): ${names.join(', ')}\n\nSnippets:\n${previews.join('\n')}`;
}

function stripCodeFencesIfFullFile(content: string, filename: string): string {
  const trimmed = content.trim();
  const match = trimmed.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/);
  if (match) return match[1].trim() + '\n';
  if (filename.toLowerCase().endsWith('.html')) {
    const htmlMatch = trimmed.match(/```html\s*([\s\S]*?)```/i);
    if (htmlMatch) return htmlMatch[1].trim() + '\n';
  }
  return trimmed + '\n';
}

export function MuseAgentModal({
  open,
  onClose,
  initialGoal,
  settings,
  workspace,
  onWriteWorkspaceFile,
  onOpenCodeFile,
  onNotify,
}: MuseAgentModalProps) {
  const [missions, setMissions] = useState<MuseMission[]>(() => loadMissions());
  const [view, setView] = useState<'new' | 'active' | 'history'>('new');
  const [goalInput, setGoalInput] = useState('');
  const [autoApproveSafe, setAutoApproveSafe] = useState(true);
  const [activeMission, setActiveMission] = useState<MuseMission | null>(null);
  const [busyStepId, setBusyStepId] = useState<string | null>(null);
  const [planningError, setPlanningError] = useState<string | null>(null);
  const [savedFiles, setSavedFiles] = useState<Record<string, boolean>>({});
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    saveMissions(missions);
  }, [missions]);

  useEffect(() => {
    if (open && initialGoal && initialGoal.trim()) {
      setGoalInput(initialGoal.trim());
      setView('new');
    }
  }, [open, initialGoal]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const syncMission = useCallback((updated: MuseMission) => {
    setActiveMission(updated);
    setMissions((prev) => {
      const exists = prev.some((m) => m.id === updated.id);
      if (exists) return prev.map((m) => (m.id === updated.id ? updated : m));
      return [updated, ...prev].slice(0, 15);
    });
  }, []);

  const executeSingleStep = useCallback(
    async (mission: MuseMission, stepIndex: number): Promise<MuseMission> => {
      const step = mission.steps[stepIndex];
      if (!step) return mission;

      const controller = new AbortController();
      abortRef.current = controller;
      setBusyStepId(step.id);

      let working: MuseMission = {
        ...mission,
        status: 'running',
        steps: mission.steps.map((s, i) =>
          i === stepIndex ? { ...s, status: 'running', output: '', error: undefined } : s
        ),
      };
      syncMission(working);

      const priorContext = mission.steps
        .slice(0, stepIndex)
        .filter((s) => s.status === 'completed' && s.output)
        .map((s) => `### ${s.title}\n${(s.output || '').slice(0, 1200)}`)
        .join('\n\n');

      const workspaceSnapshot = buildWorkspaceSnapshot(workspace);
      const isFileStep = step.kind === 'write_file' && Boolean(step.targetFile);
      const sysPrompt = isFileStep
        ? `You are Muse Agent inside Qholax Neo. Output ONLY the complete, clean, production-ready contents for the file "${step.targetFile}" with no extra commentary before or after.`
        : 'You are Muse Agent inside Qholax Neo, a concise autonomous task executor. Deliver concrete, structured, ready-to-use output in Markdown.';

      const userPrompt = [
        `Overall mission goal: ${mission.goal}`,
        `Current step (${stepIndex + 1}/${mission.steps.length}): ${step.title}`,
        `Step instructions: ${step.description}`,
        isFileStep ? `Target file path: ${step.targetFile}` : '',
        priorContext ? `Context from completed steps:\n${priorContext}` : '',
        `Current workspace snapshot:\n${workspaceSnapshot}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const fakeMsg: ChatMessage = {
        id: `muse_u_${Date.now()}`,
        role: 'user',
        content: userPrompt,
        createdAt: Date.now(),
      };

      try {
        const res = await streamChatCompletion({
          settings,
          systemInstruction: sysPrompt,
          messages: [fakeMsg],
          signal: controller.signal,
          onDelta: (accumulated) => {
            working = {
              ...working,
              steps: working.steps.map((s, i) =>
                i === stepIndex ? { ...s, output: accumulated } : s
              ),
            };
            setActiveMission(working);
          },
          onSources: () => {},
        });

        const finalOutput = res.text || working.steps[stepIndex]?.output || 'Completed.';
        working = {
          ...working,
          steps: working.steps.map((s, i) =>
            i === stepIndex ? { ...s, status: 'completed', output: finalOutput } : s
          ),
        };
        syncMission(working);
      } catch (err) {
        const aborted = err instanceof Error && err.name === 'AbortError';
        const message = aborted
          ? 'Stopped by user.'
          : err instanceof Error
            ? err.message
            : 'Step failed.';
        working = {
          ...working,
          status: aborted ? 'stopped' : 'paused',
          steps: working.steps.map((s, i) =>
            i === stepIndex ? { ...s, status: aborted ? 'skipped' : 'failed', error: message } : s
          ),
        };
        syncMission(working);
      } finally {
        abortRef.current = null;
        setBusyStepId(null);
      }

      return working;
    },
    [settings, syncMission, workspace]
  );

  const advanceMission = useCallback(
    async (startMission: MuseMission, forceRunIndex?: number) => {
      let current = startMission;

      for (let idx = forceRunIndex ?? 0; idx < current.steps.length; idx++) {
        const step = current.steps[idx];
        if (step.status === 'completed' || step.status === 'skipped') continue;

        const isForced = forceRunIndex === idx;
        const shouldGate =
          !isForced &&
          (step.kind === 'write_file' || (step.requiresApproval && !autoApproveSafe));

        if (shouldGate) {
          current = {
            ...current,
            status: 'paused',
            steps: current.steps.map((s, i) =>
              i === idx ? { ...s, status: 'needs_approval' } : s
            ),
          };
          syncMission(current);
          return;
        }

        current = await executeSingleStep(current, idx);
        if (current.status === 'stopped' || current.status === 'paused') {
          return;
        }
        forceRunIndex = undefined;
      }

      const doneMission: MuseMission = { ...current, status: 'completed' };
      syncMission(doneMission);
      onNotify('Muse mission completed');
    },
    [autoApproveSafe, executeSingleStep, onNotify, syncMission]
  );

  const handleStartMission = async (goalText?: string) => {
    const goal = (goalText ?? goalInput).trim();
    if (!goal) {
      setPlanningError('Enter a goal or pick a playbook to launch Muse Agent.');
      return;
    }

    setPlanningError(null);
    setSavedFiles({});
    const missionId = `muse_${Date.now()}`;
    const placeholder: MuseMission = {
      id: missionId,
      goal,
      createdAt: Date.now(),
      status: 'planning',
      steps: [],
    };
    setActiveMission(placeholder);
    setView('active');

    const controller = new AbortController();
    abortRef.current = controller;

    const plannerSys =
      'You are the planning engine for Muse Agent. Return ONLY a valid JSON array of 3 to 5 sequential steps. Each object must have: {"title": string, "description": string, "kind": "analyze" | "draft" | "write_file", "targetFile": string (only when kind is write_file, e.g. "AUDIT_REPORT.md" or "launch.html"), "requiresApproval": boolean}. Always set requiresApproval: true for write_file or external actions.';

    const plannerMsg: ChatMessage = {
      id: `plan_u_${Date.now()}`,
      role: 'user',
      content: `Goal: ${goal}\n\n${buildWorkspaceSnapshot(workspace)}\n\nReturn only the JSON array of steps.`,
      createdAt: Date.now(),
    };

    try {
      const res = await streamChatCompletion({
        settings,
        systemInstruction: plannerSys,
        messages: [plannerMsg],
        signal: controller.signal,
        onDelta: () => {},
        onSources: () => {},
      });

      const parsed = extractJsonPlan(res.text);
      const planItems =
        parsed ??
        [
          {
            title: 'Analyze goal & workspace context',
            description: `Break down requirements for: ${goal}`,
            kind: 'analyze' as MuseStepKind,
            requiresApproval: false,
          },
          {
            title: 'Draft solution & action items',
            description: 'Produce a concrete deliverable tailored to the goal.',
            kind: 'draft' as MuseStepKind,
            requiresApproval: false,
          },
          {
            title: 'Save deliverable to workspace',
            description: 'Save the final result as MUSE_OUTPUT.md for review.',
            kind: 'write_file' as MuseStepKind,
            targetFile: 'MUSE_OUTPUT.md',
            requiresApproval: true,
          },
        ];

      const readyMission: MuseMission = {
        ...placeholder,
        status: 'running',
        steps: planItems.map((item, idx) => ({
          id: `${missionId}_s${idx}`,
          ...item,
          status: 'queued',
        })),
      };
      syncMission(readyMission);
      setGoalInput('');
      void advanceMission(readyMission);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to plan mission.';
      setPlanningError(msg);
      setActiveMission({ ...placeholder, status: 'stopped' });
      setView('new');
    } finally {
      abortRef.current = null;
    }
  };

  const handleApproveStep = (stepIndex: number) => {
    if (!activeMission) return;
    void advanceMission(activeMission, stepIndex);
  };

  const handleSkipStep = (stepIndex: number) => {
    if (!activeMission) return;
    const next: MuseMission = {
      ...activeMission,
      status: 'running',
      steps: activeMission.steps.map((s, i) =>
        i === stepIndex ? { ...s, status: 'skipped' } : s
      ),
    };
    syncMission(next);
    void advanceMission(next, stepIndex + 1);
  };

  const handleStop = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (activeMission && activeMission.status !== 'completed') {
      syncMission({ ...activeMission, status: 'stopped' });
    }
  };

  const handleCommitFile = (step: MuseStep) => {
    if (!step.targetFile || !step.output) return;
    const safePath = sanitizeWorkspacePath(step.targetFile);
    if (!safePath) {
      onNotify('Invalid file path blocked.');
      return;
    }
    const cleanContent = stripCodeFencesIfFullFile(step.output, safePath);
    onWriteWorkspaceFile(safePath, cleanContent, true);
    setSavedFiles((prev) => ({ ...prev, [step.id]: true }));
    onNotify(`Saved ${safePath} to workspace`);
  };

  const completedCount = useMemo(
    () =>
      activeMission
        ? activeMission.steps.filter((s) => s.status === 'completed' || s.status === 'skipped')
            .length
        : 0,
    [activeMission]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060F]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#0D0D1A]/96 border border-[#DFDCEB] dark:border-[#2B2848] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#DFDCEB] dark:border-[#1F1E36] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#38BDF8]/25 via-[#8B5CF6]/25 to-[#FBBF24]/25 border border-[#8B5CF6]/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#7C3AED] dark:text-[#C4B5FD]" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-semibold text-sm text-[#171625] dark:text-[#F4F3FA] flex items-center gap-2">
                <span>Muse Agent</span>
                <span className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#8B5CF6]/15 text-[#6D28D9] dark:text-[#C4B5FD]">
                  Sentinel gated
                </span>
              </div>
              <div className="text-[11px] text-[#6D6985] dark:text-[#9692B2] truncate">
                Plan, approve, and run multi-step workspace missions · {settings.model}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setView('new')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium cursor-pointer transition-colors ${
                view === 'new'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1B1932]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New</span>
            </button>
            {activeMission && (
              <button
                type="button"
                onClick={() => setView('active')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium cursor-pointer transition-colors ${
                  view === 'active'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1B1932]'
                }`}
              >
                <Play className="w-3 h-3" />
                <span className="hidden sm:inline">Active</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setView('history')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium cursor-pointer transition-colors ${
                view === 'history'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1B1932]'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">History</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#6D6985] hover:bg-[#EAE8F5] dark:hover:bg-[#1D1B33] cursor-pointer ml-1"
              aria-label="Close Muse Agent"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {view === 'new' && (
            <>
              <div className="space-y-2.5">
                <label className="block font-medium text-[#171625] dark:text-[#F1F0F8]">
                  What should Muse accomplish?
                </label>
                <textarea
                  rows={3}
                  value={goalInput}
                  onChange={(e) => {
                    setGoalInput(e.target.value);
                    if (planningError) setPlanningError(null);
                  }}
                  placeholder="e.g. Audit my project files, outline fixes, and draft a launch checklist in LAUNCH.md..."
                  className="w-full p-3.5 rounded-xl bg-[#F5F4FB] dark:bg-[#131226] border border-[#DFDCEB] dark:border-[#2B2848] focus:border-[#8B5CF6] text-[13px] text-[#171625] dark:text-[#F1F0F8] focus:outline-none resize-none leading-relaxed"
                />

                {planningError && (
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-[11.5px]">
                    {planningError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-[11.5px] text-[#55526B] dark:text-[#B4B0CC] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoApproveSafe}
                      onChange={(e) => setAutoApproveSafe(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#8B5CF6] rounded"
                    />
                    <span>Auto-run read/draft steps (always gate file writes)</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => void handleStartMission()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold cursor-pointer shadow-sm transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Plan &amp; Run Mission</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[#DFDCEB] dark:border-[#1F1E36]">
                <div className="font-medium text-[#171625] dark:text-[#F1F0F8]">
                  Quick playbooks
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PLAYBOOKS.map((pb) => (
                    <button
                      key={pb.title}
                      type="button"
                      onClick={() => {
                        setGoalInput(pb.goal);
                        void handleStartMission(pb.goal);
                      }}
                      className="text-left p-3.5 rounded-xl bg-[#F5F4FB] dark:bg-[#131226] border border-[#DFDCEB] dark:border-[#2B2848] hover:border-[#8B5CF6] transition-colors cursor-pointer space-y-1"
                    >
                      <div className="font-display font-semibold text-[12.5px] text-[#171625] dark:text-[#F4F3FA]">
                        {pb.title}
                      </div>
                      <div className="text-[11px] text-[#6D6985] dark:text-[#9C98B8]">
                        {pb.subtitle}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {view === 'active' && activeMission && (
            <div className="space-y-4">
              {/* Mission Header Card */}
              <div className="p-3.5 rounded-xl bg-[#F5F4FB] dark:bg-[#131226] border border-[#DFDCEB] dark:border-[#2B2848] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[12.5px] font-medium text-[#171625] dark:text-[#F4F3FA] leading-snug">
                    {activeMission.goal}
                  </div>
                  <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#6D6985] dark:text-[#9692B2]">
                    <span className="uppercase">{activeMission.status}</span>
                    {activeMission.steps.length > 0 && (
                      <span>
                        · {completedCount}/{activeMission.steps.length} steps
                      </span>
                    )}
                  </div>
                </div>

                {(activeMission.status === 'running' || activeMission.status === 'planning') && (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-700 dark:text-rose-300 font-medium cursor-pointer shrink-0"
                  >
                    <Square className="w-3 h-3" />
                    <span>Stop</span>
                  </button>
                )}
              </div>

              {activeMission.status === 'planning' && (
                <div className="p-6 rounded-xl bg-[#F5F4FB] dark:bg-[#131226] border border-dashed border-[#8B5CF6]/45 flex items-center justify-center gap-2.5 text-[#55526B] dark:text-[#C4C1DA]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
                  <span>Breaking mission into Sentinel-checked steps...</span>
                </div>
              )}

              {/* Step Cards */}
              <div className="space-y-3">
                {activeMission.steps.map((step, idx) => {
                  const isRunning = step.status === 'running' || busyStepId === step.id;
                  const needsApproval = step.status === 'needs_approval';
                  const isSaved = Boolean(savedFiles[step.id]);

                  return (
                    <div
                      key={step.id}
                      className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                        needsApproval
                          ? 'bg-amber-500/8 border-amber-500/45'
                          : isRunning
                            ? 'bg-[#8B5CF6]/8 border-[#8B5CF6]/50'
                            : 'bg-[#F5F4FB] dark:bg-[#131226] border-[#DFDCEB] dark:border-[#2B2848]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 shrink-0">
                            {step.status === 'completed' ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                            ) : isRunning ? (
                              <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
                            ) : needsApproval ? (
                              <ShieldAlert className="w-4 h-4 text-amber-500" />
                            ) : (
                              <Clock className="w-4 h-4 text-[#7B7894]" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] text-[#7B7894]">
                                0{idx + 1}
                              </span>
                              <span className="font-display font-semibold text-[12.5px] text-[#171625] dark:text-[#F4F3FA]">
                                {step.title}
                              </span>
                              <span className="px-1.5 py-0.5 rounded font-mono text-[9.5px] bg-[#EAE8F5] dark:bg-[#1F1E36] text-[#55526B] dark:text-[#A8A4C4]">
                                {step.kind}
                              </span>
                              {step.targetFile && (
                                <span className="px-1.5 py-0.5 rounded font-mono text-[9.5px] bg-[#38BDF8]/15 text-[#0369A1] dark:text-[#7DD3FC]">
                                  {step.targetFile}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#6D6985] dark:text-[#9C98B8]">
                              {step.description}
                            </p>
                          </div>
                        </div>

                        <span className="font-mono text-[10px] uppercase text-[#7B7894] shrink-0">
                          {step.status.replace('_', ' ')}
                        </span>
                      </div>

                      {/* Sentinel Approval Gate */}
                      {needsApproval && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-500/25">
                          <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Sentinel pause: confirm before generating{' '}
                              {step.targetFile ? <strong>{step.targetFile}</strong> : 'this action'}.
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSkipStep(idx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#22203A] text-[#3C3854] dark:text-[#D5D2EB] text-[11px] font-medium cursor-pointer"
                            >
                              <SkipForward className="w-3 h-3" />
                              <span>Skip</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproveStep(idx)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Approve &amp; Run</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {step.error && (
                        <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-[11px]">
                          {step.error}
                        </div>
                      )}

                      {/* Live / Completed Step Output */}
                      {step.output && (
                        <div className="space-y-2 pt-1">
                          <pre className="max-h-56 overflow-y-auto p-3 rounded-lg bg-white dark:bg-[#090914] border border-[#DFDCEB] dark:border-[#23213A] font-mono text-[10.5px] leading-relaxed text-[#2D2A42] dark:text-[#CFD2EB] whitespace-pre-wrap break-words">
                            {step.output}
                          </pre>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                copyToClipboard(step.output || '');
                                onNotify('Copied step output');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#1E1C35] text-[#3C3854] dark:text-[#D5D2EB] text-[10.5px] font-medium cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </button>
                            {step.kind === 'write_file' && step.targetFile && step.status === 'completed' && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isSaved && step.targetFile) {
                                    onOpenCodeFile(step.targetFile);
                                    onClose();
                                  } else {
                                    handleCommitFile(step);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[10.5px] font-semibold cursor-pointer"
                              >
                                <FileCode2 className="w-3 h-3" />
                                <span>
                                  {isSaved ? `Open ${step.targetFile}` : `Approve & Save ${step.targetFile}`}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'history' && (
            <div className="space-y-2.5">
              {missions.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#F5F4FB] dark:bg-[#131226] border border-[#DFDCEB] dark:border-[#2B2848] text-center text-[#6D6985]">
                  No missions yet. Start a mission to save its plan and outputs here.
                </div>
              ) : (
                missions.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#F5F4FB] dark:bg-[#131226] border border-[#DFDCEB] dark:border-[#2B2848]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMission(m);
                        setView('active');
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer space-y-1"
                    >
                      <div className="font-medium text-[#171625] dark:text-[#F4F3FA] line-clamp-2">
                        {m.goal}
                      </div>
                      <div className="font-mono text-[10px] text-[#6D6985] dark:text-[#9692B2]">
                        {new Date(m.createdAt).toLocaleString()} · {m.status} · {m.steps.length} steps
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMissions((prev) => prev.filter((item) => item.id !== m.id));
                        if (activeMission?.id === m.id) setActiveMission(null);
                      }}
                      className="p-1.5 rounded-md text-[#6D6985] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      aria-label="Delete mission"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
