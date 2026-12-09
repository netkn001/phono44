import { useEffect, useMemo, useState } from 'react';
import {
  Volume2,
  Turtle,
  Boxes,
  CheckCircle2,
  RotateCcw,
  ArrowRight,
  Eye,
  EyeOff,
  Lightbulb,
} from 'lucide-react';
import { US_WORDS } from '../data/words.us';
import { PHONEME_MAP } from '../data/phonemes.us';
import { soundEngine } from '../lib/audio';
import type { WordEntry, WordSegment } from '../types/phonetics';

interface SoundBoxesProps {
  onSolveWord: (phonemeIds: string[]) => void;
}

const DISTRACTOR_GRAPHEMES: Record<string, string[]> = {
  iy: ['ee', 'ea', 'ie', 'i'],
  ih: ['i', 'ee', 'e', 'y'],
  eh: ['e', 'a', 'ea', 'i'],
  ae: ['a', 'e', 'o', 'u'],
  uw: ['oo', 'u', 'ue', 'ew'],
  uh: ['oo', 'u', 'o', 'ou'],
  aa: ['o', 'a', 'au', 'aw'],
  ao: ['au', 'aw', 'o', 'al'],
  ah: ['u', 'o', 'a', 'ou'],
  ey: ['a', 'ai', 'ay', 'e'],
  ay: ['i', 'igh', 'ie', 'y'],
  ow: ['o', 'oa', 'ow', 'au'],
  oy: ['oi', 'oy', 'ow', 'ou'],
  aw: ['ou', 'ow', 'ao', 'oo'],
  er: ['ir', 'ur', 'er', 'ar'],
  axr: ['er', 'or', 'ar', 'a'],
  ar: ['ar', 'or', 'er', 'a'],
  or: ['or', 'ore', 'ar', 'aw'],
  air: ['air', 'are', 'ear', 'er'],
  th_unvoiced: ['th', 's', 'f', 'sh'],
  th_voiced: ['th', 'z', 'd', 's'],
  s: ['s', 'th', 'c', 'z'],
  z: ['z', 's', 'th'],
  v: ['v', 'w', 'f'],
  w: ['w', 'v', 'wh'],
  l: ['l', 'r', 'll'],
  r: ['r', 'l', 'wr'],
  sh: ['sh', 'ch', 's', 'ti'],
  ch: ['ch', 'tch', 'sh', 'j'],
  jh: ['j', 'g', 'dge', 'ch'],
  ng: ['ng', 'n', 'nk'],
  n: ['n', 'kn', 'ng', 'm'],
  m: ['m', 'mb', 'n'],
  f: ['f', 'ph', 'gh', 'v'],
  k: ['k', 'c', 'ck', 'ch'],
};

function buildTileBank(spokenSegments: WordSegment[], wordId: string): string[] {
  const real = spokenSegments.map((s) => s.grapheme);
  const extras: string[] = [];

  for (const seg of spokenSegments) {
    if (!seg.phonemeId) continue;
    const pool = DISTRACTOR_GRAPHEMES[seg.phonemeId] ?? [];
    for (const candidate of pool) {
      if (candidate !== seg.grapheme && !real.includes(candidate) && !extras.includes(candidate)) {
        extras.push(candidate);
        break;
      }
    }
    if (extras.length >= 3) break;
  }

  // 确定性洗牌（基于 wordId 字符和），避免渲染抖动
  const combined = [...real, ...extras];
  let seed = 0;
  for (let i = 0; i < wordId.length; i += 1) {
    seed = (seed * 31 + wordId.charCodeAt(i)) % 9973;
  }
  for (let i = combined.length - 1; i > 0; i -= 1) {
    seed = (seed * 17 + 23) % 9973;
    const j = seed % (i + 1);
    [combined[i], combined[j]] = [combined[j], combined[i]];
  }
  return combined;
}

export function SoundBoxes({ onSolveWord }: SoundBoxesProps) {
  const [worldFilter, setWorldFilter] = useState<number>(0); // 0 = 全部
  const [wordIdx, setWordIdx] = useState(0);
  const [step, setStep] = useState<'count' | 'map' | 'done'>('count');
  const [wrongCountGuess, setWrongCountGuess] = useState<number | null>(null);
  const [placed, setPlaced] = useState<Array<number | null>>([]); // 存储 tileBank 索引
  const [mapFeedback, setMapFeedback] = useState<string | null>(null);
  const [hideIpaCues, setHideIpaCues] = useState(false);
  const [slowMode, setSlowMode] = useState(false);

  // 精选 2~6 个发音音素的词条（最适合 Elkonin Sound Boxes）
  const pool = useMemo(() => {
    const eligible = US_WORDS.filter((w) => {
      const spokenCount = w.segments.filter((s) => s.phonemeId !== null).length;
      return spokenCount >= 2 && spokenCount <= 6;
    });
    if (worldFilter === 0) {
      // 优先把「字母数 ≠ 音素数」的经典拼读词排前面，冲击力最强！
      return [...eligible].sort((a, b) => {
        const diffA = a.word.length - a.segments.filter((s) => s.phonemeId).length;
        const diffB = b.word.length - b.segments.filter((s) => s.phonemeId).length;
        return diffB - diffA;
      });
    }
    const filtered = eligible.filter((w) => w.world === worldFilter);
    return filtered.length > 0 ? filtered : eligible;
  }, [worldFilter]);

  const currentWord: WordEntry = pool[wordIdx % pool.length] ?? US_WORDS[0];

  const spokenSegments = useMemo(
    () => currentWord.segments.filter((s) => s.phonemeId !== null),
    [currentWord],
  );
  const silentSegments = useMemo(
    () => currentWord.segments.filter((s) => s.phonemeId === null),
    [currentWord],
  );

  const tileBank = useMemo(
    () => buildTileBank(spokenSegments, currentWord.id),
    [spokenSegments, currentWord.id],
  );

  const resetForWord = (nextIdx: number) => {
    setWordIdx(nextIdx);
    setStep('count');
    setWrongCountGuess(null);
    setPlaced([]);
    setMapFeedback(null);
  };

  useEffect(() => {
    resetForWord(0);
  }, [worldFilter]);

  const handleGuessCount = (count: number) => {
    if (count === spokenSegments.length) {
      soundEngine.playSfx('correct');
      setWrongCountGuess(null);
      setPlaced(Array(spokenSegments.length).fill(null));
      setStep('map');
    } else {
      soundEngine.playSfx('wrong');
      setWrongCountGuess(count);
    }
  };

  const handlePickTile = (bankIdx: number) => {
    if (step !== 'map') return;
    if (placed.includes(bankIdx)) return;
    const emptySlot = placed.findIndex((v) => v === null);
    if (emptySlot === -1) return;

    const next = [...placed];
    next[emptySlot] = bankIdx;
    setPlaced(next);
    setMapFeedback(null);

    const targetPhonemeId = spokenSegments[emptySlot]?.phonemeId;
    soundEngine.playSfx('pluck', emptySlot * 2);
    if (targetPhonemeId) {
      void soundEngine.playPhoneme(targetPhonemeId, 1.0, false);
    }

    // 填满全部槽位时自动校验
    if (next.every((v) => v !== null)) {
      const isAllRight = next.every(
        (bIdx, slotIdx) =>
          bIdx !== null && tileBank[bIdx] === spokenSegments[slotIdx].grapheme,
      );
      if (isAllRight) {
        soundEngine.playSfx('streak');
        setStep('done');
        setMapFeedback(null);
        onSolveWord(currentWord.focusPhonemeIds);
        setTimeout(() => {
          void soundEngine.playWord(currentWord.word, slowMode ? 0.78 : 1.0);
        }, 220);
      } else {
        soundEngine.playSfx('wrong');
        setMapFeedback('有砖块放错声槽了，点击已填入的槽位可撤回调整，或点击音标图标试听该槽声音。');
      }
    }
  };

  const handleClearSlot = (slotIdx: number) => {
    if (step !== 'map') return;
    const next = [...placed];
    next[slotIdx] = null;
    setPlaced(next);
    setMapFeedback(null);
  };

  const handleRevealHint = () => {
    if (step !== 'map') return;
    const targetSlot = placed.findIndex(
      (bIdx, i) => bIdx === null || tileBank[bIdx] !== spokenSegments[i].grapheme,
    );
    if (targetSlot === -1) return;
    const wantedGrapheme = spokenSegments[targetSlot].grapheme;
    const bankIdx = tileBank.findIndex(
      (g, idx) => g === wantedGrapheme && !placed.includes(idx),
    );
    if (bankIdx === -1) return;
    const next = [...placed];
    next[targetSlot] = bankIdx;
    setPlaced(next);
    setMapFeedback(`已为你提示第 ${targetSlot + 1} 槽：${wantedGrapheme}`);
  };

  return (
    <div className="space-y-5">
      {/* 顶部世界筛选条 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/60 px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Boxes className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            正字法声槽 · Elkonin Sound Boxes
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Science of Reading 核心训练：先听清单词有几个「声音」，再把拼写砖块焊进对应声槽（打破“死背字母顺序”）。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="世界筛选">
          {[0, 1, 2, 3, 4, 5, 6].map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWorldFilter(w)}
              aria-pressed={worldFilter === w}
              className={`min-h-8 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                worldFilter === w
                  ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/60'
                  : 'bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              {w === 0 ? '高反差精选' : `W${w}`}
            </button>
          ))}
        </div>
      </div>

      {/* 主操作舞台 */}
      <section className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-5 sm:p-7">
        {/* 进度步骤指示条 */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 font-semibold ${
                step === 'count'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              1. 听音数声槽
            </span>
            <span className="text-slate-600">→</span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-semibold ${
                step === 'map'
                  ? 'bg-amber-400 text-slate-950'
                  : step === 'done'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-900 text-slate-500'
              }`}
            >
              2. 拼写砖块贴槽
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHideIpaCues((h) => !h)}
              aria-pressed={hideIpaCues}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300 hover:border-slate-600"
            >
              {hideIpaCues ? (
                <EyeOff className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              )}
              {hideIpaCues ? '纯盲拼（隐藏槽位音标）' : '显示槽位音标'}
            </button>
            <button
              type="button"
              onClick={() => setSlowMode((s) => !s)}
              aria-pressed={slowMode}
              className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 ${
                slowMode
                  ? 'border-sky-400/60 bg-sky-400/15 text-sky-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Turtle className="h-3.5 w-3.5" aria-hidden="true" />
              0.75×
            </button>
            <span className="text-slate-500">
              {wordIdx + 1} / {pool.length}
            </span>
          </div>
        </div>

        {/* 盲听声音源卡片 */}
        <div className="acoustic-grid flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 px-4 py-7 text-center">
          <button
            type="button"
            onClick={() => void soundEngine.playWord(currentWord.word, slowMode ? 0.75 : 1.0)}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-400/80 bg-emerald-400/15 text-emerald-300 shadow-[0_0_28px_rgba(52,211,153,0.2)] transition-colors hover:bg-emerald-400 hover:text-slate-950"
            aria-label="播放当前单词音频"
          >
            <Volume2 className="h-7 w-7" aria-hidden="true" />
          </button>

          <div className="mt-3 flex items-center gap-2 text-sm">
            <span className="rounded-md bg-slate-900/90 px-2.5 py-1 font-medium text-slate-200">
              释义：{currentWord.zh}
            </span>
            <span className="rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-xs text-slate-400">
              World {currentWord.world}
            </span>
          </div>

          {step === 'done' && (
            <div className="mt-3 flex items-baseline gap-2.5">
              <span lang="en-US" className="text-3xl font-bold text-amber-300">
                {currentWord.word}
              </span>
              <span className="font-ipa text-lg text-sky-300">{currentWord.ipa}</span>
            </div>
          )}
        </div>

        {/* Step 1: 数音素 */}
        {step === 'count' && (
          <div className="space-y-4 text-center">
            <p className="text-sm font-medium text-slate-200">
              先别想拼写！仔细听，这个词由<strong>几个独立发音音素</strong>组成？
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {[2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => handleGuessCount(n)}
                  className={`flex h-14 w-14 flex-col items-center justify-center rounded-2xl border text-lg font-bold transition-colors ${
                    wrongCountGuess === n
                      ? 'border-rose-500 bg-rose-500/15 text-rose-300'
                      : 'border-slate-700 bg-slate-900 text-slate-100 hover:border-amber-400 hover:bg-amber-400/15 hover:text-amber-200'
                  }`}
                >
                  <span>{n}</span>
                  <span className="text-[10px] font-normal text-slate-400">个音</span>
                </button>
              ))}
            </div>
            {wrongCountGuess !== null && (
              <p role="status" className="text-xs text-rose-300">
                不是 {wrongCountGuess} 个音哦！试着点「0.75× 慢速」再听一遍，把每个声音拆开数。
              </p>
            )}
          </div>
        )}

        {/* Step 2 & Done: Elkonin 声槽贴砖 */}
        {step !== 'count' && (
          <div className="space-y-5">
            <div className="text-center text-xs text-slate-400">
              {step === 'map' ? (
                <span>
                  答对了！该词有 <strong className="text-emerald-300">{spokenSegments.length}</strong> 个音素
                  {silentSegments.length > 0 && (
                    <>
                      （另有静音字母：
                      <strong lang="en-US" className="text-amber-300">
                        {silentSegments.map((s) => s.grapheme).join(' / ')}
                      </strong>
                      ）
                    </>
                  )}
                  。按顺序把下方拼写砖块填入声槽：
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  音形映射完成！{currentWord.word.length} 个字母精准焊入 {spokenSegments.length} 个声槽
                </span>
              )}
            </div>

            {/* 声槽行 */}
            <div className="flex flex-wrap items-stretch justify-center gap-3">
              {spokenSegments.map((seg, slotIdx) => {
                const placedBankIdx = placed[slotIdx];
                const placedGrapheme =
                  placedBankIdx !== null && placedBankIdx !== undefined
                    ? tileBank[placedBankIdx]
                    : null;
                const phoneme = seg.phonemeId ? PHONEME_MAP[seg.phonemeId] : null;
                const isNextActive =
                  step === 'map' && placed.findIndex((v) => v === null) === slotIdx;

                return (
                  <div
                    key={`${currentWord.id}-slot-${slotIdx}`}
                    className="flex min-w-[84px] flex-col items-center gap-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (step === 'map' && placedGrapheme !== null) {
                          handleClearSlot(slotIdx);
                        } else if (seg.phonemeId) {
                          void soundEngine.playPhoneme(seg.phonemeId);
                        }
                      }}
                      className={`flex h-20 w-20 flex-col items-center justify-center rounded-2xl border-2 text-2xl font-bold transition-colors sm:h-24 sm:w-24 ${
                        step === 'done'
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                          : placedGrapheme
                            ? 'border-amber-400 bg-amber-400/15 text-amber-100 hover:border-rose-400'
                            : isNextActive
                              ? 'border-dashed border-amber-400/80 bg-amber-400/8 text-slate-500'
                              : 'border-dashed border-slate-700 bg-slate-900/60 text-slate-600'
                      }`}
                    >
                      <span lang="en-US">{placedGrapheme ?? slotIdx + 1}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (seg.phonemeId) void soundEngine.playPhoneme(seg.phonemeId);
                      }}
                      className="font-ipa rounded-md bg-slate-900 px-2 py-0.5 text-xs text-sky-300 hover:bg-slate-800"
                    >
                      {!hideIpaCues || step === 'done' ? phoneme?.ipa : `🔊 音${slotIdx + 1}`}
                    </button>
                    {step === 'done' && (
                      <span className="max-w-24 text-center text-[10px] text-slate-400">
                        {seg.ruleLabel}
                      </span>
                    )}
                  </div>
                );
              })}

              {/* 静音字母补充说明槽（完成或存在静音字母时展示） */}
              {silentSegments.length > 0 && (
                <div className="flex min-w-[72px] flex-col items-center gap-1.5 opacity-80">
                  <div className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-950/70 text-slate-400 sm:h-24 sm:w-24">
                    <span lang="en-US" className="text-xl font-semibold line-through decoration-slate-600">
                      {silentSegments.map((s) => s.grapheme).join('+')}
                    </span>
                    <span className="mt-0.5 text-[10px] text-slate-500">静音辅槽</span>
                  </div>
                  <span className="text-[10px] text-slate-500">∅ 不占音素</span>
                </div>
              )}
            </div>

            {/* 待选砖块区 */}
            {step === 'map' && (
              <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {tileBank.map((g, bIdx) => {
                    const used = placed.includes(bIdx);
                    return (
                      <button
                        key={`${currentWord.id}-tile-${bIdx}`}
                        type="button"
                        lang="en-US"
                        disabled={used}
                        onClick={() => handlePickTile(bIdx)}
                        className={`min-h-12 min-w-14 rounded-xl border px-3.5 py-2 text-lg font-bold transition-colors ${
                          used
                            ? 'border-slate-800 bg-slate-950 text-slate-700'
                            : 'border-slate-700 bg-slate-800/90 text-slate-100 hover:border-amber-400 hover:bg-amber-400/20 hover:text-amber-200'
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setPlaced(Array(spokenSegments.length).fill(null));
                      setMapFeedback(null);
                    }}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1 text-slate-400 hover:text-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    清空重填
                  </button>
                  <button
                    type="button"
                    onClick={handleRevealHint}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-amber-200 hover:bg-amber-400/20"
                  >
                    <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                    提示一槽
                  </button>
                </div>

                {mapFeedback && (
                  <p role="status" className="text-center text-xs text-rose-300">
                    {mapFeedback}
                  </p>
                )}
              </div>
            )}

            {/* 完成态操作条 */}
            {step === 'done' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-4 py-3 text-xs">
                <p className="text-slate-300">
                  {currentWord.tip ??
                    `记住结构：${currentWord.segments
                      .map((s) => `${s.grapheme}${s.phonemeId ? `(${PHONEME_MAP[s.phonemeId]?.ipa})` : '(静音)'}`)
                      .join(' + ')}`}
                </p>
                <button
                  type="button"
                  onClick={() => resetForWord((wordIdx + 1) % pool.length)}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-300"
                >
                  下一词
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
