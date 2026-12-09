import { useState } from 'react';
import {
  Volume2,
  Turtle,
  ArrowLeftRight,
  Sparkles,
  Swords,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle,
  Pause,
  Play,
} from 'lucide-react';
import { PHONEME_MAP, WORLD_META } from '../data/phonemes.us';
import { getDisplayPhonemeIpa, UK_PHONEME_OVERRIDES } from '../data/accentDiffs.uk';
import { computeAccuracy, getMasteryLevel } from '../lib/fsrs';
import { soundEngine } from '../lib/audio';
import { ArticulationDiagram } from './ArticulationDiagram';
import type { Accent, Phoneme, PhonemeProgress } from '../types/phonetics';

interface PhonemeInspectorProps {
  accent: Accent;
  phoneme: Phoneme;
  comparePhoneme: Phoneme | null;
  progress: PhonemeProgress | undefined;
  onCompareWith: (id: string | null) => void;
  onJumpToSynth: (phonemeId: string) => void;
  onJumpToDuel: (phonemeId: string) => void;
  onToggleManualLight: (phonemeId: string) => void;
}

export function PhonemeInspector({
  accent,
  phoneme,
  comparePhoneme,
  progress,
  onCompareWith,
  onJumpToSynth,
  onJumpToDuel,
  onToggleManualLight,
}: PhonemeInspectorProps) {
  const [slowMode, setSlowMode] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);

  const confusable = phoneme.confusableWith
    ? PHONEME_MAP[phoneme.confusableWith]
    : null;
  const mastery = getMasteryLevel(progress);
  const accuracy = computeAccuracy(progress);
  const worldInfo = WORLD_META[phoneme.world];

  const handlePlayPairContrast = () => {
    const target = comparePhoneme ?? confusable;
    if (!target) return;
    void soundEngine.playContrastPair(
      phoneme.anchorWord,
      target.anchorWord,
      slowMode ? 0.76 : 1.0,
    );
  };

  const displayIpa = getDisplayPhonemeIpa(phoneme, accent);
  const ukOverride = UK_PHONEME_OVERRIDES[phoneme.id];

  return (
    <aside
      aria-label="音素详情与口腔剖面检视器"
      className="theme-panel space-y-4 rounded-2xl border border-slate-800/90 p-4 sm:p-5"
    >
      {/* 顶部标题区 */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-ipa text-3xl font-bold tracking-tight text-amber-300">
              {displayIpa}
            </span>
            <span className="rounded-md border border-slate-700/80 bg-slate-900 px-2 py-0.5 text-xs font-medium text-slate-300">
              {phoneme.label}
            </span>
            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
              {worldInfo.name}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">{phoneme.shortDesc}</p>
        </div>

        <button
          type="button"
          onClick={() => onToggleManualLight(phoneme.id)}
          aria-pressed={mastery === 'mastered'}
          className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
            mastery === 'mastered'
              ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/50 hover:text-amber-200'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {mastery === 'mastered' ? '已点亮' : '点亮星体'}
        </button>
      </div>

      {/* 音频试听控制条 */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            void soundEngine.playPhoneme(phoneme.id, slowMode ? 0.78 : 1.0, true, accent)
          }
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          纯音素 <span className="font-ipa">{displayIpa}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            void soundEngine.playWord(phoneme.anchorWord, slowMode ? 0.75 : 1.0, accent)
          }
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500"
        >
          <Volume2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
          <span lang="en-US">{phoneme.anchorWord}</span>
          <span className="font-ipa text-slate-400">{phoneme.anchorIpa}</span>
          <span className="text-slate-500">{phoneme.anchorZh}</span>
        </button>

        <button
          type="button"
          onClick={() => setSlowMode((s) => !s)}
          aria-pressed={slowMode}
          className={`inline-flex min-h-10 items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors ${
            slowMode
              ? 'border-sky-400/60 bg-sky-400/15 text-sky-200'
              : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Turtle className="h-3.5 w-3.5" aria-hidden="true" />
          0.75×
        </button>

        <button
          type="button"
          onClick={() => setMotionPaused((p) => !p)}
          aria-label={motionPaused ? '播放动画：口腔气流' : '暂停动画：口腔气流'}
          className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 px-2.5 py-2 text-xs text-slate-400 transition-colors hover:text-slate-200"
        >
          {motionPaused ? (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {motionPaused ? '播放动画' : '暂停动画'}
        </button>
      </div>

      {/* 动态口腔剖面 + 一键与易混音叠图对比 */}
      <ArticulationDiagram
        primary={phoneme}
        compare={comparePhoneme}
        slowMode={slowMode}
        motionPaused={motionPaused}
      />

      {/* 易混搭档快捷叠图对比条 */}
      {(confusable || comparePhoneme) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/25 bg-sky-500/5 px-3 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-sky-200">
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
            <span>
              {comparePhoneme
                ? `正在叠图对比 ${phoneme.ipa} vs ${comparePhoneme.ipa}`
                : `最易混淆搭档：${confusable?.ipa} (${confusable?.anchorWord})`}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {!comparePhoneme && confusable && (
              <button
                type="button"
                onClick={() => onCompareWith(confusable.id)}
                className="rounded-lg bg-sky-500/20 px-2.5 py-1 font-medium text-sky-200 hover:bg-sky-500/30"
              >
                口腔叠图对比
              </button>
            )}
            <button
              type="button"
              onClick={handlePlayPairContrast}
              className="rounded-lg border border-sky-400/35 px-2.5 py-1 font-medium text-sky-200 hover:bg-sky-500/20"
            >
              连播对比词
            </button>
            {comparePhoneme && (
              <button
                type="button"
                onClick={() => onCompareWith(null)}
                className="rounded-lg px-2 py-1 text-slate-400 hover:text-slate-200"
              >
                取消
              </button>
            )}
          </div>
        </div>
      )}

      {/* 英美双腔差异速览卡片 */}
      {ukOverride?.diffSummary && (
        <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/8 p-3 text-xs leading-relaxed">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-indigo-200">
              🇺🇸 美音 <span className="font-ipa">{phoneme.ipa}</span> vs 🇬🇧 英音{' '}
              <span className="font-ipa">{ukOverride.ukIpa}</span>
            </span>
            <button
              type="button"
              onClick={() =>
                void soundEngine.playUsVsUkWord(
                  phoneme.anchorWord,
                  slowMode ? 0.78 : 1.0,
                )
              }
              className="rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-2.5 py-1 text-[11px] font-medium text-indigo-100 hover:bg-indigo-500/30"
            >
              双腔连播 {phoneme.anchorWord}
            </button>
          </div>
          <p className="mt-1.5 text-slate-300">{ukOverride.diffSummary}</p>
        </div>
      )}

      {/* 中式发音避坑提示 */}
      <div className="rounded-xl border border-rose-500/25 bg-rose-500/8 p-3 text-xs leading-relaxed">
        <div className="mb-1 flex items-center gap-1.5 font-semibold text-rose-300">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          中文母语者避坑
        </div>
        <p className="text-slate-300">{phoneme.cnTrap}</p>
      </div>

      {/* 口腔三步动作要领 */}
      <div>
        <h3 className="mb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          口腔三步法
        </h3>
        <ol className="space-y-1.5 text-xs text-slate-300">
          {phoneme.articulationSteps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-[10px] font-bold text-amber-300">
                {idx + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Speech-to-Print 自然拼读皮肤 */}
      <div>
        <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          自然拼读拼写皮肤（由音及形）
        </h3>
        <div className="space-y-2">
          {phoneme.graphemes.map((g) => (
            <div
              key={g.pattern}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/70 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <span
                  lang="en-US"
                  className="rounded-md bg-amber-400/15 px-2 py-0.5 font-mono text-sm font-bold text-amber-300"
                >
                  {g.pattern}
                </span>
                <span className="text-[10px] text-slate-500">
                  {g.frequency === 'core'
                    ? '核心高频'
                    : g.frequency === 'common'
                      ? '常见'
                      : '特殊'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {g.examples.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    lang="en-US"
                    onClick={() =>
                      void soundEngine.playWord(ex, slowMode ? 0.78 : 1.0, accent)
                    }
                    className="rounded-md bg-slate-800/90 px-2 py-0.5 text-slate-200 transition-colors hover:bg-slate-700 hover:text-amber-200"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 学习统计 + 实战入口 */}
      <div className="space-y-2.5 border-t border-slate-800/80 pt-3">
        {progress && (progress.duelTotal > 0 || progress.synthPracticed > 0) && (
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              辨音正确率：
              <strong className="ml-1 text-slate-200">
                {accuracy !== null ? `${accuracy}% (${progress.duelCorrect}/${progress.duelTotal})` : '暂无'}
              </strong>
            </span>
            <span>
              拼读滑奏：<strong className="text-slate-200">{progress.synthPracticed} 次</strong>
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onJumpToSynth(phoneme.id)}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/12 px-3 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/20"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            去声波拼读台
          </button>
          <button
            type="button"
            onClick={() => onJumpToDuel(phoneme.id)}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-400/12 px-3 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-400/20"
          >
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
            去最小对立对
          </button>
        </div>
      </div>
    </aside>
  );
}
