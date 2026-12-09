import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck2,
  Compass,
  Gamepad2,
  Headphones,
  SlidersHorizontal,
  Swords,
  Boxes,
  Scissors,
  FlaskConical,
  Radio,
  BookOpen,
  Waves,
  Volume2,
  VolumeX,
  Download,
  Upload,
  Sparkles,
  Share2,
} from 'lucide-react';
import { US_PHONEMES, PHONEME_MAP } from './data/phonemes.us';
import { MINIMAL_PAIR_GROUPS } from './data/minimalPairs.us';
import {
  computeAccuracy,
  createInitialProgress,
  getMasteryLevel,
  isDueForReview,
  reviewPhoneme,
} from './lib/fsrs';
import { bumpDailyActivity } from './lib/daily';
import {
  exportUserState,
  loadUserState,
  parseUserState,
  saveUserState,
} from './lib/storage';
import { soundEngine } from './lib/audio';
import {
  THEME_OPTIONS,
  applyThemeToDocument,
  getSystemPrefersDark,
  loadThemePreference,
  resolveTheme,
  saveThemePreference,
  subscribeSystemColorScheme,
  subscribeThemeStorage,
  type ThemePreference,
} from './lib/theme';
import { TodayView } from './components/TodayView';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import type { Accent, DiagnosticSummary, UserState } from './types/phonetics';

// 路由级代码分割：按需加载重组件，显著压低首屏 JS 体积
const EarDiagnostic = lazy(() =>
  import('./components/EarDiagnostic').then((m) => ({ default: m.EarDiagnostic })),
);
const SoundMap = lazy(() =>
  import('./components/SoundMap').then((m) => ({ default: m.SoundMap })),
);
const PhonemeInspector = lazy(() =>
  import('./components/PhonemeInspector').then((m) => ({
    default: m.PhonemeInspector,
  })),
);
const PhonicsSynth = lazy(() =>
  import('./components/PhonicsSynth').then((m) => ({ default: m.PhonicsSynth })),
);
const MinimalPairDuel = lazy(() =>
  import('./components/MinimalPairDuel').then((m) => ({
    default: m.MinimalPairDuel,
  })),
);
const SoundBoxes = lazy(() =>
  import('./components/SoundBoxes').then((m) => ({ default: m.SoundBoxes })),
);
const SyllableSlicer = lazy(() =>
  import('./components/SyllableSlicer').then((m) => ({
    default: m.SyllableSlicer,
  })),
);
const NonsenseLab = lazy(() =>
  import('./components/NonsenseLab').then((m) => ({ default: m.NonsenseLab })),
);
const ConnectedSpeech = lazy(() =>
  import('./components/ConnectedSpeech').then((m) => ({
    default: m.ConnectedSpeech,
  })),
);
const StoryTheater = lazy(() =>
  import('./components/StoryTheater').then((m) => ({ default: m.StoryTheater })),
);
const VoiceMirror = lazy(() =>
  import('./components/VoiceMirror').then((m) => ({ default: m.VoiceMirror })),
);
const ShareCardModal = lazy(() =>
  import('./components/ShareCardModal').then((m) => ({
    default: m.ShareCardModal,
  })),
);

type PrimaryNav = 'today' | 'map' | 'arcade' | 'studio';
type ArcadeSub = 'synth' | 'duel' | 'boxes' | 'slicer' | 'nonsense';
type StudioSub = 'speech' | 'stories' | 'mirror';

const PRIMARY_TITLES: Record<PrimaryNav, string> = {
  today: '今日 5 分钟旅程 | Phono44 · 音素44',
  map: '44 音素星图 | Phono44 · 音素44',
  arcade: '语音训练场 | Phono44 · 音素44',
  studio: '实战声学馆 | Phono44 · 音素44',
};

function PanelFallback() {
  return (
    <div
      role="status"
      aria-label="正在加载模块"
      className="flex min-h-72 items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-950/60 text-xs text-slate-400"
    >
      正在加载声学模块…
    </div>
  );
}

export function App() {
  const [userState, setUserState] = useState<UserState>(() => loadUserState());
  const [primaryNav, setPrimaryNav] = useState<PrimaryNav>('today');
  const [arcadeSub, setArcadeSub] = useState<ArcadeSub>('duel');
  const [studioSub, setStudioSub] = useState<StudioSub>('speech');
  const [showDiagnostic, setShowDiagnostic] = useState<boolean>(
    () => !userState.diagnostic && !userState.diagnosticSkipped,
  );

  const [selectedId, setSelectedId] = useState<string>('iy');
  const [compareId, setCompareId] = useState<string | null>('ih');
  const [compareMode, setCompareMode] = useState<boolean>(false);
  const [synthFocusId, setSynthFocusId] = useState<string | null>(null);
  const [duelGroupId, setDuelGroupId] = useState<string | null>(null);
  const [sfxOn, setSfxOn] = useState<boolean>(true);
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [themePref, setThemePref] = useState<ThemePreference>(() =>
    loadThemePreference(),
  );
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    getSystemPrefersDark(),
  );
  const resolvedTheme = resolveTheme(themePref, systemPrefersDark);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    applyThemeToDocument(themePref, systemPrefersDark);
  }, [themePref, systemPrefersDark]);

  useEffect(() => {
    const unsubSystem = subscribeSystemColorScheme(setSystemPrefersDark);
    const unsubStorage = subscribeThemeStorage(setThemePref);
    return () => {
      unsubSystem();
      unsubStorage();
    };
  }, []);

  useEffect(() => {
    saveUserState(userState);
    soundEngine.setAccent(userState.accent);
  }, [userState]);

  useEffect(() => {
    document.title = PRIMARY_TITLES[primaryNav];
  }, [primaryNav]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const stats = useMemo(() => {
    let totalLit = 0;
    for (const p of US_PHONEMES) {
      if (getMasteryLevel(userState.progress[p.id]) === 'mastered') {
        totalLit += 1;
      }
    }
    return { totalLit };
  }, [userState.progress]);

  const weakPhonemeIds = useMemo(() => {
    return US_PHONEMES.map((p) => {
      const prog = userState.progress[p.id];
      const acc = computeAccuracy(prog);
      const due = isDueForReview(prog) ? 1 : 0;
      const score = (acc ?? 70) - due * 15;
      return { id: p.id, score };
    })
      .sort((a, b) => a.score - b.score)
      .slice(0, 6)
      .map((x) => x.id);
  }, [userState.progress]);

  const handleSelectTheme = useCallback(
    (nextTheme: ThemePreference) => {
      if (nextTheme === themePref) return;
      saveThemePreference(nextTheme);
      setThemePref(nextTheme);
      soundEngine.playSfx('pluck', nextTheme === 'verdant' ? 5 : nextTheme === 'light' ? 3 : 0);
      const meta = THEME_OPTIONS.find((item) => item.id === nextTheme);
      if (meta) {
        showToast(
          nextTheme === 'system'
            ? `主题已设为「跟随系统」（当前：${systemPrefersDark ? '深色星空' : '标准浅色'}）`
            : `已切换至「${meta.label}」主题`,
        );
      }
    },
    [themePref, systemPrefersDark, showToast],
  );

  const handleSwitchAccent = (nextAccent: Accent) => {
    if (nextAccent === userState.accent) return;
    soundEngine.setAccent(nextAccent);
    soundEngine.playSfx('pluck', nextAccent === 'uk' ? 4 : 0);
    setUserState((prev) => ({ ...prev, accent: nextAccent }));
    showToast(
      nextAccent === 'uk'
        ? '已切换至 🇬🇧 英音 RP（非卷舌 / 短圆唇 /ɒ/ / BATH-TRAP 差异高亮）'
        : '已切换至 🇺🇸 美音 GA（44 标准美语音素与 R 控卷舌体系）',
    );
  };

  const handleDiagnosticComplete = useCallback(
    (
      summary: DiagnosticSummary,
      perPhonemeResults: Array<{ phonemeId: string; correct: boolean }>,
    ) => {
      setUserState((prev) => {
        const nextProgress = { ...prev.progress };
        for (const r of perPhonemeResults) {
          nextProgress[r.phonemeId] = reviewPhoneme(
            nextProgress[r.phonemeId],
            r.phonemeId,
            r.correct,
            r.correct,
          );
        }
        return {
          ...prev,
          progress: nextProgress,
          diagnostic: summary,
          diagnosticSkipped: false,
        };
      });
    },
    [],
  );

  const handleSkipDiagnostic = useCallback(() => {
    setShowDiagnostic(false);
    setUserState((prev) => ({ ...prev, diagnosticSkipped: true }));
  }, []);

  const handleSelectPhoneme = (id: string) => {
    if (compareMode && id !== selectedId) {
      setCompareId(id);
      setCompareMode(false);
      return;
    }
    setSelectedId(id);
    const p = PHONEME_MAP[id];
    setCompareId(p?.confusableWith ?? null);
  };

  const handleToggleManualLight = (phonemeId: string) => {
    setUserState((prev) => {
      const existing = prev.progress[phonemeId] ?? createInitialProgress(phonemeId);
      const nextLit = !existing.manuallyLit;
      if (nextLit) soundEngine.playSfx('light');
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [phonemeId]: { ...existing, manuallyLit: nextLit },
        },
      };
    });
  };

  const incrementCounter = useCallback(
    (
      phonemeIds: string[],
      field:
        | 'synthPracticed'
        | 'boxesSolved'
        | 'slicerSolved'
        | 'nonsenseSolved'
        | 'mirrorRecorded',
      dailyKind: 'drill' | 'context',
      globalField?: 'totalBoxesSolved' | 'totalSlicerSolved' | 'totalNonsenseSolved',
    ) => {
      setUserState((prev) => {
        const nextProgress = { ...prev.progress };
        for (const pid of phonemeIds) {
          const cur = nextProgress[pid] ?? createInitialProgress(pid);
          nextProgress[pid] = {
            ...cur,
            [field]: (cur[field] ?? 0) + 1,
          };
        }
        return {
          ...prev,
          progress: nextProgress,
          ...(globalField ? { [globalField]: prev[globalField] + 1 } : {}),
          ...bumpDailyActivity(prev, dailyKind),
        };
      });
    },
    [],
  );

  const handlePracticeWord = useCallback(
    (phonemeIds: string[]) => incrementCounter(phonemeIds, 'synthPracticed', 'drill'),
    [incrementCounter],
  );
  const handleSolveBoxes = useCallback(
    (phonemeIds: string[]) =>
      incrementCounter(phonemeIds, 'boxesSolved', 'drill', 'totalBoxesSolved'),
    [incrementCounter],
  );
  const handleSolveSlicer = useCallback(
    (phonemeIds: string[]) =>
      incrementCounter(phonemeIds, 'slicerSolved', 'drill', 'totalSlicerSolved'),
    [incrementCounter],
  );
  const handleSolveNonsense = useCallback(
    (phonemeIds: string[]) =>
      incrementCounter(phonemeIds, 'nonsenseSolved', 'drill', 'totalNonsenseSolved'),
    [incrementCounter],
  );
  const handleRecordedPractice = useCallback(
    (phonemeIds: string[]) => incrementCounter(phonemeIds, 'mirrorRecorded', 'context'),
    [incrementCounter],
  );

  const handleSolveSpeech = useCallback(() => {
    setUserState((prev) => ({
      ...prev,
      totalSpeechSolved: prev.totalSpeechSolved + 1,
      ...bumpDailyActivity(prev, 'context'),
    }));
  }, []);

  const handleFinishStory = useCallback(
    (_storyId: string) => {
      setUserState((prev) => ({
        ...prev,
        totalStoriesRead: prev.totalStoriesRead + 1,
        ...bumpDailyActivity(prev, 'context'),
      }));
      showToast('微故事整篇跟读完成，今日语境进度 +1！');
    },
    [showToast],
  );

  const handleDuelResult = useCallback(
    (
      phonemeId: string,
      correct: boolean,
      fastResponse: boolean,
      newStreak: number,
    ) => {
      setUserState((prev) => {
        const updated = reviewPhoneme(
          prev.progress[phonemeId],
          phonemeId,
          correct,
          fastResponse,
        );
        return {
          ...prev,
          progress: { ...prev.progress, [phonemeId]: updated },
          bestStreak: Math.max(prev.bestStreak, newStreak),
          totalDuels: prev.totalDuels + 1,
          totalCorrect: prev.totalCorrect + (correct ? 1 : 0),
          ...bumpDailyActivity(prev, 'duel'),
        };
      });
    },
    [],
  );

  const handleJumpToSynth = (phonemeId: string) => {
    setSynthFocusId(phonemeId);
    setArcadeSub('synth');
    setPrimaryNav('arcade');
  };

  const handleJumpToDuelByPhoneme = (phonemeId: string) => {
    const group = MINIMAL_PAIR_GROUPS.find(
      (g) => g.phonemeA === phonemeId || g.phonemeB === phonemeId,
    );
    setDuelGroupId(group ? group.id : 'all');
    setArcadeSub('duel');
    setPrimaryNav('arcade');
  };

  const handleJumpToDuelGroup = (groupId: string) => {
    setDuelGroupId(groupId);
    setArcadeSub('duel');
    setPrimaryNav('arcade');
  };

  const handleExportBackup = () => {
    const json = exportUserState(userState);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phono44-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('本地学习进度已导出 JSON 备份');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseUserState(text);
      setUserState(restored);
      showToast('已恢复本地进度备份');
    } catch {
      showToast('备份文件格式无效，未更改当前进度');
    } finally {
      e.target.value = '';
    }
  };

  const selectedPhoneme = PHONEME_MAP[selectedId] ?? US_PHONEMES[0];
  const comparePhoneme =
    compareId && compareId !== selectedId ? PHONEME_MAP[compareId] ?? null : null;

  return (
    <div className="theme-app flex min-h-dvh flex-col text-slate-100">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-amber-400 px-3 py-2 text-xs font-semibold text-slate-950"
      >
        跳至主内容
      </a>

      {/* 极简收口顶栏：仅 4 大主入口 */}
      <header className="theme-header sticky top-0 z-30 border-b border-slate-800/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* 品牌与口音双模切换 */}
          <div className="flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt=""
              className="theme-glow-brand h-9 w-9 rounded-xl"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-50">
                  Phono44
                </h1>
                <div
                  className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-[11px]"
                  role="group"
                  aria-label="英语口音体系切换"
                >
                  <button
                    type="button"
                    onClick={() => handleSwitchAccent('us')}
                    aria-pressed={userState.accent === 'us'}
                    className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                      userState.accent === 'us'
                        ? 'bg-amber-400/20 text-amber-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    🇺🇸 美音
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchAccent('uk')}
                    aria-pressed={userState.accent === 'uk'}
                    className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                      userState.accent === 'uk'
                        ? 'bg-indigo-400/25 text-indigo-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    🇬🇧 英音
                  </button>
                </div>
              </div>
              <p className="hidden text-[11px] text-slate-400 md:block">
                用 44 个音素，重塑你的英语语音地基
              </p>
            </div>
          </div>

          {/* 4 大主导航入口（语义 nav + aria-current="page" + 边框下划线指示） */}
          <nav aria-label="主导航" className="nav-strip flex items-center gap-1">
            {(
              [
                ['today', '今日', CalendarCheck2],
                ['map', '44 星图', Compass],
                ['arcade', '训练场', Gamepad2],
                ['studio', '实战馆', Headphones],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setPrimaryNav(key);
                  if (key !== 'today') setShowDiagnostic(false);
                }}
                aria-current={primaryNav === key ? 'page' : undefined}
                className="nav-item inline-flex min-h-10 flex-none items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-400 transition-colors hover:bg-slate-900 hover:text-slate-100"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>

          {/* 右侧星图战绩卡与工具按钮 */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/12 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/20"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span className="font-mono">{stats.totalLit}/44</span>
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <ThemeSwitcher
              preference={themePref}
              resolvedTheme={resolvedTheme}
              systemPrefersDark={systemPrefersDark}
              onSelect={handleSelectTheme}
            />

            <button
              type="button"
              onClick={() => {
                const next = !sfxOn;
                setSfxOn(next);
                soundEngine.setSfxEnabled(next);
              }}
              aria-pressed={sfxOn}
              aria-label={sfxOn ? '关闭界面交互音效' : '开启界面交互音效'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
            >
              {sfxOn ? (
                <Volume2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleExportBackup}
              aria-label="导出本地学习进度备份"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="导入本地学习进度备份"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={(e) => void handleImportBackup(e)}
              className="visually-hidden"
              aria-label="选择 JSON 进度备份文件"
            />
          </div>
        </div>
      </header>

      {/* 主内容区 */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 outline-none sm:px-6"
      >
        <Suspense fallback={<PanelFallback />}>
          {/* 1. 今日 5 分钟旅程 / 首次 60 秒耳朵摸底 */}
          {primaryNav === 'today' &&
            (showDiagnostic ? (
              <EarDiagnostic
                progress={userState.progress}
                onComplete={handleDiagnosticComplete}
                onSkip={handleSkipDiagnostic}
              />
            ) : (
              <TodayView
                userState={userState}
                onStartDuelGroup={handleJumpToDuelGroup}
                onStartSynthPhoneme={handleJumpToSynth}
                onJumpArcade={(sub) => {
                  setArcadeSub(sub);
                  setPrimaryNav('arcade');
                }}
                onJumpStudio={(sub) => {
                  setStudioSub(sub);
                  setPrimaryNav('studio');
                }}
                onJumpMap={() => setPrimaryNav('map')}
                onRetakeDiagnostic={() => setShowDiagnostic(true)}
                onOpenShare={() => setShareOpen(true)}
              />
            ))}

          {/* 2. 44 音素星图 */}
          {primaryNav === 'map' && (
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_410px]">
              <SoundMap
                accent={userState.accent}
                selectedId={selectedId}
                compareId={compareId}
                compareMode={compareMode}
                progress={userState.progress}
                onSelectPhoneme={handleSelectPhoneme}
                onToggleCompareMode={() => setCompareMode((m) => !m)}
              />
              <div className="xl:sticky xl:top-20">
                <PhonemeInspector
                  accent={userState.accent}
                  phoneme={selectedPhoneme}
                  comparePhoneme={comparePhoneme}
                  progress={userState.progress[selectedPhoneme.id]}
                  onCompareWith={(id) => setCompareId(id)}
                  onJumpToSynth={handleJumpToSynth}
                  onJumpToDuel={handleJumpToDuelByPhoneme}
                  onToggleManualLight={handleToggleManualLight}
                />
              </div>
            </div>
          )}

          {/* 3. 训练场（单行横滑子导航：5 大硬核音形游戏） */}
          {primaryNav === 'arcade' && (
            <div className="space-y-5">
              <nav
                aria-label="训练场子模式"
                className="sub-strip flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-800/80 bg-slate-900/55 p-1.5"
              >
                {(
                  [
                    ['duel', '最小对立对快打', Swords],
                    ['synth', '声波拼读台', SlidersHorizontal],
                    ['boxes', '正字法声槽', Boxes],
                    ['slicer', '音节手术刀 & Schwa', Scissors],
                    ['nonsense', '假词炼金炉', FlaskConical],
                  ] as const
                ).map(([sub, label, Icon]) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setArcadeSub(sub)}
                    aria-current={arcadeSub === sub ? 'page' : undefined}
                    className="sub-item inline-flex min-h-10 flex-none items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-slate-100"
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </nav>

              {arcadeSub === 'duel' && (
                <MinimalPairDuel
                  initialGroupId={duelGroupId}
                  progress={userState.progress}
                  bestStreak={userState.bestStreak}
                  onRecordResult={handleDuelResult}
                />
              )}
              {arcadeSub === 'synth' && (
                <PhonicsSynth
                  accent={userState.accent}
                  focusPhonemeId={synthFocusId}
                  onClearFocus={() => setSynthFocusId(null)}
                  onPracticeWord={handlePracticeWord}
                />
              )}
              {arcadeSub === 'boxes' && <SoundBoxes onSolveWord={handleSolveBoxes} />}
              {arcadeSub === 'slicer' && (
                <SyllableSlicer onSolveSlicer={handleSolveSlicer} />
              )}
              {arcadeSub === 'nonsense' && (
                <NonsenseLab onSolveNonsense={handleSolveNonsense} />
              )}
            </div>
          )}

          {/* 4. 实战馆（单行横滑子导航：真实语流 / 微故事 / 声镜 2.0） */}
          {primaryNav === 'studio' && (
            <div className="space-y-5">
              <nav
                aria-label="实战馆子模式"
                className="sub-strip flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-800/80 bg-slate-900/55 p-1.5"
              >
                {(
                  [
                    ['speech', 'World 7 真实语流', Radio],
                    ['stories', '可解码微故事剧场', BookOpen],
                    ['mirror', '声镜 2.0 纠音对比', Waves],
                  ] as const
                ).map(([sub, label, Icon]) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setStudioSub(sub)}
                    aria-current={studioSub === sub ? 'page' : undefined}
                    className="sub-item inline-flex min-h-10 flex-none items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-slate-100"
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </nav>

              {studioSub === 'speech' && (
                <ConnectedSpeech onSolveSpeech={handleSolveSpeech} />
              )}
              {studioSub === 'stories' && (
                <StoryTheater
                  accent={userState.accent}
                  weakPhonemeIds={weakPhonemeIds}
                  onFinishStory={handleFinishStory}
                />
              )}
              {studioSub === 'mirror' && (
                <VoiceMirror
                  accent={userState.accent}
                  theme={resolvedTheme}
                  onRecordedPractice={handleRecordedPractice}
                />
              )}
            </div>
          )}

          {/* 原生模态战绩星图分享卡（仅在打开时按需加载） */}
          {shareOpen && (
            <ShareCardModal
              open={shareOpen}
              userState={userState}
              theme={resolvedTheme}
              onClose={() => setShareOpen(false)}
            />
          )}
        </Suspense>
      </main>

      {/* 全局 Toast 提示 */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 rounded-xl border border-amber-400/40 bg-slate-900/95 px-4 py-2.5 text-xs font-medium text-amber-200 shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* 页脚 */}
      <footer className="theme-footer border-t border-slate-800/80 py-4 text-center text-[11px] text-slate-500">
        Phono44 · 音素44 · v1.2 离线 PWA 版（US GA / UK RP）· 44 音素 × 7 大世界 · MIT 开源
      </footer>
    </div>
  );
}

export default App;
