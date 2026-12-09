import { useMemo } from 'react';
import {
  Flame,
  Sparkles,
  Swords,
  SlidersHorizontal,
  Boxes,
  Scissors,
  Radio,
  BookOpen,
  Ear,
  CheckCircle2,
  ArrowRight,
  Compass,
  Share2,
} from 'lucide-react';
import { PHONEME_MAP, US_PHONEMES, WORLD_META } from '../data/phonemes.us';
import { DECODABLE_STORIES } from '../data/stories';
import {
  buildDailyRecommendation,
  computeDailyPercent,
  DAILY_TARGETS,
  isDailyComplete,
} from '../lib/daily';
import { getMasteryLevel } from '../lib/fsrs';
import { RadarChart } from './RadarChart';
import type { UserState } from '../types/phonetics';

interface TodayViewProps {
  userState: UserState;
  onStartDuelGroup: (groupId: string) => void;
  onStartSynthPhoneme: (phonemeId: string) => void;
  onJumpArcade: (sub: 'synth' | 'duel' | 'boxes' | 'slicer' | 'nonsense') => void;
  onJumpStudio: (sub: 'speech' | 'stories' | 'mirror') => void;
  onJumpMap: () => void;
  onRetakeDiagnostic: () => void;
  onOpenShare: () => void;
}

export function TodayView({
  userState,
  onStartDuelGroup,
  onStartSynthPhoneme,
  onJumpArcade,
  onJumpStudio,
  onJumpMap,
  onRetakeDiagnostic,
  onOpenShare,
}: TodayViewProps) {
  const recommendation = useMemo(
    () => buildDailyRecommendation(userState),
    [userState],
  );
  const dailyPct = computeDailyPercent(userState.daily);
  const doneToday = isDailyComplete(userState.daily);

  const totalLit = useMemo(
    () =>
      US_PHONEMES.filter(
        (p) => getMasteryLevel(userState.progress[p.id]) === 'mastered',
      ).length,
    [userState.progress],
  );

  const focusPhoneme = PHONEME_MAP[recommendation.focusPhonemeId] ?? US_PHONEMES[0];
  const worldMeta = WORLD_META[recommendation.recommendedWorld];
  const recommendedStory =
    DECODABLE_STORIES.find((s) => s.world === recommendation.recommendedWorld) ??
    DECODABLE_STORIES[0];

  const step1Done = userState.daily.duelCount >= DAILY_TARGETS.duels;
  const step2Done = userState.daily.drillCount >= DAILY_TARGETS.drills;
  const step3Done = userState.daily.contextCount >= DAILY_TARGETS.context;

  // SVG 进度环参数
  const r = 42;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - dailyPct / 100);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
      {/* 左侧：今日 5 分钟微旅程 */}
      <div className="min-w-0 space-y-5">
        {/* 顶部今日状态总览卡 */}
        <section className="acoustic-grid flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-slate-800/90 bg-slate-950/85 p-5 sm:p-6">
          <div className="flex items-center gap-5">
            {/* SVG 环形进度 */}
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg
                role="img"
                viewBox="0 0 100 100"
                className="h-24 w-24 -rotate-90"
              >
                <title>今日 5 分钟语音计划完成度 {dailyPct}%</title>
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="none"
                  stroke="var(--svg-track)"
                  strokeWidth="7"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="none"
                  stroke={doneToday ? 'var(--svg-nasal)' : 'var(--svg-primary)'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-xl font-bold text-slate-50">
                  {dailyPct}%
                </span>
                <span className="text-[10px] text-slate-400">今日目标</span>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/12 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  连续打卡 {userState.streakDays} 天
                </span>
                <span className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-0.5 text-xs text-slate-300">
                  已点亮 <strong className="font-mono text-amber-300">{totalLit}</strong> / 44 音素
                </span>
              </div>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-50 sm:text-2xl">
                {doneToday ? '今日语音地基打卡已完成！' : '今日 5 分钟重塑计划'}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                当前推进：<strong className="text-slate-200">{worldMeta.name}</strong> ·
                FSRS 待巩固音素 {recommendation.duePhonemeCount} 个
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {doneToday ? (
              <button
                type="button"
                onClick={onOpenShare}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                生成今日星图战绩卡
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStartDuelGroup(recommendation.focusGroupId)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                一键开始今日第一步
              </button>
            )}
          </div>
        </section>

        {/* 三步动态微任务卡片 */}
        <section aria-label="今日三步微任务" className="space-y-3">
          {/* Step 1: 热身辨音 */}
          <div
            className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 sm:p-5 ${
              step1Done
                ? 'border-emerald-500/35 bg-emerald-500/8'
                : 'border-slate-800/90 bg-slate-950/80'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                  step1Done
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                    : 'border-sky-400/40 bg-sky-500/15 text-sky-300'
                }`}
              >
                {step1Done ? (
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Swords className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold tracking-wider text-sky-300 uppercase">
                    Step 1 · 2 分钟热身辨音
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {Math.min(userState.daily.duelCount, DAILY_TARGETS.duels)} /{' '}
                    {DAILY_TARGETS.duels} 题
                  </span>
                </div>
                <h3 className="mt-0.5 text-sm font-bold text-slate-100">
                  攻坚今日优先易混音对：
                  <span className="font-ipa ml-1.5 text-amber-300">
                    {recommendation.focusGroupTitle}
                  </span>
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  由 FSRS 与耳朵摸底自动挑出，先打通听辨再纠正口腔动作。
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onStartDuelGroup(recommendation.focusGroupId)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-400/15 px-4 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-400/25"
            >
              {step1Done ? '再来一组' : '开始盲听快打'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Step 2: 音形映射 & 拼读 */}
          <div
            className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 sm:p-5 ${
              step2Done
                ? 'border-emerald-500/35 bg-emerald-500/8'
                : 'border-slate-800/90 bg-slate-950/80'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                  step2Done
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                    : 'border-amber-400/40 bg-amber-400/15 text-amber-300'
                }`}
              >
                {step2Done ? (
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold tracking-wider text-amber-300 uppercase">
                    Step 2 · 2 分钟拼读与音形映射
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {Math.min(userState.daily.drillCount, DAILY_TARGETS.drills)} /{' '}
                    {DAILY_TARGETS.drills} 次
                  </span>
                </div>
                <h3 className="mt-0.5 text-sm font-bold text-slate-100">
                  围绕{' '}
                  <span className="font-ipa text-amber-300">{focusPhoneme.ipa}</span>（
                  <span lang="en-US">{focusPhoneme.anchorWord}</span>）完成 2 次拼读 / 声槽 / 切音节
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  把声音、口腔位置与拼写皮肤牢牢焊在一起（Orthographic Mapping）。
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onStartSynthPhoneme(focusPhoneme.id)}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-amber-400/45 bg-amber-400/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-400/25"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                拼读台
              </button>
              <button
                type="button"
                onClick={() => onJumpArcade('boxes')}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:border-emerald-400/50"
              >
                <Boxes className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                声槽
              </button>
              <button
                type="button"
                onClick={() => onJumpArcade('slicer')}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:border-amber-400/50"
              >
                <Scissors className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                切音节
              </button>
            </div>
          </div>

          {/* Step 3: 真实语境闭环 */}
          <div
            className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 sm:p-5 ${
              step3Done
                ? 'border-emerald-500/35 bg-emerald-500/8'
                : 'border-slate-800/90 bg-slate-950/80'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                  step3Done
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                    : 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                }`}
              >
                {step3Done ? (
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold tracking-wider text-rose-300 uppercase">
                    Step 3 · 1 分钟真实语境闭环
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {Math.min(userState.daily.contextCount, DAILY_TARGETS.context)} /{' '}
                    {DAILY_TARGETS.context} 次
                  </span>
                </div>
                <h3 className="mt-0.5 text-sm font-bold text-slate-100">
                  精听 1 组真实连读语流，或跟读微故事《{recommendedStory.titleZh}》
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  把孤立音素放回自然语速，体验“真的听得清、读得顺”的正反馈。
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onJumpStudio('speech')}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-rose-400/45 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                练真实语流
              </button>
              <button
                type="button"
                onClick={() => onJumpStudio('stories')}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:border-amber-400/50"
              >
                <BookOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                读微故事
              </button>
            </div>
          </div>
        </section>

        {/* 直达 44 音素星图快捷入口 */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/50 px-5 py-3.5 text-xs">
          <div className="text-slate-300">
            想自由探索全部 44 个美/英音素与口腔叠图？随时打开全景星图。
          </div>
          <button
            type="button"
            onClick={onJumpMap}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-1.5 font-semibold text-amber-200 hover:border-amber-400/60"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            探索 44 音素星图
          </button>
        </div>
      </div>

      {/* 右侧：8 轴耳朵摸底雷达卡片 */}
      <aside className="theme-panel space-y-4 rounded-3xl border border-slate-800/90 p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-100">
              <Ear className="h-4 w-4 text-amber-400" aria-hidden="true" />
              耳朵薄弱音雷达
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              点击雷达任意音对轴，直达专项盲听训练
            </p>
          </div>
          {userState.diagnostic && (
            <span className="rounded-md bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
              {userState.diagnostic.score}/8
            </span>
          )}
        </div>

        <RadarChart
          progress={userState.progress}
          diagnostic={userState.diagnostic}
          onSelectGroup={onStartDuelGroup}
        />

        <button
          type="button"
          onClick={onRetakeDiagnostic}
          className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/60 hover:text-amber-200"
        >
          <Ear className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
          {userState.diagnostic ? '重新进行 60 秒耳朵摸底' : '做一次 60 秒耳朵摸底定级'}
        </button>
      </aside>
    </div>
  );
}
