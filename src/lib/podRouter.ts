import type { PodConfig } from '../types';

export type PodClassification = 'task' | 'code' | 'chat';

export function classifyPodInput(text: string, config: PodConfig): PodClassification {
  const lower = text.trim().toLowerCase();
  if (!lower) return config.defaultRoute;

  const taskKeys = config.taskKeywords
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  if (taskKeys.some((k) => lower.startsWith(k) || lower.includes(k))) {
    return 'task';
  }

  const codeKeys = config.codeKeywords
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  if (codeKeys.some((k) => lower.includes(k))) {
    return 'code';
  }

  return config.defaultRoute;
}

export function parseSkillMarkdown(
  raw: string,
  fallbackName = 'Custom Skill'
): { name: string; description: string; prompt: string; category: string } {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let name = fallbackName.replace(/\.md$/i, '').replace(/[-_]+/g, ' ').trim() || 'Custom Skill';
  let category = 'Custom';
  const bodyLines: string[] = [];
  let inFrontmatter = false;
  let frontmatterDone = false;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (i === 0 && trimmed === '---') {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter && !frontmatterDone) {
      if (trimmed === '---') {
        frontmatterDone = true;
        continue;
      }
      const catMatch = trimmed.match(/^category\s*:\s*(.+)$/i);
      if (catMatch) category = catMatch[1].trim().replace(/^["']|["']$/g, '') || category;
      const nameMatch = trimmed.match(/^(?:name|title)\s*:\s*(.+)$/i);
      if (nameMatch) name = nameMatch[1].trim().replace(/^["']|["']$/g, '') || name;
      continue;
    }
    bodyLines.push(lines[i]);
  }

  const contentLines = bodyLines;
  const headingLineIdx = contentLines.findIndex((l) => /^#\s+/.test(l.trim()));
  if (headingLineIdx !== -1) {
    name = contentLines[headingLineIdx].trim().replace(/^#\s+/, '').trim() || name;
  }

  const rest = contentLines
    .filter((_, i) => i !== headingLineIdx)
    .map((l) => l.trim())
    .filter(Boolean);
  const description = rest[0] ? rest[0].replace(/^>\s*/, '').slice(0, 140) : 'Custom Markdown skill';
  const prompt = rest.join('\n').trim() || raw.trim();

  return { name: name.slice(0, 64), description, prompt, category: category.slice(0, 28) };
}
