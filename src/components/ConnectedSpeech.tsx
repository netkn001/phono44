import { useMemo, useState } from 'react';
import {
  Radio,
  Volume2,
  Turtle,
  Zap,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import {
  CONNECTED_SPEECH_META,
  CONNECTED_SPEECH_PHRASES,
} from '../data/connectedSpeech';
import { soundEngine } from '../lib/audio';
import type { ConnectedSpeechPhrase, ConnectedSpeechType } from '../types/phonetics';

interface ConnectedSpeechProps {
  onSolveSpeech: () => void;
}

function buildQuizOptions(entry: ConnectedSpeechPhrase): string[] {
  const arr = [entry.phrase, ...entry.distractorPhrases];
  let seed = 0;
  for (let i = 0; i < entry.id.length; i += 1) {
    seed = (seed * 29 + entry.id.charCodeAt(i)) % 991;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 13 + 7) % 991;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function ConnectedSpeech({ onSolveSpeech }: ConnectedSpeechProps) {
  const [mode, setMode] = useState<'dissect' | 'quiz'>('dissect');
  const [typeFilter, setTypeFilter] = useState<'all' | ConnectedSpeechType>('all');
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const pool = useMemo(() => {
    if (typeFilter === 'all') return CONNECTED_SPEECH_PHRASES;
    return CONNECTED_SPEECH_PHRASES.filter((p) => p.type === typeFilter);
  }, [typeFilter]);

  const current: ConnectedSpeechPhrase = pool[idx % pool.length] ?? CONNECTED_SPEECH_PHRASES[0];
  const meta = CONNECTED_SPEECH_META[current.type];
  const quizOptions = useMemo(() => buildQuizOptions(current), [current]);

  const switchItem = (delta: number) => {
    setIdx((prev) => (prev + delta + pool.length) % pool.length);
    setPicked(null);
  };

  const handleChooseQuiz = (choice: string) => {
    if (picked !== null) return;
    setPicked(choice);
    if (choice === current.phrase) {
      soundEngine.playSfx('streak');
      onSolveSpeech();
    } else {
      soundEngine.playSfx('wrong');
    }
  };

  return (
    <div className="space-y-5">
      {/* 顶部筛选与模式栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/60 px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Radio className="h-4 w-4 text-rose-400" aria-hidden="true" />
            World 7 · 真实语流实战（Connected Speech）
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            解决「听得懂单个词，听不懂一句话」：对比孤立逐词慢读 vs 真实连读、弱读、失爆与元元加音。
          </p>
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label="语流训练模式">
          <button
            type="button"
            onClick={() => {
              setMode('dissect');
              setPicked(null);
            }}
            aria-pressed={mode === 'dissect'}
            className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'dissect'
                ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/60'
                : 'bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            精听解剖台
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('quiz');
              setPicked(null);
            }}
            aria-pressed={mode === 'quiz'}
            className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'quiz'
                ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60'
                : 'bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            语流盲听挑战
          </button>
        </div>
      </div>

      {/* 四大语流现象筛选 */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="语流现象分类">
        <button
          type="button"
          onClick={() => {
            setTypeFilter('all');
            setIdx(0);
            setPicked(null);
          }}
          aria-pressed={typeFilter === 'all'}
          className={`min-h-8 rounded-lg px-3 py-1 text-xs font-medium ${
            typeFilter === 'all'
              ? 'bg-slate-100 text-slate-950'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200'
          }`}
        >
          全部 {CONNECTED_SPEECH_PHRASES.length} 组
        </button>
        {(Object.keys(CONNECTED_SPEECH_META) as ConnectedSpeechType[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setTypeFilter(k);
              setIdx(0);
              setPicked(null);
            }}
            aria-pressed={typeFilter === k}
            className={`min-h-8 rounded-lg px-3 py-1 text-xs font-medium ${
              typeFilter === k
                ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/60'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            {CONNECTED_SPEECH_META[k].name.split(' · ')[0]}
          </button>
        ))}
      </div>

      {mode === 'dissect' ? (
        <section className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-5 sm:p-7">
          {/* 顶部导航与类别 */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className={`text-xs font-semibold ${meta.colorClass}`}>
                {meta.name}
              </span>
              <p className="mt-0.5 text-[11px] text-slate-400">{meta.subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => switchItem(-1)}
                aria-label="上一组语流短语"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/50"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="font-mono text-xs text-slate-400">
                {idx + 1} / {pool.length}
              </span>
              <button
                type="button"
                onClick={() => switchItem(1)}
                aria-label="下一组语流短语"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/50"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 语流视觉连读解剖画布 */}
          <div className="acoustic-grid space-y-5 rounded-2xl border border-slate-800/80 px-3 py-6 text-center sm:space-y-6 sm:px-4 sm:py-8">
            {/* 词块 + 连读弧线（移动端单行横滑保持连读链路不断裂） */}
            <div
              role="region"
              aria-label="语流连读拆解链"
              tabIndex={0}
              className="h-scroll-strip flex flex-nowrap items-center justify-start gap-y-4 px-1 py-1 sm:flex-wrap sm:justify-center sm:overflow-visible"
            >
              {current.tokens.map((tok, tIdx) => (
                <div key={tIdx} className="flex shrink-0 items-center">
                  <div
                    className={`flex flex-col items-center rounded-2xl border px-3 py-2.5 sm:px-4 sm:py-3 ${
                      tok.isWeak
                        ? 'border-sky-500/35 bg-sky-500/10 text-sky-200'
                        : tok.hasElision
                          ? 'border-rose-500/35 bg-rose-500/10 text-rose-100'
                          : 'border-slate-700 bg-slate-900/90 text-slate-50'
                    }`}
                  >
                    <span className="text-[10px] text-slate-400">
                      {tok.isWeak
                        ? '虚词弱读'
                        : tok.hasElision
                          ? '失爆 / 脱落'
                          : '重读实词'}
                    </span>
                    <span
                      lang="en-US"
                      className={`mt-0.5 text-xl font-bold sm:text-3xl ${
                        tok.isWeak ? 'opacity-80' : ''
                      }`}
                    >
                      {tok.text}
                    </span>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                      <span className="font-ipa text-slate-500 line-through">
                        {tok.citationIpa}
                      </span>
                      <span className="text-slate-600">→</span>
                      <span className="font-ipa font-semibold text-amber-300">
                        {tok.connectedIpa}
                      </span>
                    </div>
                  </div>

                  {tok.linkToNext && (
                    <div
                      className="mx-1.5 flex flex-col items-center"
                      title={tok.linkToNext.note}
                    >
                      <span className="rounded-full border border-amber-400/50 bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                        {tok.linkToNext.symbol}
                      </span>
                      <span className="mt-1 max-w-20 text-[9px] leading-tight text-slate-400">
                        {tok.linkToNext.note}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* 听觉转化卡片：词典孤立音 -> 真实听感 */}
            <div className="mx-auto grid max-w-2xl gap-2.5 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-slate-400">中式逐词孤立音（字典音）</div>
                <div className="font-ipa mt-1 text-base text-slate-300">
                  {current.citationIpa}
                </div>
              </div>
              <div className="rounded-xl border border-amber-400/35 bg-amber-400/10 p-3">
                <div className="text-amber-300">地道流利语流 · 听感拆解</div>
                <div className="font-ipa mt-1 text-base font-bold text-amber-200">
                  {current.connectedIpa}
                </div>
                <div lang="en-US" className="mt-0.5 font-mono text-xs text-sky-300">
                  ≈ {current.soundLike}
                </div>
              </div>
            </div>

            {/* A/B 双轨对照按钮 */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  void soundEngine.playAudioUrl(
                    current.slowAudioFile,
                    1.0,
                    current.phrase,
                    'us',
                  )
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-sky-400/60"
              >
                <Turtle className="h-4 w-4 text-sky-300" aria-hidden="true" />
                先听：逐词慢读（孤立顿挫）
              </button>
              <button
                type="button"
                onClick={() =>
                  void soundEngine.playAudioUrl(
                    current.fastAudioFile,
                    1.0,
                    current.phrase,
                    'us',
                  )
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-400 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                <Zap className="h-4 w-4" aria-hidden="true" />
                再听：真实流利连读（母语语速）
              </button>
            </div>
          </div>

          {/* 精讲说明 */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs leading-relaxed text-slate-300">
            <strong className="text-amber-300">
              <Sparkles className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              {current.zh} · 语流解码：
            </strong>
            {current.explanation}
          </div>

          {/* 快捷短语选择 */}
          <div className="flex flex-wrap gap-1.5">
            {pool.map((item, i) => (
              <button
                key={item.id}
                type="button"
                lang="en-US"
                onClick={() => setIdx(i)}
                className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs ${
                  i === idx
                    ? 'border-amber-400/70 bg-amber-400/18 font-semibold text-amber-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.phrase}
              </button>
            ))}
          </div>
        </section>
      ) : (
        /* 语流盲听挑战模式 */
        <section className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-5 sm:p-7">
          <div className="acoustic-grid flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 py-8 text-center">
            <span className="rounded-full border border-rose-400/35 bg-rose-500/15 px-3 py-0.5 text-[11px] font-medium text-rose-200">
              母语常速盲听 · 听辨真实连读与弱读
            </span>
            <button
              type="button"
              onClick={() =>
                void soundEngine.playAudioUrl(
                  current.fastAudioFile,
                  1.0,
                  current.phrase,
                  'us',
                )
              }
              aria-label="播放流利语流盲听音频"
              className="theme-glow-rose mt-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-rose-400/80 bg-rose-500/15 text-rose-300 transition-colors hover:bg-rose-400 hover:text-slate-950"
            >
              <Volume2 className="h-8 w-8" aria-hidden="true" />
            </button>
            <p className="mt-3 text-xs text-slate-400">
              点击收听地道流利语流，选出说话人实际说的短语：
            </p>
          </div>

          <div className="space-y-2.5">
            {quizOptions.map((opt) => {
              const answered = picked !== null;
              const isTarget = opt === current.phrase;
              const isChosen = opt === picked;
              let style =
                'border-slate-700/90 bg-slate-900/80 text-slate-100 hover:border-amber-400/70';
              if (answered) {
                if (isTarget) {
                  style = 'border-emerald-400 bg-emerald-500/18 text-emerald-200';
                } else if (isChosen) {
                  style = 'border-rose-500 bg-rose-500/18 text-rose-200';
                } else {
                  style = 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-50';
                }
              }
              return (
                <button
                  key={opt}
                  type="button"
                  lang="en-US"
                  disabled={answered}
                  onClick={() => handleChooseQuiz(opt)}
                  className={`flex min-h-14 w-full items-center justify-between rounded-2xl border px-5 py-3 text-left text-lg font-bold transition-colors ${style}`}
                >
                  <span>{opt}</span>
                  {answered && isTarget && (
                    <span className="font-ipa text-sm font-normal text-amber-300">
                      {current.connectedIpa}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                    picked === current.phrase ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {picked === current.phrase
                    ? `耳朵通关！${current.phrase} (${current.zh})`
                    : `正确答案：${current.phrase} (${current.zh})`}
                </span>
                <button
                  type="button"
                  onClick={() => switchItem(1)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-1.5 font-semibold text-slate-950 hover:bg-amber-300"
                >
                  下一组
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="text-slate-300">
                <strong className="text-sky-300">听感拆解：{current.soundLike}</strong> —{' '}
                {current.explanation}
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
