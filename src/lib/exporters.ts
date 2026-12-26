import { jsPDF } from 'jspdf';
import type { ExportFormat } from '../types';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSvgToPng(svgContent: string, filename: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 1024;
      canvas.height = img.naturalHeight || 576;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((outBlob) => {
        if (outBlob) {
          triggerDownload(outBlob, filename);
          resolve();
        } else {
          reject(new Error('Failed to encode PNG'));
        }
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unable to render SVG to PNG'));
    };
    img.src = url;
  });
}

function renderTextToPng(title: string, content: string, filename: string): void {
  const canvas = document.createElement('canvas');
  const width = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const lines = content.split('\n').slice(0, 42);
  const height = Math.max(420, 148 + lines.length * 26);
  canvas.width = width;
  canvas.height = height;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0B0E14');
  grad.addColorStop(1, '#1A1730');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.fillStyle = '#A78BFA';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title.slice(0, 60), 52, 74);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '16px "JetBrains Mono", monospace';
  lines.forEach((line, idx) => {
    ctx.fillText(line.slice(0, 92), 52, 118 + idx * 26);
  });

  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, filename);
  }, 'image/png');
}

export async function exportContentAsFile(
  baseName: string,
  content: string,
  format: ExportFormat
): Promise<string> {
  const cleanBase = baseName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_') || 'qholax_neo_export';

  if (format === 'pdf') {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(76, 29, 149);
    doc.text(cleanBase.replace(/[_-]+/g, ' '), 40, 48);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(25, 28, 36);
    const lines = doc.splitTextToSize(content.replace(/```/g, ''), 515) as string[];
    let y = 78;
    for (const line of lines) {
      if (y > 780) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, 40, y);
      y += 15;
    }
    const name = `${cleanBase}.pdf`;
    doc.save(name);
    return name;
  }

  if (format === 'png') {
    const name = `${cleanBase}.png`;
    if (content.trim().startsWith('<svg') || baseName.toLowerCase().endsWith('.svg')) {
      await renderSvgToPng(content, name);
    } else {
      renderTextToPng(baseName, content, name);
    }
    return name;
  }

  if (format === 'svg') {
    const name = `${cleanBase}.svg`;
    const isSvg = content.trim().startsWith('<svg');
    const svgOut = isSvg
      ? content
      : `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420"><rect width="900" height="420" rx="16" fill="#0F131F"/><text x="40" y="64" fill="#C4B5FD" font-family="sans-serif" font-size="22" font-weight="bold">${escapeHtml(cleanBase)}</text><text x="40" y="108" fill="#E2E8F0" font-family="monospace" font-size="14">${escapeHtml(content.slice(0, 220))}</text></svg>`;
    triggerDownload(new Blob([svgOut], { type: 'image/svg+xml;charset=utf-8' }), name);
    return name;
  }

  if (format === 'doc') {
    const name = `${cleanBase}.doc`;
    const html = `<html><head><meta charset="utf-8" /></head><body style="font-family:Calibri,Arial,sans-serif;line-height:1.55;"><h2>${escapeHtml(baseName)}</h2><pre style="white-space:pre-wrap;font-family:Consolas,monospace;font-size:12px;">${escapeHtml(content)}</pre></body></html>`;
    triggerDownload(new Blob([html], { type: 'application/msword;charset=utf-8' }), name);
    return name;
  }

  const map: Record<string, [string, string]> = {
    txt: ['txt', 'text/plain;charset=utf-8'],
    md: ['md', 'text/markdown;charset=utf-8'],
    csv: ['csv', 'text/csv;charset=utf-8'],
    json: ['json', 'application/json;charset=utf-8'],
  };
  if (map[format]) {
    const [ext, mime] = map[format];
    const name = `${cleanBase}.${ext}`;
    triggerDownload(new Blob([content], { type: mime }), name);
    return name;
  }

  // Native original extension
  const ext = (baseName.split('.').pop() || 'txt').toLowerCase();
  const mimeMap: Record<string, string> = {
    html: 'text/html;charset=utf-8',
    htm: 'text/html;charset=utf-8',
    css: 'text/css;charset=utf-8',
    js: 'application/javascript;charset=utf-8',
    ts: 'text/typescript;charset=utf-8',
    json: 'application/json;charset=utf-8',
    md: 'text/markdown;charset=utf-8',
    py: 'text/x-python;charset=utf-8',
    svg: 'image/svg+xml;charset=utf-8',
  };
  const filename = baseName.split('/').pop() || `${cleanBase}.${ext}`;
  triggerDownload(new Blob([content], { type: mimeMap[ext] || 'text/plain;charset=utf-8' }), filename);
  return filename;
}

export function exportProjectJson(workspace: Record<string, string>): void {
  const payload = JSON.stringify({ name: 'qholax-neo-workspace', exportedAt: new Date().toISOString(), files: workspace }, null, 2);
  triggerDownload(new Blob([payload], { type: 'application/json;charset=utf-8' }), 'qholax-neo-workspace.json');
}

export function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  fallbackCopy(text);
  return Promise.resolve();
}

function fallbackCopy(text: string): void {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } catch {
    // Ignore
  }
  document.body.removeChild(ta);
}
