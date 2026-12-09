import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  Play,
  Turtle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Hand,
} from 'lucide-react';
import { US_WORDS } from '../data/words.us';
import { PHONEME_MAP } from '../data/phonemes.us';
import { getDisplayWordIpa, UK_WORD_IPA_MAP } from '../data/accentDiffs.uk';
import { soundEngine } from '../lib/audio';
import { ArticulationDiagram } from './ArticulationDiagram';
import type { Accent, WordEntry } from '../types/phonetics';

interface PhonicsSynthProps {
  accent: Accent;
  focusPhonemeId: string | null;
  onClearFocus: () => void;
  onPracticeWord: (phonemeIds: string[]) => void;
}

export function PhonicsSynth({
  accent,
  focusPhonemeId,
  onClearFocus,
  onPracticeWord,
}: PhonicsSynthProps) {
  const [worldFilter, setWorldFilter] = useState<number>(0);

  const filteredWords = useMemo(() => {
    if (focusPhonemeId) {
      const matched = US_WORDS.filter(
        (w) =>
          w.focusPhonemeIds.includes(focusPhonemeId) ||
          w.segments.some((s) => s.phonemeId === focusPhonemeId),
      );
      if (matched.length > 0) return matched;
    }
    if (worldFilter !== 0) {
      const byWorld = US_WORDS.filter((w) => w.world === worldFilter);
      if (byWorld.length > 0) return byWorld;
    }
    return US_WORDS;
  }, [focusPhonemeId, worldFilter]);

  const [wordIndex, setWordIndex] = useState(0);
  const [activeSegIdx, setActiveSegIdx] = useState<number | null>(null);
  const [sweptIndices, setSweptIndices] = useState<Set<number>>(new Set());
  const [isBlending, setIsBlending] = useState(false);
  const [slowMode, setSlowMode] = useState(false);
  const [blendBanner, setBlendBanner] = useState<string | null>(null);

  const isDraggingRef = useRef(false);
  const lastTriggeredRef = useRef<number | null>(null);
  const sweptRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    setWordIndex(0);
    setActiveSegIdx(null);
    setSweptIndices(new Set());
    sweptRef.current = new Set();
    setBlendBanner(null);
  }, [focusPhonemeId]);

  const currentWord: WordEntry = filteredWords[wordIndex % filteredWords.length] ?? US_WORDS[0];

  const spokenSegmentIndices = useMemo(
    () =>
      currentWord.segments
        .map((s, idx) => (s.phonemeId ? idx : -1))
        .filter((idx) => idx >= 0),
    [currentWord],
  );

  const activePhoneme = useMemo(() => {
    if (activeSegIdx !== null) {
      const pid = currentWord.segments[activeSegIdx]?.phonemeId;
      if (pid && PHONEME_MAP[pid]) return PHONEME_MAP[pid];
    }
    const fallbackId = currentWord.focusPhonemeIds[0] ?? 'iy';
    return PHONEME_MAP[fallbackId] ?? PHONEME_MAP.iy;
  }, [activeSegIdx, currentWord]);

  const triggerSegment = (idx: number, fromSweep: boolean) => {
    const seg = currentWord.segments[idx];
    if (!seg) return;
    setActiveSegIdx(idx);

    if (!seg.phonemeId) {
      soundEngine.playSfx('pluck', -4);
      return;
    }

    soundEngine.playSfx('pluck', idx * 2);
    void soundEngine.playPhoneme(seg.phonemeId, slowMode ? 0.8 : 1.0, !fromSweep);

    if (fromSweep) {
      const next = new Set(sweptRef.current);
      next.add(idx);
      sweptRef.current = next;
      setSweptIndices(next);

      const allSwept = spokenSegmentIndices.every((si) => next.has(si));
      if (allSwept && next.size === spokenSegmentIndices.length) {
        isDraggingRef.current = false;
        setBlendBanner(`已滑拼合成 ${currentWord.word} ${currentWord.ipa}`);
        setTimeout(() => {
          void soundEngine.playWord(currentWord.word, slowMode ? 0.78 : 1.0);
          soundEngine.playSfx('correct');
          onPracticeWord(currentWord.focusPhonemeIds);
        }, 240);
      }
    }
  };

  const handlePointerDown = (idx: number) => {
    isDraggingRef.current = true;
    lastTriggeredRef.current = idx;
    sweptRef.current = new Set();
    setSweptIndices(new Set());
    setBlendBanner(null);
    triggerSegment(idx, true);
  };

  const handlePointerMoveOnTrack = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const tile = el?.closest<HTMLElement>('[data-seg-idx]');
    if (!tile) return;
    const idx = Number(tile.dataset.segIdx);
    if (!Number.isNaN(idx) && idx !== lastTriggeredRef.current) {
      lastTriggeredRef.current = idx;
      triggerSegment(idx, true);
    }
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
    lastTriggeredRef.current = null;
  };

  const runGuidedBlend = async () => {
    if (isBlending) return;
    setIsBlending(true);
    setBlendBanner(null);
    const stepMs = slowMode ? 480 : 310;

    for (let i = 0; i < currentWord.segments.length; i += 1) {
      const seg = currentWord.segments[i];
      setActiveSegIdx(i);
      if (seg.phonemeId) {
        soundEngine.playSfx('pluck', i * 2);
        void soundEngine.playPhoneme(seg.phonemeId, slowMode ? 0.8 : 1.0, false);
        await new Promise((r) => setTimeout(r, stepMs));
      } else {
        await new Promise((r) => setTimeout(r, 150));
      }
    }

    await new Promise((r) => setTimeout(r, 140));
    void soundEngine.playWord(currentWord.word, slowMode ? 0.78 : 1.0);
    soundEngine.playSfx('correct');
    onPracticeWord(currentWord.focusPhonemeIds);
    setBlendBanner(`逐音拼合完成：${currentWord.word} ${currentWord.ipa}`);
    setIsBlending(false);
  };

  const switchWord = (delta: number) => {
    setWordIndex((prev) => (prev + delta + filteredWords.length) % filteredWords.length);
    setActiveSegIdx(null);
    setSweptIndices(new Set());
    sweptRef.current = new Set();
    setBlendBanner(null);
  };

  const focusPhoneme = focusPhonemeId ? PHONEME_MAP[focusPhonemeId] : null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      {/* 左侧：声波拼读台主舞台 */}
      <section className="min-w-0 space-y-5 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
              <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
              声波拼读台 · Phonics Synth
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              按住并从左向右滑过音素积木，像拨琴弦一样把零散音素拼合成完整美音单词。
            </p>
          </div>

          {focusPhoneme && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-200">
              <span>
                专项聚焦：<strong className="font-ipa">{focusPhoneme.ipa}</strong>
              </span>
              <button
                type="button"
                onClick={onClearFocus}
                className="text-slate-400 hover:text-slate-50"
              >
                查看全部词
              </button>
            </div>
          )}
        </div>

        {/* 单词抬头与切换 */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/70 px-4 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => switchWord(-1)}
              aria-label="上一个拼读词"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/50 hover:text-amber-200"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div>
              <div className="flex items-baseline gap-2.5">
                <span
                  lang="en-US"
                  className="text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl"
                >
                  {currentWord.word}
                </span>
                <span className="font-ipa text-lg text-amber-300">
                  {getDisplayWordIpa(currentWord.id, currentWord.ipa, accent)}
                </span>
                {UK_WORD_IPA_MAP[currentWord.id] && (
                  <button
                    type="button"
                    onClick={() => void soundEngine.playUsVsUkWord(currentWord.word)}
                    className="rounded-md border border-indigo-400/35 bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25"
                  >
                    🇺🇸/🇬🇧 双腔对比
                  </button>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                <span>{currentWord.zh}</span>
                <span>·</span>
                <span>
                  {currentWord.word.length} 字母 →{' '}
                  <strong className="text-amber-300">
                    {spokenSegmentIndices.length} 个发音音素
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void soundEngine.playWord(currentWord.word, slowMode ? 0.75 : 1.0)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              听完整发音
            </button>
            <button
              type="button"
              onClick={() => setSlowMode((s) => !s)}
              aria-pressed={slowMode}
              className={`inline-flex min-h-10 items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-medium ${
                slowMode
                  ? 'border-sky-400/60 bg-sky-400/15 text-sky-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Turtle className="h-3.5 w-3.5" aria-hidden="true" />
              0.75×
            </button>
            <button
              type="button"
              onClick={() => switchWord(1)}
              aria-label="下一个拼读词"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/50 hover:text-amber-200"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 核心交互区：横向滑奏音素积木轨道 */}
        <div
          className="synth-track acoustic-grid rounded-2xl border border-slate-800/90 p-4 sm:p-7"
          onPointerMove={handlePointerMoveOnTrack}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <div className="mb-4 flex items-center justify-between gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Hand className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
              按住并横向滑过积木连读，或点击单块试听
            </span>
            <span className="shrink-0 font-mono whitespace-nowrap">
              {wordIndex + 1} / {filteredWords.length}
            </span>
          </div>

          <div className="h-scroll-strip flex flex-nowrap items-stretch gap-2 pb-1 sm:flex-wrap sm:justify-center sm:gap-3 sm:overflow-visible sm:pb-0">
            {currentWord.segments.map((seg, idx) => {
              const phoneme = seg.phonemeId ? PHONEME_MAP[seg.phonemeId] : null;
              const isActive = activeSegIdx === idx;
              const isSwept = sweptIndices.has(idx);
              const isFocus =
                seg.phonemeId !== null &&
                currentWord.focusPhonemeIds.includes(seg.phonemeId);

              return (
                <button
                  key={`${currentWord.id}-${idx}`}
                  type="button"
                  data-seg-idx={idx}
                  onPointerDown={() => handlePointerDown(idx)}
                  onClick={() => {
                    if (!isDraggingRef.current) triggerSegment(idx, false);
                  }}
                  className={`relative flex min-h-28 min-w-[74px] flex-1 flex-col items-center justify-between rounded-2xl border px-2 py-3 transition-colors sm:min-h-32 sm:min-w-[88px] sm:max-w-[140px] sm:px-3 sm:py-3.5 ${
                    seg.isSilent
                      ? 'border-dashed border-slate-700/80 bg-slate-950/60 text-slate-500'
                      : isActive
                        ? 'theme-glow-accent-md border-amber-400 bg-amber-400/20 text-amber-100'
                        : isSwept
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                          : isFocus
                            ? 'border-amber-400/45 bg-slate-900/95 text-slate-100 hover:border-amber-300'
                            : 'border-slate-700/80 bg-slate-900/80 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <span className="text-[10px] tracking-wider text-slate-400 uppercase">
                    {seg.isSilent
                      ? 'Silent'
                      : seg.isSchwa
                        ? 'Schwa'
                        : seg.isStressed
                          ? '重读音核'
                          : phoneme?.voiced
                            ? '浊音'
                            : '清音'}
                  </span>

                  <span
                    lang="en-US"
                    className={`my-1 text-3xl font-bold tracking-wide ${
                      seg.isSilent
                        ? 'line-through decoration-slate-600'
                        : isFocus
                          ? 'text-amber-300'
                          : 'text-slate-50'
                    }`}
                  >
                    {seg.grapheme}
                  </span>

                  <div className="space-y-0.5 text-center">
                    <div className="font-ipa text-sm font-semibold text-sky-300">
                      {phoneme ? phoneme.ipa : '∅ 静音'}
                    </div>
                    <div className="text-[10px] leading-tight text-slate-400">
                      {seg.ruleLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void runGuidedBlend()}
              disabled={isBlending}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-400/15 px-5 py-2.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/25 disabled:opacity-50"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {isBlending ? '正在逐音拼合…' : '自动示范：逐音慢拼 → 完整连读'}
            </button>
          </div>

          {blendBanner && (
            <p
              role="status"
              className="mt-3 text-center text-xs font-medium text-emerald-300"
            >
              ✓ {blendBanner}
            </p>
          )}
        </div>

        {/* 拼读提示 */}
        {currentWord.tip && (
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs leading-relaxed text-slate-300">
            <strong className="text-amber-300">发音提示：</strong>
            {currentWord.tip}
          </div>
        )}

        {/* 快捷词条选择带（支持按 6 大世界筛选） */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-slate-400">
              全量拼读词库（{filteredWords.length} 词 · 点击切换）
            </h3>
            {!focusPhoneme && (
              <div className="flex flex-wrap gap-1" role="group" aria-label="按世界筛选拼读词">
                {[0, 1, 2, 3, 4, 5, 6].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      setWorldFilter(w);
                      setWordIndex(0);
                      setActiveSegIdx(null);
                      setSweptIndices(new Set());
                      sweptRef.current = new Set();
                      setBlendBanner(null);
                    }}
                    aria-pressed={worldFilter === w}
                    className={`min-h-7 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      worldFilter === w
                        ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/50'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {w === 0 ? '全部' : `W${w}`}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
            {filteredWords.map((w, idx) => (
              <button
                key={w.id}
                type="button"
                lang="en-US"
                onClick={() => {
                  setWordIndex(idx);
                  setActiveSegIdx(null);
                  setSweptIndices(new Set());
                  sweptRef.current = new Set();
                  setBlendBanner(null);
                }}
                className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                  idx === wordIndex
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

      {/* 右侧：随滑奏实时联动的动态口腔剖面 */}
      <aside className="theme-panel space-y-4 rounded-2xl border border-slate-800/90 p-4 sm:p-5">
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            实时联动口腔剖面
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            滑过不同积木时，观察舌头、嘴唇和声带在单词中的连续变化。
          </p>
        </div>

        <ArticulationDiagram primary={activePhoneme} slowMode={slowMode} />

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-ipa text-lg font-bold text-amber-300">
              {activePhoneme.ipa}
            </span>
            <span className="text-slate-400">{activePhoneme.label}</span>
          </div>
          <p className="mt-1.5 leading-relaxed text-slate-300">
            {activePhoneme.shortDesc}
          </p>
          <p className="mt-2 border-t border-slate-800 pt-2 text-[11px] leading-relaxed text-rose-300/90">
            {activePhoneme.cnTrap}
          </p>
        </div>
      </aside>
    </div>
  );
}
