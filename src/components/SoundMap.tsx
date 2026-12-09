import { useMemo, useState } from 'react';
import { Sparkles, Layers, Volume2, Map as MapIcon } from 'lucide-react';
import { US_PHONEMES, PHONEME_MAP, WORLD_META } from '../data/phonemes.us';
import { getDisplayPhonemeIpa, UK_PHONEME_OVERRIDES } from '../data/accentDiffs.uk';
import { getMasteryLevel } from '../lib/fsrs';
import { soundEngine } from '../lib/audio';
import type { Accent, MasteryLevel, Phoneme, PhonemeProgress } from '../types/phonetics';

interface SoundMapProps {
  accent: Accent;
  selectedId: string;
  compareId: string | null;
  compareMode: boolean;
  progress: Record<string, PhonemeProgress>;
  onSelectPhoneme: (id: string) => void;
  onToggleCompareMode: () => void;
}

type CategoryFilter = 'all' | 'vowels' | 'consonants';

const PLACE_LABELS = ['双唇', '唇齿', '齿间', '齿龈', '硬腭前', '硬腭', '软腭', '声门'];
const MANNER_LABELS = ['爆破音', '摩擦音', '破擦音', '鼻音', '流音/近音'];

const VOWEL_LINKS: Array<[string, string]> = [
  ['iy', 'ih'],
  ['ae', 'eh'],
  ['uw', 'uh'],
  ['aa', 'ao'],
  ['ey', 'eh'],
  ['ow', 'ao'],
  ['er', 'ar'],
];

function masteryClasses(
  level: MasteryLevel,
  isSelected: boolean,
  isCompare: boolean,
): string {
  if (isSelected) {
    return 'theme-glow-accent-md border-amber-400 bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/60';
  }
  if (isCompare) {
    return 'theme-glow-sky border-sky-400 bg-sky-400/20 text-sky-100 ring-1 ring-sky-300/60';
  }
  if (level === 'mastered') {
    return 'theme-glow-accent-sm border-amber-400/70 bg-amber-500/15 text-amber-200 hover:border-amber-300';
  }
  if (level === 'familiar') {
    return 'border-emerald-400/50 bg-emerald-500/10 text-emerald-200 hover:border-emerald-300';
  }
  if (level === 'learning') {
    return 'border-sky-400/45 bg-sky-500/10 text-sky-200 hover:border-sky-300';
  }
  return 'border-slate-700/85 bg-slate-900/85 text-slate-200 hover:border-amber-400/60 hover:bg-slate-800/90';
}

export function SoundMap({
  accent,
  selectedId,
  compareId,
  compareMode,
  progress,
  onSelectPhoneme,
  onToggleCompareMode,
}: SoundMapProps) {
  const [catFilter, setCatFilter] = useState<CategoryFilter>('all');
  const [worldFilter, setWorldFilter] = useState<number>(0); // 0 = 全部 6 世界

  const vowels = useMemo(() => US_PHONEMES.filter((p) => p.isVowel), []);
  const consonants = useMemo(() => US_PHONEMES.filter((p) => !p.isVowel), []);

  const worldSummaries = useMemo(
    () =>
      [1, 2, 3, 4, 5, 6].map((w) => {
        const list = US_PHONEMES.filter((p) => p.world === w);
        const lit = list.filter((p) => getMasteryLevel(progress[p.id]) === 'mastered').length;
        return { world: w, meta: WORLD_META[w], total: list.length, lit };
      }),
    [progress],
  );

  const consonantGrid = useMemo(() => {
    const grid = new Map<string, Phoneme[]>();
    for (const c of consonants) {
      if (!c.consonantCoord) continue;
      const key = `${c.consonantCoord.row}-${c.consonantCoord.col}`;
      const list = grid.get(key) ?? [];
      list.push(c);
      grid.set(key, list);
    }
    return grid;
  }, [consonants]);

  const handleClickNode = (phoneme: Phoneme) => {
    void soundEngine.playPhoneme(phoneme.id, 1.0, true, accent);
    onSelectPhoneme(phoneme.id);
  };

  const isDimmed = (p: Phoneme): boolean =>
    worldFilter !== 0 && p.world !== worldFilter;

  const showVowels = catFilter !== 'consonants';
  const showConsonants = catFilter !== 'vowels';

  return (
    <div className="min-w-0 space-y-4">
      {/* 6 大语音世界通关进度条带 */}
      <section className="rounded-2xl border border-slate-800/90 bg-slate-950/75 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-300 uppercase">
            <MapIcon className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            6 大美音进阶世界（全 44 音素已解锁 · 点击按世界高亮）
          </h2>
          {worldFilter !== 0 && (
            <button
              type="button"
              onClick={() => setWorldFilter(0)}
              className="text-xs text-amber-300 hover:text-amber-200"
            >
              显示全部世界
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {worldSummaries.map(({ world, meta, total, lit }) => {
            const active = worldFilter === world;
            const pct = total > 0 ? Math.round((lit / total) * 100) : 0;
            return (
              <button
                key={world}
                type="button"
                onClick={() => setWorldFilter(active ? 0 : world)}
                aria-pressed={active}
                className={`rounded-xl border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-amber-400/80 bg-amber-400/15 text-amber-100'
                    : 'border-slate-800/90 bg-slate-900/65 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span>W{world}</span>
                  <span className="font-mono text-amber-300">
                    {lit}/{total}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[11px] text-slate-400">
                  {meta.name.split(' · ')[1]}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 筛选与对比模式控制条 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/60 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="音素类别筛选">
          {(
            [
              ['all', '全部 44 音'],
              ['vowels', '元音 & R控 (20)'],
              ['consonants', '辅音 (24)'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCatFilter(key)}
              aria-pressed={catFilter === key}
              className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                catFilter === key
                  ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/50'
                  : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleCompareMode}
          aria-pressed={compareMode}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            compareMode
              ? 'border-sky-400/70 bg-sky-400/20 text-sky-200'
              : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-sky-400/50 hover:text-sky-200'
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          {compareMode ? '双音叠图对比：已开启（再点任意音素）' : '开启双音口腔叠图对比'}
        </button>
      </div>

      {/* Section A: 元音舌位梯形星图 (20 音) */}
      {showVowels && (
        <section className="rounded-2xl border border-slate-800/90 bg-slate-950/75 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
                元音舌位星图 · IPA Vowel Constellation (20)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                横向代表舌位前后（前 → 央 → 后），纵向代表口腔开合（高紧 → 低大）；虚线连结高频易混元音对。
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
                已点亮
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                熟悉中
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
                学习中
              </span>
            </div>
          </div>

          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400 sm:hidden">
            <span>← 左右滑动查看完整 20 个元音舌位 →</span>
          </div>

          <div
            role="region"
            aria-label="元音舌位星图画布"
            tabIndex={0}
            className="matrix-scroll rounded-xl border border-slate-800/80"
          >
            <div className="acoustic-grid relative h-[340px] min-w-[540px] w-full overflow-hidden sm:h-[400px] sm:min-w-0">
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <polygon
                points="8,10 92,10 92,90 30,90"
                fill="var(--svg-trapezoid-fill)"
                stroke="var(--svg-trapezoid-stroke)"
                strokeWidth="0.4"
              />
              <line
                x1="15"
                y1="38"
                x2="92"
                y2="38"
                stroke="var(--svg-trapezoid-dash)"
                strokeWidth="0.3"
                strokeDasharray="1.5 1.5"
              />
              <line
                x1="23"
                y1="65"
                x2="92"
                y2="65"
                stroke="var(--svg-trapezoid-dash)"
                strokeWidth="0.3"
                strokeDasharray="1.5 1.5"
              />

              {VOWEL_LINKS.map(([aId, bId]) => {
                const a = PHONEME_MAP[aId]?.vowelCoord;
                const b = PHONEME_MAP[bId]?.vowelCoord;
                if (!a || !b) return null;
                const active =
                  selectedId === aId ||
                  selectedId === bId ||
                  compareId === aId ||
                  compareId === bId;
                return (
                  <line
                    key={`${aId}-${bId}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={active ? 'var(--svg-link-active)' : 'var(--svg-link)'}
                    strokeWidth={active ? '0.65' : '0.38'}
                    strokeDasharray="1.6 1.2"
                  />
                );
              })}
            </svg>

            <span className="pointer-events-none absolute top-2 left-3 text-[10px] tracking-wider text-slate-500 uppercase">
              前 · 高舌位 Front Close
            </span>
            <span className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 text-[10px] tracking-wider text-slate-500 uppercase">
              央 Central
            </span>
            <span className="pointer-events-none absolute top-2 right-3 text-[10px] tracking-wider text-slate-500 uppercase">
              后 · 圆唇 Back
            </span>
            <span className="pointer-events-none absolute bottom-2 left-3 text-[10px] tracking-wider text-slate-500 uppercase">
              大开口 Open Jaw
            </span>

            {vowels.map((p) => {
              if (!p.vowelCoord) return null;
              const mastery = getMasteryLevel(progress[p.id]);
              const isSelected = selectedId === p.id;
              const isCompare = compareId === p.id;
              const dimmed = isDimmed(p);

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleClickNode(p)}
                  style={{
                    left: `${p.vowelCoord.x}%`,
                    top: `${p.vowelCoord.y}%`,
                  }}
                  aria-label={`音素 ${p.ipa}，例词 ${p.anchorWord}，World ${p.world}`}
                  className={`group absolute -translate-x-1/2 -translate-y-1/2 flex min-h-11 min-w-12 flex-col items-center justify-center rounded-xl border px-2 py-1 transition-colors ${masteryClasses(
                    mastery,
                    isSelected,
                    isCompare,
                  )} ${dimmed ? 'opacity-20 hover:opacity-80' : 'opacity-100'}`}
                >
                  <span className="font-ipa text-sm leading-tight font-semibold sm:text-base">
                    {getDisplayPhonemeIpa(p, accent).replace(/\//g, '')}
                  </span>
                  {accent === 'uk' && UK_PHONEME_OVERRIDES[p.id] && (
                    <span
                      className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-sky-400"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    lang="en-US"
                    className="text-[10px] leading-none text-slate-400 group-hover:text-slate-200"
                  >
                    {p.anchorWord}
                  </span>
                </button>
              );
            })}
            </div>
          </div>
        </section>
      )}

      {/* Section B: 辅音部位 × 方式矩阵 (24 音) */}
      {showConsonants && (
        <section className="rounded-2xl border border-slate-800/90 bg-slate-950/75 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Volume2 className="h-4 w-4 text-sky-400" aria-hidden="true" />
                辅音双子星矩阵 · Consonant Place × Manner (24)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                同一格内左清右浊（口腔位置完全相同，只差声带是否震动）：
                <span className="ml-1 text-sky-300">● 清音</span>
                <span className="ml-2 text-rose-300">● 浊音</span>
              </p>
            </div>
          </div>

          <div className="mb-1.5 text-[11px] text-slate-400 sm:hidden">
            ← 左右滑动查看全部 8 个发音部位 →
          </div>

          <div
            role="region"
            aria-label="辅音双子星矩阵"
            tabIndex={0}
            className="matrix-scroll pb-1"
          >
            <div className="min-w-[660px]">
              <div className="mb-2 grid grid-cols-[72px_repeat(8,minmax(0,1fr))] gap-1.5 text-center text-[11px] font-medium text-slate-400">
                <div className="text-left text-slate-500">方式 \ 部位</div>
                {PLACE_LABELS.map((place) => (
                  <div key={place} className="rounded-md bg-slate-900/70 py-1">
                    {place}
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                {MANNER_LABELS.map((manner, rowIdx) => (
                  <div
                    key={manner}
                    className="grid grid-cols-[72px_repeat(8,minmax(0,1fr))] items-stretch gap-1.5"
                  >
                    <div className="flex items-center text-[11px] font-medium text-slate-400">
                      {manner}
                    </div>
                    {PLACE_LABELS.map((_, colIdx) => {
                      const items = consonantGrid.get(`${rowIdx}-${colIdx}`) ?? [];
                      if (items.length === 0) {
                        return (
                          <div
                            key={`${rowIdx}-${colIdx}`}
                            className="min-h-14 rounded-xl border border-slate-900/80 bg-slate-950/40"
                            aria-hidden="true"
                          />
                        );
                      }
                      return (
                        <div
                          key={`${rowIdx}-${colIdx}`}
                          className="flex items-center justify-center gap-1 rounded-xl border border-slate-800/60 bg-slate-900/35 p-1"
                        >
                          {items.map((p) => {
                            const mastery = getMasteryLevel(progress[p.id]);
                            const isSelected = selectedId === p.id;
                            const isCompare = compareId === p.id;
                            const dimmed = isDimmed(p);

                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => handleClickNode(p)}
                                aria-label={`辅音 ${p.ipa}，${
                                  p.voiced ? '浊音' : '清音'
                                }，例词 ${p.anchorWord}`}
                                className={`relative flex min-h-12 flex-1 flex-col items-center justify-center rounded-lg border px-1 py-1 transition-colors ${masteryClasses(
                                  mastery,
                                  isSelected,
                                  isCompare,
                                )} ${dimmed ? 'opacity-20 hover:opacity-80' : 'opacity-100'}`}
                              >
                                <span
                                  className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${
                                    p.voiced ? 'bg-rose-400' : 'bg-sky-400'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="font-ipa text-sm font-semibold">
                                  {getDisplayPhonemeIpa(p, accent).replace(/\//g, '')}
                                </span>
                                <span lang="en-US" className="text-[9px] text-slate-400">
                                  {p.anchorWord}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
