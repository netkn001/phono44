import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type { MasteryLevel, PhonemeProgress } from '../types/phonetics';

const scheduler = fsrs(
  generatorParameters({
    request_retention: 0.9,
    enable_fuzz: false,
  }),
);

export function createInitialProgress(
  phonemeId: string,
  now: Date = new Date(),
): PhonemeProgress {
  const card = createEmptyCard(now);
  return {
    phonemeId,
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    duelCorrect: 0,
    duelTotal: 0,
    synthPracticed: 0,
    boxesSolved: 0,
    slicerSolved: 0,
    nonsenseSolved: 0,
    mirrorRecorded: 0,
  };
}

function toCard(progress: PhonemeProgress): Card {
  return {
    due: new Date(progress.due),
    stability: progress.stability,
    difficulty: progress.difficulty,
    elapsed_days: progress.elapsed_days,
    scheduled_days: progress.scheduled_days,
    learning_steps: 0,
    reps: progress.reps,
    lapses: progress.lapses,
    state: progress.state as State,
    last_review: progress.last_review ? new Date(progress.last_review) : undefined,
  };
}

export function reviewPhoneme(
  existing: PhonemeProgress | undefined,
  phonemeId: string,
  correct: boolean,
  fastResponse: boolean,
  now: Date = new Date(),
): PhonemeProgress {
  const base = existing ?? createInitialProgress(phonemeId, now);
  const card = toCard(base);
  const grade: Grade = !correct
    ? Rating.Again
    : fastResponse
      ? Rating.Easy
      : Rating.Good;

  const result = scheduler.repeat(card, now)[grade].card;

  return {
    ...base,
    due: result.due.toISOString(),
    stability: result.stability,
    difficulty: result.difficulty,
    elapsed_days: result.elapsed_days,
    scheduled_days: result.scheduled_days,
    reps: result.reps,
    lapses: result.lapses,
    state: result.state,
    last_review: result.last_review ? result.last_review.toISOString() : now.toISOString(),
    duelCorrect: base.duelCorrect + (correct ? 1 : 0),
    duelTotal: base.duelTotal + 1,
  };
}

export function getMasteryLevel(progress: PhonemeProgress | undefined): MasteryLevel {
  if (!progress) return 'unseen';
  if (progress.manuallyLit) return 'mastered';

  const accuracy =
    progress.duelTotal > 0 ? progress.duelCorrect / progress.duelTotal : 0;
  const totalEngagements =
    progress.duelCorrect +
    (progress.synthPracticed ?? 0) +
    (progress.boxesSolved ?? 0) +
    (progress.slicerSolved ?? 0) +
    (progress.nonsenseSolved ?? 0);

  if (
    (progress.state === State.Review && progress.stability >= 10) ||
    (progress.duelCorrect >= 5 && accuracy >= 0.85) ||
    totalEngagements >= 8
  ) {
    return 'mastered';
  }
  if (
    progress.duelCorrect >= 2 ||
    totalEngagements >= 3 ||
    progress.mirrorRecorded >= 1
  ) {
    return 'familiar';
  }
  if (progress.duelTotal > 0 || totalEngagements > 0 || progress.mirrorRecorded > 0) {
    return 'learning';
  }
  return 'unseen';
}

export function isDueForReview(
  progress: PhonemeProgress | undefined,
  now: Date = new Date(),
): boolean {
  if (!progress || progress.reps === 0) return true;
  return new Date(progress.due).getTime() <= now.getTime();
}

export function computeAccuracy(progress: PhonemeProgress | undefined): number | null {
  if (!progress || progress.duelTotal === 0) return null;
  return Math.round((progress.duelCorrect / progress.duelTotal) * 100);
}
