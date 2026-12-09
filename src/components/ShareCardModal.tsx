import { useEffect, useRef } from 'react';
import { Download, X, Sparkles } from 'lucide-react';
import { US_PHONEMES, WORLD_META } from '../data/phonemes.us';
import { getMasteryLevel } from '../lib/fsrs';
import type { UserState } from '../types/phonetics';

interface ShareCardModalProps {
  open: boolean;
  userState: UserState;
  onClose: () => void;
}

function drawShareCard(canvas: HTMLCanvasElement, userState: UserState) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 1200;
  const H = 675;
  canvas.width = W;
  canvas.height = H;

  // 背景渐变
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#090d16');
  bg.addColorStop(0.55, '#0e1526');
  bg.addColorStop(1, '#090c12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 柔和星光晕
  const glow1 = ctx.createRadialGradient(260, 180, 10, 260, 180, 320);
  glow1.addColorStop(0, 'rgba(245, 184, 65, 0.16)');
  glow1.addColorStop(1, 'rgba(245, 184, 65, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(940, 480, 10, 940, 480, 340);
  glow2.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  glow2.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // 外边框
  ctx.strokeStyle = 'rgba(245, 184, 65, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(24, 24, W - 48, H - 48, 24);
  ctx.stroke();

  // 品牌抬头
  ctx.fillStyle = '#f5b841';
  ctx.font = '700 38px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('Phono44 · 音素44', 60, 92);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '400 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('用 44 个美语音素，重塑你的英语语音地基 · Speech-to-Print', 60, 124);

  const dateStr = new Date().toISOString().slice(0, 10);
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'right';
  ctx.font = '500 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`GA 44 PHONEMES · ${dateStr}`, W - 60, 90);
  ctx.textAlign = 'left';

  // 统计数字
  let mastered = 0;
  let familiar = 0;
  for (const p of US_PHONEMES) {
    const lv = getMasteryLevel(userState.progress[p.id]);
    if (lv === 'mastered') mastered += 1;
    else if (lv === 'familiar' || lv === 'learning') familiar += 1;
  }
  const acc =
    userState.totalDuels > 0
      ? `${Math.round((userState.totalCorrect / userState.totalDuels) * 100)}%`
      : '--';

  const metrics = [
    { label: '已点亮音素', val: `${mastered} / 44`, color: '#f5b841' },
    { label: '探索中音素', val: `${familiar}`, color: '#38bdf8' },
    { label: '辨音正确率', val: acc, color: '#34d399' },
    { label: '最高连击', val: `${userState.bestStreak}`, color: '#fb7185' },
  ];

  metrics.forEach((m, idx) => {
    const x = 60 + idx * 272;
    const y = 152;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, 252, 84, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(m.label, x + 20, y + 30);

    ctx.fillStyle = m.color;
    ctx.font = '700 30px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(m.val, x + 20, y + 66);
  });

  // 左侧：44 音素微缩星图（20 元音梯形 + 24 辅音点阵）
  ctx.fillStyle = 'rgba(10, 15, 26, 0.85)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.beginPath();
  ctx.roundRect(60, 260, 660, 340, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('美音 44 音素星图点亮状态', 84, 294);

  // 元音子区 (left half)
  const vowels = US_PHONEMES.filter((p) => p.isVowel);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
  ctx.beginPath();
  ctx.moveTo(92, 320);
  ctx.lineTo(368, 320);
  ctx.lineTo(368, 570);
  ctx.lineTo(156, 570);
  ctx.closePath();
  ctx.stroke();

  vowels.forEach((p) => {
    if (!p.vowelCoord) return;
    const lv = getMasteryLevel(userState.progress[p.id]);
    const px = 88 + (p.vowelCoord.x / 100) * 280;
    const py = 316 + (p.vowelCoord.y / 100) * 252;
    const fill =
      lv === 'mastered'
        ? '#f5b841'
        : lv === 'familiar'
          ? '#34d399'
          : lv === 'learning'
            ? '#38bdf8'
            : '#334155';
    if (lv === 'mastered') {
      ctx.fillStyle = 'rgba(245, 184, 65, 0.25)';
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(px, py, lv === 'mastered' ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = lv === 'unseen' ? '#64748b' : '#f8fafc';
    ctx.font = '600 11px "Lucida Grande", sans-serif';
    ctx.fillText(p.ipa.replace(/\//g, ''), px + 9, py + 4);
  });

  // 辅音子区 (right half: 6 x 4 grid)
  const consonants = US_PHONEMES.filter((p) => !p.isVowel);
  consonants.forEach((p, idx) => {
    const col = idx % 6;
    const row = Math.floor(idx / 6);
    const cx = 420 + col * 48;
    const cy = 344 + row * 62;
    const lv = getMasteryLevel(userState.progress[p.id]);
    const stroke =
      lv === 'mastered'
        ? '#f5b841'
        : lv === 'familiar'
          ? '#34d399'
          : lv === 'learning'
            ? '#38bdf8'
            : '#334155';
    ctx.fillStyle =
      lv === 'mastered' ? 'rgba(245, 184, 65, 0.2)' : 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - 18, cy - 18, 36, 36, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = lv === 'unseen' ? '#64748b' : '#f1f5f9';
    ctx.textAlign = 'center';
    ctx.font = '600 13px "Lucida Grande", sans-serif';
    ctx.fillText(p.ipa.replace(/\//g, ''), cx, cy + 5);
  });
  ctx.textAlign = 'left';

  // 右侧：World 1~6 通关进度条
  ctx.fillStyle = 'rgba(10, 15, 26, 0.85)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.beginPath();
  ctx.roundRect(744, 260, 396, 340, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('6 大语音世界推进度', 770, 294);

  [1, 2, 3, 4, 5, 6].forEach((worldNum, idx) => {
    const worldPhonemes = US_PHONEMES.filter((p) => p.world === worldNum);
    const doneCount = worldPhonemes.filter(
      (p) => getMasteryLevel(userState.progress[p.id]) === 'mastered',
    ).length;
    const ratio = worldPhonemes.length > 0 ? doneCount / worldPhonemes.length : 0;
    const y = 324 + idx * 44;

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(WORLD_META[worldNum].name, 770, y);

    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`${doneCount}/${worldPhonemes.length}`, 1114, y);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(770, y + 10, 344, 8, 4);
    ctx.fill();

    if (ratio > 0) {
      ctx.fillStyle = worldNum === 1 ? '#f5b841' : '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(770, y + 10, Math.max(12, 344 * ratio), 8, 4);
      ctx.fill();
    }
  });

  // 底部徽标
  ctx.fillStyle = '#64748b';
  ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(
    `声槽通关 ${userState.totalBoxesSolved} · 长词解剖 ${userState.totalSlicerSolved} · 假词解码 ${userState.totalNonsenseSolved} · phono44 · MIT`,
    60,
    632,
  );
}

export function ShareCardModal({ open, userState, onClose }: ShareCardModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // 同步原生 close / Esc 退出与 Safari closedby 轻点遮罩兜底
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);

    const handleBackdropClick = (event: MouseEvent) => {
      if ('closedBy' in HTMLDialogElement.prototype) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };
    dialog.addEventListener('click', handleBackdropClick);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onClose]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    drawShareCard(canvasRef.current, userState);
  }, [open, userState]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `phono44-star-map-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="share-dialog-title"
      className="m-auto w-[min(92vw,840px)] rounded-2xl border border-slate-700/80 bg-[#0d1320] p-0 text-slate-100 shadow-2xl"
    >
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="share-dialog-title"
              className="flex items-center gap-2 text-base font-bold text-slate-50"
            >
              <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
              44 音素星图战绩分享卡
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              实时生成 1200×675 高清星图战绩图，适合打卡记录你的英语语音地基进度。
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="关闭分享卡弹窗"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          aria-label="Phono44 个人 44 音素星图战绩卡预览"
          className="h-auto w-full rounded-xl border border-slate-800 bg-[#090c12]"
        />

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="min-h-10 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            关闭
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            下载高清 PNG 战绩卡
          </button>
        </div>
      </div>
    </dialog>
  );
}
