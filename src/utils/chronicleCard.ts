import type { ChronicleChapter } from '../engine/narrative';

export interface ChronicleCardInput {
  seed: string;
  age: number;
  evaluation: string;
  verdictTitle: string;
  epitaph: string;
  isCult: boolean;
  chronicle: ChronicleChapter[];
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// 把五折人生回顾长卷绘成一张可下载的长图，与分享卡互补
export async function renderChronicleCanvas(input: ChronicleCardInput): Promise<HTMLCanvasElement> {
  const W = 720;
  const PAD = 48;
  const chapters = input.chronicle;
  const measure = document.createElement('canvas').getContext('2d')!;
  const bodyFont = '15px "Noto Serif SC", "Songti SC", serif';
  const smallFont = '13px "Noto Serif SC", "Songti SC", serif';
  const titleFont = 'bold 22px "Noto Serif SC", "Songti SC", serif';
  const numeralFont = 'bold 13px "Noto Serif SC", "Songti SC", serif';

  measure.font = bodyFont;
  const chapterLayouts = chapters.map((ch) => {
    const pointLayouts = ch.points.map((p) => {
      measure.font = titleFont;
      const headLines = wrapText(measure, `${p.age} 岁 · ${p.title}`, W - PAD * 2 - 26);
      measure.font = bodyFont;
      const choiceLines = p.choice ? wrapText(measure, `那年你选了「${p.choice}」`, W - PAD * 2 - 26) : [];
      const consLines = wrapText(measure, p.consequence, W - PAD * 2 - 26);
      return { p, headLines, choiceLines, consLines };
    });
    return { ch, pointLayouts };
  });

  let H = 250;
  for (const { pointLayouts } of chapterLayouts) {
    H += 70;
    for (const pl of pointLayouts) {
      H += pl.headLines.length * 28 + 8;
      H += pl.choiceLines.length * 22;
      H += pl.consLines.length * 24 + 18;
    }
    H += 16;
  }
  H += 70;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = Math.max(640, H);
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, '#0b0f1e');
  bg.addColorStop(0.5, '#11162b');
  bg.addColorStop(1, '#0a0d1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, canvas.height);

  // 顶部暖金光晕
  const glow = ctx.createRadialGradient(W / 2, 0, 20, W / 2, 0, 420);
  glow.addColorStop(0, 'rgba(212,175,55,0.22)');
  glow.addColorStop(1, 'rgba(212,175,55,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 380);

  let y = 66;
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(245,224,163,0.75)';
  ctx.font = numeralFont;
  ctx.fillText(`命途回响 · 月光宝盒 · 命签 #${input.seed}`, PAD, y);
  y += 28;

  ctx.fillStyle = '#f5e0a3';
  ctx.font = 'bold 34px "Noto Serif SC", "Songti SC", serif';
  ctx.fillText(`「${input.evaluation}」《${input.verdictTitle}》`, PAD, y);
  y += 48;

  ctx.fillStyle = 'rgba(226,232,240,0.86)';
  ctx.font = smallFont;
  const ageLine = input.isCult ? `仙寿 ${input.age} 载` : `享年 ${input.age} 岁`;
  ctx.fillText(`${ageLine} · 五折人生回顾长卷`, PAD, y);
  y += 26;

  ctx.strokeStyle = 'rgba(212,175,55,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(W - PAD, y);
  ctx.stroke();
  y += 18;

  ctx.fillStyle = 'rgba(203,213,225,0.72)';
  ctx.font = smallFont;
  for (const line of wrapText(ctx, input.epitaph, W - PAD * 2).slice(0, 3)) {
    ctx.fillText(line, PAD, y);
    y += 21;
  }
  y += 22;

  for (const { ch, pointLayouts } of chapterLayouts) {
    // 折标题
    ctx.fillStyle = 'rgba(212,175,55,0.9)';
    ctx.font = numeralFont;
    ctx.fillText(`${ch.numeral} · ${ch.rangeLabel}`, PAD, y);
    ctx.fillStyle = '#f8fafc';
    ctx.font = titleFont;
    ctx.fillText(ch.title, PAD + 130, y - 4);
    ctx.fillStyle = 'rgba(148,163,184,0.75)';
    ctx.font = smallFont;
    ctx.fillText(ch.motto, PAD + 130, y + 24);
    y += 58;

    if (pointLayouts.length === 0) {
      ctx.fillStyle = 'rgba(148,163,184,0.6)';
      ctx.fillText('这一折波澜不惊，日子平平稳稳地过去了。', PAD + 18, y);
      y += 30;
    }

    for (const pl of pointLayouts) {
      // 左侧竖线节点
      ctx.fillStyle = 'rgba(212,175,55,0.55)';
      ctx.beginPath();
      ctx.arc(PAD + 8, y + 11, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212,175,55,0.25)';
      ctx.beginPath();
      ctx.moveTo(PAD + 8, y + 20);
      ctx.lineTo(PAD + 8, y + 26 + (pl.headLines.length - 1) * 28 + pl.choiceLines.length * 22 + pl.consLines.length * 24 + 8);
      ctx.stroke();

      ctx.fillStyle = pl.p.death ? 'rgba(251,113,133,0.95)' : '#f5e0a3';
      ctx.font = titleFont;
      for (const l of pl.headLines) {
        ctx.fillText(l, PAD + 26, y);
        y += 28;
      }
      ctx.fillStyle = 'rgba(147,197,253,0.9)';
      ctx.font = bodyFont;
      for (const l of pl.choiceLines) {
        ctx.fillText(l, PAD + 26, y);
        y += 22;
      }
      ctx.fillStyle = 'rgba(226,232,240,0.82)';
      ctx.font = bodyFont;
      for (const l of pl.consLines) {
        ctx.fillText(l, PAD + 26, y);
        y += 24;
      }
      y += 18;
    }
  }

  ctx.fillStyle = 'rgba(148,163,184,0.55)';
  ctx.font = smallFont;
  ctx.fillText('—— 五折落笔，来路成诗 · 命途回响 ——', PAD, canvas.height - 54);

  return canvas;
}
