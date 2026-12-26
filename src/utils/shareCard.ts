import type { LifeVerdict } from '../engine/verdict';
import { getGenderMeta, type SimRunState } from '../types';
import { ATTRIBUTE_META, ATTRIBUTE_ORDER } from '../engine/attributes';
import { RARITY_META, TALENT_MAP } from '../data/talents';
import { computeDaoName } from './daoNameHelper';
import { getCultivationRealmLabel } from '../engine/verdict';
import QRCode from 'qrcode';

// 分享卡修仙线只展示四个主修维度，不再出现显示为 0 的业力/根骨因果维度
const XIU_KEYS = ['spiritRoot', 'comprehension', 'daoHeart', 'serendipity'];
const XIU_LABELS: Record<string, string> = {
  spiritRoot: '灵根',
  comprehension: '悟性',
  daoHeart: '道心',
  serendipity: '机缘',
};

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  const tokens = text.match(/[A-Za-z0-9]+|[\s\S]/g) ?? [];
  for (const tok of tokens) {
    const test = line + tok;
    const isNoStartPunct = tok.length === 1 && /[，。、；：？！）】》』」]/.test(tok);
    if (ctx.measureText(test).width > maxWidth && line && !isNoStartPunct) {
      lines.push(line);
      line = tok;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderShareCardCanvas(sim: SimRunState, verdict: LifeVerdict, qrTarget?: string): Promise<HTMLCanvasElement> {
  try {
    await Promise.race([
      document.fonts ? document.fonts.ready : Promise.resolve(),
      new Promise((resolve) => setTimeout(resolve, 800)),
    ]);
  } catch {}

  const W = 960;
  const H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const serifFont = '"LXGW WenKai", "STKaiti", "KaiTi", "STSong", "SimSun", serif';
  const sansFont = '"PingFang SC", "Microsoft YaHei", sans-serif';

  // 背景渐变与星尘
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b1022');
  bg.addColorStop(0.5, '#111832');
  bg.addColorStop(1, '#090c18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(W * 0.2, 240, 20, W * 0.2, 240, 420);
  glow1.addColorStop(0, 'rgba(62,198,192,0.18)');
  glow1.addColorStop(1, 'rgba(62,198,192,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(W * 0.85, H * 0.7, 20, W * 0.85, H * 0.7, 460);
  glow2.addColorStop(0, verdict.anomalyEnding ? 'rgba(168,85,247,0.2)' : 'rgba(212,175,55,0.16)');
  glow2.addColorStop(1, 'rgba(212,175,55,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // 确定性星点
  let s = 0;
  for (let i = 0; i < sim.seed.length; i++) s = (s * 31 + sim.seed.charCodeAt(i)) >>> 0;
  for (let i = 0; i < 150; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const x = (s % 10000) / 10000 * W;
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const y = (s % 10000) / 10000 * H;
    const r = ((s >>> 16) % 3) * 0.5 + 0.6;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(212,175,55,0.55)' : 'rgba(226,232,240,0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 双线鎏金边框
  ctx.strokeStyle = 'rgba(212,175,55,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  ctx.strokeStyle = 'rgba(212,175,55,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(38, 38, W - 76, H - 76);

  // 印章
  ctx.save();
  ctx.translate(104, 130);
  ctx.rotate(-0.06);
  const sealGrad = ctx.createLinearGradient(0, 0, 72, 72);
  sealGrad.addColorStop(0, '#a92127');
  sealGrad.addColorStop(1, '#7a1318');
  ctx.fillStyle = sealGrad;
  roundRect(ctx, -36, -36, 72, 72, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,170,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff4dc';
  ctx.font = `bold 40px ${serifFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('命', 0, 3);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f3d98b';
  ctx.font = `bold 38px ${serifFont}`;
  ctx.fillText('命途回响 · 月光宝盒', 162, 122);
  ctx.fillStyle = '#3ec6c0';
  ctx.font = `15px ${sansFont}`;
  ctx.fillText('ECHOES OF FATE · MOONLIGHT BOX', 164, 152);

  // 命签号
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(212,175,55,0.85)';
  ctx.font = `17px monospace`;
  ctx.fillText(`命签 #${sim.seed}`, W - 74, 118);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `14px ${sansFont}`;
  const isXiuxian = sim.world === 'xiuxian' || sim.flags.includes('entered_cultivation');
  const genderMeta = getGenderMeta(sim.gender);
  ctx.fillText(
    sim.world === 'xiuxian' ? '世界线 · 修仙残卷' : isXiuxian ? '世界线 · 凡尘入道' : '世界线 · 凡尘人间',
    W - 74,
    145,
  );
  ctx.textAlign = 'left';

  // 评价与书名
  const goldGrad = ctx.createLinearGradient(70, 210, 440, 300);
  goldGrad.addColorStop(0, '#fbe9b7');
  goldGrad.addColorStop(0.5, '#e3c365');
  goldGrad.addColorStop(1, '#b88c2a');
  ctx.fillStyle = goldGrad;
  ctx.font = `bold 86px ${serifFont}`;
  ctx.fillText(verdict.evaluation, 74, 300);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = `30px ${serifFont}`;
  ctx.fillText(`《${verdict.title}》`, 76, 356);

  ctx.font = `21px ${sansFont}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(
    isXiuxian
      ? `${genderMeta.short} · 道号 ${computeDaoName(sim.seed)}  ·  终境 ${getCultivationRealmLabel(sim)}  ·  ${sim.age} 载`
      : `${genderMeta.label}  ·  ${sim.endedByChoice || sim.alive ? `收于 ${sim.age} 岁（留白）` : `享年 ${sim.age} 岁`}  ·  历经 ${sim.totalEvents ?? sim.history.length} 段际遇`,
    76,
    404,
  );

  ctx.strokeStyle = 'rgba(212,175,55,0.25)';
  ctx.beginPath();
  ctx.moveTo(74, 436);
  ctx.lineTo(W - 74, 436);
  ctx.stroke();

  // 左半：原生 Canvas 雷达图
  const keys = isXiuxian ? XIU_KEYS : ATTRIBUTE_ORDER;
  const labels: Record<string, string> = isXiuxian
    ? XIU_LABELS
    : Object.fromEntries(ATTRIBUTE_ORDER.map((k) => [k, ATTRIBUTE_META[k].label]));
  const rcx = 270;
  const rcy = 650;
  const rMax = 128;
  // 修仙属性软上限 50，常规区间跨度大，比例尺按当前峰值自适应（16～50），避免全挤在外圈或过小
  const cultMaxVal = isXiuxian ? Math.max(0, ...XIU_KEYS.map((k) => sim.attributes[k] ?? 0)) : 0;
  const mortalMaxVal = isXiuxian ? 0 : Math.max(0, ...ATTRIBUTE_ORDER.map((k) => sim.attributes[k] ?? 0));
  const scaleMax = isXiuxian
    ? Math.max(16, Math.min(50, Math.ceil(cultMaxVal / 10) * 10))
    : Math.max(12, Math.min(20, Math.ceil(mortalMaxVal / 4) * 4));
  const n = keys.length;
  const pt = (i: number, v: number) => {
    const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
    const r = (Math.min(v, scaleMax) / scaleMax) * rMax;
    return [rcx + Math.cos(a) * r, rcy + Math.sin(a) * r];
  };

  for (const ratio of [0.25, 0.5, 0.75, 1]) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [x, y] = pt(i, scaleMax * ratio);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(212,175,55,0.22)';
    ctx.lineWidth = ratio === 1 ? 1.8 : 1;
    ctx.stroke();
  }

  for (let i = 0; i < n; i++) {
    const [x, y] = pt(i, scaleMax);
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rcx, rcy);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  ctx.beginPath();
  keys.forEach((k, i) => {
    const [x, y] = pt(i, sim.attributes[k] ?? 0);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  const radarGrad = ctx.createLinearGradient(rcx - rMax, rcy - rMax, rcx + rMax, rcy + rMax);
  radarGrad.addColorStop(0, 'rgba(62,198,192,0.42)');
  radarGrad.addColorStop(1, 'rgba(212,175,55,0.32)');
  ctx.fillStyle = radarGrad;
  ctx.fill();
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 3;
  ctx.stroke();

  for (let i = 0; i < n; i++) {
    const k = keys[i];
    const [vx, vy] = pt(i, sim.attributes[k] ?? 0);
    ctx.fillStyle = '#f3d98b';
    ctx.beginPath();
    ctx.arc(vx, vy, 5, 0, Math.PI * 2);
    ctx.fill();
    const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
    const cosA = Math.cos(a);
    const labelR = rMax + 22;
    const lx0 = rcx + Math.cos(a) * labelR;
    const ly = rcy + Math.sin(a) * labelR;
    const labelText = `${labels[k]} ${sim.attributes[k] ?? 0}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `bold 19px ${sansFont}`;
    if (cosA < -0.3) {
      ctx.textAlign = 'right';
      ctx.fillText(labelText, lx0 - 4, ly + 6);
    } else if (cosA > 0.3) {
      ctx.textAlign = 'left';
      ctx.fillText(labelText, lx0 + 4, ly + 6);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(labelText, lx0, ly + (Math.sin(a) < 0 ? -4 : 20));
    }
  }
  ctx.textAlign = 'left';

  // 右半：携带天赋
  ctx.fillStyle = '#f3d98b';
  ctx.font = `bold 22px ${serifFont}`;
  ctx.fillText('携带命格天赋', 510, 492);

  sim.talentIds.slice(0, 4).forEach((id, idx) => {
    const t = TALENT_MAP[id];
    if (!t) return;
    const rm = RARITY_META[t.rarity];
    const y = 516 + idx * 86;
    roundRect(ctx, 510, y, 376, 74, 14);
    ctx.fillStyle = 'rgba(15,23,42,0.65)';
    ctx.fill();
    ctx.strokeStyle = rm.border;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = rm.accent;
    ctx.font = `bold 23px ${serifFont}`;
    ctx.fillText(t.name, 530, y + 32);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = `14px ${sansFont}`;
    const shortDesc = t.description.length > 23 ? t.description.slice(0, 22) + '…' : t.description;
    ctx.fillText(shortDesc, 530, y + 57);

    ctx.fillStyle = rm.accent;
    ctx.font = `13px ${sansFont}`;
    ctx.textAlign = 'right';
    ctx.fillText(rm.label, 870, y + 31);
    ctx.textAlign = 'left';
  });

  // 判词区
  ctx.strokeStyle = 'rgba(212,175,55,0.25)';
  ctx.beginPath();
  ctx.moveTo(74, 856);
  ctx.lineTo(W - 74, 856);
  ctx.stroke();

  ctx.fillStyle = '#3ec6c0';
  ctx.font = `bold 19px ${sansFont}`;
  ctx.fillText('命 途 判 词', 76, 900);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = `24px ${serifFont}`;
  const rawEpiLines = wrapText(ctx, verdict.epitaph, W - 156);
  const epiLines = rawEpiLines.slice(0, 4);
  if (rawEpiLines.length > 4 && epiLines.length > 0) {
    const last = epiLines[epiLines.length - 1];
    const cut = Math.max(last.lastIndexOf('。'), last.lastIndexOf('；'), last.lastIndexOf('，'));
    epiLines[epiLines.length - 1] =
      (cut >= Math.floor(last.length * 0.4) ? last.slice(0, cut) : last.slice(0, Math.max(0, last.length - 2))) + '…';
  }
  epiLines.forEach((line, i) => ctx.fillText(line, 76, 944 + i * 38));

  // 关键事件：按底部横线（H-118）以上的剩余空间动态截断，避免长判词压线重叠
  let keyY = 944 + epiLines.length * 38 + 24;
  ctx.fillStyle = '#f3d98b';
  ctx.font = `bold 18px ${sansFont}`;
  ctx.fillText('命 途 高 光', 76, keyY);
  keyY += 34;
  const maxKeyRows = Math.max(1, Math.floor((H - 128 - keyY) / 32) + 1);
  ctx.font = `19px ${sansFont}`;
  ctx.fillStyle = '#cbd5e1';
  verdict.keyEvents.slice(0, Math.min(3, maxKeyRows)).forEach((ev) => {
    const optShort = ev.chosenOption ? (ev.chosenOption.length > 10 ? `${ev.chosenOption.slice(0, 10)}…` : ev.chosenOption) : '';
    ctx.fillText(`· ${ev.age} 岁  ${ev.title}${optShort ? `（${optShort}）` : ''}`, 82, keyY);
    keyY += 32;
  });

  // 底部印章/异常提示与链接
  ctx.strokeStyle = 'rgba(212,175,55,0.2)';
  ctx.beginPath();
  ctx.moveTo(74, H - 118);
  ctx.lineTo(W - 74, H - 118);
  ctx.stroke();

  if (verdict.anomalyEnding) {
    ctx.fillStyle = '#d8b4fe';
    ctx.font = `bold 22px ${serifFont}`;
    ctx.fillText('命途异常，因果未散', 76, H - 68);
  } else {
    ctx.fillStyle = '#f3d98b';
    ctx.font = `20px ${serifFont}`;
    ctx.fillText('一掷因果 · 照见命途', 76, H - 70);
  }

  // 右下角真二维码（编码完整命帖链接，扫码即可继承三天赋与六维起点）+ 扫码提示文字
  if (qrTarget) {
    try {
      const qrDataUrl = await QRCode.toDataURL(qrTarget, { width: 256, margin: 1, color: { dark: '#151a30', light: '#f5ecd7' } });
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = qrDataUrl;
      });
      const qrSize = 120;
      const qrX = W - 74 - qrSize;
      const qrY = H - 116;
      roundRect(ctx, qrX - 4, qrY - 4, qrSize + 8, qrSize + 8, 10);
      ctx.fillStyle = '#f5ecd7';
      ctx.fill();
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `bold 17px ${serifFont}`;
      ctx.fillText('扫码接此命帖 · 同命开局', qrX - 14, qrY + 34);
      ctx.fillStyle = '#94a3b8';
      ctx.font = `13px ${sansFont}`;
      ctx.fillText('继承我的天赋与六维 · 看我能否被超越', qrX - 14, qrY + 60);
      ctx.textAlign = 'left';
    } catch {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.font = `14px ${sansFont}`;
      ctx.fillText(`命签 #${sim.seed}`, W - 74, H - 68);
      ctx.textAlign = 'left';
    }
  }

  return canvas;
}
