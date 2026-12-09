import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ear,
  Volume2,
  Sparkles,
  ArrowRight,
  SkipForward,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { MINIMAL_PAIR_GROUPS } from '../data/minimalPairs.us';
import { soundEngine } from '../lib/audio';
import { RadarChart } from './RadarChart';
import type { DiagnosticSummary, MinimalPairItem, PhonemeProgress } from '../types/phonetics';

interface EarDiagnosticProps {
  progress: Record<string, PhonemeProgress>;
  onComplete: (
    summary: DiagnosticSummary,
    perPhonemeResults: Array<{ phonemeId: string; correct: boolean }>,
  ) => void;
  onSkip: () => void;
}

interface DiagQuestion {
  groupId: string;
  groupTitle: string;
  item: MinimalPairItem;
  targetSide: 'A' | 'B';
}

function buildDiagnosticQuestions(): DiagQuestion[] {
  return MINIMAL_PAIR_GROUPS.filter((g) => g.world === 1).map((g) => ({
    groupId: g.id,
    groupTitle: g.title,
    item: g.items[0],
    targetSide: Math.random() < 0.5 ? 'A' : 'B',
  }));
}

export function EarDiagnostic({
  progress,
  onComplete,
  onSkip,
}: EarDiagnosticProps) {
  const questions = useMemo(() => buildDiagnosticQuestions(), []);
  const [phase, setPhase] = useState<'intro' | 'testing' | 'result'>('intro');
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<
    Array<{
      groupId: string;
      phonemeId: string;
      correct: boolean;
    }>
  >([]);
  const [flashState, setFlashState] = useState<'idle' | 'right' | 'wrong'>('idle');
  const [summary, setSummary] = useState<DiagnosticSummary | null>(null);

  const stepRef = useRef(stepIdx);
  stepRef.current = stepIdx;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const busyRef = useRef(false);

  const currentQ = questions[stepIdx];

  const playCurrent = useCallback(() => {
    const q = questions[stepRef.current];
    if (!q) return;
    const word = q.targetSide === 'A' ? q.item.wordA : q.item.wordB;
    void soundEngine.playWord(word, 1.0, 'us');
  }, [questions]);

  const startDiagnostic = () => {
    setPhase('testing');
    setStepIdx(0);
    setAnswers([]);
    setTimeout(() => {
      const first = questions[0];
      const w = first.targetSide === 'A' ? first.item.wordA : first.item.wordB;
      void soundEngine.playWord(w, 1.0, 'us');
    }, 180);
  };

  const handleChoose = useCallback(
    (side: 'A' | 'B') => {
      if (phaseRef.current !== 'testing' || busyRef.current) return;
      const q = questions[stepRef.current];
      if (!q) return;
      busyRef.current = true;

      const correct = side === q.targetSide;
      const targetPhonemeId = q.targetSide === 'A' ? q.item.phonemeA : q.item.phonemeB;

      soundEngine.playSfx(correct ? 'correct' : 'wrong');
      setFlashState(correct ? 'right' : 'wrong');

      const nextAnswers = [
        ...answers,
        { groupId: q.groupId, phonemeId: targetPhonemeId, correct },
      ];
      setAnswers(nextAnswers);

      setTimeout(() => {
        setFlashState('idle');
        if (stepRef.current + 1 < questions.length) {
          const nextIdx = stepRef.current + 1;
          setStepIdx(nextIdx);
          busyRef.current = false;
          const nextQ = questions[nextIdx];
          const w = nextQ.targetSide === 'A' ? nextQ.item.wordA : nextQ.item.wordB;
          setTimeout(() => {
            void soundEngine.playWord(w, 1.0, 'us');
          }, 140);
        } else {
          // 汇总 8 组摸底报告
          const groupResults: Record<string, number> = {};
          const weakGroupIds: string[] = [];
          let rightCount = 0;
          for (const ans of nextAnswers) {
            groupResults[ans.groupId] = ans.correct ? 1 : 0;
            if (ans.correct) rightCount += 1;
            else weakGroupIds.push(ans.groupId);
          }
          const built: DiagnosticSummary = {
            completedAt: new Date().toISOString(),
            groupResults,
            weakGroupIds,
            score: rightCount,
          };
          setSummary(built);
          setPhase('result');
          busyRef.current = false;
          soundEngine.playSfx('light');
          onComplete(
            built,
            nextAnswers.map((a) => ({ phonemeId: a.phonemeId, correct: a.correct })),
          );
        }
      }, 420);
    },
    [answers, onComplete, questions],
  );

  // 键盘快选支持
  useEffect(() => {
    if (phase !== 'testing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        playCurrent();
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        handleChoose('A');
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        handleChoose('B');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleChoose, phase, playCurrent]);

  return (
    <section className="mx-auto max-w-3xl rounded-3xl border border-amber-400/30 bg-[#0d1320]/95 p-6 shadow-2xl sm:p-8">
      {phase === 'intro' && (
        <div className="space-y-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
            <Ear className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
              60 秒声学定级 · 找到你的发音地基裂缝
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
              先用 8 道盲听，测出你的「耳朵盲区」
            </h2>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-400">
              覆盖中文母语者最常混听的 8 组美音音对（<span className="font-ipa text-slate-200">sheep/ship, bad/bed, think/sink, vine/wine</span>…）。测完即刻生成你的 8 轴声学体检雷达，自动编排今日 5 分钟重塑计划。
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={startDiagnostic}
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-[0_0_28px_rgba(245,184,65,0.28)] transition-colors hover:bg-amber-300"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              开始 60 秒耳朵摸底
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-medium text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
              先跳过，直接进入今日旅程
            </button>
          </div>
        </div>
      )}

      {phase === 'testing' && currentQ && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-amber-300">
              摸底进度 · 第 {stepIdx + 1} / {questions.length} 题
            </span>
            <button
              type="button"
              onClick={onSkip}
              className="text-slate-400 hover:text-slate-200"
            >
              跳过摸底
            </button>
          </div>

          {/* 进度条 */}
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-amber-400 transition-all duration-300"
              style={{ width: `${((stepIdx + 1) / questions.length) * 100}%` }}
            />
          </div>

          {/* 听音舞台 */}
          <div
            className={`acoustic-grid flex flex-col items-center justify-center rounded-2xl border py-8 transition-colors ${
              flashState === 'right'
                ? 'border-emerald-400/70 bg-emerald-500/10'
                : flashState === 'wrong'
                  ? 'border-rose-500/70 bg-rose-500/10'
                  : 'border-slate-800/80'
            }`}
          >
            <span className="font-ipa text-xs text-slate-400">
              正在检测：{currentQ.groupTitle}
            </span>
            <button
              type="button"
              onClick={playCurrent}
              aria-label="重播当前摸底单词（快捷键 Space）"
              className="mt-3 flex h-18 w-18 items-center justify-center rounded-full border-2 border-amber-400 bg-amber-400/15 text-amber-300 transition-colors hover:bg-amber-400 hover:text-slate-950"
            >
              <Volume2 className="h-7 w-7" aria-hidden="true" />
            </button>
            <p className="mt-3 text-xs text-slate-400">
              点击重听或按 <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">Space</kbd> · 凭第一直觉选择你听到的词
            </p>
          </div>

          {/* 左右盲听选项 */}
          <div className="grid grid-cols-2 gap-3.5">
            {(
              [
                { side: 'A' as const, word: currentQ.item.wordA, zh: currentQ.item.zhA, keyHint: 'A / ←' },
                { side: 'B' as const, word: currentQ.item.wordB, zh: currentQ.item.zhB, keyHint: 'D / →' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.side}
                type="button"
                onClick={() => handleChoose(opt.side)}
                className="flex min-h-32 flex-col items-center justify-center rounded-2xl border border-slate-700 bg-slate-900/90 p-5 transition-colors hover:border-amber-400 hover:bg-amber-400/12"
              >
                <span className="mb-1.5 rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                  {opt.keyHint}
                </span>
                <span lang="en-US" className="text-3xl font-bold text-slate-50">
                  {opt.word}
                </span>
                <span className="mt-1 text-xs text-slate-400">{opt.zh}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'result' && summary && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                摸底体检完成 · 辨音命中 {summary.score} / 8
              </span>
              <h2 className="mt-2 text-xl font-bold text-slate-50">
                你的专属美音听辨雷达已生成
              </h2>
            </div>
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              开启今日 5 分钟计划
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid items-center gap-5 md:grid-cols-2">
            <RadarChart progress={progress} diagnostic={summary} />

            <div className="space-y-3 text-xs">
              {summary.weakGroupIds.length > 0 ? (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/8 p-4">
                  <div className="flex items-center gap-1.5 font-semibold text-rose-300">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    检出 {summary.weakGroupIds.length} 组优先修复音对
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {summary.weakGroupIds.map((gid) => {
                      const g = MINIMAL_PAIR_GROUPS.find((m) => m.id === gid);
                      return (
                        <span
                          key={gid}
                          className="font-ipa rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 font-semibold text-rose-200"
                        >
                          {g?.title ?? gid}
                        </span>
                      );
                    })}
                  </div>
                  <p className="mt-2.5 leading-relaxed text-slate-300">
                    已自动写入 FSRS 记忆调度引擎，今天的 5 分钟微旅程将优先带你攻克这些易混音对！
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/8 p-4">
                  <div className="font-semibold text-emerald-300">
                    8 组致命音对全部命中！你的听辨底子非常扎实
                  </div>
                  <p className="mt-1.5 leading-relaxed text-slate-300">
                    建议直接向 World 4–6（美音 R 控、多音节 Schwa 节奏）与 World 7 真实语流发起挑战。
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
