import { useMemo, useRef, useState } from 'react';
import { FileDown, Plus, Trash2, Upload, X } from 'lucide-react';
import { parseSkillMarkdown } from '../lib/podRouter';
import type { ExtensionItem, SkillItem } from '../types';

interface SkillsManagerProps {
  skills: SkillItem[];
  plugins: ExtensionItem[];
  customBehavior: string;
  onToggleSkill: (id: string) => void;
  onAddSkill: (skill: Omit<SkillItem, 'id' | 'enabled'>) => void;
  onDeleteSkill: (id: string) => void;
  onSaveSkillAsMd: (skill: SkillItem) => void;
  onTogglePlugin: (id: string) => void;
  onAddPlugin: (plugin: Omit<ExtensionItem, 'id' | 'enabled'>) => void;
  onDeletePlugin: (id: string) => void;
  onCustomBehaviorChange: (val: string) => void;
}

const DEFAULT_CATEGORIES = [
  'Code',
  'Design',
  'Security',
  'Backend',
  'Docs',
  'Planning',
  'Learning',
  'Style',
  'Custom',
];

export function SkillsManager({
  skills,
  plugins,
  customBehavior,
  onToggleSkill,
  onAddSkill,
  onDeleteSkill,
  onSaveSkillAsMd,
  onTogglePlugin,
  onAddPlugin,
  onDeletePlugin,
  onCustomBehaviorChange,
}: SkillsManagerProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showSkillForm, setShowSkillForm] = useState(false);
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState('Custom');
  const [skillDescription, setSkillDescription] = useState('');
  const [skillPrompt, setSkillPrompt] = useState('');
  const [skillError, setSkillError] = useState<string | null>(null);

  const [showPluginForm, setShowPluginForm] = useState(false);
  const [pluginName, setPluginName] = useState('');
  const [pluginDescription, setPluginDescription] = useState('');
  const [pluginError, setPluginError] = useState<string | null>(null);

  const mdInputRef = useRef<HTMLInputElement | null>(null);

  const categories = useMemo(() => {
    const present = new Set<string>();
    for (const s of skills) {
      if (s.category) present.add(s.category);
      if (s.custom) present.add('Custom');
    }
    return ['All', ...DEFAULT_CATEGORIES.filter((c) => present.has(c))];
  }, [skills]);

  const filteredSkills = useMemo(() => {
    if (categoryFilter === 'All') return skills;
    if (categoryFilter === 'Custom') {
      return skills.filter((s) => s.custom || s.category === 'Custom');
    }
    return skills.filter((s) => s.category === categoryFilter);
  }, [skills, categoryFilter]);

  const enabledSkillsCount = skills.filter((s) => s.enabled).length;
  const enabledPluginsCount = plugins.filter((p) => p.enabled).length;

  const resetSkillForm = () => {
    setSkillName('');
    setSkillCategory('Custom');
    setSkillDescription('');
    setSkillPrompt('');
    setSkillError(null);
    setShowSkillForm(false);
  };

  const handleImportMd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) return;
      const parsed = parseSkillMarkdown(content, file.name);
      setSkillName(parsed.name);
      setSkillCategory(parsed.category || 'Custom');
      setSkillDescription(parsed.description);
      setSkillPrompt(parsed.prompt);
      setSkillError(null);
      setShowSkillForm(true);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const name = skillName.trim();
    const description = skillDescription.trim();
    const prompt = skillPrompt.trim();
    if (!name || !prompt) {
      setSkillError('Skill name and instructions are required.');
      return;
    }
    onAddSkill({
      name,
      category: skillCategory || 'Custom',
      description: description || 'Custom workspace skill.',
      prompt,
      custom: true,
    });
    resetSkillForm();
    setCategoryFilter('All');
  };

  const handleCreatePlugin = (e: React.FormEvent) => {
    e.preventDefault();
    const name = pluginName.trim();
    const description = pluginDescription.trim();
    if (!name) {
      setPluginError('Plugin name is required.');
      return;
    }
    onAddPlugin({
      name,
      description: description || 'Custom workspace plugin.',
      custom: true,
    });
    setPluginName('');
    setPluginDescription('');
    setPluginError(null);
    setShowPluginForm(false);
  };

  return (
    <div className="space-y-5">
      <input
        ref={mdInputRef}
        type="file"
        accept=".md,text/markdown,text/plain"
        onChange={handleImportMd}
        className="hidden"
      />

      {/* Skills Section */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-[#171625] dark:text-[#F1F0F8]">Skills</h3>
            <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#EAE8F5] dark:bg-[#1E1C35] text-[#55526B] dark:text-[#A8A4C4]">
              {enabledSkillsCount}/{skills.length} active
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => mdInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#1B1932] hover:bg-[#DDD9F0] dark:hover:bg-[#262344] text-[#3C3854] dark:text-[#D5D2EB] text-[11px] font-medium transition-colors cursor-pointer"
              title="Import a Markdown file as a custom skill"
            >
              <Upload className="w-3 h-3" />
              <span>Import .md</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSkillError(null);
                setShowSkillForm((v) => !v);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[11px] font-medium transition-colors cursor-pointer"
            >
              {showSkillForm ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
              <span>{showSkillForm ? 'Close' : 'Add custom skill'}</span>
            </button>
          </div>
        </div>

        {/* Inline Custom Skill Creator */}
        {showSkillForm && (
          <form
            onSubmit={handleCreateSkill}
            className="p-3.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#8B5CF6]/45 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[10.5px] font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                  Skill name
                </label>
                <input
                  type="text"
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="e.g. SQL Query Optimizer"
                  className="w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0B0B16] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                  Category
                </label>
                <select
                  value={skillCategory}
                  onChange={(e) => setSkillCategory(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0B0B16] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
                >
                  {DEFAULT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                Short description
              </label>
              <input
                type="text"
                value={skillDescription}
                onChange={(e) => setSkillDescription(e.target.value)}
                placeholder="One-line summary shown in the skill list"
                className="w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0B0B16] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                System prompt instructions
              </label>
              <textarea
                rows={3}
                value={skillPrompt}
                onChange={(e) => setSkillPrompt(e.target.value)}
                placeholder="Describe how the assistant should behave when this skill is enabled..."
                className="w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0B0B16] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6] resize-none"
              />
            </div>

            {skillError && (
              <div className="text-[11px] text-rose-600 dark:text-rose-400">{skillError}</div>
            )}

            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={resetSkillForm}
                className="px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#1E1C35] text-[#3C3854] dark:text-[#C9C6E0] text-[11px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[11px] font-medium cursor-pointer"
              >
                Add skill
              </button>
            </div>
          </form>
        )}

        {/* Category Filter Tabs */}
        {categories.length > 2 && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2 py-1 rounded-md text-[10.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#8B5CF6]/20 text-[#6D28D9] dark:text-[#C4B5FD] border border-[#8B5CF6]/35'
                    : 'text-[#6D6985] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1B1932] border border-transparent'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Skills List */}
        <div className="space-y-2">
          {filteredSkills.map((skill) => (
            <div
              key={skill.id}
              className="flex items-start justify-between gap-3 p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848]"
            >
              <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(skill.enabled)}
                  onChange={() => onToggleSkill(skill.id)}
                  className="mt-0.5 w-4 h-4 accent-[#8B5CF6] rounded shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-[#171625] dark:text-[#F1F0F8]">
                      {skill.name}
                    </span>
                    {skill.category && (
                      <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono bg-[#EAE8F5] dark:bg-[#1F1E36] text-[#55526B] dark:text-[#A8A4C4]">
                        {skill.category}
                      </span>
                    )}
                    {skill.custom && (
                      <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono bg-[#8B5CF6]/15 text-[#6D28D9] dark:text-[#C4B5FD] border border-[#8B5CF6]/30">
                        Custom
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#6D6985] mt-0.5">{skill.description}</div>
                </div>
              </label>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onSaveSkillAsMd(skill)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-mono text-[#55526B] dark:text-[#A8A4C4] hover:bg-[#EAE8F5] dark:hover:bg-[#1F1E36] hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
                  title="Save this skill as a .md file in the workspace"
                >
                  <FileDown className="w-3 h-3" />
                  <span className="hidden sm:inline">Save .md</span>
                </button>
                {skill.custom && (
                  <button
                    type="button"
                    onClick={() => onDeleteSkill(skill.id)}
                    className="p-1 rounded-md text-[#6D6985] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    title="Delete custom skill"
                    aria-label={`Delete ${skill.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Plugins Section */}
      <div className="pt-3 border-t border-[#DFDCEB] dark:border-[#1F1E36] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-[#171625] dark:text-[#F1F0F8]">Plugins</h3>
            <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#EAE8F5] dark:bg-[#1E1C35] text-[#55526B] dark:text-[#A8A4C4]">
              {enabledPluginsCount}/{plugins.length} active
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setPluginError(null);
              setShowPluginForm((v) => !v);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#1B1932] hover:bg-[#DDD9F0] dark:hover:bg-[#262344] text-[#3C3854] dark:text-[#D5D2EB] text-[11px] font-medium transition-colors cursor-pointer"
          >
            {showPluginForm ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
            <span>{showPluginForm ? 'Close' : 'Add custom plugin'}</span>
          </button>
        </div>

        {showPluginForm && (
          <form
            onSubmit={handleCreatePlugin}
            className="p-3.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#8B5CF6]/45 space-y-2.5"
          >
            <div>
              <label className="block text-[10.5px] font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                Plugin name
              </label>
              <input
                type="text"
                value={pluginName}
                onChange={(e) => setPluginName(e.target.value)}
                placeholder="e.g. Git Diff Helper"
                className="w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0B0B16] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                Description
              </label>
              <input
                type="text"
                value={pluginDescription}
                onChange={(e) => setPluginDescription(e.target.value)}
                placeholder="What this plugin adds to your workflow"
                className="w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0B0B16] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
            {pluginError && (
              <div className="text-[11px] text-rose-600 dark:text-rose-400">{pluginError}</div>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPluginName('');
                  setPluginDescription('');
                  setPluginError(null);
                  setShowPluginForm(false);
                }}
                className="px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#1E1C35] text-[#3C3854] dark:text-[#C9C6E0] text-[11px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[11px] font-medium cursor-pointer"
              >
                Add plugin
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {plugins.map((plugin) => (
            <div
              key={plugin.id}
              className="flex items-start justify-between gap-3 p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848]"
            >
              <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(plugin.enabled)}
                  onChange={() => onTogglePlugin(plugin.id)}
                  className="mt-0.5 w-4 h-4 accent-[#8B5CF6] rounded shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-[#171625] dark:text-[#F1F0F8]">
                      {plugin.name}
                    </span>
                    {plugin.custom && (
                      <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono bg-[#8B5CF6]/15 text-[#6D28D9] dark:text-[#C4B5FD] border border-[#8B5CF6]/30">
                        Custom
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#6D6985] mt-0.5">{plugin.description}</div>
                </div>
              </label>

              {plugin.custom && (
                <button
                  type="button"
                  onClick={() => onDeletePlugin(plugin.id)}
                  className="p-1 rounded-md text-[#6D6985] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                  title="Delete custom plugin"
                  aria-label={`Delete ${plugin.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Custom Standing Instructions */}
      <div className="pt-3 border-t border-[#DFDCEB] dark:border-[#1F1E36]">
        <label className="block font-medium text-[#171625] dark:text-[#F1F0F8] mb-1.5">
          Custom instructions
        </label>
        <textarea
          rows={3}
          value={customBehavior ?? ''}
          onChange={(e) => onCustomBehaviorChange(e.target.value)}
          placeholder="Optional standing instructions applied to every conversation..."
          className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6] resize-none"
        />
      </div>
    </div>
  );
}
