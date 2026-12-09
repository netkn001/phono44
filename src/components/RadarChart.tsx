import { MINIMAL_PAIR_GROUPS } from '../data/minimalPairs.us';
import { computeAccuracy } from '../lib/fsrs';
import type { DiagnosticSummary, PhonemeProgress } from '../types/phonetics';

interface RadarChartProps {
  progress: Record<string, PhonemeProgress>;
  diagnostic?: DiagnosticSummary;
  onSelectGroup?: (groupId: string) => void;
}

const WORLD1_GROUPS = MINIMAL_PAIR_GROUPS.filter((g) => g.world === 1);

export function RadarChart({
  progress,
  diagnostic,
  onSelectGroup,
}: RadarChartProps) {
  const axes = WORLD1_GROUPS.map((g) => {
    const accA = computeAccuracy(progress[g.phonemeA]);
    const accB = computeAccuracy(progress[g.phonemeB]);
    let score = 50;
    let measured = false;

    if (accA !== null || accB !== null) {
      const vals = [accA, accB].filter((v): v is number => v !== null);
      score = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
      measured = true;
    } else if (diagnostic && g.id in diagnostic.groupResults) {
      score = diagnostic.groupResults[g.id] ? 92 : 34;
      measured = true;
    }

    return {
      groupId: g.id,
      title: g.title.replace(/\s*vs\s*/g, '/'),
      score,
      measured,
    };
  });

  const cx = 160;
  const cy = 148;
  const maxR = 96;
  const count = axes.length;

  const pointAt = (index: number, ratio: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const dataPoints = axes
    .map((ax, i) => {
      const p = pointAt(i, Math.max(0.18, ax.score / 100));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const weakAxes = axes.filter((a) => a.measured && a.score < 70);

  return (
    <figure className="theme-well rounded-2xl border border-slate-800/80 p-3.5">
      <svg
        role="img"
        viewBox="0 0 320 296"
        className="mx-auto h-auto w-full max-w-[300px] select-none"
      >
        <title>
          {weakAxes.length > 0
            ? `8 组核心易混音素雷达图，优先待强化：${weakAxes.map((a) => a.title).join('、')}`
            : '8 组核心易混音素听辨能力雷达图'}
        </title>

        {/* 同心八边形网格 */}
        {[0.33, 0.66, 1].map((r) => {
          const pts = axes
            .map((_, i) => {
              const p = pointAt(i, r);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={r}
              points={pts}
              fill="none"
              stroke="var(--svg-track)"
              strokeWidth="1"
            />
          );
        })}

        {/* 轴线 */}
        {axes.map((_, i) => {
          const end = pointAt(i, 1);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
              stroke="var(--svg-track)"
              strokeWidth="1"
            />
          );
        })}

        {/* 数据多边形 */}
        <polygon
          points={dataPoints}
          fill="var(--svg-primary-fill)"
          stroke="var(--svg-primary)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* 数据节点与标签 */}
        {axes.map((ax, i) => {
          const dot = pointAt(i, Math.max(0.18, ax.score / 100));
          const label = pointAt(i, 1.24);
          const isWeak = ax.measured && ax.score < 70;
          return (
            <g key={ax.groupId}>
              <circle
                cx={dot.x}
                cy={dot.y}
                r={isWeak ? 4.5 : 3.5}
                fill={
                  isWeak
                    ? 'var(--svg-voiced)'
                    : ax.measured
                      ? 'var(--svg-primary)'
                      : 'var(--svg-unmeasured)'
                }
              />
              <text
                x={label.x}
                y={label.y + 4}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill={isWeak ? 'var(--svg-voiced-label)' : 'var(--svg-label-strong)'}
                className={onSelectGroup ? 'font-ipa cursor-pointer hover:fill-amber-300' : 'font-ipa'}
                onClick={() => onSelectGroup?.(ax.groupId)}
              >
                {ax.title}
              </text>
            </g>
          );
        })}
      </svg>

      <figcaption className="mt-1 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
          稳健音对
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-rose-400" aria-hidden="true" />
          待优先修复
        </span>
      </figcaption>
    </figure>
  );
}
