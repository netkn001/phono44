import { useMemo, useState } from 'react';
import {
  Scissors,
  Volume2,
  Turtle,
  Sparkles,
  CheckCircle2,
  Lightbulb,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { MULTISYLLABLE_WORDS } from '../data/words.us';
import { PHONEME_MAP } from '../data/phonemes.us';
import { soundEngine } from '../lib/audio';
import type { SyllableType, WordEntry } from '../types/phonetics';

interface SyllableSlicerProps {
  onSolveSlicer: (phonemeIds: string[]) => void;
}

const SYL_TYPE_LABEL: Record<SyllableType, string> = {
  closed: '闭音节',
  open: '开音节',
  magic_e: 'Magic-E',
  vowel_team: '元音战队',
  r_controlled: 'R控音节',
  consonant_le: '辅音+le',
  schwa: '弱读 Schwa',
};

function getTargetCutIndices(syllables: string[]): Set<number> {
  const cuts = new Set<number>();
  let pos = 0;
  for (let i = 0; i < syllables.length - 1; i += 1) {
    pos += syllables[i].length;
    cuts.add(pos);
  }
  return cuts;
}

export function SyllableSlicer({ onSolveSlicer }: SyllableSlicerProps) {
  const [wordIdx, setWordIdx] = useState(0);
  const [stage, setStage] = useState<'slice' | 'stress' | 'schwa' | 'done'>('slice');
  const [userCuts, setUserCuts] = useState<Set<number>>(new Set());
  const [selectedSchwas, setSelectedSchwas] = useState<Set<number>>(new Set());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [slowMode, setSlowMode] = useState(false);

  const currentWord: WordEntry =
    MULTISYLLABLE_WORDS[wordIdx % MULTISYLLABLE_WORDS.length];

  const targetCuts = useMemo(
    () => getTargetCutIndices(currentWord.syllables),
    [currentWord],
  );

  // 需要抓出的弱读音节索引（包含 isSchwa 标志的段）
  const targetSchwaSegIndices = useMemo(
    () =>
      new Set(
        currentWord.segments
          .map((s, idx) => (s.isSchwa ? idx : -1))
          .filter((idx) => idx >= 0),
      ),
    [currentWord],
  );

  const loadWord = (nextIdx: number) => {
    setWordIdx(nextIdx);
    setStage('slice');
    setUserCuts(new Set());
    setSelectedSchwas(new Set());
    setFeedback(null);
  };

  const toggleCut = (charPos: number) => {
    if (stage !== 'slice') return;
    soundEngine.playSfx('pluck', charPos % 7);
    const next = new Set(userCuts);
    if (next.has(charPos)) next.delete(charPos);
    else next.add(charPos);
    setUserCuts(next);
    setFeedback(null);
  };

  const verifySlices = () => {
    const exactMatch =
      userCuts.size === targetCuts.size &&
      [...targetCuts].every((c) => userCuts.has(c));
    if (exactMatch) {
      soundEngine.playSfx('correct');
      setFeedback(null);
      setStage('stress');
      void soundEngine.playWord(currentWord.word, slowMode ? 0.75 : 1.0);
    } else {
      soundEngine.playSfx('wrong');
      setFeedback(
        `切分还不完全对：该词共有 ${currentWord.syllables.length} 个音节（需要切 ${targetCuts.size} 刀），当前切了 ${userCuts.size} 刀。`,
      );
    }
  };

  const hintOneCut = () => {
    const missing = [...targetCuts].find((c) => !userCuts.has(c));
    const next = new Set(userCuts);
    if (missing !== undefined) {
      next.add(missing);
      setUserCuts(next);
      setFeedback('已提示一刀正确音节切口！');
    } else {
      // 移除多余错误刀口
      const extra = [...userCuts].find((c) => !targetCuts.has(c));
      if (extra !== undefined) {
        next.delete(extra);
        setUserCuts(next);
        setFeedback('已帮你移除一处多余刀口！');
      }
    }
  };

  const handlePickStress = (sylIdx: number) => {
    if (stage !== 'stress') return;
    if (currentWord.stress.includes(sylIdx)) {
      soundEngine.playSfx('correct');
      setFeedback(null);
      if (targetSchwaSegIndices.size === 0) {
        setStage('done');
        onSolveSlicer(currentWord.focusPhonemeIds);
      } else {
        setStage('schwa');
      }
    } else {
      soundEngine.playSfx('wrong');
      setFeedback('再听一遍！主重音是听起来最响亮、音高最高、时间最饱满的那个音节。');
      void soundEngine.playWord(currentWord.word, 0.78);
    }
  };

  const toggleSchwaSeg = (segIdx: number) => {
    if (stage !== 'schwa') return;
    const next = new Set(selectedSchwas);
    if (next.has(segIdx)) next.delete(segIdx);
    else next.add(segIdx);
    setSelectedSchwas(next);
    setFeedback(null);

    if (
      next.size === targetSchwaSegIndices.size &&
      [...targetSchwaSegIndices].every((idx) => next.has(idx))
    ) {
      soundEngine.playSfx('streak');
      setStage('done');
      onSolveSlicer([...currentWord.focusPhonemeIds, 'schwa']);
      void soundEngine.playWord(currentWord.word, slowMode ? 0.78 : 1.0);
    } else if (!targetSchwaSegIndices.has(segIdx) && next.has(segIdx)) {
      soundEngine.playSfx('wrong');
      setFeedback('这块不是弱化 Schwa 哦！Schwa /ə/ 和 /ɚ/ 只躲在非重读音节的元音里。');
    } else {
      soundEngine.playSfx('pluck', 4);
    }
  };

  const letters = currentWord.word.split('');

  return (
    <div className="space-y-5">
      {/* 头部说明 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/60 px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Scissors className="h-4 w-4 text-amber-400" aria-hidden="true" />
            音节手术刀 & Schwa 猎手 · Syllable Slicer
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            专攻多音节长词与英语强弱节奏：一刀切开音节 → 点亮主重音 → 揪出藏在非重读音节里的懒人音 /ə/ 与 /ɚ/。
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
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
          <span className="text-slate-400">
            {wordIdx + 1} / {MULTISYLLABLE_WORDS.length} 长词
          </span>
        </div>
      </div>

      {/* 主解剖台 */}
      <section className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-5 sm:p-7">
        {/* 3 步进度条 */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['slice', '① 切音节'],
                ['stress', '② 定主重音'],
                ['schwa', '③ 抓 Schwa /ə/'],
              ] as const
            ).map(([key, label], i) => {
              const order = ['slice', 'stress', 'schwa', 'done'];
              const curIdx = order.indexOf(stage);
              const isDone = curIdx > i;
              const isActive = curIdx === i;
              return (
                <span
                  key={key}
                  className={`rounded-full px-3 py-1 font-semibold ${
                    isActive
                      ? 'bg-amber-400 text-slate-950'
                      : isDone
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-900 text-slate-500'
                  }`}
                >
                  {isDone ? `✓ ${label}` : label}
                </span>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void soundEngine.playWord(currentWord.word, slowMode ? 0.75 : 1.0)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 font-semibold text-slate-950 hover:bg-amber-300"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            听长词节奏 · {currentWord.zh}
          </button>
        </div>

        {/* Stage 1: 切音节 */}
        {stage === 'slice' && (
          <div className="acoustic-grid space-y-5 rounded-2xl border border-slate-800/80 px-4 py-8 text-center">
            <p className="text-xs text-slate-400">
              点击两个字母之间的虚线空隙落刀，把{' '}
              <strong className="text-slate-200">{currentWord.zh}</strong> 切成{' '}
              <strong className="text-amber-300">{currentWord.syllables.length}</strong> 个音节：
            </p>

            <div className="flex flex-wrap items-center justify-center gap-y-3">
              {letters.map((ch, idx) => (
                <div key={idx} className="flex items-center">
                  <span
                    lang="en-US"
                    className="select-none px-1 text-3xl font-bold tracking-wide text-slate-50 sm:text-5xl"
                  >
                    {ch}
                  </span>
                  {idx < letters.length - 1 && (
                    <button
                      type="button"
                      onClick={() => toggleCut(idx + 1)}
                      aria-label={`在 ${ch} 与 ${letters[idx + 1]} 之间${
                        userCuts.has(idx + 1) ? '取消切分' : '切分音节'
                      }`}
                      aria-pressed={userCuts.has(idx + 1)}
                      className={`group mx-0.5 flex h-14 w-6 items-center justify-center rounded-md transition-colors ${
                        userCuts.has(idx + 1)
                          ? 'bg-amber-400/20'
                          : 'hover:bg-slate-800/80'
                      }`}
                    >
                      <span
                        className={`block h-10 w-1 rounded-full transition-colors ${
                          userCuts.has(idx + 1)
                            ? 'bg-amber-400 shadow-[0_0_12px_rgba(245,184,65,0.8)]'
                            : 'bg-slate-700/60 group-hover:bg-amber-300/60'
                        }`}
                      />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={verifySlices}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                <Scissors className="h-4 w-4" aria-hidden="true" />
                校验切分
              </button>
              <button
                type="button"
                onClick={hintOneCut}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-slate-300 hover:border-amber-400/50"
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                提示一刀
              </button>
            </div>
          </div>
        )}

        {/* Stage 2: 找主重音 */}
        {stage === 'stress' && (
          <div className="acoustic-grid space-y-5 rounded-2xl border border-slate-800/80 px-4 py-8 text-center">
            <p className="text-sm font-medium text-slate-200">
              音节切得漂亮！现在点击哪一个音节是<strong>最响亮的主重音（da-DUM-da）</strong>？
            </p>
            <div className="flex flex-wrap items-stretch justify-center gap-3">
              {currentWord.syllables.map((syl, idx) => (
                <button
                  key={`${currentWord.id}-syl-${idx}`}
                  type="button"
                  onClick={() => handlePickStress(idx)}
                  className="flex min-h-28 min-w-28 flex-col items-center justify-center rounded-2xl border border-slate-700 bg-slate-900/90 px-5 py-4 transition-colors hover:border-amber-400 hover:bg-amber-400/15"
                >
                  <span lang="en-US" className="text-3xl font-bold text-slate-50">
                    {syl}
                  </span>
                  {currentWord.syllableTypes?.[idx] && (
                    <span className="mt-2 rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                      {SYL_TYPE_LABEL[currentWord.syllableTypes[idx]]}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stage 3 & Done: 抓 Schwa + 节奏总览 */}
        {(stage === 'schwa' || stage === 'done') && (
          <div className="acoustic-grid space-y-5 rounded-2xl border border-slate-800/80 px-4 py-7 text-center">
            {/* 强弱节拍视觉条 */}
            <div className="flex items-end justify-center gap-4">
              {currentWord.syllables.map((syl, idx) => {
                const isStressed = currentWord.stress.includes(idx);
                return (
                  <div key={idx} className="flex flex-col items-center gap-1.5">
                    <span
                      className={`rounded-full ${
                        isStressed
                          ? 'h-5 w-14 bg-amber-400 shadow-[0_0_16px_rgba(245,184,65,0.5)]'
                          : 'h-2.5 w-8 bg-slate-600'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      lang="en-US"
                      className={`text-sm font-semibold ${
                        isStressed ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {isStressed ? `ˈ${syl}` : syl}
                    </span>
                    {currentWord.syllableTypes?.[idx] && (
                      <span className="text-[10px] text-slate-500">
                        {SYL_TYPE_LABEL[currentWord.syllableTypes[idx]]}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {stage === 'schwa' ? (
              <p className="text-sm font-medium text-slate-200">
                最后一步：找出藏在非重读音节里的{' '}
                <strong className="font-ipa text-sky-300">
                  {targetSchwaSegIndices.size} 处弱化 Schwa (/ə/ 或 /ɚ/)
                </strong>
                ！
              </p>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 text-emerald-300">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span className="text-sm font-semibold">
                  解剖完成！<span lang="en-US">{currentWord.word}</span>{' '}
                  <span className="font-ipa text-amber-300">{currentWord.ipa}</span>
                </span>
                {currentWord.usFeature && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-400/15 px-2.5 py-0.5 text-[11px] text-sky-200">
                    <Zap className="h-3 w-3" aria-hidden="true" />
                    美音特性：{currentWord.usFeature}
                  </span>
                )}
              </div>
            )}

            {/* 分段解剖砖块 */}
            <div className="flex flex-wrap items-stretch justify-center gap-2">
              {currentWord.segments.map((seg, idx) => {
                const isTargetSchwa = targetSchwaSegIndices.has(idx);
                const isPicked = selectedSchwas.has(idx);
                const phoneme = seg.phonemeId ? PHONEME_MAP[seg.phonemeId] : null;

                return (
                  <button
                    key={`${currentWord.id}-sseg-${idx}`}
                    type="button"
                    onClick={() => {
                      if (stage === 'schwa') {
                        toggleSchwaSeg(idx);
                      } else if (seg.phonemeId) {
                        void soundEngine.playPhoneme(seg.phonemeId);
                      }
                    }}
                    className={`flex min-h-20 min-w-14 flex-col items-center justify-center rounded-xl border px-3 py-2 transition-colors ${
                      stage === 'done'
                        ? isTargetSchwa
                          ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                          : seg.isStressed
                            ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                            : 'border-slate-800 bg-slate-900/70 text-slate-300'
                        : isPicked && isTargetSchwa
                          ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                          : isPicked
                            ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                            : 'border-slate-700 bg-slate-900/80 text-slate-100 hover:border-sky-400/70'
                    }`}
                  >
                    <span
                      lang="en-US"
                      className={`text-xl font-bold ${
                        seg.isSilent ? 'text-slate-500 line-through' : ''
                      }`}
                    >
                      {seg.grapheme}
                    </span>
                    <span className="font-ipa mt-1 text-xs text-slate-400">
                      {stage === 'done' || (isPicked && isTargetSchwa)
                        ? phoneme?.ipa ?? '∅'
                        : `音节${seg.syllableIndex + 1}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {stage === 'done' && (
              <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-4 py-3 text-left text-xs">
                <p className="text-slate-300">
                  <Sparkles className="mr-1 inline h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  {currentWord.tip ??
                    '牢记英语强弱节奏：主重音饱满响亮，其余非重读元音大胆弱化成轻短的 /ə/ 或 /ɚ/！'}
                </p>
                <button
                  type="button"
                  onClick={() => loadWord((wordIdx + 1) % MULTISYLLABLE_WORDS.length)}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-300"
                >
                  下一长词
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        {feedback && (
          <p role="status" className="text-center text-xs text-rose-300">
            {feedback}
          </p>
        )}

        {/* 多音节词快速切换带 */}
        <div>
          <h3 className="mb-2 text-xs font-medium text-slate-400">
            多音节长词库（点击直接解剖）
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {MULTISYLLABLE_WORDS.map((w, idx) => (
              <button
                key={w.id}
                type="button"
                lang="en-US"
                onClick={() => loadWord(idx)}
                className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                  idx === wordIdx
                    ? 'border-amber-400/70 bg-amber-400/20 font-semibold text-amber-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {w.word}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
