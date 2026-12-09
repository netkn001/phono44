import type { PhonemeProgress, UserState } from '../types/phonetics';
import { calculateStreakDays, createFreshDaily, getLocalDateKey } from './daily';

const STORAGE_KEY = 'phono44_state_v1';

export function createDefaultState(): UserState {
  return {
    version: 1,
    accent: 'us',
    progress: {},
    bestStreak: 0,
    totalDuels: 0,
    totalCorrect: 0,
    totalBoxesSolved: 0,
    totalSlicerSolved: 0,
    totalNonsenseSolved: 0,
    totalSpeechSolved: 0,
    totalStoriesRead: 0,
    daily: createFreshDaily(),
    streakDays: 0,
    completedDates: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadUserState(): UserState {
  if (typeof window === 'undefined') return createDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return parseUserState(raw);
  } catch {
    return createDefaultState();
  }
}

export function saveUserState(state: UserState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...state, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // 忽略隐私模式下 storage 配额异常
  }
}

function normalizeProgressMap(
  rawMap: Record<string, Partial<PhonemeProgress>> | undefined,
): Record<string, PhonemeProgress> {
  if (!rawMap) return {};
  const result: Record<string, PhonemeProgress> = {};
  for (const [id, p] of Object.entries(rawMap)) {
    if (!p || typeof p !== 'object') continue;
    result[id] = {
      phonemeId: p.phonemeId ?? id,
      due: p.due ?? new Date().toISOString(),
      stability: p.stability ?? 0,
      difficulty: p.difficulty ?? 0,
      elapsed_days: p.elapsed_days ?? 0,
      scheduled_days: p.scheduled_days ?? 0,
      reps: p.reps ?? 0,
      lapses: p.lapses ?? 0,
      state: p.state ?? 0,
      last_review: p.last_review,
      duelCorrect: p.duelCorrect ?? 0,
      duelTotal: p.duelTotal ?? 0,
      synthPracticed: p.synthPracticed ?? 0,
      boxesSolved: p.boxesSolved ?? 0,
      slicerSolved: p.slicerSolved ?? 0,
      nonsenseSolved: p.nonsenseSolved ?? 0,
      mirrorRecorded: p.mirrorRecorded ?? 0,
      manuallyLit: p.manuallyLit,
    };
  }
  return result;
}

export function parseUserState(raw: string): UserState {
  const parsed = JSON.parse(raw) as Partial<UserState>;
  if (!parsed || parsed.version !== 1 || typeof parsed.progress !== 'object') {
    throw new Error('无效的 Phono44 备份文件格式');
  }
  const todayKey = getLocalDateKey();
  const daily =
    parsed.daily && parsed.daily.date === todayKey
      ? {
          date: todayKey,
          duelCount: Number(parsed.daily.duelCount) || 0,
          drillCount: Number(parsed.daily.drillCount) || 0,
          contextCount: Number(parsed.daily.contextCount) || 0,
        }
      : createFreshDaily();
  const completedDates = Array.isArray(parsed.completedDates)
    ? parsed.completedDates.filter((d): d is string => typeof d === 'string')
    : [];

  return {
    version: 1,
    accent: parsed.accent === 'uk' ? 'uk' : 'us',
    progress: normalizeProgressMap(parsed.progress),
    bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    totalDuels: typeof parsed.totalDuels === 'number' ? parsed.totalDuels : 0,
    totalCorrect: typeof parsed.totalCorrect === 'number' ? parsed.totalCorrect : 0,
    totalBoxesSolved:
      typeof parsed.totalBoxesSolved === 'number' ? parsed.totalBoxesSolved : 0,
    totalSlicerSolved:
      typeof parsed.totalSlicerSolved === 'number' ? parsed.totalSlicerSolved : 0,
    totalNonsenseSolved:
      typeof parsed.totalNonsenseSolved === 'number' ? parsed.totalNonsenseSolved : 0,
    totalSpeechSolved:
      typeof parsed.totalSpeechSolved === 'number' ? parsed.totalSpeechSolved : 0,
    totalStoriesRead:
      typeof parsed.totalStoriesRead === 'number' ? parsed.totalStoriesRead : 0,
    diagnostic: parsed.diagnostic,
    diagnosticSkipped: Boolean(parsed.diagnosticSkipped),
    daily,
    completedDates,
    streakDays: calculateStreakDays(completedDates),
    updatedAt:
      typeof parsed.updatedAt === 'string'
        ? parsed.updatedAt
        : new Date().toISOString(),
  };
}

export function exportUserState(state: UserState): string {
  return JSON.stringify(state, null, 2);
}
