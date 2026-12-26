import { useEffect, useRef } from 'react';
import type { CodeThemeMode, ThemeMode, ViewMode } from '../types';

interface SnowCanvasProps {
  enabled: boolean;
  theme: ThemeMode;
  viewMode?: ViewMode;
  codeTheme?: CodeThemeMode;
  festiveMode?: boolean;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  phase: number;
  alpha: number;
  layer: 0 | 1 | 2;
}

interface PineSpec {
  xFrac: number;
  height: number;
  width: number;
  shade: number;
}

interface CabinSpec {
  xFrac: number;
  scale: number;
}

export function SnowCanvas({
  enabled,
  theme,
  viewMode = 'chat',
  codeTheme = 'carbon',
  festiveMode = true,
}: SnowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reduced = motionQuery?.matches ?? false;
    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let tick = 0;

    const isCodeBackdrop = viewMode === 'code' && codeTheme !== 'aurora';

    // Deterministic starfield positions
    const stars = Array.from({ length: 64 }, (_, i) => ({
      x: ((i * 73.13 + 17) % 100) / 100,
      y: ((i * 41.77 + 9) % 54) / 100,
      r: i % 5 === 0 ? 1.45 : i % 3 === 0 ? 1.05 : 0.7,
      twinkle: i * 1.17,
    }));

    const pines: PineSpec[] = [
      { xFrac: 0.03, height: 68, width: 28, shade: 0 },
      { xFrac: 0.07, height: 92, width: 34, shade: 1 },
      { xFrac: 0.12, height: 58, width: 24, shade: 0 },
      { xFrac: 0.16, height: 84, width: 32, shade: 1 },
      { xFrac: 0.21, height: 62, width: 25, shade: 0 },
      { xFrac: 0.26, height: 102, width: 38, shade: 1 },
      { xFrac: 0.30, height: 66, width: 26, shade: 0 },
      { xFrac: 0.34, height: 78, width: 30, shade: 1 },
      { xFrac: 0.39, height: 54, width: 22, shade: 0 },
      { xFrac: 0.44, height: 88, width: 34, shade: 1 },
      { xFrac: 0.49, height: 64, width: 25, shade: 0 },
      { xFrac: 0.54, height: 74, width: 28, shade: 1 },
      { xFrac: 0.59, height: 98, width: 36, shade: 0 },
      { xFrac: 0.64, height: 68, width: 26, shade: 1 },
      { xFrac: 0.69, height: 86, width: 32, shade: 0 },
      { xFrac: 0.74, height: 60, width: 24, shade: 1 },
      { xFrac: 0.79, height: 94, width: 36, shade: 0 },
      { xFrac: 0.84, height: 70, width: 26, shade: 1 },
      { xFrac: 0.89, height: 106, width: 40, shade: 0 },
      { xFrac: 0.94, height: 76, width: 30, shade: 1 },
      { xFrac: 0.98, height: 64, width: 26, shade: 0 },
    ];

    const cabins: CabinSpec[] = [
      { xFrac: 0.145, scale: 0.95 },
      { xFrac: 0.365, scale: 0.85 },
      { xFrac: 0.715, scale: 1.05 },
      { xFrac: 0.865, scale: 0.9 },
    ];

    const makeFlake = (layer: 0 | 1 | 2): Flake => ({
      layer,
      x: Math.random(),
      y: Math.random(),
      r:
        layer === 0
          ? 0.8 + Math.random() * 0.9
          : layer === 1
            ? 1.5 + Math.random() * 1.5
            : 2.6 + Math.random() * 2.0,
      vy:
        layer === 0
          ? 0.00032 + Math.random() * 0.00028
          : layer === 1
            ? 0.00058 + Math.random() * 0.00038
            : 0.00085 + Math.random() * 0.00045,
      drift: (Math.random() - 0.45) * 0.00018,
      phase: Math.random() * Math.PI * 2,
      alpha:
        layer === 0
          ? 0.25 + Math.random() * 0.2
          : layer === 1
            ? 0.34 + Math.random() * 0.26
            : 0.12 + Math.random() * 0.12,
    });

    const flakes: Flake[] =
      enabled && !isCodeBackdrop
        ? [
            ...Array.from({ length: 64 }, () => makeFlake(0)),
            ...Array.from({ length: 34 }, () => makeFlake(1)),
            ...Array.from({ length: 12 }, () => makeFlake(2)),
          ]
        : [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawCodeBackdrop = () => {
      const isDark = theme === 'dark';

      const palettes = {
        carbon: isDark
          ? {
              bgTop: '#070A10',
              bgMid: '#0B1018',
              bgBot: '#06080D',
              glowA: 'rgba(14, 165, 233, 0.11)',
              glowB: 'rgba(16, 185, 129, 0.07)',
              grid: 'rgba(148, 163, 184, 0.055)',
              dot: 'rgba(56, 189, 248, 0.16)',
            }
          : {
              bgTop: '#F3F6FA',
              bgMid: '#EEF3F8',
              bgBot: '#E7EEF6',
              glowA: 'rgba(14, 165, 233, 0.09)',
              glowB: 'rgba(16, 185, 129, 0.06)',
              grid: 'rgba(15, 23, 42, 0.045)',
              dot: 'rgba(14, 116, 144, 0.18)',
            },
        blueprint: isDark
          ? {
              bgTop: '#050C1B',
              bgMid: '#09162D',
              bgBot: '#040A16',
              glowA: 'rgba(59, 130, 246, 0.15)',
              glowB: 'rgba(56, 189, 248, 0.09)',
              grid: 'rgba(96, 165, 250, 0.075)',
              dot: 'rgba(125, 211, 252, 0.22)',
            }
          : {
              bgTop: '#EDF3FC',
              bgMid: '#E6EFFA',
              bgBot: '#DCE8F7',
              glowA: 'rgba(37, 99, 235, 0.09)',
              glowB: 'rgba(14, 165, 233, 0.06)',
              grid: 'rgba(30, 64, 175, 0.055)',
              dot: 'rgba(37, 99, 235, 0.2)',
            },
        forest: isDark
          ? {
              bgTop: '#060C0A',
              bgMid: '#0A1511',
              bgBot: '#050908',
              glowA: 'rgba(16, 185, 129, 0.12)',
              glowB: 'rgba(45, 212, 191, 0.07)',
              grid: 'rgba(52, 211, 153, 0.055)',
              dot: 'rgba(110, 231, 183, 0.18)',
            }
          : {
              bgTop: '#F0F7F4',
              bgMid: '#E8F3EE',
              bgBot: '#DFEEE7',
              glowA: 'rgba(16, 185, 129, 0.08)',
              glowB: 'rgba(20, 184, 166, 0.06)',
              grid: 'rgba(6, 95, 70, 0.045)',
              dot: 'rgba(5, 150, 105, 0.2)',
            },
      };

      const p = palettes[codeTheme === 'aurora' ? 'carbon' : codeTheme];
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, p.bgTop);
      grad.addColorStop(0.55, p.bgMid);
      grad.addColorStop(1, p.bgBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Ambient corner engineering glows
      const g1 = ctx.createRadialGradient(width * 0.18, height * 0.14, 10, width * 0.18, height * 0.14, Math.max(width, height) * 0.48);
      g1.addColorStop(0, p.glowA);
      g1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(width * 0.84, height * 0.82, 10, width * 0.84, height * 0.82, Math.max(width, height) * 0.45);
      g2.addColorStop(0, p.glowB);
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Crisp drafting grid
      const step = 36;
      ctx.strokeStyle = p.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += step) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      for (let y = 0; y <= height; y += step) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();

      // Subtle grid intersection nodes
      ctx.fillStyle = p.dot;
      for (let x = 0; x <= width; x += step * 2) {
        for (let y = 0; y <= height; y += step * 2) {
          ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
        }
      }
    };

    const drawPine = (x: number, baseY: number, h: number, w: number, fill: string, snowFill: string) => {
      ctx.fillStyle = fill;
      const tiers = 3;
      for (let t = 0; t < tiers; t++) {
        const tierTop = baseY - h + t * (h * 0.26);
        const tierBottom = baseY - h * 0.08 - (tiers - 1 - t) * (h * 0.22) + (t === tiers - 1 ? h * 0.12 : 0);
        const halfW = (w * (0.55 + t * 0.32)) / 2;
        ctx.beginPath();
        ctx.moveTo(x, tierTop);
        ctx.lineTo(x - halfW, tierBottom);
        ctx.lineTo(x + halfW, tierBottom);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = snowFill;
        ctx.beginPath();
        ctx.moveTo(x, tierTop);
        ctx.lineTo(x - halfW * 0.42, tierTop + (tierBottom - tierTop) * 0.32);
        ctx.lineTo(x + halfW * 0.42, tierTop + (tierBottom - tierTop) * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = fill;
      }
    };

    const drawCabin = (x: number, baseY: number, scale: number, isDark: boolean) => {
      const cw = 26 * scale;
      const ch = 15 * scale;
      ctx.fillStyle = isDark ? '#0B0C18' : '#C8C5DE';
      ctx.fillRect(x - cw / 2, baseY - ch, cw, ch);

      ctx.beginPath();
      ctx.moveTo(x - cw * 0.62, baseY - ch + 1);
      ctx.lineTo(x, baseY - ch - 11 * scale);
      ctx.lineTo(x + cw * 0.62, baseY - ch + 1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isDark ? 'rgba(196, 181, 253, 0.35)' : 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(x - cw * 0.56, baseY - ch);
      ctx.lineTo(x, baseY - ch - 10 * scale);
      ctx.lineTo(x + cw * 0.56, baseY - ch);
      ctx.stroke();

      // Fast layered warm window glow (no expensive shadowBlur)
      if (isDark) {
        ctx.fillStyle = 'rgba(251, 191, 108, 0.22)';
        ctx.beginPath();
        ctx.arc(x, baseY - ch + 7 * scale, 11 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = isDark ? 'rgba(251, 191, 108, 0.88)' : 'rgba(245, 158, 11, 0.72)';
      ctx.fillRect(x - 6 * scale, baseY - ch + 5 * scale, 4 * scale, 4.5 * scale);
      ctx.fillRect(x + 2 * scale, baseY - ch + 5 * scale, 4 * scale, 4.5 * scale);
    };

    const drawAuroraScene = () => {
      const isDark = theme === 'dark';

      const sky = ctx.createLinearGradient(0, 0, 0, height);
      if (isDark) {
        sky.addColorStop(0, '#070B1A');
        sky.addColorStop(0.32, '#131636');
        sky.addColorStop(0.58, '#261E4A');
        sky.addColorStop(0.82, '#1A1C3A');
        sky.addColorStop(1, '#090A16');
      } else {
        sky.addColorStop(0, '#ECEAF8');
        sky.addColorStop(0.55, '#F5F4FB');
        sky.addColorStop(1, '#E3DFF4');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      if (isDark) {
        for (const s of stars) {
          const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(tick * 0.015 + s.twinkle));
          ctx.fillStyle = `rgba(232, 230, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const auroraGrad = ctx.createRadialGradient(
        width * 0.34,
        height * 0.34,
        10,
        width * 0.42,
        height * 0.32,
        Math.max(width, height) * 0.52
      );
      if (isDark) {
        auroraGrad.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
        auroraGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.11)');
        auroraGrad.addColorStop(0.8, 'rgba(167, 139, 250, 0.06)');
        auroraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        auroraGrad.addColorStop(0, 'rgba(139, 92, 246, 0.10)');
        auroraGrad.addColorStop(0.6, 'rgba(196, 181, 253, 0.06)');
        auroraGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      ctx.fillStyle = auroraGrad;
      ctx.fillRect(0, 0, width, height);

      const moonX = width * 0.78;
      const moonY = height * 0.22;
      const haloR = Math.min(width, height) * 0.24;
      const halo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, haloR);
      if (isDark) {
        halo.addColorStop(0, 'rgba(237, 233, 254, 0.65)');
        halo.addColorStop(0.14, 'rgba(196, 181, 253, 0.28)');
        halo.addColorStop(0.45, 'rgba(124, 58, 237, 0.10)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        halo.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        halo.addColorStop(0.35, 'rgba(167, 139, 250, 0.18)');
        halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      ctx.fillStyle = halo;
      ctx.fillRect(moonX - haloR, moonY - haloR, haloR * 2, haloR * 2);

      ctx.save();
      ctx.globalAlpha = isDark ? 0.16 : 0.08;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.28);
      ctx.bezierCurveTo(
        width * 0.28,
        height * 0.16 + Math.sin(tick * 0.005) * 14,
        width * 0.56,
        height * 0.36 - Math.cos(tick * 0.004) * 12,
        width,
        height * 0.24
      );
      ctx.lineTo(width, height * 0.38);
      ctx.bezierCurveTo(
        width * 0.62,
        height * 0.44,
        width * 0.30,
        height * 0.28,
        0,
        height * 0.40
      );
      ctx.closePath();
      const ribbonGrad = ctx.createLinearGradient(0, 0, width, 0);
      ribbonGrad.addColorStop(0, 'rgba(139, 92, 246, 0)');
      ribbonGrad.addColorStop(0.35, '#8B5CF6');
      ribbonGrad.addColorStop(0.68, '#38BDF8');
      ribbonGrad.addColorStop(1, 'rgba(167, 139, 250, 0)');
      ctx.fillStyle = ribbonGrad;
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = isDark ? 'rgba(25, 24, 52, 0.72)' : 'rgba(196, 190, 224, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, height * 0.76);
      ctx.lineTo(width * 0.14, height * 0.66);
      ctx.lineTo(width * 0.28, height * 0.74);
      ctx.lineTo(width * 0.46, height * 0.61);
      ctx.lineTo(width * 0.62, height * 0.73);
      ctx.lineTo(width * 0.80, height * 0.64);
      ctx.lineTo(width * 0.94, height * 0.72);
      ctx.lineTo(width, height * 0.68);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      const hillGrad = ctx.createLinearGradient(0, height * 0.78, 0, height);
      if (isDark) {
        hillGrad.addColorStop(0, '#1B1A34');
        hillGrad.addColorStop(1, '#090913');
      } else {
        hillGrad.addColorStop(0, '#DCD8EE');
        hillGrad.addColorStop(1, '#CBC5E4');
      }
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, height * 0.86);
      ctx.quadraticCurveTo(width * 0.24, height * 0.79, width * 0.48, height * 0.87);
      ctx.quadraticCurveTo(width * 0.74, height * 0.80, width, height * 0.86);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      const baseLine = height - 4;
      const pineDarkA = isDark ? '#0B0B17' : '#A9A2C8';
      const pineDarkB = isDark ? '#111024' : '#B7B1D4';
      const snowCap = isDark ? 'rgba(196, 181, 253, 0.20)' : 'rgba(255, 255, 255, 0.65)';

      const colors = ['#FBBF24', '#38BDF8', '#F87171', '#FDE68A'];
      for (const p of pines) {
        drawPine(
          p.xFrac * width,
          baseLine,
          p.height,
          p.width,
          p.shade === 0 ? pineDarkA : pineDarkB,
          snowCap
        );

        // Fast soft halo circles instead of shadowBlur
        if (festiveMode && isDark && p.height >= 72) {
          const px = p.xFrac * width;
          for (let li = 0; li < 4; li++) {
            const frac = 0.25 + li * 0.19;
            const ly = baseLine - p.height * (1 - frac);
            const spread = p.width * frac * 0.42;
            const lx = px + (li % 2 === 0 ? -spread : spread);
            const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(tick * 0.045 + p.xFrac * 20 + li * 1.7));
            const col = colors[(li + Math.round(p.xFrac * 10)) % colors.length];
            ctx.globalAlpha = twinkle * 0.24;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = twinkle * 0.85;
            ctx.beginPath();
            ctx.arc(lx, ly, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
      for (const c of cabins) {
        drawCabin(c.xFrac * width, baseLine - 2, c.scale, isDark);
      }

      if (festiveMode) {
        const strandCount = width > 720 ? 3 : 2;
        const strandW = width / strandCount;
        const sag = Math.min(48, Math.max(26, width * 0.032));

        if (isDark) {
          const leftGlow = ctx.createRadialGradient(0, 0, 10, 0, 0, Math.min(width, 360));
          leftGlow.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
          leftGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = leftGlow;
          ctx.fillRect(0, 0, 360, 260);

          const rightGlow = ctx.createRadialGradient(width, 0, 10, width, 0, Math.min(width, 360));
          rightGlow.addColorStop(0, 'rgba(56, 189, 248, 0.13)');
          rightGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = rightGlow;
          ctx.fillRect(width - 360, 0, 360, 260);
        }

        const bulbPalette = isDark
          ? ['#FDE68A', '#FBBF24', '#7DD3FC', '#C4B5FD']
          : ['#F59E0B', '#8B5CF6', '#0EA5E9'];

        for (let s = 0; s < strandCount; s++) {
          const x0 = s * strandW;
          const x1 = x0 + strandW;
          const cx = (x0 + x1) / 2;
          const y0 = 46;
          const cy = 46 + sag;

          ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(100, 116, 139, 0.18)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(cx, cy, x1, y0);
          ctx.stroke();

          const bulbs = width > 900 ? 7 : 5;
          for (let b = 1; b < bulbs; b++) {
            const t = b / bulbs;
            const inv = 1 - t;
            const bx = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
            const by = inv * inv * y0 + 2 * inv * t * cy + t * t * y0;
            const pulse = 0.55 + 0.45 * Math.sin(tick * 0.032 + s * 2.1 + b * 1.45);
            const col = bulbPalette[(s * bulbs + b) % bulbPalette.length];

            ctx.globalAlpha = isDark ? pulse * 0.28 : pulse * 0.18;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(bx, by + 2.5, 8.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = isDark ? 0.55 + pulse * 0.42 : 0.4 + pulse * 0.35;
            ctx.beginPath();
            ctx.arc(bx, by + 2.5, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }

      if (enabled) {
        const wind = Math.sin(tick * 0.004) * 0.00022;
        for (let idx = 0; idx < flakes.length; idx++) {
          const f = flakes[idx];
          if (!reduced) {
            f.y += f.vy;
            f.x += f.drift + wind * (f.layer + 1) + Math.sin(tick * 0.01 + f.phase) * 0.0002;
            if (f.y > 1.03) {
              f.y = -0.03;
              f.x = Math.random();
            }
            if (f.x > 1.05) f.x = -0.05;
            if (f.x < -0.05) f.x = 1.05;
          }

          const isWarmBokeh = festiveMode && isDark && f.layer === 2 && idx % 2 === 0;
          ctx.beginPath();
          ctx.arc(f.x * width, f.y * height, isWarmBokeh ? f.r * 1.25 : f.r, 0, Math.PI * 2);
          ctx.fillStyle = isWarmBokeh
            ? `rgba(253, 224, 132, ${f.alpha * 0.88})`
            : isDark
              ? `rgba(232, 234, 252, ${f.alpha})`
              : `rgba(124, 58, 237, ${f.alpha * 0.25})`;
          ctx.fill();
        }
      }
    };

    const drawFrame = () => {
      if (isCodeBackdrop) {
        drawCodeBackdrop();
      } else {
        drawAuroraScene();
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const startLoop = () => {
      stopLoop();
      if (reduced || isCodeBackdrop) {
        drawFrame();
        return;
      }
      const loop = () => {
        tick += 1;
        drawFrame();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    };

    const onResize = () => {
      resize();
      if (reduced || isCodeBackdrop) drawFrame();
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      reduced = e.matches;
      startLoop();
    };

    resize();
    startLoop();
    window.addEventListener('resize', onResize);
    motionQuery?.addEventListener?.('change', onMotionChange);

    return () => {
      stopLoop();
      window.removeEventListener('resize', onResize);
      motionQuery?.removeEventListener?.('change', onMotionChange);
    };
  }, [enabled, theme, viewMode, codeTheme, festiveMode]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}
