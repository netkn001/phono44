import { MINIMAL_PAIR_GROUPS } from '../data/minimalPairs.us';
import { US_PHONEMES } from '../data/phonemes.us';
import { computeAccuracy, isDueForReview } from './fsrs';
import type { DailyActivity, UserState } from '../types/phonetics';

export const DAILY_TARGETS = {
  duels: 6,
  drills: 2,
  context: 1,
} as const;

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createFreshDaily(now: Date = new Date()): DailyActivity {
  return {
    date: getLocalDateKey(now),
    duelCount: 0,
    drillCount: 0,
    contextCount: 0,
  };
}

export function isDailyComplete(daily: DailyActivity): boolean {
  return (
    daily.duelCount >= DAILY_TARGETS.duels &&
    daily.drillCount >= DAILY_TARGETS.drills &&
    daily.contextCount >= DAILY_TARGETS.context
  );
}

export function computeDailyPercent(daily: DailyActivity): number {
  const p1 = Math.min(1, daily.duelCount / DAILY_TARGETS.duels);
  const p2 = Math.min(1, daily.drillCount / DAILY_TARGETS.drills);
  const p3 = Math.min(1, daily.contextCount / DAILY_TARGETS.context);
  return Math.round(((p1 + p2 + p3) / 3) * 100);
}

export function calculateStreakDays(
  completedDates: string[],
  now: Date = new Date(),
): number {
  if (completedDates.length === 0) return 0;
  const set = new Set(completedDates);
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = getLocalDateKey(cursor);
  // 若今天尚未完成，允许从昨天起算连续天数（不断签）
  if (!set.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (set.has(getLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function bumpDailyActivity(
  state: UserState,
  kind: 'duel' | 'drill' | 'context',
  now: Date = new Date(),
): Pick<UserState, 'daily' | 'completedDates' | 'streakDays'> {
  const todayKey = getLocalDateKey(now);
  const baseDaily: DailyActivity =
    state.daily?.date === todayKey ? { ...state.daily } : createFreshDaily(now);

  if (kind === 'duel') baseDaily.duelCount += 1;
  if (kind === 'drill') baseDaily.drillCount += 1;
  if (kind === 'context') baseDaily.contextCount += 1;

  const completedSet = new Set(state.completedDates ?? []);
  if (isDailyComplete(baseDaily)) {
    completedSet.add(todayKey);
  }
  const completedDates = [...completedSet].sort();
  const streakDays = calculateStreakDays(completedDates, now);

  return {
    daily: baseDaily,
    completedDates,
    streakDays,
  };
}

export interface DailyRecommendation {
  focusGroupId: string;
  focusGroupTitle: string;
  focusPhonemeId: string;
  duePhonemeCount: number;
  recommendedWorld: 1 | 2 | 3 | 4 | 5 | 6;
}

/** 根据摸底结果 + FSRS 到期状态，动态计算今日最值得攻克的音对与音素 */
export function buildDailyRecommendation(
  state: UserState,
  now: Date = new Date(),
): DailyRecommendation {
  let duePhonemeCount = 0;
  for (const p of US_PHONEMES) {
    if (isDueForReview(state.progress[p.id], now)) {
      duePhonemeCount += 1;
    }
  }

  // 1. 优先从摸底薄弱音对或 FSRS 最低正确率音对中挑选
  const diagWeak = state.diagnostic?.weakGroupIds ?? [];
  const scoredGroups = MINIMAL_PAIR_GROUPS.map((g) => {
    const pA = state.progress[g.phonemeA];
    const pB = state.progress[g.phonemeB];
    const accA = computeAccuracy(pA) ?? 72;
    const accB = computeAccuracy(pB) ?? 72;
    const dueBonus =
      (isDueForReview(pA, now) ? 12 : 0) + (isDueForReview(pB, now) ? 12 : 0);
    const diagBonus = diagWeak.includes(g.id) ? 28 : 0;
    const priority = 100 - Math.min(accA, accB) + dueBonus + diagBonus;
    return { group: g, priority };
  }).sort((a, b) => b.priority - a.priority);

  const topGroup = scoredGroups[0]?.group ?? MINIMAL_PAIR_GROUPS[0];

  // 计算当前建议推进的世界（找第一个尚未掌握过半的世界）
  let recommendedWorld: 1 | 2 | 3 | 4 | 5 | 6 = 1;
  for (const w of [1, 2, 3, 4, 5, 6] as const) {
    const worldPhonemes = US_PHONEMES.filter((p) => p.world === w);
    const done = worldPhonemes.filter(
      (p) => (state.progress[p.id]?.duelCorrect ?? 0) >= 3 || state.progress[p.id]?.manuallyLit,
    ).length;
    if (done < Math.ceil(worldPhonemes.length * 0.6)) {
      recommendedWorld = w;
      break;
    }
  }

  return {
    focusGroupId: topGroup.id,
    focusGroupTitle: topGroup.title,
    focusPhonemeId: topGroup.phonemeA,
    duePhonemeCount,
    recommendedWorld,
  };
}
