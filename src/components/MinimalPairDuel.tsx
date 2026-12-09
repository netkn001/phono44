import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  Turtle,
  Flame,
  EyeOff,
  Eye,
  Swords,
  ArrowRight,
  ArrowLeftRight,
} from 'lucide-react';
import { MINIMAL_PAIR_GROUPS } from '../data/minimalPairs.us';
import { PHONEME_MAP } from '../data/phonemes.us';
import { isDueForReview, computeAccuracy } from '../lib/fsrs';
import { soundEngine } from '../lib/audio';
import { ArticulationDiagram } from './ArticulationDiagram';
import type { MinimalPairItem, PhonemeProgress } from '../types/phonetics';

interface MinimalPairDuelProps {
  initialGroupId: string | null;
  progress: Record<string, PhonemeProgress>;
  bestStreak: number;
  onRecordResult: (
    phonemeId: string,
    correct: boolean,
    fastResponse: boolean,
    newStreak: number,
  ) => void;
}

interface RoundState {
  item: MinimalPairItem;
  targetSide: 'A' | 'B';
  startedAt: number;
  answeredSide: 'A' | 'B' | null;
  isCorrect: boolean | null;
}

function pickNextItem(
  pool: MinimalPairItem[],
  progress: Record<string, PhonemeProgress>,
  lastItemId?: string,
): MinimalPairItem {
  const candidates = pool.length > 1 ? pool.filter((i) => i.id !== lastItemId) : pool;
  // 按 FSRS 到期状态与薄弱正确率加权抽题
  const weighted = candidates.map((item) => {
    const pA = progress[item.phonemeA];
    const pB = progress[item.phonemeB];
    let weight = 1;
    if (isDueForReview(pA) || isDueForReview(pB)) weight += 2;
    const accA = computeAccuracy(pA);
    const accB = computeAccuracy(pB);
    if ((accA !== null && accA < 80) || (accB !== null && accB < 80)) weight += 2;
    return { item, weight };
  });

  const totalWeight = weighted.reduce((sum, w) => sum + w.weight, 0);
  let r = Math.random() * totalWeight;
  for (const entry of weighted) {
    r -= entry.weight;
    if (r <= 0) return entry.item;
  }
  return candidates[0];
}

export function MinimalPairDuel({
  initialGroupId,
  progress,
  bestStreak,
  onRecordResult,
}: MinimalPairDuelProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    initialGroupId ?? 'all',
  );
  const [hideIpa, setHideIpa] = useState(false);
  const [slowMode, setSlowMode] = useState(false);
  const [streak, setStreak] = useState(0);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (initialGroupId) setSelectedGroupId(initialGroupId);
  }, [initialGroupId]);

  const pool = useMemo(() => {
    if (selectedGroupId === 'all') {
      return MINIMAL_PAIR_GROUPS.flatMap((g) => g.items);
    }
    const found = MINIMAL_PAIR_GROUPS.find((g) => g.id === selectedGroupId);
    return found ? found.items : MINIMAL_PAIR_GROUPS[0].items;
  }, [selectedGroupId]);

  const [round, setRound] = useState<RoundState>(() => ({
    item: pickNextItem(pool, progress),
    targetSide: Math.random() < 0.5 ? 'A' : 'B',
    startedAt: Date.now(),
    answeredSide: null,
    isCorrect: null,
  }));

  const roundRef = useRef(round);
  roundRef.current = round;

  const targetWord =
    round.targetSide === 'A' ? round.item.wordA : round.item.wordB;
  const targetPhonemeId =
    round.targetSide === 'A' ? round.item.phonemeA : round.item.phonemeB;

  const playCurrentTarget = useCallback(
    (rateOverride?: number) => {
      const r = roundRef.current;
      const word = r.targetSide === 'A' ? r.item.wordA : r.item.wordB;
      void soundEngine.playWord(word, rateOverride ?? (slowMode ? 0.75 : 1.0));
    },
    [slowMode],
  );

  const startNewRound = useCallback(
    (nextPool: MinimalPairItem[], prevId?: string, autoPlay = true) => {
      const item = pickNextItem(nextPool, progress, prevId);
      const targetSide: 'A' | 'B' = Math.random() < 0.5 ? 'A' : 'B';
      const nextRound: RoundState = {
        item,
        targetSide,
        startedAt: Date.now(),
        answeredSide: null,
        isCorrect: null,
      };
      roundRef.current = nextRound;
      setRound(nextRound);
      if (autoPlay) {
        const word = targetSide === 'A' ? item.wordA : item.wordB;
        setTimeout(() => {
          void soundEngine.playWord(word, slowMode ? 0.75 : 1.0);
        }, 120);
      }
    },
    [progress, slowMode],
  );

  // 切换分组时重置新题
  useEffect(() => {
    startNewRound(pool, undefined, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGroupId]);

  const submitAnswer = useCallback(
    (chosenSide: 'A' | 'B') => {
      const current = roundRef.current;
      if (current.answeredSide !== null) return;

      const correct = chosenSide === current.targetSide;
      const elapsed = Date.now() - current.startedAt;
      const fast = correct && elapsed < 2600;
      const nextStreak = correct ? streak + 1 : 0;

      setStreak(nextStreak);
      setSessionTotal((n) => n + 1);
      if (correct) setSessionCorrect((n) => n + 1);

      setRound({
        ...current,
        answeredSide: chosenSide,
        isCorrect: correct,
      });

      const targetId =
        current.targetSide === 'A' ? current.item.phonemeA : current.item.phonemeB;
      onRecordResult(targetId, correct, fast, nextStreak);

      const expectedWord =
        current.targetSide === 'A' ? current.item.wordA : current.item.wordB;
      if (correct) {
        soundEngine.playSfx(nextStreak >= 3 ? 'streak' : 'correct');
        setAnnouncement(`回答正确，刚才播放的是 ${expectedWord}`);
      } else {
        soundEngine.playSfx('wrong');
        setAnnouncement(`回答有误，刚才播放的是 ${expectedWord}`);
      }
    },
    [onRecordResult, streak],
  );

  // 键盘快捷键：A / ← 选左，D / → 选右，Space 重播，Enter 下一题
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        playCurrentTarget();
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        submitAnswer('A');
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        submitAnswer('B');
      } else if (e.key === 'Enter' && roundRef.current.answeredSide !== null) {
        e.preventDefault();
        startNewRound(pool, roundRef.current.item.id, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playCurrentTarget, pool, startNewRound, submitAnswer]);

  const phonemeA = PHONEME_MAP[round.item.phonemeA];
  const phonemeB = PHONEME_MAP[round.item.phonemeB];
  const currentGroup = MINIMAL_PAIR_GROUPS.find((g) => g.id === round.item.groupId);

  return (
    <div className="space-y-5">
      {/* 顶部分组选择器 */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Swords className="h-4 w-4 text-sky-400" aria-hidden="true" />
            最小对立对极速快打 · Minimal Pair Duel
          </h2>
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-0.5 font-semibold text-amber-300">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              连击 {streak}（最高 {Math.max(bestStreak, streak)}）
            </span>
            <span className="text-slate-400">
              本轮正确率：
              <strong className="ml-1 text-slate-200">
                {sessionTotal > 0
                  ? `${Math.round((sessionCorrect / sessionTotal) * 100)}%`
                  : '--'}
              </strong>
            </span>
          </div>
        </div>

        <div
          className="h-scroll-strip flex flex-nowrap gap-1.5 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          role="group"
          aria-label="对立音组选择"
        >
          <button
            type="button"
            onClick={() => setSelectedGroupId('all')}
            aria-pressed={selectedGroupId === 'all'}
            className={`min-h-9 shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
              selectedGroupId === 'all'
                ? 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/60'
                : 'bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            全 {MINIMAL_PAIR_GROUPS.length} 组混合盲听
          </button>
          {MINIMAL_PAIR_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedGroupId(g.id)}
              aria-pressed={selectedGroupId === g.id}
              className={`font-ipa min-h-9 shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                selectedGroupId === g.id
                  ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/60'
                  : 'bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              {g.title}
            </button>
          ))}
        </div>
      </div>

      {/* 主对战舞台 */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
        <section className="min-w-0 space-y-5 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-4 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              当前音组：
              <strong className="font-ipa ml-1 text-slate-200">
                {currentGroup?.title}
              </strong>{' '}
              · {currentGroup?.subtitle}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHideIpa((h) => !h)}
                aria-pressed={hideIpa}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-slate-300 hover:border-slate-600"
              >
                {hideIpa ? (
                  <EyeOff className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                )}
                {hideIpa ? '纯盲听（已隐藏音标）' : '显示音标'}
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
            </div>
          </div>

          {/* 中央听音播放按钮 */}
          <div className="acoustic-grid flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 py-8">
            <button
              type="button"
              onClick={() => playCurrentTarget()}
              className="theme-glow-accent-md group flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-400/80 bg-amber-400/15 text-amber-300 transition-colors hover:bg-amber-400 hover:text-slate-950"
              aria-label="播放当前听辨单词（快捷键 Space）"
            >
              <Volume2 className="h-8 w-8" aria-hidden="true" />
            </button>
            <p className="mt-3 text-xs text-slate-400">
              点击听音，或按 <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">Space</kbd> 重播 ·{' '}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">A</kbd> /{' '}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">D</kbd> 极速抢答
            </p>
          </div>

          {/* 双轨选项卡 */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {(
              [
                {
                  side: 'A' as const,
                  keyHint: 'A / ←',
                  word: round.item.wordA,
                  ipa: round.item.ipaA,
                  zh: round.item.zhA,
                  phoneme: phonemeA,
                },
                {
                  side: 'B' as const,
                  keyHint: 'D / →',
                  word: round.item.wordB,
                  ipa: round.item.ipaB,
                  zh: round.item.zhB,
                  phoneme: phonemeB,
                },
              ] as const
            ).map((opt) => {
              const answered = round.answeredSide !== null;
              const isTarget = round.targetSide === opt.side;
              const isChosen = round.answeredSide === opt.side;

              let cardStyle =
                'border-slate-700/90 bg-slate-900/85 hover:border-amber-400/70 hover:bg-slate-800/90';
              if (answered) {
                if (isTarget) {
                  cardStyle =
                    'theme-glow-emerald border-emerald-400 bg-emerald-500/15';
                } else if (isChosen && !isTarget) {
                  cardStyle = 'border-rose-500 bg-rose-500/15';
                } else {
                  cardStyle = 'border-slate-800 bg-slate-950/60 opacity-55';
                }
              }

              return (
                <button
                  key={opt.side}
                  type="button"
                  onClick={() => submitAnswer(opt.side)}
                  disabled={answered}
                  className={`flex min-h-36 flex-col items-center justify-center rounded-2xl border p-5 text-center transition-colors ${cardStyle}`}
                >
                  <span className="mb-2 rounded-md bg-slate-800/90 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                    {opt.keyHint}
                  </span>
                  <span lang="en-US" className="text-3xl font-bold text-slate-50">
                    {opt.word}
                  </span>
                  {(!hideIpa || answered) && (
                    <span className="font-ipa mt-1.5 text-sm text-amber-300">
                      {opt.ipa}
                    </span>
                  )}
                  <span className="mt-1 text-xs text-slate-400">{opt.zh}</span>
                </button>
              );
            })}
          </div>

          {/* 作答反馈与对比复盘 */}
          {round.answeredSide !== null && (
            <div
              className={`space-y-3 rounded-2xl border p-4 text-xs ${
                round.isCorrect
                  ? 'border-emerald-500/35 bg-emerald-500/8'
                  : 'border-rose-500/35 bg-rose-500/8'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`text-sm font-semibold ${
                    round.isCorrect ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {round.isCorrect
                    ? `✓ 听辨精准！目标词是 "${targetWord}" (${PHONEME_MAP[targetPhonemeId]?.ipa})`
                    : `✗ 差点听偏！刚才播放的是 "${targetWord}" (${PHONEME_MAP[targetPhonemeId]?.ipa})`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void soundEngine.playContrastPair(
                        round.item.wordA,
                        round.item.wordB,
                        slowMode ? 0.78 : 1.0,
                      )
                    }
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200 hover:border-sky-400/50"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                    连播两词找差距
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewRound(pool, round.item.id, true)}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-amber-400 px-3.5 py-1.5 font-semibold text-slate-950 hover:bg-amber-300"
                  >
                    下一题 (Enter)
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <p className="leading-relaxed text-slate-300">
                <strong className="text-slate-100">辨音要点：</strong>
                {round.item.hint}
              </p>
            </div>
          )}

          <div aria-live="polite" className="visually-hidden">
            {announcement}
          </div>
        </section>

        {/* 右侧：实时口腔叠图对比 */}
        <aside className="theme-panel space-y-4 rounded-2xl border border-slate-800/90 p-4 sm:p-5">
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              本组口腔叠图差异
            </h3>
            <p className="mt-1 text-xs text-slate-400">{currentGroup?.cnWhyHard}</p>
          </div>

          {phonemeA && phonemeB && (
            <ArticulationDiagram primary={phonemeA} compare={phonemeB} slowMode={slowMode} />
          )}

          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => void soundEngine.playWord(round.item.wordA, slowMode ? 0.75 : 1.0)}
              className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-2.5 text-left hover:bg-amber-400/20"
            >
              <div className="font-ipa font-semibold text-amber-300">{phonemeA?.ipa}</div>
              <div lang="en-US" className="mt-0.5 text-slate-200">
                {round.item.wordA}
              </div>
            </button>
            <button
              type="button"
              onClick={() => void soundEngine.playWord(round.item.wordB, slowMode ? 0.75 : 1.0)}
              className="rounded-xl border border-sky-400/30 bg-sky-400/10 p-2.5 text-left hover:bg-sky-400/20"
            >
              <div className="font-ipa font-semibold text-sky-300">{phonemeB?.ipa}</div>
              <div lang="en-US" className="mt-0.5 text-slate-200">
                {round.item.wordB}
              </div>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
