import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialProgress,
  reviewPhoneme,
  getMasteryLevel,
  computeAccuracy,
} from '../lib/fsrs.ts';
import { createDefaultState, exportUserState, parseUserState } from '../lib/storage.ts';

test('FSRS review progresses mastery level and schedules future review', () => {
  const t0 = new Date('2026-12-09T08:00:00.000Z');
  let prog = createInitialProgress('iy', t0);
  assert.equal(getMasteryLevel(prog), 'unseen');
  assert.equal(computeAccuracy(prog), null);

  prog = reviewPhoneme(prog, 'iy', true, false, t0);
  assert.equal(getMasteryLevel(prog), 'learning');
  assert.equal(computeAccuracy(prog), 100);
  assert.ok(new Date(prog.due).getTime() >= t0.getTime());

  // 多次正确作答后进入 familiar -> mastered
  for (let i = 1; i <= 4; i += 1) {
    const nextTime = new Date(t0.getTime() + i * 24 * 3600 * 1000);
    prog = reviewPhoneme(prog, 'iy', true, true, nextTime);
  }
  assert.equal(getMasteryLevel(prog), 'mastered');
  assert.equal(prog.duelCorrect, 5);
  assert.equal(prog.duelTotal, 5);
});

test('FSRS wrong answer drops accuracy and records lapse', () => {
  const t0 = new Date('2026-12-09T08:00:00.000Z');
  let prog = reviewPhoneme(undefined, 'th_unvoiced', true, false, t0);
  prog = reviewPhoneme(prog, 'th_unvoiced', false, false, new Date(t0.getTime() + 60_000));
  assert.equal(computeAccuracy(prog), 50);
  assert.equal(prog.duelTotal, 2);
});

test('User state export and import round-trip cleanly', () => {
  const state = createDefaultState();
  state.bestStreak = 12;
  state.progress.iy = reviewPhoneme(undefined, 'iy', true, true);
  const raw = exportUserState(state);
  const restored = parseUserState(raw);
  assert.equal(restored.bestStreak, 12);
  assert.equal(restored.progress.iy.duelCorrect, 1);
  assert.equal(restored.accent, 'us');
});
